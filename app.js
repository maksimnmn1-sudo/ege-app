import { SUBJECTS, getSubjectMeta, loadSubjectDatabase } from './data.js?v=15';
import { mountMascots, setMascot, setGlobalOutfit } from './mascot.js?v=2';
import { playSound, confetti, showToast, checkAchievements, isOutfitUnlocked, OUTFITS, ACHIEVEMENTS, applyTheme, daysUntil, pluralDays } from './extras.js';
import { CONFIG, PAYMENTS_ENABLED, PASSWORD_UNLOCK_ENABLED } from './config.js?v=8';
import { loadLocalStats, persistStats, pullCloudStats } from './storage.js?v=15';
import { initLegalDialog, LEGAL_VERSION } from './legal.js?v=3';

// --- 1. ИНИЦИАЛИЗАЦИЯ TELEGRAM WEB APP ---
const telegramWebApp = window.Telegram?.WebApp;
const tg = telegramWebApp && (telegramWebApp.initData || (telegramWebApp.platform && telegramWebApp.platform !== 'unknown'))
  ? telegramWebApp : null;

if (tg) {
  tg.ready();
  tg.expand();
  if (typeof tg.disableVerticalSwipes === 'function') {
    tg.disableVerticalSwipes();
  }
}

const haptic = {
  selection() { tg?.HapticFeedback?.selectionChanged?.(); },
  impact(style = 'light') { tg?.HapticFeedback?.impactOccurred?.(style); },
  notify(type = 'success') { tg?.HapticFeedback?.notificationOccurred?.(type); }
};

// --- 2. ЭЛЕМЕНТЫ DOM ---
const dom = {
  startScreen: document.getElementById('start-screen'),
  topicScreen: document.getElementById('topic-screen'),
  topicTitle: document.getElementById('topic-title'),
  topicChips: document.getElementById('topic-chips'),
  btnTopicStart: document.getElementById('btn-topic-start'),
  btnTopicBack: document.getElementById('btn-topic-back'),
  btnShare: document.getElementById('btn-share'),
  btnShareLimit: document.getElementById('btn-share-limit'),
  starsButtons: document.querySelectorAll('.btn-stars'),
  startStreakBadge: document.getElementById('start-streak-badge'),
  subjectButtons: document.querySelectorAll('.subject-btn'),

  btnChangeSubject: document.getElementById('btn-change-subject'),
  headerSubjectName: document.getElementById('header-subject-name'),
  headerStreak: document.getElementById('header-streak'),
  headerStreakCount: document.getElementById('header-streak-count'),
  headerCombo: document.getElementById('header-combo'),
  comboToast: document.getElementById('combo-toast'),

  card: document.getElementById('active-card'),
  mascotReact: document.getElementById('mascot-react'),
  mascotExplain: document.getElementById('mascot-explain'),
  cardFront: document.getElementById('card-front'),
  cardExplanation: document.getElementById('card-explanation'),

  cardTopic: document.getElementById('card-topic'),
  cardInstruction: document.getElementById('card-instruction'),
  cardPrompt: document.getElementById('card-prompt'),
  cardWord: document.getElementById('card-word'),

  explanationStatus: document.getElementById('explanation-status'),
  explanationWord: document.getElementById('explanation-word'),
  explanationRule: document.getElementById('explanation-rule'),

  badgeLeft: document.getElementById('badge-left'),
  badgeRight: document.getElementById('badge-right'),

  btnNext: document.getElementById('btn-next'),
  btnSwipeLeft: document.getElementById('btn-swipe-left'),
  btnSwipeRight: document.getElementById('btn-swipe-right'),
  btnIdk: document.getElementById('btn-idk'),
  btnTextLeft: document.getElementById('btn-text-left'),
  btnTextRight: document.getElementById('btn-text-right'),
  footerControls: document.getElementById('footer-controls'),

  progressFill: document.getElementById('progress-fill'),
  counterCurrent: document.getElementById('counter-current'),
  counterTotal: document.getElementById('counter-total'),
  scoreCorrect: document.getElementById('score-correct'),
  scoreWrong: document.getElementById('score-wrong'),

  finishScreen: document.getElementById('finish-screen'),
  finishTitle: document.getElementById('finish-title'),
  finishSubtitle: document.getElementById('finish-subtitle'),
  finalCorrect: document.getElementById('final-correct'),
  finalWrong: document.getElementById('final-wrong'),
  finalSkipped: document.getElementById('final-skipped'),
  btnRestart: document.getElementById('btn-restart'),
  btnFinishMenu: document.getElementById('btn-finish-menu'),

  tabSwipes: document.getElementById('tab-swipes'),
  tabMistakes: document.getElementById('tab-mistakes'),
  tabProfile: document.getElementById('tab-profile'),
  tabButtons: document.querySelectorAll('.tab-btn'),
  mistakesBadge: document.getElementById('mistakes-badge'),
  mistakesList: document.getElementById('mistakes-list'),
  btnPracticeMistakes: document.getElementById('btn-practice-mistakes'),
  profileName: document.getElementById('profile-name'),
  profTotal: document.getElementById('prof-total'),
  profWinrate: document.getElementById('prof-winrate'),
  profStreak: document.getElementById('prof-streak'),
  profStreakLabel: document.getElementById('prof-streak-label'),
  profBestCombo: document.getElementById('prof-best-combo'),
  btnResetProgress: document.getElementById('btn-reset-progress'),

  // Новые элементы (скролл ошибки, лимит, пароль в профиле)
  explanationScrollArea: document.getElementById('explanation-scroll-area'),
  explanationAnswerBox: document.getElementById('explanation-answer-box'),
  explanationAnswerText: document.getElementById('explanation-answer-text'),
  explanationSelectedAnswer: document.getElementById('explanation-selected-answer'),
  limitScreen: document.getElementById('limit-screen'),
  btnGoProfile: document.getElementById('btn-go-profile'),
  profDailyStatus: document.getElementById('prof-daily-status'),
  promoForm: document.getElementById('promo-form'),
  promoInput: document.getElementById('promo-input'),
  btnActivatePromo: document.getElementById('btn-activate-promo'),
  promoMessage: document.getElementById('promo-message'),
  promoActiveBadge: document.getElementById('promo-active-badge')
};

// --- 3. БРОНЕБОЙНАЯ ЗАЩИТА ПАМЯТИ ---
const GESTURE_SLOP = 7;
const BATCH_SIZE = 5;

// Гарантируем, что статистика всегда имеет правильную структуру
const legalDialog = initLegalDialog();
await legalDialog.welcome();
const localStats = loadLocalStats();
const restored = await pullCloudStats(localStats);
let savedStats = restored.stats;
if (savedStats !== localStats) persistStats(savedStats, { toCloud: !restored.changed, touch: false });

let state = {
  currentTab: 'swipes',
  storage: savedStats,
  hasActiveSubject: false,
  sessionMode: 'subject', // 'subject' | 'mistakes'
  currentSubjectKey: null,
  currentSubjectData: [],
  seenCardIds: new Set(),
  cards: [],
  pool: [],

  currentIndex: 0,
  correctCount: 0,
  wrongCount: 0,
  skippedCount: 0,
  combo: 0,
  isBatchFinished: false,

  isExplanationMode: false,
  isAnimating: false,
  isDragging: false,
};

let sessionVersion = 0;
let subjectRequest = 0;
const loadingBanner = document.getElementById('loading-banner');
const loadingText = document.getElementById('loading-text');

function showLoading(message = '', subjectKey = null) {
  loadingText.textContent = message;
  loadingBanner.classList.toggle('hidden', !message);
  for (const button of dom.subjectButtons) {
    const busy = button.dataset.subject === subjectKey;
    button.classList.toggle('loading', busy);
    button.setAttribute('aria-busy', String(busy));
  }
}
let activePointerId = null;
let cardGesture = null;
let comboToastTimer = null;
let subscriptionStatus = null;
let trialUntil = 0;
let trialExpiryTimer;
let subscriptionRequest = 0;
let purchaseInProgress = false;
let redemptionInProgress = false;

function saveStatsToStorage() {
  persistStats(state.storage);
  updateMistakesBadge();
  queueMicrotask(() => evaluateProgress());
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function pluralizeDays(n) {
  const abs = Math.abs(n);
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod100 >= 11 && mod100 <= 14) return 'дней';
  if (mod10 === 1) return 'день';
  if (mod10 >= 2 && mod10 <= 4) return 'дня';
  return 'дней';
}

// --- СИСТЕМА ДНЕВНОГО ЛИМИТА И СЕРИИ ДНЕЙ (STREAK) ---
const DAILY_LIMIT = 15;
const TRIAL_DAILY_LIMIT = 40;

function hasUnlimitedAccess() {
  if (PAYMENTS_ENABLED) return (subscriptionStatus?.unlimitedUntil || 0) > Date.now();
  return PASSWORD_UNLOCK_ENABLED && state.storage.isUnlimited;
}

// Лимит на сегодня = базовый + бонус за приглашение/«Поделиться»
function getDailyLimit() {
  if (trialUntil > Date.now()) return TRIAL_DAILY_LIMIT;
  const bonus = state.storage.bonusDate === getTodayKey() ? (state.storage.bonusCards || 0) : 0;
  return DAILY_LIMIT + bonus;
}

function formatDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTodayKey() {
  return formatDateKey(new Date());
}

function getYesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatDateKey(d);
}

function checkAndResetDailyLimit() {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  let changed = false;

  if (typeof state.storage.dailyCount !== 'number') {
    state.storage.dailyCount = 0;
    changed = true;
  }
  if (typeof state.storage.isUnlimited !== 'boolean') {
    state.storage.isUnlimited = false;
    changed = true;
  }
  if (typeof state.storage.streakDays !== 'number' || state.storage.streakDays < 0) {
    state.storage.streakDays = 0;
    changed = true;
  }
  if (typeof state.storage.bestCombo !== 'number' || state.storage.bestCombo < 0) {
    state.storage.bestCombo = 0;
    changed = true;
  }

  // Сбрасываем дневной счётчик при наступлении нового дня, не затирая lastActiveDate до первого ответа
  if (state.storage.dailyDate !== today) {
    state.storage.dailyDate = today;
    state.storage.dailyCount = 0;
    changed = true;
  }

  // Проверяем актуальность серии дней
  const lastActive = state.storage.lastActiveDate;
  if (lastActive === today) {
    // Мягкая миграция: если пользователь уже играл сегодня до появления счётчика серии
    if (state.storage.streakDays === 0 && (state.storage.totalSwipes > 0 || state.storage.dailyCount > 0)) {
      state.storage.streakDays = 1;
      changed = true;
    }
  } else if (lastActive && lastActive !== yesterday) {
    // Пропущен хотя бы один полный день — серия прервалась
    if (state.storage.streakDays !== 0) {
      state.storage.streakDays = 0;
      changed = true;
    }
  }

  if (changed) {
    saveStatsToStorage();
  }
  updateStreakUI();
}

function recordDailyActivity() {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  let streakIncreased = false;

  if (state.storage.lastActiveDate !== today) {
    if (state.storage.lastActiveDate === yesterday) {
      state.storage.streakDays = (state.storage.streakDays || 0) + 1;
    } else {
      state.storage.streakDays = 1;
    }
    state.storage.lastActiveDate = today;
    streakIncreased = true;
    saveStatsToStorage();
  } else if ((state.storage.streakDays || 0) === 0) {
    state.storage.streakDays = 1;
    streakIncreased = true;
    saveStatsToStorage();
  }

  updateStreakUI(streakIncreased);
}

function triggerPopAnimation(el) {
  if (!el) return;
  el.classList.remove('badge-pop');
  void el.offsetWidth;
  el.classList.add('badge-pop');
}

function updateStreakUI(animate = false) {
  const days = state.storage.streakDays || 0;

  if (dom.headerStreakCount) {
    dom.headerStreakCount.textContent = days;
  }
  if (dom.headerStreak) {
    dom.headerStreak.classList.toggle('active', days > 0);
    dom.headerStreak.title = `Серия: ${days} ${pluralizeDays(days)} подряд`;
    if (animate) triggerPopAnimation(dom.headerStreak);
  }
  if (dom.startStreakBadge) {
    if (days > 0) {
      dom.startStreakBadge.textContent = `🔥 Серия: ${days} ${pluralizeDays(days)} подряд`;
      dom.startStreakBadge.classList.remove('hidden');
    } else {
      dom.startStreakBadge.classList.add('hidden');
    }
  }
  if (dom.profStreak) {
    dom.profStreak.textContent = `🔥 ${days}`;
  }
  if (dom.profStreakLabel) {
    dom.profStreakLabel.textContent = days > 0
      ? `${pluralizeDays(days)} подряд`
      : 'Дней подряд';
  }
}

function showComboToast(combo) {
  if (!dom.comboToast || combo < 2) return;
  if (comboToastTimer) {
    clearTimeout(comboToastTimer);
    comboToastTimer = null;
  }

  dom.comboToast.textContent = combo >= 5
    ? `Огненное комбо x${combo}! 🔥`
    : `Комбо x${combo}! ⚡`;
  dom.comboToast.classList.remove('hidden', 'animate');
  void dom.comboToast.offsetWidth;
  dom.comboToast.classList.add('animate');

  comboToastTimer = setTimeout(() => {
    dom.comboToast?.classList.add('hidden');
    dom.comboToast?.classList.remove('animate');
  }, 950);
}

function updateComboUI(animate = false) {
  if (!dom.headerCombo) return;

  if (state.combo >= 2) {
    const icon = state.combo >= 5 ? '🔥' : '⚡';
    dom.headerCombo.textContent = `${icon} x${state.combo}`;
    dom.headerCombo.classList.remove('hidden');
    dom.headerCombo.classList.toggle('hot', state.combo >= 5);
    if (animate) {
      triggerPopAnimation(dom.headerCombo);
      showComboToast(state.combo);
    }
  } else {
    dom.headerCombo.classList.add('hidden');
    dom.headerCombo.classList.remove('hot', 'badge-pop');
  }
}

function isDailyLimitReached() {
  checkAndResetDailyLimit();
  return !hasUnlimitedAccess() && state.storage.dailyCount >= getDailyLimit();
}

function incrementDailyCount() {
  checkAndResetDailyLimit();
  state.storage.dailyCount++;
  saveStatsToStorage();
}

function showLimitScreen() {
  resetBadges();
  updateHeaderStats();
  dom.footerControls.style.visibility = 'hidden';
  const count = dom.limitScreen?.querySelector('.limit-subtitle b');
  if (count) count.textContent = `${getDailyLimit()} карточек`;
  dom.limitScreen?.classList.remove('hidden');
}

function hideLimitScreen() {
  dom.limitScreen?.classList.add('hidden');
}

function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

// --- 3.1 ВЫБОР ПРЕДМЕТА И АВТО-КОНВЕРТЕР БАЗ ---
dom.subjectButtons.forEach(btn => {
  btn.addEventListener('click', async (e) => {
    const subjectKey = e.currentTarget.getAttribute('data-subject');
    await startSession(subjectKey);
  });
});

// --- 3.1 ВЫБОР ПРЕДМЕТА, НОРМАЛИЗАЦИЯ БАЗ И ФИЛЬТР ПО ТЕМАМ ---
function pickWrongIndex(options, correctIdx) {
  const wrong = options.map((_, i) => i).filter(i => i !== correctIdx);
  return wrong[Math.floor(Math.random() * wrong.length)];
}

// В каждой шестёрке вариантов правильный ответ одинаково часто слева и справа.
const answerSides = [];
function rerollChoice(card) {
  if (card?.type !== 'choice') return;
  const hasOptions = Array.isArray(card.allOptions);
  const correctText = hasOptions ? String(card.allOptions[card.correctIdx]) : card.options[card.correctAnswer];
  const wrongText = hasOptions ? String(card.allOptions[pickWrongIndex(card.allOptions, card.correctIdx)])
    : card.options[card.correctAnswer === 'left' ? 'right' : 'left'];
  if (!answerSides.length) {
    answerSides.push(true, true, true, false, false, false);
    shuffleArray(answerSides);
  }
  const correctLeft = answerSides.pop();
  card.options = {
    left: correctLeft ? correctText : wrongText,
    right: correctLeft ? wrongText : correctText
  };
  card.correctAnswer = correctLeft ? 'left' : 'right';
}

function normalizeCards(rawData, subjectKey) {
  return rawData.map((item, idx) => {
    const hasTopic = !!(item.taskId || item.theme);
    const content = item.content || item.question || '';
    const instruction = item.instruction || (item.type === 'binary'
      ? 'Определи, верно ли утверждение.'
      : subjectKey === 'english' && content.includes('___')
        ? 'Выбери вариант для заполнения пропуска.'
        : '');
    const common = {
      subject: subjectKey,
      id: `${subjectKey}_${item.id ?? idx}`,
      taskId: item.taskId || `Задание ${idx + 1}`,
      theme: item.theme || 'ЕГЭ',
      content,
      instruction,
      difficulty: item.difficulty,
      topicKey: hasTopic ? `${item.taskId || ''}|${item.theme || ''}` : null,
      topicLabel: hasTopic ? [item.taskId, item.theme].filter(Boolean).join(' · ') : null
    };

    // Формат: options: ["А","Б","В","Г"] + correct: индекс
    if (Array.isArray(item.options) && typeof item.correct === 'number') {
      const correctText = String(item.options[item.correct]);
      return {
        ...common,
        fullWord: item.fullWord || `${item.question || item.content} — Ответ: ${correctText}`,
        type: 'choice',
        allOptions: item.options,
        correctIdx: item.correct,
        options: { left: '', right: '' },
        correctAnswer: 'left',
        explanation: item.explanation || ''
      };
    }

    // Уже готовый формат (choice с left/right или binary)
    return { ...item, ...common };
  });
}

function buildTopics(cards) {
  const map = new Map();
  cards.forEach(c => {
    if (!c.topicKey) return;
    const t = map.get(c.topicKey) || { key: c.topicKey, label: c.topicLabel, count: 0 };
    t.count++;
    map.set(c.topicKey, t);
  });
  return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, 'ru', { numeric: true }));
}

const topicUI = { subjectKey: null, topics: [], selected: new Set() };

function renderSelectedSubjects() {
  const selected = new Set(state.storage.selectedSubjects);
  dom.subjectButtons.forEach(button => button.classList.toggle('hidden', !selected.has(button.dataset.subject)));
  document.getElementById('profile-subjects').textContent = SUBJECTS.filter(subject => selected.has(subject.key)).map(subject => subject.name).join(', ');
}

const subjectDialog = document.getElementById('subject-dialog');
const subjectOptions = document.getElementById('subject-options');
const saveSubjects = document.getElementById('btn-save-subjects');
const cancelSubjects = document.getElementById('btn-cancel-subjects');

function openSubjectSelection() {
  const selected = new Set(state.storage.selectedSubjects);
  subjectOptions.replaceChildren();
  for (const subject of SUBJECTS) {
    const label = document.createElement('label');
    label.className = 'subject-option';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = subject.key;
    input.checked = selected.has(subject.key);
    const name = document.createElement('span');
    name.textContent = subject.name;
    label.append(input, name);
    subjectOptions.append(label);
  }
  cancelSubjects.classList.toggle('hidden', selected.size === 0);
  saveSubjects.disabled = selected.size === 0;
  subjectDialog.showModal();
  subjectOptions.querySelector('input')?.focus({ preventScroll: true });
}

subjectOptions.addEventListener('change', () => {
  saveSubjects.disabled = !subjectOptions.querySelector('input:checked');
});
subjectDialog.addEventListener('cancel', event => {
  if (!state.storage.selectedSubjects.length) event.preventDefault();
});
cancelSubjects.addEventListener('click', () => subjectDialog.close());
saveSubjects.addEventListener('click', () => {
  const selected = [...subjectOptions.querySelectorAll('input:checked')].map(input => input.value);
  if (!selected.length) return;
  state.storage.selectedSubjects = selected;
  saveStatsToStorage();
  renderSelectedSubjects();
  subjectDialog.close();
  if (state.hasActiveSubject && ['subject', 'exam', 'exam-done'].includes(state.sessionMode) && !selected.includes(state.currentSubjectKey)) {
    goBackToMenu();
    switchTab('profile');
  }
});
document.getElementById('btn-edit-subjects').addEventListener('click', openSubjectSelection);

function showStartScreen() {
  renderSelectedSubjects();
  dom.startScreen.classList.remove('hidden');
  dom.startScreen.scrollTop = 0;
  dom.startScreen.querySelector('.start-content').scrollTop = 0;
}

function renderTopicChips() {
  dom.topicChips.innerHTML = '';
  const total = state.currentSubjectData.length;

  const mk = (label, count, active, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'topic-chip' + (active ? ' selected' : '');
    b.innerHTML = `${escapeHtml(label)} <span class="chip-count">${count}</span>`;
    b.setAttribute('aria-pressed', String(active));
    const index = dom.topicChips.children.length;
    b.addEventListener('click', () => {
      onClick();
      dom.topicChips.children[index]?.focus({ preventScroll: true });
    });
    dom.topicChips.appendChild(b);
  };

  mk('Все темы', total, topicUI.selected.size === 0, () => {
    topicUI.selected.clear();
    renderTopicChips();
  });
  topicUI.topics.forEach(t => {
    mk(t.label, t.count, topicUI.selected.has(t.key), () => {
      if (topicUI.selected.has(t.key)) topicUI.selected.delete(t.key);
      else topicUI.selected.add(t.key);
      haptic.selection();
      renderTopicChips();
    });
  });

  const chosen = topicUI.selected.size === 0
    ? total
    : state.currentSubjectData.filter(c => topicUI.selected.has(c.topicKey)).length;
  dom.btnTopicStart.textContent = `Начать • ${chosen} карточ.`;
}

async function startSession(subjectKey) {
  if (!state.storage.selectedSubjects.includes(subjectKey)) return;
  if ([...dom.subjectButtons].some(button => button.dataset.subject === subjectKey && button.classList.contains('loading'))) return;
  const request = ++subjectRequest;
  const mode = pendingMode;
  showLoading(`Загружаем задания · ${getSubjectMeta(subjectKey).name}…`, subjectKey);
  let rawData;
  try {
    rawData = await loadSubjectDatabase(subjectKey);
  } catch (error) {
    console.warn('Не удалось загрузить предмет', error);
  } finally {
    if (request === subjectRequest) showLoading();
  }
  if (request !== subjectRequest || state.currentTab !== 'swipes') return;
  if (!Array.isArray(rawData) || rawData.length === 0) {
    notify('Не удалось загрузить задания. Попробуй выбрать предмет ещё раз.');
    return;
  }

  state.currentSubjectKey = subjectKey;
  state.currentSubjectData = normalizeCards(rawData, subjectKey);

  if (mode === 'exam') {
    beginExam(subjectKey);
    return;
  }

  const topics = buildTopics(state.currentSubjectData);
  if (topics.length < 2) {
    beginTraining(subjectKey, new Set());
    return;
  }

  // Показываем выбор тем; восстанавливаем прошлый выбор
  const saved = state.storage.topicFilters?.[subjectKey] || [];
  topicUI.subjectKey = subjectKey;
  topicUI.topics = topics;
  topicUI.selected = new Set(saved.filter(k => topics.some(t => t.key === k)));

  dom.topicTitle.textContent = getSubjectMeta(subjectKey).name;
  renderTopicChips();
  dom.startScreen.classList.add('hidden');
  dom.topicScreen.classList.remove('hidden');
  dom.topicScreen.scrollTop = 0;
  dom.topicScreen.querySelector('.topic-content').scrollTop = 0;
  dom.topicChips.scrollTop = 0;
}

function beginTraining(subjectKey, selectedKeys) {
  sessionVersion++;
  stopExamTimer();
  dom.btnRestart?.classList.remove('hidden');
  const all = state.currentSubjectData;
  const pool = selectedKeys.size > 0 ? all.filter(c => selectedKeys.has(c.topicKey)) : [...all];
  if (pool.length === 0) return;

  state.storage.topicFilters = state.storage.topicFilters || {};
  state.storage.topicFilters[subjectKey] = [...selectedKeys];
  saveStatsToStorage();

  state.pool = pool;
  state.hasActiveSubject = true;
  state.sessionMode = 'subject';
  state.isAnimating = false;
  state.isExplanationMode = false;
  cancelDrag();

  state.correctCount = 0;
  state.wrongCount = 0;
  state.skippedCount = 0;
  state.combo = 0;
  updateComboUI();

  if (dom.headerSubjectName) dom.headerSubjectName.textContent = getSubjectMeta(subjectKey).shortName;

  dom.startScreen.classList.add('hidden');
  dom.topicScreen?.classList.add('hidden');
  dom.finishScreen?.classList.add('hidden');

  if (tg?.BackButton) {
    tg.BackButton.show();
    tg.BackButton.onClick(goBackToMenu);
  }

  startRound();
  loadNextBatch();
}

function goBackToMenu() {
  sessionVersion++;
  subjectRequest++;
  showLoading();
  cancelDrag();
  dom.topicScreen?.classList.add('hidden');
  stopExamTimer();
  dom.finishScreen?.classList.add('hidden');
  dom.btnRestart?.classList.remove('hidden');
  state.sessionMode = 'subject';
  hideLimitScreen();
  state.hasActiveSubject = false;
  switchTab('swipes');
  if (tg?.BackButton) {
    tg.BackButton.hide();
    tg.BackButton.offClick(goBackToMenu);
  }
}

// --- 3.2 ВЫДАЧА БАТЧАМИ ПО 5 КАРТОЧЕК ---
// --- 3.2 УМНЫЙ ПОВТОР: взвешенная выдача батчами по 5 карточек ---
// cardStats[subject][cardId] = [серия верных подряд, всего ошибок/подсмотров]
function getStat(card) {
  return state.storage.cardStats?.[card.subject]?.[card.id] || null;
}

function setStat(card, streak, miss, seen) {
  state.storage.cardStats = state.storage.cardStats || {};
  (state.storage.cardStats[card.subject] ||= {})[card.id] = [streak, miss, seen];
}

function recordResult(card, correct) {
  if (!card) return;
  let [streak, miss, seen] = getStat(card) || [0, 0, 0];
  seen = (seen ?? (streak + miss)) + 1;

  if (correct) {
    streak++;
    // 3 верных подряд — ошибка считается отработанной
    if (streak >= 3 && state.storage.mistakesArray.includes(card.id)) {
      state.storage.mistakesArray = state.storage.mistakesArray.filter(id => id !== card.id);
    }
  } else {
    streak = 0;
    miss++;
    if (!state.storage.mistakesArray.includes(card.id)) {
      state.storage.mistakesArray.push(card.id);
    }
    // вернуть карточку в круг, чтобы она появилась в ближайших батчах
    state.seenCardIds.delete(card.id);
  }
  setStat(card, streak, miss, seen);
}

// Чем больше вес — тем чаще карточка попадает в батч
function cardWeight(card) {
  const s = getStat(card);
  if (!s) return 1.5;                       // новая — приоритетнее среднего
  const [streak, miss] = s;
  let w = 1;
  if (miss > 0 && streak === 0) w = 4 + Math.min(miss, 4);   // только что ошибся
  else if (miss > 0 && streak < 3) w = 2.5;                  // ещё закрепляем
  else if (streak >= 5) w = 0.15;                            // выучена
  else if (streak >= 3) w = 0.4;
  if (state.storage.mistakesArray.includes(card.id)) w += 2;
  return w;
}

function pickWeighted(list, n) {
  const rest = [...list];
  const out = [];
  while (out.length < n && rest.length > 0) {
    const weights = rest.map(cardWeight);
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    let i = 0;
    for (; i < rest.length; i++) {
      r -= weights[i];
      if (r <= 0) break;
    }
    out.push(rest.splice(Math.min(i, rest.length - 1), 1)[0]);
  }
  return out;
}

// Начало круга: хорошо выученные карточки пропускаем с вероятностью 60%
function startRound() {
  state.seenCardIds.clear();
  const maxSkip = Math.max(0, state.pool.length - BATCH_SIZE);
  let skipped = 0;
  const mastered = state.pool.filter(c => (getStat(c)?.[0] || 0) >= 4);
  shuffleArray(mastered);
  for (const c of mastered) {
    if (skipped >= maxSkip) break;
    if (Math.random() < 0.6) {
      state.seenCardIds.add(c.id);
      skipped++;
    }
  }
}

function loadNextBatch() {
  state.sessionMode = 'subject';
  let unseen = state.pool.filter(c => !state.seenCardIds.has(c.id));

  if (unseen.length === 0) {
    startRound();
    unseen = state.pool.filter(c => !state.seenCardIds.has(c.id));
    if (unseen.length === 0) {
      state.seenCardIds.clear();
      unseen = [...state.pool];
    }
    haptic.notify('success');
    notify('Круг пройден! Начинаем новый — ошибки будут попадаться чаще.');
  }

  const batch = pickWeighted(unseen, BATCH_SIZE);
  batch.forEach(c => state.seenCardIds.add(c.id));

  state.cards = batch;
  state.currentIndex = 0;
  renderCurrentCard();
}

// --- 4. ОТРИСОВКА КАРТОЧКИ ---
function renderCurrentCard() {
  if (!dom.card || state.cards.length === 0) return;

  if (state.sessionMode === 'exam-done' || state.sessionMode === 'mistakes-done') return;

  // Снимаем блокировку после завершённой анимации даже при исчерпанном лимите.
  state.isAnimating = false;
  state.isExplanationMode = false;

  if (state.sessionMode === 'exam') {
    hideLimitScreen();
    if (state.currentIndex >= state.cards.length) {
      finishExam();
      return;
    }
  } else {
    if (['mistakes', 'rescue'].includes(state.sessionMode) && state.currentIndex >= state.cards.length) {
      finishMistakes();
      return;
    }
    if (isDailyLimitReached()) {
      showLimitScreen();
      return;
    }
    hideLimitScreen();
    if (state.currentIndex >= state.cards.length) {
      loadNextBatch();
      return;
    }
  }

  const cardData = state.cards[state.currentIndex];
  rerollChoice(cardData);
  state.isExplanationMode = false;
  state.isAnimating = false;

  dom.card.style.transition = 'none';
  dom.card.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
  dom.card.style.opacity = '1';
  dom.card.className = 'card';

  dom.cardFront.classList.remove('hidden');
  dom.cardExplanation.classList.add('hidden');
  dom.footerControls.style.visibility = 'visible';

  const difficultyLabel = ['','Базовый','Средний','Сложный'][cardData.difficulty] || '';
  dom.cardTopic.textContent = [cardData.taskId || 'ЕГЭ', cardData.theme || 'Тренировка', difficultyLabel].filter(Boolean).join(' • ');
  dom.cardInstruction.textContent = cardData.instruction || '';
  dom.cardInstruction.classList.toggle('hidden', !cardData.instruction);

  const contentText = cardData.content || cardData.question || '';
  const formattedWord = escapeHtml(contentText).replace(/(?<!\.)\.\.(?!\.)/g, '<span class="missing-dots">..</span>');
  dom.cardWord.innerHTML = formattedWord;

  dom.cardWord.classList.remove('medium-text', 'long-text');
   if (contentText.length > 55) {
     dom.cardWord.classList.add('long-text');
   } else if (contentText.length > 20) {
      dom.cardWord.classList.add('medium-text');
   }
  dom.cardPrompt.scrollTop = 0;

  const leftLabel = answerForSide(cardData, 'left');
  const rightLabel = answerForSide(cardData, 'right');

  dom.badgeLeft.textContent = leftLabel;
  dom.badgeRight.textContent = rightLabel;
  dom.btnTextLeft.textContent = leftLabel;
  dom.btnTextRight.textContent = rightLabel;

  const isLongBadge = cardData.type === 'binary' || String(leftLabel).length > 2 || String(rightLabel).length > 2;
  dom.badgeLeft.classList.toggle('binary-mode', cardData.type === 'binary');
  dom.badgeRight.classList.toggle('binary-mode', cardData.type === 'binary');
  dom.badgeLeft.classList.toggle('long-option', isLongBadge);
  dom.badgeRight.classList.toggle('long-option', isLongBadge);

  resetBadges();
  updateHeaderStats();
}

function updateHeaderStats() {
  const total = state.cards.length;
  const current = total > 0 ? Math.min(state.currentIndex + 1, total) : 0;
  const progressPercent = total > 0 ? (state.currentIndex / total) * 100 : 0;

  dom.counterCurrent.textContent = current;
  dom.counterTotal.textContent = total;
  dom.scoreCorrect.textContent = state.correctCount;
  dom.scoreWrong.textContent = state.wrongCount;
  dom.progressFill.style.width = `${progressPercent}%`;
}

function resetBadges() {
  dom.badgeLeft.style.transform = 'translateY(-50%) scale(0.8)';
  dom.badgeRight.style.transform = 'translateY(-50%) scale(0.8)';
  dom.badgeLeft.classList.remove('active', 'visible');
  dom.badgeRight.classList.remove('active', 'visible');
}

// --- 5. ОБРАБОТКА ЖЕСТОВ ---
function onPointerDown(e) {
  if (!state.hasActiveSubject || state.currentTab !== 'swipes' || activePointerId !== null || e.button !== 0) return;
  if (!dom.limitScreen.classList.contains('hidden') || !dom.finishScreen.classList.contains('hidden')) return;
  if (state.cards.length === 0 || state.isAnimating || state.isExplanationMode) return;

  activePointerId = e.pointerId;
  state.isDragging = true;
  const prompt = dom.cardPrompt;
  cardGesture = {
    x: e.clientX,
    y: e.clientY,
    axis: '',
    threshold: Math.min(80, Math.max(50, dom.card.offsetWidth * 0.19)),
    reached: false,
    scrollStart: prompt.scrollTop,
    canScroll: prompt.contains(e.target) && prompt.scrollHeight > prompt.clientHeight
  };

  dom.card.style.transition = 'none';
  dom.card.setPointerCapture?.(e.pointerId);
}

function gestureDelta(e, gesture) {
  const x = e.clientX - gesture.x;
  const y = e.clientY - gesture.y;
  if (!gesture.axis && Math.hypot(x, y) >= GESTURE_SLOP) {
    gesture.axis = Math.abs(x) >= Math.abs(y) ? 'x' : 'y';
  }
  return { x, y };
}

function onPointerMove(e) {
  if (e.pointerId !== activePointerId || !state.isDragging || !cardGesture) return;
  const gesture = cardGesture;
  const { x, y } = gestureDelta(e, gesture);
  if (gesture.axis === 'y' && gesture.canScroll) {
    dom.cardPrompt.scrollTop = gesture.scrollStart - y;
  }
  if (gesture.axis !== 'x') return;

  const rotate = Math.max(-12, Math.min(12, x * 0.035));
  dom.card.style.transform = `translate3d(${x}px, ${y * 0.16}px, 0) rotate(${rotate}deg)`;
  const reached = Math.abs(x) >= gesture.threshold;
  const progress = Math.min(Math.abs(x) / gesture.threshold, 1.3);
  if (x < -12) {
    dom.badgeLeft.classList.add('visible');
    dom.badgeLeft.style.transform = `translateY(-50%) scale(${0.88 + progress * 0.22})`;
    dom.badgeLeft.classList.toggle('active', reached);
    dom.badgeRight.classList.remove('visible', 'active');
  } else if (x > 12) {
    dom.badgeRight.classList.add('visible');
    dom.badgeRight.style.transform = `translateY(-50%) scale(${0.88 + progress * 0.22})`;
    dom.badgeRight.classList.toggle('active', reached);
    dom.badgeLeft.classList.remove('visible', 'active');
  } else {
    resetBadges();
  }

  if (reached && !gesture.reached) haptic.selection();
  gesture.reached = reached;
}

function onPointerUp(e) {
  if (!state.isDragging || e.pointerId !== activePointerId || !cardGesture) return;
  const gesture = cardGesture;
  const { x } = gestureDelta(e, gesture);
  activePointerId = null;
  cardGesture = null;
  state.isDragging = false;
  resetBadges();

  if (!gesture.axis) {
    handleDontKnow();
    return;
  }
  if (gesture.axis === 'x' && Math.abs(x) >= gesture.threshold) {
    processChoice(x < 0 ? 'left' : 'right');
  } else {
    dom.card.style.transition = 'transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)';
    dom.card.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
  }
}

function cancelDrag(e) {
  if (!state.isDragging || (e && e.pointerId !== activePointerId)) return;
  const pointer = activePointerId;
  activePointerId = null;
  cardGesture = null;
  state.isDragging = false;
  if (pointer !== null && dom.card.hasPointerCapture?.(pointer)) dom.card.releasePointerCapture(pointer);
  resetBadges();
  dom.card.style.transition = 'transform 0.3s ease';
  dom.card.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
}

function canAnswer() {
  return state.hasActiveSubject && state.currentTab === 'swipes' &&
    !state.isAnimating && !state.isExplanationMode && !state.isDragging &&
    dom.finishScreen.classList.contains('hidden');
}

// --- 6. ИГРОВАЯ ЛОГИКА ---
function answerForSide(card, direction) {
  if (card.type === 'binary') return direction === 'left' ? 'Неверно' : 'Верно';
  return card.options?.[direction] ?? '';
}

function processChoice(direction) {
  try {
    if (!canAnswer() || state.cards.length === 0) return;

    const cardData = state.cards[state.currentIndex];
    if (!cardData) return;

    if (state.sessionMode !== 'exam') {
      if (isDailyLimitReached()) {
        showLimitScreen();
        return;
      }
      incrementDailyCount();
    }

    if (state.sessionMode === 'exam' && Date.now() >= examDeadline) {
      finishExam(true);
      return;
    }

    state.storage.totalSwipes++;
    recordDailyActivity();
    const isCorrect = direction === cardData.correctAnswer;
    recordResult(cardData, isCorrect);
    recordRescueAnswer(isCorrect ? 'correct' : 'wrong');

    if (isCorrect) {
      state.storage.correctAnswers++;
      saveStatsToStorage();
      handleCorrectAnswer(direction);
    } else {
      state.storage.wrongAnswers++;
      saveStatsToStorage();
      handleWrongAnswer(answerForSide(cardData, direction));
    }
  } catch (err) {
    console.error("Ошибка при проверке ответа:", err);
  }
}

function handleCorrectAnswer(direction) {
  state.isAnimating = true;
  state.correctCount++;
  state.combo++;
  updateComboUI(true);
  reactMascot('happy');
  onCorrectFx();
  updateHeaderStats();
  haptic.notify('success');

  dom.card.classList.add('state-correct');
  const flyX = direction === 'left' ? -window.innerWidth * 1.2 : window.innerWidth * 1.2;
  const flyRotate = direction === 'left' ? -25 : 25;

  dom.card.style.transition = 'transform 0.38s ease-out, opacity 0.38s ease-out';
  dom.card.style.transform = `translate3d(${flyX}px, 20px, 0) rotate(${flyRotate}deg)`;
  dom.card.style.opacity = '0';

  const version = sessionVersion;
  setTimeout(() => {
    if (version !== sessionVersion || state.sessionMode === 'exam-done') return;
    state.currentIndex++;
    renderCurrentCard();
  }, 380);
}

function handleWrongAnswer(selectedAnswer) {
  state.isAnimating = true;
  state.wrongCount++;
  state.combo = 0;
  updateComboUI();
  updateHeaderStats();
  haptic.notify('error');
  onWrongFx();

  dom.card.style.transition = 'transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)';
  dom.card.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
  dom.card.classList.add('state-wrong', 'shake');

  const version = sessionVersion;
  setTimeout(() => {
    if (version !== sessionVersion || state.sessionMode === 'exam-done') return;
    dom.card.classList.remove('shake');
    if (state.sessionMode === 'exam') { examNext(); return; }
    showExplanationOverlay('wrong', selectedAnswer);
    state.isAnimating = false;
  }, 350);
}

function handleDontKnow() {
  if (!canAnswer() || state.cards.length === 0) return;

  if (state.sessionMode === 'exam') { examSkip(); return; }

  if (isDailyLimitReached()) {
    showLimitScreen();
    return;
  }
  state.skippedCount++;
  recordRescueAnswer('skip');
  recordResult(state.cards[state.currentIndex], false);
  recordDailyActivity();
  state.combo = 0;
  updateComboUI();
  saveStatsToStorage();
  incrementDailyCount();

  haptic.impact('medium');

  dom.card.style.transition = 'transform 0.25s ease';
  dom.card.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
  dom.card.classList.add('state-info');

  showExplanationOverlay('info');
}

function showExplanationOverlay(mode, selectedAnswer = '') {
  state.isExplanationMode = true;
  const cardData = state.cards[state.currentIndex];
  if (!cardData) return;

  // Скрываем боковые плашки, чтобы не мешали читать разбор
  resetBadges();

  dom.cardFront.classList.add('hidden');
  dom.cardExplanation.classList.remove('hidden');
  dom.footerControls.style.visibility = 'hidden';

  if (mode === 'wrong') {
    setMascot(dom.mascotExplain, 'sad', { legs: false });
    dom.explanationStatus.textContent = 'Ошибка';
    dom.explanationStatus.className = 'status-pill wrong';
  } else {
    setMascot(dom.mascotExplain, 'think', { legs: false });
    dom.explanationStatus.textContent = 'Подсказка • Без штрафа';
    dom.explanationStatus.className = 'status-pill info';
  }

  if (dom.explanationScrollArea) {
    dom.explanationScrollArea.scrollTop = 0;
  }

  // Определяем текст правильного ответа для блока "Правильный ответ"
  const correctAnswerText = answerForSide(cardData, cardData.correctAnswer);
  dom.explanationSelectedAnswer.textContent = selectedAnswer ? `Твой ответ: ${selectedAnswer}` : '';
  dom.explanationSelectedAnswer.classList.toggle('hidden', !selectedAnswer);

  // Проверяем, короткое ли это русское слово (без склейки " — Ответ:")
  const rawFullWord = cardData.fullWord || '';
  const isCleanShortWord = rawFullWord.length > 0 && rawFullWord.length <= 24 && !rawFullWord.includes(' — Ответ:');
  // Заглавная буква строго ВНУТРИ слова после строчной (например: воСхождение, звонИт)
  const hasInternalCapital = isCleanShortWord && /[а-яё][А-ЯЁ]/.test(rawFullWord);

  if (hasInternalCapital) {
    dom.explanationWord.classList.remove('long-text');
    dom.explanationWord.innerHTML = escapeHtml(rawFullWord).replace(
      /([а-яё])([А-ЯЁ]+)/g,
      '$1<span class="highlight-letter">$2</span>'
    );
  } else if (isCleanShortWord) {
    dom.explanationWord.classList.remove('long-text');
    dom.explanationWord.textContent = rawFullWord;
  } else {
    // Длинные вопросы (математика, обществознание, утверждения): без зеленого подчеркивания
    const questionText = cardData.content || cardData.question || '';
    dom.explanationWord.classList.toggle('long-text', questionText.length > 20);
    dom.explanationWord.textContent = questionText;

  }

  dom.explanationAnswerText.textContent = correctAnswerText;
  dom.explanationAnswerBox.classList.toggle('hidden', !correctAnswerText);
  dom.explanationRule.textContent = cardData.explanation || '';
}

function goToNextCard(e) {
  if (e) e.stopPropagation();
  if (!state.isExplanationMode || state.isAnimating) return;
  haptic.impact('light');
  state.isAnimating = true;

  dom.card.style.transition = 'transform 0.25s ease-in, opacity 0.25s ease-in';
  dom.card.style.transform = 'translate3d(0, -40px, 0) scale(0.92)';
  dom.card.style.opacity = '0';

  const version = sessionVersion;
  setTimeout(() => {
    if (version !== sessionVersion) return;
    state.currentIndex++;
    renderCurrentCard();
  }, 250);
}

// --- 7. ПОДПИСКА НА СОБЫТИЯ ---
dom.card?.addEventListener('pointerdown', onPointerDown);
dom.card?.addEventListener('lostpointercapture', cancelDrag);
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', onPointerUp);
window.addEventListener('pointercancel', cancelDrag);
window.addEventListener('blur', () => cancelDrag());

dom.btnNext?.addEventListener('click', goToNextCard);
//dom.cardExplanation?.addEventListener('click', goToNextCard);

dom.btnSwipeLeft?.addEventListener('click', () => processChoice('left'));
dom.btnSwipeRight?.addEventListener('click', () => processChoice('right'));
dom.btnIdk?.addEventListener('click', handleDontKnow);
dom.btnRestart?.addEventListener('click', () => {
  dom.finishScreen?.classList.add('hidden');
  loadNextBatch();
});

// --- 8. РОУТИНГ И НИЖНЯЯ НАВИГАЦИЯ ---
function switchTab(tabName) {
  if (tabName === 'swipes' && state.currentTab === 'swipes' && state.hasActiveSubject) {
    goBackToMenu();
    return;
  }

  cancelDrag();
  if (tabName !== 'swipes') {
    subjectRequest++;
    showLoading();
  }
  state.currentTab = tabName;
  haptic.selection();

  dom.tabButtons.forEach(btn => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  if (tabName !== 'swipes') {
    dom.startScreen.classList.add('hidden');
    dom.topicScreen?.classList.add('hidden');
  } else if (!state.hasActiveSubject) {
    dom.topicScreen?.classList.add('hidden');
    showStartScreen();
  } else if (state.isExplanationMode || state.isAnimating || !dom.finishScreen.classList.contains('hidden')) {
    // Сохраняем текущий разбор, анимацию или итоги при смене вкладки.
  } else if (state.sessionMode !== 'exam' && state.sessionMode !== 'exam-done' && isDailyLimitReached()) {
    showLimitScreen();
  } else if (!dom.limitScreen.classList.contains('hidden')) {
    renderCurrentCard();
  }

  dom.tabSwipes.classList.toggle('hidden', tabName !== 'swipes');
  dom.tabMistakes.classList.toggle('hidden', tabName !== 'mistakes');
  dom.tabProfile.classList.toggle('hidden', tabName !== 'profile');

  if (tabName === 'mistakes') renderMistakesScreen();
  if (tabName === 'profile') renderProfileScreen();
}

function updateMistakesBadge() {
  const count = state.storage.mistakesArray.length;
  dom.mistakesBadge.textContent = count;
  dom.mistakesBadge.classList.toggle('hidden', count === 0);
}

// --- 9. ЭКРАН «ОШИБКИ» ---
let mistakeCardsCache = [];
let mistakesRequest = 0;
let selectedMistakeSubject = null;
const mistakeSubject = document.getElementById('mistake-subject');
mistakeSubject.addEventListener('change', () => {
  selectedMistakeSubject = mistakeSubject.value;
  renderMistakesScreen();
});

async function renderMistakesScreen() {
  renderRescueChallenge();
  const request = ++mistakesRequest;
  dom.btnPracticeMistakes?.classList.add('hidden');
  dom.mistakesList.textContent = 'Загрузка ошибок…';
  const allIds = state.storage.mistakesArray;
  const counts = new Map(SUBJECTS.map(subject => [subject.key, allIds.filter(id => id.startsWith(`${subject.key}_`)).length]));
  const subjects = SUBJECTS.filter(subject => counts.get(subject.key) || state.storage.selectedSubjects.includes(subject.key));
  if (!subjects.some(subject => subject.key === selectedMistakeSubject)) {
    selectedMistakeSubject = subjects.find(subject => counts.get(subject.key))?.key ?? subjects[0]?.key ?? null;
  }
  mistakeSubject.replaceChildren(...subjects.map(subject => new Option(`${subject.name} (${counts.get(subject.key)})`, subject.key)));
  mistakeSubject.value = selectedMistakeSubject ?? '';
  mistakeSubject.disabled = subjects.length === 0;
  const ids = new Set(allIds.filter(id => id.startsWith(`${selectedMistakeSubject}_`)));
  const raw = ids.size ? await loadSubjectDatabase(selectedMistakeSubject) : [];
  if (request !== mistakesRequest || state.currentTab !== 'mistakes') return;
  mistakeCardsCache = Array.isArray(raw) ? normalizeCards(raw, selectedMistakeSubject).filter(card => ids.has(card.id)) : [];
  const mistakeCards = mistakeCardsCache;
  dom.mistakesList.innerHTML = '';

  dom.btnPracticeMistakes?.classList.toggle('hidden', mistakeCards.length === 0);

  if (mistakeCards.length === 0) {
    dom.mistakesList.innerHTML = `
      <div class="empty-state">
        ${ids.size ? 'Не удалось загрузить сохранённые ошибки. Попробуй открыть вкладку снова.' : '🎉 Нет неотработанных ошибок!<br>Продолжай решать карточки.'}
      </div>
    `;
    return;
  }

  mistakeCards.forEach(card => {
    const item = document.createElement('div');
    item.className = 'mistake-item';
    const textTitle = card.fullWord || card.content || card.question || '';
    item.innerHTML = `
      <div class="mistake-header">
        <div>
          <div class="mistake-word">${escapeHtml(textTitle)}</div>
          <div class="mistake-theme">${escapeHtml(getSubjectMeta(card.subject).shortName)} • ${escapeHtml(card.taskId || 'Задание')} • ${escapeHtml(card.theme || 'Тренировка')}</div>
        </div>
        <button class="btn-learned" type="button">Я выучил ✓</button>
      </div>
      <div class="mistake-explanation hidden">${escapeHtml(card.explanation || '')}</div>
    `;

    item.addEventListener('click', () => {
      haptic.selection();
      item.querySelector('.mistake-explanation').classList.toggle('hidden');
    });

    item.querySelector('.btn-learned').addEventListener('click', (e) => {
      e.stopPropagation();
      haptic.notify('success');
      state.storage.mistakesArray = state.storage.mistakesArray.filter(id => id !== card.id);
      saveStatsToStorage();
      renderMistakesScreen();
    });
    dom.mistakesList.appendChild(item);
  });
}

// --- 10. ЭКРАН «ПРОФИЛЬ» ---
function renderProfileScreen() {
  checkAndResetDailyLimit();
  refreshMonetizationUI();
  renderProfileExtras();

  const tgUser = tg?.initDataUnsafe?.user;
  if (tgUser?.first_name) {
    dom.profileName.textContent = tgUser.first_name;
  }

  const { totalSwipes, correctAnswers, dailyCount } = state.storage;
  const isUnlimited = hasUnlimitedAccess();
  const winrate = totalSwipes > 0 ? Math.round((correctAnswers / totalSwipes) * 100) : 0;
  dom.profTotal.textContent = totalSwipes;
  dom.profWinrate.textContent = `${winrate}%`;

  if (isUnlimited) {
    const paidUntil = subscriptionStatus?.ownerAccess ? subscriptionStatus.paidUntil : subscriptionStatus?.unlimitedUntil;
    const paidDate = paidUntil > Date.now() ? formatAccessDate(paidUntil) : null;
    const text = PAYMENTS_ENABLED
      ? (subscriptionStatus.ownerAccess
        ? `✨ Безлимит владельца${paidDate ? ` · Оплаченный период до ${paidDate}` : ''}`
        : `✨ Безлимит до ${paidDate}`)
      : '✨ Безлимит активен';
    if (dom.profDailyStatus) dom.profDailyStatus.textContent = text;
    dom.promoActiveBadge.textContent = text;
    dom.promoActiveBadge?.classList.remove('hidden');
    dom.promoForm?.classList.toggle('hidden', !PAYMENTS_ENABLED && !CONFIG.TRIAL_API_BASE);
  } else {
    const used = Math.min(dailyCount || 0, getDailyLimit());
    const trialText = trialUntil > Date.now() ? ` · Пробный доступ до ${formatTrialEnd()}` : '';
    if (dom.profDailyStatus) dom.profDailyStatus.textContent = `Сегодня пройдено: ${used} / ${getDailyLimit()} карточек${trialText}`;
    dom.promoActiveBadge?.classList.add('hidden');
    dom.promoForm?.classList.toggle('hidden', !PASSWORD_UNLOCK_ENABLED && !PAYMENTS_ENABLED && !CONFIG.TRIAL_API_BASE);
  }
}

async function handleActivatePromo() {
  const entered = (dom.promoInput?.value || '').trim();
  const isTrial = entered.toUpperCase().startsWith('TRIAL-') && CONFIG.TRIAL_API_BASE;
  if (PAYMENTS_ENABLED || isTrial) {
    if (!entered || redemptionInProgress) return;
    redemptionInProgress = true;
    dom.btnActivatePromo.disabled = true;
    try {
      if (isTrial) {
        const status = await postWorker(CONFIG.TRIAL_API_BASE, 'redeemTrialCode', { code: entered });
        setTrialUntil(status.trialUntil);
        dom.promoMessage.textContent = `Пробный доступ активирован до ${formatTrialEnd()}. Лимит — 40 карточек в день.`;
      } else {
        ++subscriptionRequest;
        const status = await apiPost('redeemCode', { code: entered });
        ++subscriptionRequest;
        subscriptionStatus = status;
        dom.promoMessage.textContent = `Код активирован! Оплаченный безлимит до ${formatAccessDate(status.paidUntil ?? status.unlimitedUntil)}.`;
      }
      dom.promoInput.value = '';
      haptic.notify('success');
      dom.promoMessage.className = 'promo-message success';
      afterLimitChange();
    } catch (error) {
      haptic.notify('error');
      dom.promoMessage.textContent = error.message || 'Не удалось активировать код. Попробуй позже.';
      dom.promoMessage.className = 'promo-message error';
    } finally {
      redemptionInProgress = false;
      dom.btnActivatePromo.disabled = false;
    }
    return;
  }
}

dom.btnActivatePromo?.addEventListener('click', handleActivatePromo);
dom.promoInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleActivatePromo();
});
dom.btnGoProfile?.addEventListener('click', () => switchTab('profile'));

// Сброс статистики (сохраняем безлимит и дневной счётчик)
dom.btnResetProgress?.addEventListener('click', async () => {
  const message = 'Сбросить статистику, ошибки и достижения? Дневной лимит и оплаченный доступ сохранятся.';
  const confirmed = tg?.showConfirm && tg.isVersionAtLeast?.('6.2')
    ? await new Promise(resolve => tg.showConfirm(message, resolve)) : window.confirm(message);
  if (!confirmed) return;
  haptic.notify('warning');
  state.storage = {
    ...state.storage,
    totalSwipes: 0,
    correctAnswers: 0,
    wrongAnswers: 0,
    mistakesArray: [],
    cardStats: {},
    bestCombo: 0,
    achievements: {},
    examsDone: 0,
    examBestPct: 0,
    outfit: 'none'
  };
  sessionVersion++;
  subjectRequest++;
  stopExamTimer();
  state.hasActiveSubject = false;
  state.sessionMode = 'subject';
  state.isAnimating = false;
  state.isExplanationMode = false;
  dom.finishScreen.classList.add('hidden');
  hideLimitScreen();
  state.correctCount = 0;
  state.wrongCount = 0;
  state.skippedCount = 0;
  state.combo = 0;
  setGlobalOutfit('none');
  mountMascots();
  updateComboUI();
  updateHeaderStats();
  saveStatsToStorage();
  renderProfileScreen();
});

dom.tabButtons.forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Кнопка «‹ Предмет» в шапке — возврат к выбору предмета
dom.btnChangeSubject?.addEventListener('click', () => {
  haptic.selection();
  goBackToMenu();
});

// Кнопка «Сменить предмет» на экране итогов
dom.btnFinishMenu?.addEventListener('click', () => {
  dom.finishScreen?.classList.add('hidden');
  goBackToMenu();
});

// Кнопка «Прорешать ошибки свайпами»
dom.btnPracticeMistakes?.addEventListener('click', () => {
  const mistakeCards = mistakeCardsCache.filter(card =>
    state.storage.mistakesArray.includes(card.id)
  );
  if (mistakeCards.length === 0) return;
  shuffleArray(mistakeCards);
  beginMistakeSession(mistakeCards);
});

const rescueButton = document.getElementById('btn-rescue');
const rescueSummary = document.getElementById('rescue-summary');
let loadingRescue = false;

function currentRescue() {
  const rescue = state.storage.rescue;
  return rescue?.date === getTodayKey() ? rescue : null;
}

function renderRescueChallenge(message) {
  const rescue = currentRescue();
  const finished = rescue?.answers.length === 3;
  const available = !!rescue || state.storage.mistakesArray.length >= 3;
  rescueButton.disabled = finished || !available || loadingRescue;
  rescueButton.textContent = loadingRescue ? 'Подбираем карточки…' : finished ? 'Сегодня завершено' :
    rescue?.answers.length ? 'Продолжить спасение' : 'Начать спасение';
  rescueSummary.textContent = message || (finished
    ? `Сегодня верно: ${rescue.answers.filter(answer => answer === 'correct').length} из 3. Следующая попытка завтра.`
    : available ? 'Три карточки из твоих ошибок. За 3 верных ответа — новый аксессуар.'
      : 'Нужно хотя бы три сохранённые ошибки, чтобы начать.');
}

rescueButton.addEventListener('click', async () => {
  if (loadingRescue) return;
  let rescue = currentRescue();
  if (rescue?.answers.length === 3) return;
  loadingRescue = true;
  const request = ++mistakesRequest;
  renderRescueChallenge();
  let cards = [];
  let message = '';
  try {
    const ids = rescue?.ids ?? [...state.storage.mistakesArray];
    if (!rescue) shuffleArray(ids);
    const subjects = [...new Set(ids.map(id => SUBJECTS.find(({ key }) => id.startsWith(`${key}_`))?.key).filter(Boolean))];
    const eligible = new Set(ids);
    for (const subject of subjects) {
      const raw = await loadSubjectDatabase(subject);
      if (!Array.isArray(raw)) continue;
      cards.push(...normalizeCards(raw, subject).filter(card => eligible.has(card.id)));
      if (!rescue && cards.length >= 3) break;
    }
    if (request !== mistakesRequest || state.currentTab !== 'mistakes') return;
    const byId = new Map(cards.map(card => [card.id, card]));
    cards = ids.map(id => byId.get(id)).filter(Boolean).slice(0, 3);
    if (cards.length < 3) {
      message = 'Пока не удалось подобрать три карточки из ошибок. Попробуй ещё раз.';
      return;
    }
    if (!rescue) {
      rescue = { date: getTodayKey(), ids: cards.map(card => card.id), answers: [] };
      state.storage.rescue = rescue;
      saveStatsToStorage();
    }
    beginMistakeSession(cards, rescue);
  } catch {
    message = 'Не удалось загрузить задания. Попробуй ещё раз.';
  } finally {
    loadingRescue = false;
    renderRescueChallenge(message);
  }
});

function recordRescueAnswer(answer) {
  if (state.sessionMode !== 'rescue') return;
  const rescue = state.storage.rescue;
  if (rescue.answers.length !== state.currentIndex) return;
  rescue.answers.push(answer);
  if (rescue.answers.length !== 3 || !rescue.answers.every(result => result === 'correct')) return;
  state.storage.rescueWins++;
  state.storage.outfit = `rescue-${state.storage.rescueWins}`;
  setGlobalOutfit(state.storage.outfit);
  mountMascots();
}

function beginMistakeSession(cards, rescue = null) {
  sessionVersion++;
  subjectRequest++;
  stopExamTimer();
  state.hasActiveSubject = true;
  state.sessionMode = rescue ? 'rescue' : 'mistakes';
  state.cards = cards;
  const answers = rescue?.answers ?? [];
  state.currentIndex = answers.length;
  state.correctCount = answers.filter(result => result === 'correct').length;
  state.wrongCount = answers.filter(result => result === 'wrong').length;
  state.skippedCount = answers.filter(result => result === 'skip').length;
  state.combo = 0;
  state.isAnimating = false;
  state.isExplanationMode = false;
  cancelDrag();
  updateComboUI();
  dom.finishScreen.classList.add('hidden');
  dom.btnRestart.classList.add('hidden');
  dom.headerSubjectName.textContent = rescue ? 'Спаси Пушистика' : `Ошибки · ${getSubjectMeta(selectedMistakeSubject).shortName}`;
  dom.startScreen.classList.add('hidden');
  dom.topicScreen.classList.add('hidden');
  if (tg?.BackButton) {
    tg.BackButton.show();
    tg.BackButton.onClick(goBackToMenu);
  }
  switchTab('swipes');
  renderCurrentCard();
}

function finishMistakes() {
  const rescue = state.sessionMode === 'rescue';
  state.sessionMode = 'mistakes-done';
  hideLimitScreen();
  updateHeaderStats();
  const won = rescue && state.correctCount === 3;
  dom.finishTitle.textContent = rescue ? (won ? 'Пушистик спасён!' : 'Попытка завершена') : 'Работа над ошибками завершена!';
  dom.finishSubtitle.textContent = rescue
    ? (won ? 'Новый ошейник с подвеской уже на Пушистике.' : 'Для аксессуара нужны три верных ответа. Следующая попытка завтра.')
    : `Пройдено карточек: ${state.cards.length}`;
  setMascot(document.getElementById('mascot-finish'), won ? 'happy' : 'idle');
  dom.finalCorrect.textContent = state.correctCount;
  dom.finalWrong.textContent = state.wrongCount;
  dom.finalSkipped.textContent = state.skippedCount;
  dom.footerControls.style.visibility = 'hidden';
  dom.finishScreen.classList.remove('hidden');
}

// --- ПУШИСТИК: реакции ---
let mascotTimer = null;
function reactMascot(mood, ms = 1100) {
  if (!dom.mascotReact) return;
  setMascot(dom.mascotReact, mood, { legs: false });
  dom.mascotReact.classList.remove('hidden', 'pop');
  void dom.mascotReact.offsetWidth;
  dom.mascotReact.classList.add('pop');
  clearTimeout(mascotTimer);
  mascotTimer = setTimeout(() => dom.mascotReact.classList.add('hidden'), ms);
}

checkAndResetDailyLimit();
mountMascots();
updateMistakesBadge();

// ===================== НОВЫЕ ВОЗМОЖНОСТИ =====================

function notify(message) {
  if (tg?.showAlert && tg.isVersionAtLeast?.('6.2')) {
    try { tg.showAlert(message); return; } catch { /* используем уведомление приложения */ }
  }
  showToast(message, 'ℹ️');
}

// --- Фильтр тем: кнопки ---
dom.btnTopicStart?.addEventListener('click', () => {
  if (!topicUI.subjectKey) return;
  beginTraining(topicUI.subjectKey, new Set(topicUI.selected));
});
dom.btnTopicBack?.addEventListener('click', () => {
  dom.topicScreen.classList.add('hidden');
  showStartScreen();
});

// --- Клавиатура: ← → Space / Enter (Telegram Desktop и браузер) ---
let keyFlashTimer = null;
let flashedButton = null;
let suppressSpaceUp = false;
function flashKey(btn) {
  if (!btn) return;
  flashedButton?.classList.remove('key-press');
  flashedButton = btn;
  btn.classList.add('key-press');
  clearTimeout(keyFlashTimer);
  keyFlashTimer = setTimeout(() => btn.classList.remove('key-press'), 160);
}

window.addEventListener('keydown', (e) => {
  const tag = e.target?.tagName;
  if (document.querySelector('dialog[open]') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || e.target?.isContentEditable) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (state.currentTab !== 'swipes' || !state.hasActiveSubject) return;
  if (!dom.limitScreen?.classList.contains('hidden')) return;
  if (!dom.finishScreen?.classList.contains('hidden')) return;
  if (e.repeat) return;

  const key = e.key;
  const handled = ['ArrowLeft', 'ArrowRight', 'ArrowDown', ' ', 'Spacebar', 'Enter'].includes(key);
  if (!handled) return;
  if (tag === 'BUTTON' && ![dom.btnSwipeLeft, dom.btnSwipeRight, dom.btnIdk, dom.btnNext].includes(e.target)) return;
  if (key === 'Enter' && !state.isExplanationMode) return;
  if (key === ' ' || key === 'Spacebar') suppressSpaceUp = true;
  e.preventDefault();
  document.activeElement?.blur?.();

  if (state.isExplanationMode) {
    if (key === 'Enter' || key === ' ' || key === 'Spacebar' || key === 'ArrowRight') {
      flashKey(dom.btnNext);
      goToNextCard();
    }
    return;
  }
  if (key === 'ArrowLeft') { flashKey(dom.btnSwipeLeft); processChoice('left'); }
  else if (key === 'ArrowRight') { flashKey(dom.btnSwipeRight); processChoice('right'); }
  else if (key === 'ArrowDown' || key === ' ' || key === 'Spacebar') { flashKey(dom.btnIdk); handleDontKnow(); }
});
// Пробел на сфокусированной кнопке срабатывает на keyup — гасим, чтобы не было двойного клика
window.addEventListener('keyup', (e) => {
  if ((e.key === ' ' || e.key === 'Spacebar') && suppressSpaceUp) {
    e.preventDefault();
    suppressSpaceUp = false;
  }
});

// Подсказка про клавиши только на устройствах с мышью
if (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) {
  const hint = document.querySelector('.tap-hint');
  if (hint) hint.textContent = '👆 Тап по карточке — «не знаю» • ⌨ ← → Space';
}

// --- Бонус за приглашение / «Поделиться» ---
function afterLimitChange() {
  renderProfileScreen();
  if (!isDailyLimitReached() && !dom.limitScreen.classList.contains('hidden')) {
    if (state.hasActiveSubject && state.cards.length && !state.isAnimating && !state.isExplanationMode) {
      renderCurrentCard();
    } else {
      hideLimitScreen();
    }
  }
}

function grantBonus(cards) {
  const today = getTodayKey();
  if (state.storage.bonusDate === today) {
    state.storage.bonusCards = (state.storage.bonusCards || 0) + cards;
  } else {
    state.storage.bonusDate = today;
    state.storage.bonusCards = cards;
  }
  saveStatsToStorage();
  afterLimitChange();
}

function getUserId() {
  return tg?.initDataUnsafe?.user?.id;
}

function buildShareLink() {
  const bot = CONFIG.BOT_USERNAME;
  if (!bot) return location.href.split('?')[0].split('#')[0];
  const base = CONFIG.MINI_APP_SHORT_NAME
    ? `https://t.me/${bot}/${CONFIG.MINI_APP_SHORT_NAME}`
    : `https://t.me/${bot}`;
  const uid = getUserId();
  return uid ? `${base}?startapp=ref_${uid}` : base;
}

function shareResult() {
  const s = state.storage;
  const text =
    `Я решил ${s.totalSwipes} карточек в ЕГЭ Тиндер 🔥 Серия: ${s.streakDays || 0} дн.\n` +
    `Заходи — получишь +${CONFIG.SHARE_BONUS} карточек на сегодня!`;
  const url = `https://t.me/share/url?url=${encodeURIComponent(buildShareLink())}&text=${encodeURIComponent(text)}`;

  if (tg?.openTelegramLink) tg.openTelegramLink(url);
  else window.open(url, '_blank');

  // Бонус отправителю — один раз в день
  const today = getTodayKey();
  if (s.shareDate !== today) {
    s.shareDate = today;
    grantBonus(CONFIG.SHARE_BONUS);
    haptic.notify('success');
    setTimeout(() => notify(`Спасибо! +${CONFIG.SHARE_BONUS} карточек на сегодня 🎁`), 600);
  }
}

// Новичок, пришедший по реферальной ссылке, тоже получает бонус (один раз)
function claimReferral() {
  const sp = tg?.initDataUnsafe?.start_param;
  if (!sp || !sp.startsWith('ref_') || state.storage.refClaimed) return;
  if (String(sp.slice(4)) === String(getUserId())) return;
  state.storage.refClaimed = true;
  grantBonus(CONFIG.SHARE_BONUS);
  notify(`Тебя пригласил друг — +${CONFIG.SHARE_BONUS} карточек на сегодня! 🎁`);
}

dom.btnShare?.addEventListener('click', shareResult);
dom.btnShareLimit?.addEventListener('click', shareResult);

// --- Оплата безлимита через Telegram Stars (нужен бэкенд, см. BACKEND.md) ---
function formatAccessDate(timestamp) {
  return new Date(timestamp).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
}

function formatTrialEnd() {
  return formatAccessDate(trialUntil);
}

function setTrialUntil(value) {
  clearTimeout(trialExpiryTimer);
  trialUntil = Math.max(trialUntil, Number(value) || 0);
  if (trialUntil > Date.now()) {
    trialExpiryTimer = setTimeout(() => {
      renderProfileScreen();
      if (state.currentTab === 'swipes' && state.hasActiveSubject && state.sessionMode !== 'exam' &&
          state.sessionMode !== 'exam-done' && !state.isAnimating && !state.isExplanationMode && isDailyLimitReached()) {
        showLimitScreen();
      }
    }, trialUntil - Date.now());
  }
  afterLimitChange();
}

async function syncTrialAccess() {
  if (!CONFIG.TRIAL_API_BASE || !tg?.initData) return;
  try {
    const status = await postWorker(CONFIG.TRIAL_API_BASE, 'trialStatus');
    setTrialUntil(status.trialUntil);
  } catch (error) {
    console.warn('Не удалось проверить пробный доступ', error.message);
  }
}

async function apiPost(endpoint, body = {}) {
  if (!tg?.initData) throw new Error('Открой Mini App внутри Telegram.');
  if (CONFIG.PAYMENTS_SERVERLESS) {
    if (!tg.Serverless?.call) throw new Error('Обнови Telegram, чтобы использовать оплату и активацию кода.');
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Сервис оплаты не ответил. Попробуй позже.')), 15000);
      tg.Serverless.call(endpoint, body, (error, result) => {
        clearTimeout(timer);
        if (error) reject(new Error(error.type === 'ENDPOINT_ERROR' ? error.message : 'Не удалось связаться с оплатой. Попробуй позже.'));
        else resolve(result);
      });
    });
  }
  if (!CONFIG.API_BASE) throw new Error('Оплата пока не подключена.');
  return postWorker(CONFIG.API_BASE, endpoint, body);
}

class WorkerConnectionError extends Error {}

const workerConnections = new Map();
async function workerFetch(url, options = {}, timeout = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...options, signal: controller.signal, credentials: 'omit', cache: 'no-store' });
  } catch {
    throw new WorkerConnectionError('Нет связи с сервисом оплаты. Проверь интернет и открой приложение заново.');
  } finally {
    clearTimeout(timer);
  }
}

function selectWorker(base) {
  if (!CONFIG.API_FALLBACK || base !== CONFIG.API_BASE) return Promise.resolve(base);
  if (!workerConnections.has(base)) {
    const connection = (async () => {
      for (const candidate of [base, CONFIG.API_FALLBACK]) {
        try {
          const response = await workerFetch(`${candidate}/health`, {}, 3300);
          if (response.ok && (await response.json()).configured === true) return candidate;
        } catch { /* try the next address */ }
      }
      throw new WorkerConnectionError('Нет связи с сервисом оплаты. Можно оформить подписку в чате бота.');
    })();
    workerConnections.set(base, connection);
    connection.catch(() => workerConnections.delete(base));
  }
  return workerConnections.get(base);
}

async function postWorker(base, endpoint, body = {}) {
  if (!tg?.initData) throw new Error('Открой Mini App внутри Telegram.');
  let res;
  try {
    const address = await selectWorker(base);
    res = await workerFetch(`${address}/api/${endpoint}`, {
      method: 'POST',
      // The Worker reads the JSON body without requiring a CORS preflight.
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ initData: tg.initData, ...body })
    });
  } catch (error) {
    workerConnections.delete(base);
    throw error; // A lost response can follow a successful write. Do not retry it automatically.
  }
  if (!res.ok) {
    if (res.status >= 500) workerConnections.delete(base);
    const error = await res.json().catch(() => ({}));
    throw new Error(error.message || `HTTP ${res.status}`);
  }
  return res.json();
}

async function syncServerUnlimited() {
  if (!PAYMENTS_ENABLED || !tg?.initData) return false;
  const request = ++subscriptionRequest;
  try {
    const status = await apiPost('status');
    if (request !== subscriptionRequest) return false;
    subscriptionStatus = status;
    afterLimitChange();
    return true;
  } catch (e) {
    console.warn('Не удалось проверить статус безлимита', e);
    return false;
  }
}

async function buyUnlimited() {
  if (!PAYMENTS_ENABLED) return notify('Оплата пока не подключена.');
  if (!tg?.openInvoice) return notify('Оплата доступна только внутри Telegram.');
  if (purchaseInProgress) return;
  purchaseInProgress = true;
  refreshMonetizationUI();
  try {
    if (!await legalDialog.acceptOffer()) {
      purchaseInProgress = false;
      refreshMonetizationUI();
      return;
    }
    const { invoiceUrl } = await apiPost('createInvoice', { offerAccepted: true, offerVersion: LEGAL_VERSION });
    tg.openInvoice(invoiceUrl, async (status) => {
      purchaseInProgress = false;
      if (status === 'paid' || status === 'pending') {
        notify(status === 'paid'
          ? 'Оплата прошла. Одноразовый код появится в профиле, его также пришлёт бот.'
          : 'Telegram проверяет оплату. Когда она подтвердится, появится одноразовый код.');
        for (const delay of [0, 1000, 2500, 5000]) {
          if (delay) await new Promise(resolve => setTimeout(resolve, delay));
          await syncServerUnlimited();
          if (subscriptionStatus?.billingActive) break;
        }
      } else if (status === 'failed') {
        notify('Telegram не подтвердил оплату. Проверь статус платежа перед повторной попыткой.');
      }
      refreshMonetizationUI();
    });
  } catch (e) {
    purchaseInProgress = false;
    refreshMonetizationUI();
    if (e instanceof WorkerConnectionError) {
      switchTab('profile');
      notify('Приложение не смогло связаться с оплатой. Попробуй «Оформить в чате бота» в профиле.');
      return;
    }
    notify(e.message || 'Не удалось создать счёт. Попробуй позже.');
  }
}

function refreshMonetizationUI() {
  const billingActive = PAYMENTS_ENABLED && (subscriptionStatus?.billingUntil || 0) > Date.now();
  const renewalActive = PAYMENTS_ENABLED && (subscriptionStatus?.nextChargeAt || 0) > Date.now();
  dom.starsButtons.forEach(b => {
    b.classList.toggle('hidden', !PAYMENTS_ENABLED || billingActive);
    b.disabled = purchaseInProgress;
    b.textContent = `30 дней за ${CONFIG.MONTHLY_PRICE_STARS} ⭐`;
  });
  const billing = document.getElementById('subscription-billing');
  const cancel = document.getElementById('btn-cancel-renewal');
  const codes = document.getElementById('subscription-codes');
  const details = document.getElementById('subscription-details');
  details.classList.toggle('hidden', !PAYMENTS_ENABLED);
  document.getElementById('btn-stars-bot').classList.toggle('hidden', !PAYMENTS_ENABLED || billingActive);
  billing.classList.toggle('hidden', !billingActive);
  if (billingActive) billing.textContent = renewalActive
    ? `Следующее списание: ${new Date(subscriptionStatus.nextChargeAt).toLocaleDateString('ru-RU')}`
    : 'Автопродление отключено.';
  cancel.classList.toggle('hidden', !renewalActive);
  const pendingCodes = PAYMENTS_ENABLED ? (subscriptionStatus?.pendingCodes || []) : [];
  codes.classList.toggle('hidden', !pendingCodes.length);
  codes.textContent = pendingCodes.length ? `Твои неиспользованные коды:\n${pendingCodes.join('\n')}` : '';
  dom.promoInput.inputMode = PAYMENTS_ENABLED || CONFIG.TRIAL_API_BASE ? 'text' : 'numeric';
  dom.promoInput.placeholder = 'Введи код';
  document.getElementById('promo-desc').textContent = PAYMENTS_ENABLED
    ? 'Введи код подписки или пробный промокод.'
    : 'Пробный промокод открывает 5 дней по 40 карточек в день. Введи код внутри Telegram.';
}
dom.starsButtons.forEach(b => b.addEventListener('click', buyUnlimited));
document.getElementById('btn-stars-bot').addEventListener('click', event => {
  if (!tg?.openTelegramLink) return;
  event.preventDefault();
  tg.openTelegramLink(event.currentTarget.href);
});
document.getElementById('btn-cancel-renewal').addEventListener('click', async () => {
  if (!PAYMENTS_ENABLED || !subscriptionStatus?.renewalActive) return;
  const message = 'Отключить автопродление? Уже оплаченные коды и дни останутся доступны.';
  const confirmed = tg?.showConfirm && tg.isVersionAtLeast?.('6.2')
    ? await new Promise(resolve => tg.showConfirm(message, resolve)) : window.confirm(message);
  if (!confirmed) return;
  try {
    ++subscriptionRequest;
    subscriptionStatus = await apiPost('cancelSubscription');
    ++subscriptionRequest;
    afterLimitChange();
    notify('Автопродление отключено.');
  } catch (error) { notify(error.message || 'Не удалось отключить автопродление.'); }
});
document.getElementById('btn-refresh-subscription').addEventListener('click', async () => {
  if (await syncServerUnlimited()) notify('Статус подписки обновлён.');
  else notify('Не удалось обновить статус. Открой приложение в Telegram.');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (state.currentTab === 'mistakes') renderRescueChallenge();
  syncServerUnlimited();
  syncTrialAccess();
});
if (PAYMENTS_ENABLED && tg?.initData) {
  setInterval(() => { if (!document.hidden) syncServerUnlimited(); }, 60000);
}

// --- Облачное сохранение: подтягиваем прогресс при старте ---
async function initCloudAndServer() {
  refreshMonetizationUI();
  claimReferral();
  await Promise.all([syncServerUnlimited(), syncTrialAccess()]);
  refreshMonetizationUI();
}

// ===================== ЧАСТЬ 2: цели, достижения, экзамен, тема, звук =====================
const $ = id => document.getElementById(id);

setGlobalOutfit(state.storage.outfit);
applyTheme(state.storage.theme);
mountMascots();

function onCorrectFx() {
  playSound('correct', state.storage);
  if (state.combo > (state.storage.bestCombo || 0)) {
    state.storage.bestCombo = state.combo;
    saveStatsToStorage();
  }
  if (state.combo > 0 && state.combo % 5 === 0) {
    confetti(0.8);
    showToast(`Комбо x${state.combo}!`, '⚡');
  }
}

function onWrongFx() {
  playSound('wrong', state.storage);
}

// ---------- цель дня и достижения ----------
function evaluateProgress() {
  const s = state.storage;
  const today = getTodayKey();
  let changed = false;

  if (s.dailyDate === today && s.dailyCount >= s.dailyGoal && s.goalDoneDate !== today) {
    s.goalDoneDate = today;
    changed = true;
    showToast(`Цель дня выполнена: ${s.dailyGoal} карточек!`, '🎯');
    playSound('win', s);
    confetti(1.2);
  }

  const fresh = checkAchievements(s);
  if (fresh.length) {
    changed = true;
    fresh.forEach(a => showToast(`${a.title}${a.outfit ? ' • новый наряд!' : ''}`, a.icon));
    playSound('unlock', s);
    confetti(0.7);
  }

  if (changed) persistStats(s);
  if (state.currentTab === 'profile') renderProfileExtras();
}

// ---------- профиль: цель, отсчёт, наряды, достижения ----------
function renderCountdown() {
  const s = state.storage;
  const d = daysUntil(s.examDate);
  const text = $('exam-countdown-text');
  const badge = $('exam-badge');

  let msg;
  if (d === null) msg = 'Укажи дату экзамена';
  else if (d < 0) msg = 'Экзамен уже прошёл — удачи с результатами!';
  else if (d === 0) msg = 'Сегодня экзамен! Ты справишься 💪';
  else msg = `До экзамена: ${d} ${pluralDays(d)}`;

  if (text) text.textContent = msg;
  const input = $('exam-date-input');
  if (input && input.value !== (s.examDate || '')) input.value = s.examDate || '';

  if (badge) {
    if (d !== null && d >= 0) {
      badge.textContent = d === 0 ? '⏳ Сегодня ЕГЭ!' : `⏳ До ЕГЭ: ${d} ${pluralDays(d)}`;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }
}

let weakCacheKey = null;
async function renderWeakTopics() {
  const list = $('weak-list');
  if (!list) return;
  const s = state.storage;
  const key = JSON.stringify(s.cardStats);
  if (weakCacheKey === key) return;
  weakCacheKey = key;

  const agg = new Map();
  for (const subject of Object.keys(s.cardStats || {})) {
    const raw = await loadSubjectDatabase(subject);
    if (!Array.isArray(raw)) continue;
    const meta = getSubjectMeta(subject);
    normalizeCards(raw, subject).forEach(c => {
      const st = s.cardStats[subject]?.[c.id];
      if (!st) return;
      const seen = st[2] ?? (st[0] + st[1]);
      const label = `${meta.shortName}${c.topicLabel ? ' · ' + c.topicLabel : ''}`;
      const a = agg.get(label) || { label, seen: 0, miss: 0 };
      a.seen += seen;
      a.miss += st[1];
      agg.set(label, a);
    });
  }

  if (weakCacheKey !== key) return;
  const rows = [...agg.values()]
    .filter(a => a.seen >= 3)
    .map(a => ({ ...a, acc: Math.max(0, 1 - a.miss / a.seen) }))
    .sort((a, b) => a.acc - b.acc)
    .slice(0, 5);

  if (!rows.length) {
    list.innerHTML = '<div class="empty-state small">Реши ещё несколько карточек — и я покажу, что подтянуть.</div>';
    return;
  }
  list.innerHTML = rows.map(r => {
    const pct = Math.round(r.acc * 100);
    const cls = pct < 50 ? 'bad' : pct < 80 ? 'mid' : 'good';
    return `<div class="weak-row"><div class="weak-label">${escapeHtml(r.label)}</div>` +
           `<div class="weak-bar ${cls}"><i style="width:${pct}%"></i></div><b>${pct}%</b></div>`;
  }).join('');
}

function renderProfileExtras() {
  const s = state.storage;

  // цель дня
  const used = s.dailyDate === getTodayKey() ? s.dailyCount : 0;
  const done = Math.min(used, s.dailyGoal);
  if ($('goal-text')) $('goal-text').textContent = `Сегодня: ${done} / ${s.dailyGoal}`;
  if ($('goal-fill')) $('goal-fill').style.width = `${(done / s.dailyGoal) * 100}%`;
  document.querySelectorAll('.goal-btn').forEach(b =>
    b.classList.toggle('selected', Number(b.dataset.goal) === s.dailyGoal));

  renderCountdown();
  if (dom.profBestCombo) dom.profBestCombo.textContent = `⚡ x${s.bestCombo || 0}`;

  // наряды
  const row = $('outfit-row');
  if (row) {
    row.innerHTML = '';
    const rescueOutfits = Array.from({ length: s.rescueWins }, (_, i) => ({
      id: `rescue-${i + 1}`, icon: i % 2 ? '💜' : '⭐', title: `Ошейник Пушистика №${i + 1}`
    }));
    [...OUTFITS, ...rescueOutfits].forEach(o => {
      const unlocked = isOutfitUnlocked(s, o);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'outfit-btn' + (s.outfit === o.id ? ' selected' : '') + (unlocked ? '' : ' locked');
      b.title = unlocked ? o.title : `${o.title} — открой достижение`;
      b.setAttribute('aria-label', b.title);
      b.textContent = unlocked ? o.icon : '🔒';
      b.addEventListener('click', () => {
        if (!unlocked) {
          const need = ACHIEVEMENTS.find(a => a.id === o.need);
          showToast(`${o.title}: ${need ? need.title.toLowerCase() + ' — ' + need.desc.toLowerCase() : 'пока закрыто'}`, '🔒');
          return;
        }
        s.outfit = o.id;
        setGlobalOutfit(o.id);
        persistStats(s);
        mountMascots();
        renderProfileExtras();
        haptic.selection();
      });
      row.appendChild(b);
    });
  }

  // достижения
  const grid = $('ach-grid');
  if (grid) {
    const got = Object.keys(s.achievements || {}).length;
    if ($('ach-count')) $('ach-count').textContent = `${got} / ${ACHIEVEMENTS.length}`;
    grid.innerHTML = ACHIEVEMENTS.map(a => {
      const ok = !!s.achievements?.[a.id];
      return `<div class="ach ${ok ? 'got' : ''}" title="${escapeHtml(a.desc)}">` +
             `<span class="ach-icon">${ok ? a.icon : '🔒'}</span>` +
             `<span class="ach-title">${escapeHtml(a.title)}</span>` +
             `<span class="ach-desc">${escapeHtml(a.desc)}</span></div>`;
    }).join('');
  }

  if ($('toggle-sound')) $('toggle-sound').checked = s.soundOn !== false;
  if ($('toggle-theme')) $('toggle-theme').checked = s.theme === 'dark';

  renderWeakTopics();
}

document.querySelectorAll('.goal-btn').forEach(b => b.addEventListener('click', () => {
  state.storage.dailyGoal = Number(b.dataset.goal);
  state.storage.goalDoneDate = state.storage.goalDoneDate === getTodayKey() && state.storage.dailyCount >= state.storage.dailyGoal
    ? state.storage.goalDoneDate : null;
  saveStatsToStorage();
  renderProfileExtras();
  haptic.selection();
}));

$('exam-date-input')?.addEventListener('change', (e) => {
  state.storage.examDate = e.target.value || null;
  persistStats(state.storage);
  renderCountdown();
});

$('toggle-sound')?.addEventListener('change', (e) => {
  state.storage.soundOn = e.target.checked;
  persistStats(state.storage);
  playSound('correct', state.storage);
});

$('toggle-theme')?.addEventListener('change', (e) => {
  state.storage.theme = e.target.checked ? 'dark' : 'light';
  applyTheme(state.storage.theme);
  persistStats(state.storage);
});

$('btn-support')?.addEventListener('click', () => {
  const bot = CONFIG.SUPPORT_BOT_USERNAME || CONFIG.BOT_USERNAME;
  if (!bot) return notify('Бот поддержки пока не настроен.');
  const url = `https://t.me/${bot}`;
  if (tg?.openTelegramLink) tg.openTelegramLink(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
});

// ---------- слабые темы: кнопка на экране выбора тем ----------
$('btn-topic-weak')?.addEventListener('click', () => {
  const weak = [];
  topicUI.topics.forEach(t => {
    let seen = 0, miss = 0;
    state.currentSubjectData.filter(c => c.topicKey === t.key).forEach(c => {
      const st = getStat(c);
      if (!st) return;
      seen += st[2] ?? (st[0] + st[1]);
      miss += st[1];
    });
    if (seen >= 2 && miss / seen >= 0.3) weak.push(t.key);
  });
  if (!weak.length) {
    showToast('Пока нет слабых тем — решай больше карточек, и я их найду', '🙂');
    return;
  }
  topicUI.selected = new Set(weak);
  renderTopicChips();
});

// ---------- режим на старте: тренировка / мини-экзамен ----------
let pendingMode = 'train';
document.querySelectorAll('.mode-btn').forEach(b => b.addEventListener('click', () => {
  pendingMode = b.dataset.mode;
  document.querySelectorAll('.mode-btn').forEach(x => x.classList.toggle('active', x === b));
  const hint = $('mode-hint');
  if (hint) {
    hint.textContent = pendingMode === 'exam'
      ? `📝 ${EXAM_SIZE} карточек за ${EXAM_SECONDS / 60} минут, без подсказок. Выбери предмет:`
      : 'Выбери предмет для тренировки:';
  }
  haptic.selection();
}));

const BUBBLE_PHRASES = [
  'Привет! Я Пушистик 👋<br>Поможем сдать ЕГЭ?',
  'Давай разомнёмся? Пять карточек — и ты молодец!',
  'Ошибки — это нормально. Я их запомню 😉',
  'Не дай серии погаснуть 🔥',
  'Хочешь проверить себя? Попробуй мини-экзамен 📝'
];
(function randomBubble() {
  const el = document.querySelector('.speech-bubble');
  if (!el) return;
  const phrases = [...BUBBLE_PHRASES];
  const d = daysUntil(state.storage.examDate);
  if (d !== null && d > 0 && d <= 120) phrases.push(`До экзамена ${d} ${pluralDays(d)} — самое время!`);
  el.innerHTML = phrases[Math.floor(Math.random() * phrases.length)];
})();

// ---------- МИНИ-ЭКЗАМЕН ----------
const EXAM_SIZE = 10;
const EXAM_SECONDS = 300;
let examTimerId = null;
let examLeft = 0;
let examDeadline = 0;

function examAllowed() {
  return hasUnlimitedAccess() || state.storage.examDay !== getTodayKey();
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function updateExamTimerUI() {
  const el = $('exam-timer');
  if (!el) return;
  el.textContent = `⏱ ${formatTime(Math.max(0, examLeft))}`;
  el.classList.toggle('warn', examLeft <= 60);
}

function stopExamTimer() {
  if (examTimerId) clearInterval(examTimerId);
  examTimerId = null;
  $('exam-timer')?.classList.add('hidden');
}

function beginExam(subjectKey) {
  if (!examAllowed()) {
    notify('Мини-экзамен бесплатно доступен раз в день. Приходи завтра или сними лимит в профиле 🙂');
    return;
  }
  sessionVersion++;
  stopExamTimer();

  const cards = [...state.currentSubjectData];
  shuffleArray(cards);

  state.pool = state.currentSubjectData;
  state.cards = cards.slice(0, EXAM_SIZE);
  state.currentIndex = 0;
  state.sessionMode = 'exam';
  state.hasActiveSubject = true;
  state.isAnimating = false;
  state.isExplanationMode = false;
  cancelDrag();
  state.correctCount = 0;
  state.wrongCount = 0;
  state.skippedCount = 0;
  state.combo = 0;
  updateComboUI();

  state.storage.examDay = getTodayKey();
  saveStatsToStorage();

  if (dom.headerSubjectName) dom.headerSubjectName.textContent = `📝 ${getSubjectMeta(subjectKey).shortName}`;
  dom.startScreen.classList.add('hidden');
  dom.topicScreen?.classList.add('hidden');
  dom.finishScreen?.classList.add('hidden');
  hideLimitScreen();

  if (tg?.BackButton) {
    tg.BackButton.show();
    tg.BackButton.onClick(goBackToMenu);
  }

  examLeft = EXAM_SECONDS;
  examDeadline = Date.now() + EXAM_SECONDS * 1000;
  $('exam-timer')?.classList.remove('hidden');
  updateExamTimerUI();
  examTimerId = setInterval(() => {
    examLeft = Math.max(0, Math.ceil((examDeadline - Date.now()) / 1000));
    updateExamTimerUI();
    if (examLeft <= 0) finishExam(true);
  }, 1000);

  renderCurrentCard();
}

function examNext() {
  if (state.sessionMode !== 'exam') return;
  state.currentIndex++;
  renderCurrentCard();
}

function examSkip() {
  if (Date.now() >= examDeadline) { finishExam(true); return; }
  const card = state.cards[state.currentIndex];
  if (!card) return;
  state.skippedCount++;
  recordDailyActivity();
  state.combo = 0;
  updateComboUI();
  recordResult(card, false);
  saveStatsToStorage();
  haptic.impact('light');
  state.isAnimating = true;
  dom.card.style.transition = 'transform 0.25s ease-in, opacity 0.25s ease-in';
  dom.card.style.transform = 'translate3d(0, -40px, 0) scale(0.92)';
  dom.card.style.opacity = '0';
  const version = sessionVersion;
  setTimeout(() => { if (version === sessionVersion) examNext(); }, 250);
}

function finishExam(timeUp = false) {
  if (state.sessionMode !== 'exam') return;
  stopExamTimer();
  examLeft = Math.max(0, Math.ceil((examDeadline - Date.now()) / 1000));
  cancelDrag();
  state.sessionMode = 'exam-done';

  const s = state.storage;
  const total = state.cards.length;
  const correct = state.correctCount;
  const answeredWrong = state.wrongCount;
  const skipped = Math.max(0, total - correct - answeredWrong);
  const pct = total ? Math.round((correct / total) * 100) : 0;
  const spent = Math.min(EXAM_SECONDS, EXAM_SECONDS - Math.max(0, examLeft));

  s.examsDone++;
  s.examBestPct = Math.max(s.examBestPct, pct);
  saveStatsToStorage();

  dom.finishTitle.textContent = timeUp ? 'Время вышло ⏱' : 'Мини-экзамен завершён 📝';
  dom.finishSubtitle.textContent = `Результат: ${correct} из ${total} (${pct}%) • время ${formatTime(spent)}`;
  dom.finalCorrect.textContent = correct;
  dom.finalWrong.textContent = answeredWrong;
  dom.finalSkipped.textContent = skipped;
  setMascot($('mascot-finish'), pct >= 70 ? 'happy' : pct >= 40 ? 'idle' : 'sad');
  dom.btnRestart?.classList.add('hidden');

  state.isAnimating = true;
  resetBadges();
  dom.footerControls.style.visibility = 'hidden';
  dom.finishScreen.classList.remove('hidden');

  if (pct >= 70) { playSound('win', s); confetti(1.3); } else { playSound('wrong', s); }
}

// ---------- офлайн (service worker) ----------
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* офлайн необязателен */ });
}

// первичная отрисовка + проверка достижений за уже сделанный прогресс
renderCountdown();
evaluateProgress();
renderSelectedSubjects();
showLoading();
if (!state.storage.selectedSubjects.length) openSubjectSelection();
initCloudAndServer();
