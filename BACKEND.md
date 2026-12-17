# Бэкенд для оплаты Telegram Stars

Приложение (`app.js`) обращается к бэкенду, только если в `config.js` задан `API_BASE`.
Пока он пуст — оплата выключена, безлимит открывается паролем (небезопасно: пароль виден в коде).
Когда `API_BASE` задан, пароль автоматически отключается.

Все запросы — `POST`, JSON, тело всегда содержит `initData` (строка `Telegram.WebApp.initData`).
**Сервер обязан проверить подпись `initData`** (HMAC-SHA256 с ключом от токена бота) и взять `user.id` оттуда,
а не из тела запроса: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app

## Эндпоинты

### `POST /api/create-invoice`
Тело: `{ "initData": "...", "product": "unlimited" }`
Ответ: `{ "invoiceUrl": "https://t.me/$..." }`

Внутри вызвать Bot API `createInvoiceLink`:
```
title: "Безлимит ЕГЭ Тиндер"
description: "Карточки без дневного лимита навсегда"
payload: "unlimited:<user_id>"
provider_token: ""        // для Stars — пустая строка
currency: "XTR"
prices: [{ "label": "Безлимит", "amount": 150 }]
```

### `POST /api/status`
Тело: `{ "initData": "..." }`
Ответ: `{ "unlimited": true | false }`

Читает из своей БД, оплачивал ли `user.id` безлимит.

## Бот (обработка платежа)
1. На `pre_checkout_query` — ответить `answerPreCheckoutQuery(ok=true)` за 10 секунд.
2. На `successful_payment` — записать `user_id` в БД как «unlimited».
3. После этого `/api/status` начнёт отдавать `unlimited: true`, а приложение само включит безлимит
   (`syncServerUnlimited()` вызывается при старте и после статуса `paid`).

## Реферальные бонусы
Ссылка вида `https://t.me/<bot>/<app>?startapp=ref_<user_id>` создаётся в `buildShareLink()`.
Сейчас бонус `+10 карточек` выдаётся на клиенте: отправителю — при нажатии «Поделиться» (раз в день),
приглашённому — при первом открытии по ссылке. Чтобы начислять бонус пригласившему только за реально
пришедшего друга, нужно считать рефералов на сервере по `start_param`.
