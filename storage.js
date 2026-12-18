// Хранилище: localStorage + облако Telegram (CloudStorage)
import { SUBJECTS } from './data.js?v=2';

export const STORAGE_KEY = 'ege_tinder_stats_v1';

const tg = window.Telegram?.WebApp;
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
    updatedAt: 0
  };
}

export function sanitizeStats(p) {
  const d = defaultStats();
  if (!p || typeof p !== 'object') return d;
  const num = (v, def = 0) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : def);
  const str = v => (typeof v === 'string' ? v : null);
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const lastActive = str(p.lastActiveDate);
  return {
    totalSwipes: num(p.totalSwipes),
    correctAnswers: num(p.correctAnswers),
    wrongAnswers: num(p.wrongAnswers),
    mistakesArray: Array.isArray(p.mistakesArray) ? p.mistakesArray.filter(x => typeof x === 'string') : [],
    dailyCount: num(p.dailyCount),
    dailyDate: str(p.dailyDate) ?? lastActive,
    isUnlimited: p.isUnlimited === true,
    lastActiveDate: lastActive,
    streakDays: num(p.streakDays),
    bestCombo: num(p.bestCombo),
    cardStats: obj(p.cardStats),
    topicFilters: obj(p.topicFilters),
    bonusDate: str(p.bonusDate),
    bonusCards: num(p.bonusCards),
    refClaimed: p.refClaimed === true,
    shareDate: str(p.shareDate),
    dailyGoal: [5, 10, 15, 20].includes(p.dailyGoal) ? p.dailyGoal : 5,
    goalDoneDate: str(p.goalDoneDate),
    achievements: obj(p.achievements),
    soundOn: p.soundOn !== false,
    theme: p.theme === 'dark' ? 'dark' : 'light',
    examDate: str(p.examDate) ?? d.examDate,
    outfit: str(p.outfit) ?? 'none',
    examsDone: num(p.examsDone),
    examBestPct: num(p.examBestPct),
    examDay: str(p.examDay),
    updatedAt: num(p.updatedAt)
  };
}

export function loadLocalStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeStats(JSON.parse(raw)) : defaultStats();
  } catch (e) {
    console.error('Ошибка чтения памяти, статистика сброшена.', e);
    return defaultStats();
  }
}

// ---------- облако ----------
const CLOUD_LIMIT = 3800; // у Telegram лимит 4096 байт на значение

const cloudGet = keys => new Promise(resolve => {
  try {
    cloud.getItems(keys, (err, values) => resolve(err ? {} : (values || {})));
  } catch { resolve({}); }
});

const cloudSet = (key, value) => new Promise(resolve => {
  try {
    cloud.setItem(key, value, () => resolve());
  } catch { resolve(); }
});

function fitCoreForCloud(stats) {
  const core = { ...stats };
  delete core.cardStats;
  core.mistakesArray = [...stats.mistakesArray];
  while (JSON.stringify(core).length > CLOUD_LIMIT && core.mistakesArray.length > 0) {
    core.mistakesArray.shift();
  }
  return JSON.stringify(core);
}

function fitCardStatsForCloud(map) {
  // сначала сохраняем самые проблемные карточки
  const entries = Object.entries(map).sort((a, b) => (b[1][1] || 0) - (a[1][1] || 0));
  const out = {};
  for (const [id, v] of entries) {
    out[id] = v;
    if (JSON.stringify(out).length > CLOUD_LIMIT) { delete out[id]; break; }
  }
  return JSON.stringify(out);
}

let cloudTimer = null;
function scheduleCloudPush(stats) {
  if (!cloud) return;
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(async () => {
    await cloudSet('stats', fitCoreForCloud(stats));
    for (const [subject, map] of Object.entries(stats.cardStats)) {
      if (map && Object.keys(map).length) await cloudSet(`cs_${subject}`, fitCardStatsForCloud(map));
    }
  }, 1000);
}

// Сохранение: сразу в localStorage, с задержкой — в облако
export function persistStats(stats, { toCloud = true } = {}) {
  stats.updatedAt = Date.now();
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
  const values = await cloudGet(keys);
  if (!values.stats) return { stats: local, changed: false };

  let cloudCore;
  try { cloudCore = sanitizeStats(JSON.parse(values.stats)); } catch { return { stats: local, changed: false }; }

  const cloudCards = {};
  for (const s of SUBJECTS) {
    const v = values[`cs_${s.key}`];
    if (!v) continue;
    try { cloudCards[s.key] = JSON.parse(v); } catch { /* пропускаем битые данные */ }
  }

  const cloudNewer = cloudCore.updatedAt > local.updatedAt;
  const base = cloudNewer ? cloudCore : local;
  const merged = {
    ...base,
    isUnlimited: local.isUnlimited || cloudCore.isUnlimited, // безлимит не теряем
    bestCombo: Math.max(local.bestCombo, cloudCore.bestCombo),
    refClaimed: local.refClaimed || cloudCore.refClaimed,
    cardStats: cloudNewer ? { ...local.cardStats, ...cloudCards } : { ...cloudCards, ...local.cardStats }
  };
  return { stats: sanitizeStats(merged), changed: cloudNewer };
}

export const cloudAvailable = !!cloud;
