import { CONFIG } from './config.js?v=8';

// Файл: data.js — список предметов и загрузка баз
export const SUBJECTS = [
  { key: 'russian', name: 'Русский язык', shortName: 'Русский' },
  { key: 'social', name: 'Обществознание', shortName: 'Общество' },
  { key: 'math_profile', name: 'Математика (Профиль)', shortName: 'Мат. Профиль' },
  { key: 'math_basic', name: 'Математика (База)', shortName: 'Мат. База' },
  { key: 'history', name: 'История', shortName: 'История' },
  { key: 'biology', name: 'Биология', shortName: 'Биология' },
  { key: 'informatics', name: 'Информатика', shortName: 'Информатика' },
  { key: 'english', name: 'Английский язык', shortName: 'Английский' },
  { key: 'physics', name: 'Физика', shortName: 'Физика' }
];

const LOADERS = {
  russian: () => import('./db/data_russian_language.js?v=7'),
  social: () => import('./db/data_social_studies.js?v=7'),
  math_profile: () => import('./db/data_math_profile.js?v=6'),
  math_basic: () => import('./db/data_math_basic.js?v=6'),
  history: () => import('./db/data_history.js?v=6'),
  biology: () => import('./db/data_biology.js?v=6'),
  informatics: () => import('./db/data_informatics.js?v=7'),
  english: () => import('./db/data_english.js?v=6'),
  physics: () => import('./db/data_physics.js?v=1')
};

export function getSubjectMeta(subjectKey) {
  return SUBJECTS.find(s => s.key === subjectKey) || {
    key: subjectKey,
    name: 'Предмет',
    shortName: 'Предмет'
  };
}

async function loadBundledDatabase(subjectKey) {
  const loader = LOADERS[subjectKey];
  if (!loader) return [];
  try {
    const module = await loader();
    // Берём первый экспорт-массив, даже если имя переменной с опечаткой
    return Object.values(module)[0];
  } catch (error) {
    console.error('Критическая ошибка импорта БД:', error);
    // null — значит, файл физически не найден
    return null;
  }
}


// CSV с экранированными кавычками и переносами строк внутри ячеек.
export function parseQuestionsCsv(text, subjectKey) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && !cell) quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (quoted) throw new Error('Незакрытые кавычки в CSV');
  if (cell || row.length) { row.push(cell); rows.push(row); }
  let header = rows.shift() || [];
  if (subjectKey) {
    const labels = {
      'ID задания': 'id', 'Номер задания': 'taskId', 'Тема': 'theme', 'Сложность (1–3)': 'difficulty',
      'Тип задания': 'type', 'Условие задания': 'question', 'Инструкция': 'instruction',
      'Правильное написание': 'fullWord', 'Вариант 1': 'answer1', 'Вариант 2': 'answer2',
      'Вариант 3': 'answer3', 'Вариант 4': 'answer4', 'Номер верного варианта': 'correct',
      'Объяснение': 'explanation', 'Статус': 'status'
    };
    header = header.map(label => labels[label] || label);
    if (!header.includes('status')) throw new Error('Нет столбца статуса');
  }
  const required = ['subject','id','taskId','theme','difficulty','type','question','instruction','fullWord','answer1','answer2','answer3','answer4','correct','explanation'];
  if (required.some(key => !(subjectKey && key === 'subject') && !header.includes(key))) throw new Error('Неверные столбцы таблицы');
  const subjects = Object.fromEntries(SUBJECTS.map(({ key }) => [key, []]));
  const ids = new Set();
  for (const [index, values] of rows.entries()) {
    if (values.every(value => !value.trim())) continue;
    const r = Object.fromEntries(header.map((key, i) => [key, values[i] ?? '']));
    if (subjectKey && r.status.trim() !== 'Готово') continue;
    const subject = subjectKey || r.subject.trim();
    const type = subjectKey ? ({ 'Верно / неверно': 'binary', 'Два варианта': 'choice', 'Несколько вариантов': 'multiple' })[r.type.trim()] : r.type;
    const id = r.id.trim();
    const fail = () => { throw new Error('Ошибка задания в строке ' + (index + 2)); };
    if (!Object.hasOwn(subjects, subject) || !id || ids.has(subject + ':' + id) || !r.question.trim() || !r.explanation.trim()) fail();
    ids.add(subject + ':' + id);
    const correct = Number(r.correct);
    const answers = [r.answer1, r.answer2, r.answer3, r.answer4];
    const card = { id, taskId: r.taskId, theme: r.theme, explanation: r.explanation };
    if (r.instruction) card.instruction = r.instruction;
    if (r.fullWord) card.fullWord = r.fullWord;
    if (r.difficulty) {
      card.difficulty = Number(r.difficulty);
      if (![1, 2, 3].includes(card.difficulty)) fail();
    }
    if (type === 'binary') {
      if (![1, 2].includes(correct)) fail();
      Object.assign(card, { content: r.question, type: 'binary', correctAnswer: correct === 1 ? 'left' : 'right' });
    } else if (type === 'choice') {
      if (![1, 2].includes(correct) || !answers[0].trim() || !answers[1].trim() || answers[0] === answers[1]) fail();
      Object.assign(card, { content: r.question, type: 'choice', options: { left: answers[0], right: answers[1] }, correctAnswer: correct === 1 ? 'left' : 'right' });
    } else if (type === 'multiple') {
      while (answers.length && !answers.at(-1).trim()) answers.pop();
      if (answers.length < 2 || answers.some(a => !a.trim()) || new Set(answers).size !== answers.length || !Number.isInteger(correct) || correct < 1 || correct > answers.length) fail();
      Object.assign(card, { question: r.question, options: answers, correct: correct - 1 });
    } else fail();
    subjects[subject].push(card);
  }
  const requiredSubjects = subjectKey ? [subjectKey] : Object.keys(subjects).filter(key => key !== 'physics');
  if (requiredSubjects.some(key => !subjects[key]?.length)) throw new Error('В таблице отсутствуют предметы');
  return subjects;
}

const SUBJECT_GIDS = {
  russian: '1122265711', social: '1359979237', math_profile: '107691916', math_basic: '1509393588',
  history: '283523127', biology: '1890755123', informatics: '528726282', english: '634718276', physics: '890384553'
};
const subjectCache = new Map();
const REFRESH_INTERVAL = 60_000;

export function isRetiredPair(id) {
  return id !== 'russian_exp26_russian_244' &&
    /^(russian|social|history|biology|english)_exp26_\1_\d+$/.test(id);
}

export function hasDirectAnswers(card) {
  const prompt = card.question ?? card.content;
  const judgment = /^(да|нет|верно|неверно|истина|ложь|правильно|неправильно|true|false)$/iu;
  return card.type !== 'binary' && !/\nПодходит «/u.test(prompt) &&
    Object.values(card.options ?? {}).every(option => !judgment.test(String(option).trim()));
}

async function getOnlineQuestions(subjectKey) {
  if (!CONFIG.QUESTIONS_CSV_URL) return null;
  let cache = subjectCache.get(subjectKey);
  if (!cache) {
    cache = { cards: null, checkedAt: 0, pending: null };
    subjectCache.set(subjectKey, cache);
  }
  if (cache.pending) return cache.pending;
  if (Date.now() - cache.checkedAt < REFRESH_INTERVAL) return cache.cards;
  cache.checkedAt = Date.now();
  cache.pending = (async () => {
    const address = new URL(CONFIG.QUESTIONS_CSV_URL);
    if (address.protocol !== 'https:' || address.hostname !== 'docs.google.com') return null;
    address.searchParams.set('gid', SUBJECT_GIDS[subjectKey]);
    const cacheKey = 'ege-tinder-questions-csv:' + address;
    try {
      const response = await fetch(address, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(6000) });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const csv = await response.text();
      cache.cards = parseQuestionsCsv(csv, subjectKey)[subjectKey];
      try { localStorage.setItem(cacheKey, csv); } catch { /* хранилище недоступно */ }
    } catch (error) {
      console.warn('Лист предмета недоступен:', error.message);
      if (!cache.cards) {
        try { cache.cards = parseQuestionsCsv(localStorage.getItem(cacheKey) || '', subjectKey)[subjectKey]; }
        catch { /* используем встроенную базу */ }
      }
    }
    return cache.cards;
  })();
  try { return await cache.pending; } finally { cache.pending = null; }
}

export async function loadSubjectDatabase(subjectKey) {
  if (!Object.hasOwn(SUBJECT_GIDS, subjectKey)) return [];
  const remote = await getOnlineQuestions(subjectKey);
  if (!remote) return (await loadBundledDatabase(subjectKey))?.filter(hasDirectAnswers) ?? null;
  return structuredClone(remote.filter(card => hasDirectAnswers(card) && !isRetiredPair(subjectKey + '_' + card.id)));
}
