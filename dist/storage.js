// Хранилище: localStorage + облако Telegram (CloudStorage)
import { SUBJECTS, isRetiredPair } from './data.js?v=15';

const tg = window.Telegram?.WebApp;
const LEGACY_KEY = 'ege_tinder_stats_v1';
const account = tg?.initDataUnsafe?.user?.id ?? 'local';
export const STORAGE_KEY = `${LEGACY_KEY}_${account}`;
const cloud = (tg?.CloudStorage && (tg.isVersionAtLeast?.('6.9') ?? false)) ? tg.CloudStorage : null;

export function defaultStats() {
  return {
    totalSwipes: 0,
    correctAnswers: 0,
    wrongAnswers: 0,
    mistakesArray: [],
    dailyCount: 0,
    dailyDate: null,
    isUnlimited: false,
    lastActiveDate: null,
    streakDays: 0,
    bestCombo: 0,
    // { [subject]: { [cardId]: [streakПодряд, всегоОшибок] } }
    cardStats: {},
    // { [subject]: ['Задание 4|Орфоэпия', ...] }
    topicFilters: {},
    selectedSubjects: [],
    bonusDate: null,
    bonusCards: 0,
    refClaimed: false,
    shareDate: null,
    dailyGoal: 5,
    goalDoneDate: null,
    achievements: {},
    soundOn: true,
    theme: 'light',
    examDate: '2027-05-28',
    outfit: 'none',
    examsDone: 0,
    examBestPct: 0,
    examDay: null,
    rescue: null,
    rescueWins: 0,
    updatedAt: 0
  };
}

export function sanitizeStats(p) {
  const d = defaultStats();
  if (!p || typeof p !== 'object') return d;
  const num = (v, def = 0) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : def);
  const str = v => (typeof v === 'string' ? v : null);
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const cardStats = {};
  const topicFilters = {};
  for (const { key } of SUBJECTS) {
    const records = Object.entries(obj(obj(p.cardStats)[key])).filter(([id, stat]) =>
      id.startsWith(`${key}_`) && !isRetiredPair(id) && Array.isArray(stat) && stat.length >= 2 &&
      stat.slice(0, 3).every(value => Number.isSafeInteger(value) && value >= 0));
    if (records.length) cardStats[key] = Object.fromEntries(records);
    const filters = obj(p.topicFilters)[key];
    if (Array.isArray(filters)) topicFilters[key] = filters.filter(value => typeof value === 'string');
  }
  const lastActive = str(p.lastActiveDate);
  const rescue = obj(p.rescue);
  const validRescue = /^\d{4}-\d{2}-\d{2}$/.test(rescue.date ?? '') &&
    Array.isArray(rescue.ids) && rescue.ids.length === 3 && new Set(rescue.ids).size === 3 &&
    rescue.ids.every(id => typeof id === 'string' && !isRetiredPair(id)) &&
    Array.isArray(rescue.answers) && rescue.answers.length <= 3 &&
    rescue.answers.every(answer => ['correct', 'wrong', 'skip'].includes(answer));
  return {
    totalSwipes: num(p.totalSwipes),
    correctAnswers: num(p.correctAnswers),
    wrongAnswers: num(p.wrongAnswers),
    mistakesArray: Array.isArray(p.mistakesArray) ? [...new Set(p.mistakesArray.filter(id => typeof id === 'string' && !isRetiredPair(id)))] : [],
    dailyCount: num(p.dailyCount),
    dailyDate: str(p.dailyDate) ?? lastActive,
    isUnlimited: p.isUnlimited === true,
    lastActiveDate: lastActive,
    streakDays: num(p.streakDays),
    bestCombo: num(p.bestCombo),
    cardStats,
    topicFilters,
    selectedSubjects: SUBJECTS.filter(({ key }) => Array.isArray(p.selectedSubjects) && p.selectedSubjects.includes(key)).map(({ key }) => key),
    bonusDate: str(p.bonusDate),
    bonusCards: num(p.bonusCards),
    refClaimed: p.refClaimed === true,
    shareDate: str(p.shareDate),
    dailyGoal: [5, 10, 15, 20].includes(p.dailyGoal) ? p.dailyGoal : 5,
    goalDoneDate: str(p.goalDoneDate),
    achievements: obj(p.achievements),
    soundOn: p.soundOn !== false,
    theme: p.theme === 'dark' ? 'dark' : 'light',
    examDate: p.examDate === null ? null : str(p.examDate) ?? d.examDate,
    outfit: str(p.outfit) ?? 'none',
    examsDone: num(p.examsDone),
    examBestPct: num(p.examBestPct),
    examDay: str(p.examDay),
    rescue: validRescue ? rescue : null,
    rescueWins: Math.floor(num(p.rescueWins)),
    updatedAt: num(p.updatedAt)
  };
}

export function loadLocalStats() {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    // Older versions shared one storage entry. Migrate it once to the first
    // account that upgrades, so a different Telegram account cannot inherit it.
    if (!raw && !localStorage.getItem(`${LEGACY_KEY}_owner`)) {
      raw = localStorage.getItem(LEGACY_KEY);
      if (raw) {
        localStorage.setItem(STORAGE_KEY, raw);
        localStorage.setItem(`${LEGACY_KEY}_owner`, String(account));
      }
    }
    return raw ? sanitizeStats(JSON.parse(raw)) : defaultStats();
  } catch (e) {
    console.error('Ошибка чтения памяти, статистика сброшена.', e);
    return defaultStats();
  }
}

// ---------- облако ----------
const CLOUD_LIMIT = 3800; // у Telegram лимит 4096 байт на значение

const cloudGet = keys => new Promise(resolve => {
  const timer = setTimeout(() => resolve({}), 4000);
  try {
    cloud.getItems(keys, (err, values) => {
      clearTimeout(timer);
      resolve(err ? {} : (values || {}));
    });
  } catch { clearTimeout(timer); resolve({}); }
});

const cloudSet = (key, value) => new Promise(resolve => {
  const timer = setTimeout(() => resolve(false), 4000);
  try {
    cloud.setItem(key, value, err => {
      clearTimeout(timer);
      resolve(!err);
    });
  } catch { clearTimeout(timer); resolve(false); }
});

function fitCoreForCloud(stats, slot, parts) {
  const core = { ...stats };
  delete core.cardStats;
  delete core.mistakesArray;
  delete core.topicFilters;
  core.snapshotSlot = slot;
  core.snapshotParts = parts;
  return JSON.stringify(core);
}

let cloudSlot = 0;
let cloudTimer = null;
let cloudQueue = Promise.resolve();
function scheduleCloudPush(stats) {
  if (!cloud) return;
  clearTimeout(cloudTimer);
  const snapshot = JSON.parse(JSON.stringify(stats));
  cloudTimer = setTimeout(() => {
    cloudQueue = cloudQueue.then(async () => {
      const slot = 1 - cloudSlot;
      const encoder = new TextEncoder();
      // Base64 позволяет разделить UTF-8 по байтам без потери кириллицы.
      const bytes = encoder.encode(JSON.stringify(snapshot));
      const chunkSize = 2700;
      const parts = Math.ceil(bytes.length / chunkSize);
      if (parts > 500) return;
      for (let index = 0; index < parts; index++) {
        const key = `snapshot_${slot}_${index}`;
        const chunk = bytes.subarray(index * chunkSize, (index + 1) * chunkSize);
        const data = btoa(String.fromCharCode(...chunk));
        const value = JSON.stringify({ updatedAt: snapshot.updatedAt, data });
        if (encoder.encode(value).length > CLOUD_LIMIT || !await cloudSet(key, value)) return;
      }
      const core = fitCoreForCloud(snapshot, slot, parts);
      if (encoder.encode(core).length <= CLOUD_LIMIT && await cloudSet('stats', core)) cloudSlot = slot;
    });
  }, 1000);
}

// Сохранение: сразу в localStorage, с задержкой — в облако
export function persistStats(stats, { toCloud = true, touch = true } = {}) {
  if (touch) stats.updatedAt = Math.max(Date.now(), stats.updatedAt + 1);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch (e) {
    console.error('Не удалось сохранить статистику', e);
  }
  if (toCloud) scheduleCloudPush(stats);
}

// Подтягиваем облако и объединяем с локальными данными (побеждает более свежее)
export async function pullCloudStats(local) {
  if (!cloud) return { stats: local, changed: false };

  const keys = ['stats', ...SUBJECTS.map(s => `cs_${s.key}`)];
  for (const slot of [0, 1]) {
    keys.push(`mistakes_${slot}`, `filters_${slot}`, ...SUBJECTS.map(s => `cs_${s.key}_${slot}`));
  }
  const values = await cloudGet(keys);
  if (!values.stats) return { stats: local, changed: false };

  let rawCore;
  try { rawCore = JSON.parse(values.stats); } catch { return { stats: local, changed: false }; }
  if (!rawCore || typeof rawCore !== 'object') return { stats: local, changed: false };
  const cloudCards = {};
  if ((rawCore.snapshotSlot === 0 || rawCore.snapshotSlot === 1) &&
      Number.isInteger(rawCore.snapshotParts) && rawCore.snapshotParts > 0 && rawCore.snapshotParts <= 500) {
    cloudSlot = rawCore.snapshotSlot;
    const partKeys = Array.from({ length: rawCore.snapshotParts }, (_, i) => `snapshot_${cloudSlot}_${i}`);
    const partValues = await cloudGet(partKeys);
    try {
      const decoder = new TextDecoder();
      let json = '';
      for (const key of partKeys) {
        const part = JSON.parse(partValues[key]);
        if (part.updatedAt !== rawCore.updatedAt) throw new Error('Несогласованный снимок облака');
        const bytes = Uint8Array.from(atob(part.data), c => c.charCodeAt(0));
        json += decoder.decode(bytes, { stream: true });
      }
      json += decoder.decode();
      const snapshot = JSON.parse(json);
      if (snapshot.updatedAt !== rawCore.updatedAt) throw new Error('Несогласованный снимок облака');
      rawCore = snapshot;
      Object.assign(cloudCards, snapshot.cardStats);
    } catch { return { stats: local, changed: false }; }
  } else if (rawCore.snapshotSlot === 0 || rawCore.snapshotSlot === 1) {
    cloudSlot = rawCore.snapshotSlot;
    const readField = key => {
      const field = JSON.parse(values[`${key}_${cloudSlot}`]);
      if (field.updatedAt !== rawCore.updatedAt) throw new Error('Несогласованный снимок облака');
      return field.data;
    };
    try {
      rawCore.mistakesArray = readField('mistakes');
      rawCore.topicFilters = readField('filters');
      for (const { key } of SUBJECTS) {
        const field = `cs_${key}`;
        if (key === 'physics' && !values[`${field}_${cloudSlot}`]) continue;
        cloudCards[key] = readField(field);
      }
    } catch { return { stats: local, changed: false }; }
  } else {
    for (const s of SUBJECTS) {
      const v = values[`cs_${s.key}`];
      if (!v) continue;
      try { cloudCards[s.key] = JSON.parse(v); } catch { /* пропускаем битые данные */ }
    }
  }
  const cloudCore = sanitizeStats(rawCore);

  const cloudNewer = cloudCore.updatedAt > local.updatedAt;
  const base = cloudNewer ? cloudCore : local;
  const merged = {
    ...base,
    isUnlimited: local.isUnlimited || cloudCore.isUnlimited, // безлимит не теряем
    refClaimed: local.refClaimed || cloudCore.refClaimed,
    rescueWins: Math.max(local.rescueWins, cloudCore.rescueWins),
    rescue: [base.rescue, (cloudNewer ? local : cloudCore).rescue].filter(Boolean).sort((a, b) =>
      b.date.localeCompare(a.date) || b.answers.length - a.answers.length)[0] ?? null,
    cardStats: cloudNewer ? cloudCards : local.cardStats
  };
  return { stats: sanitizeStats(merged), changed: cloudNewer };
}

export const cloudAvailable = !!cloud;
