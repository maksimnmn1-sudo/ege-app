// Настройки приложения. Заполни перед публикацией в Telegram.
export const CONFIG = {
  // Бот, к которому привязан Mini App (без @). Нужен для реферальной ссылки «Поделиться».
  // Публичная CSV-ссылка Google Таблицы (Файл → Поделиться → Опубликовать в интернете).
  QUESTIONS_CSV_URL: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSFxgktisKhuMNptHvIhjAdVekII7s4O93UUPcShAg9gAJ4ZNMjghp6gUw_0xgByz5zousw9WY0UyII/pub?output=csv',

  BOT_USERNAME: 'unified_state_exam_tinder_bot',
  // Короткое имя Mini App из BotFather (/newapp). Если Mini App главный у бота — оставь пустым.
  MINI_APP_SHORT_NAME: '',

  // Cloudflare Worker проверяет Telegram ID и выдаёт оплаченный доступ.
  API_BASE: 'https://ege-tinder-payments.ege-tinder-tma.workers.dev',
  API_FALLBACK: 'https://ege-tinder-payment-api.pages.dev',
  TRIAL_API_BASE: 'https://ege-tinder-payments.ege-tinder-tma.workers.dev',

  // Включается после развёртывания tgcloud/ на основном боте.
  PAYMENTS_SERVERLESS: false,
  MONTHLY_PRICE_STARS: 1,

  // Отдельный бот поддержки (без @). Если пусто, используется BOT_USERNAME.
  SUPPORT_BOT_USERNAME: 'ege_tinder_support_bot',

  // Сколько карточек в день даёт «Поделиться» / переход по реферальной ссылке
  SHARE_BONUS: 10,

  // Тестовая разблокировка для версии без бэкенда.
  ALLOW_PASSWORD_UNLOCK: false
};

export const PAYMENTS_ENABLED = !!(CONFIG.PAYMENTS_SERVERLESS || CONFIG.API_BASE);
export const PASSWORD_UNLOCK_ENABLED = CONFIG.ALLOW_PASSWORD_UNLOCK && !PAYMENTS_ENABLED;
