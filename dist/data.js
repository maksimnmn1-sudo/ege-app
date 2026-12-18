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
