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
  russian: () => import('./db/data_russian_language.js'),
  social: () => import('./db/data_social_studies.js'),
  math_profile: () => import('./db/data_math_profile.js'),
  math_basic: () => import('./db/data_math_basic.js'),
  history: () => import('./db/data_history.js'),
  biology: () => import('./db/data_biology.js'),
  informatics: () => import('./db/data_informatics.js'),
  english: () => import('./db/data_english.js')
};

export function getSubjectMeta(subjectKey) {
  return SUBJECTS.find(s => s.key === subjectKey) || {
    key: subjectKey,
    name: 'Предмет',
    shortName: 'Предмет'
  };
}

export async function loadSubjectDatabase(subjectKey) {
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
