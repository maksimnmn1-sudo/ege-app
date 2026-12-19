import { CONFIG } from './config.js?v=5';

// Файл: data.js — список предметов и загрузка баз
export const SUBJECTS = [
  { key: 'russian', name: 'Русский язык', shortName: 'Русский' },
  { key: 'social', name: 'Обществознание', shortName: 'Общество' },
  { key: 'math_profile', name: 'Математика (Профиль)', shortName: 'Мат. Профиль' },
  { key: 'math_basic', name: 'Математика (База)', shortName: 'Мат. База' },
  { key: 'history', name: 'История', shortName: 'История' },
  { key: 'biology', name: 'Биология', shortName: 'Биология' },
  { key: 'informatics', name: 'Информатика', shortName: 'Информатика' },
  { key: 'english', name: 'Английский язык', shortName: 'Английский' }
];

const LOADERS = {
  russian: () => import('./db/data_russian_language.js?v=5'),
  social: () => import('./db/data_social_studies.js?v=5'),
  math_profile: () => import('./db/data_math_profile.js?v=4'),
  math_basic: () => import('./db/data_math_basic.js?v=4'),
  history: () => import('./db/data_history.js?v=4'),
  biology: () => import('./db/data_biology.js?v=4'),
  informatics: () => import('./db/data_informatics.js?v=4'),
  english: () => import('./db/data_english.js?v=4')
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
export function parseQuestionsCsv(text) {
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
  const header = rows.shift() || [];
  const required = ['subject','id','taskId','theme','difficulty','type','question','instruction','fullWord','answer1','answer2','answer3','answer4','correct','explanation'];
  if (required.some(key => !header.includes(key))) throw new Error('Неверные столбцы таблицы');
  const subjects = Object.fromEntries(SUBJECTS.map(({ key }) => [key, []]));
  const ids = new Set();
  for (const [index, values] of rows.entries()) {
    if (values.every(value => !value.trim())) continue;
    const r = Object.fromEntries(header.map((key, i) => [key, values[i] ?? '']));
    const subject = r.subject.trim();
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
    if (r.type === 'binary') {
      if (![1, 2].includes(correct)) fail();
      Object.assign(card, { content: r.question, type: 'binary', correctAnswer: correct === 1 ? 'left' : 'right' });
    } else if (r.type === 'choice') {
      if (![1, 2].includes(correct) || !answers[0].trim() || !answers[1].trim() || answers[0] === answers[1]) fail();
      Object.assign(card, { content: r.question, type: 'choice', options: { left: answers[0], right: answers[1] }, correctAnswer: correct === 1 ? 'left' : 'right' });
    } else if (r.type === 'multiple') {
      while (answers.length && !answers.at(-1).trim()) answers.pop();
      if (answers.length < 2 || answers.some(a => !a.trim()) || new Set(answers).size !== answers.length || !Number.isInteger(correct) || correct < 1 || correct > answers.length) fail();
      Object.assign(card, { question: r.question, options: answers, correct: correct - 1 });
    } else fail();
    subjects[subject].push(card);
  }
  if (Object.values(subjects).some(cards => !cards.length)) throw new Error('В таблице отсутствуют предметы');
  return subjects;
}

let onlineQuestions = null;
let lastCheck = 0;
let pendingRefresh = null;
const REFRESH_INTERVAL = 60_000;

async function getOnlineQuestions() {
  const url = CONFIG.QUESTIONS_CSV_URL;
  if (!url) return null;
  if (pendingRefresh) return pendingRefresh;
  if (Date.now() - lastCheck < REFRESH_INTERVAL) return onlineQuestions;
  lastCheck = Date.now();
  pendingRefresh = (async () => {
    const cacheKey = 'ege-tinder-questions-csv:' + url;
    try {
      const address = new URL(url);
      if (address.protocol !== 'https:' || address.hostname !== 'docs.google.com') throw new Error('Неверный адрес Google Таблицы');
      const response = await fetch(address, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const csv = await response.text();
      onlineQuestions = parseQuestionsCsv(csv);
      try { localStorage.setItem(cacheKey, csv); } catch { /* хранилище недоступно */ }
    } catch (error) {
      console.warn('Google Таблица недоступна, используем сохранённые задания:', error.message);
      if (!onlineQuestions) {
        try { onlineQuestions = parseQuestionsCsv(localStorage.getItem(cacheKey) || ''); } catch { /* используем встроенную базу */ }
      }
    }
    return onlineQuestions;
  })();
  try { return await pendingRefresh; } finally { pendingRefresh = null; }
}

export async function loadSubjectDatabase(subjectKey) {
  if (!SUBJECTS.some(subject => subject.key === subjectKey)) return [];
  const remote = await getOnlineQuestions();
  return remote ? structuredClone(remote[subjectKey]) : loadBundledDatabase(subjectKey);
}
