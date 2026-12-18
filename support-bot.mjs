import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const privateDir = join(process.env.LOCALAPPDATA || homedir(), 'ege-tinder-support');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

class BotApiError extends Error {
  constructor(code, description, retryAfter = 0) {
    super(description);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

function createApi(token) {
  return async (method, body = {}, timeout = 35_000) => {
    let response;
    try {
      response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeout)
      });
    } catch {
      // Сообщения fetch об ошибках не выводятся: URL содержит токен.
      throw new BotApiError(0, 'Нет соединения с Telegram');
    }
    const data = await response.json().catch(() => null);
    if (!data?.ok) {
      const description = String(data?.description || 'Ошибка Telegram API').replaceAll(token, '[скрыто]');
      throw new BotApiError(data?.error_code || response.status, description, data?.parameters?.retry_after);
    }
    return data.result;
  };
}

function isPermanent(error) {
  return error?.code === 400 || error?.code === 403;
}

// Входящие сообщения обрабатываются только в личных чатах. Сопоставление
// идентификаторов сообщений хранится отдельно от статического веб-приложения.
export function createHandler({ api, state, save, claimCode }) {
  const send = (chatId, text) => api('sendMessage', { chat_id: chatId, text });
  const copy = (chatId, message) => api('copyMessage', {
    chat_id: chatId,
    from_chat_id: message.chat.id,
    message_id: message.message_id
  });

  return async update => {
    const message = update.message;
    if (!message || message.chat.type !== 'private' || message.from?.is_bot) return;
    const chatId = message.chat.id;
    const text = message.text || '';
    const progress = state.pending?.updateId === update.update_id
      ? state.pending : { updateId: update.update_id };
    const checkpoint = async (field, value) => {
      progress[field] = value;
      state.pending = progress;
      await save();
    };

    if (!state.ownerId) {
      if (text.trim() === `/claim ${claimCode}` && message.from?.id === chatId) {
        state.ownerId = chatId;
        await save();
        await send(chatId, 'Аккаунт администратора подтверждён. Отвечай через «Ответить» на сообщения пользователей, чтобы отправить ответ от имени бота.');
      } else if (text.startsWith('/start')) {
        await send(chatId, 'Поддержка готовится к работе. Возвращайся чуть позже.');
      }
      return;
    }

    if (chatId === state.ownerId) {
      if (text.startsWith('/start') || text.startsWith('/help') || text.startsWith('/claim')) {
        await send(chatId, 'Ты администратор поддержки. Нажми «Ответить» на сообщение обращения и напиши ответ: пользователь получит его от бота.');
        return;
      }
      const recipient = state.routes[message.reply_to_message?.message_id];
      if (!recipient) {
        await send(chatId, 'Чтобы ответить пользователю, выбери «Ответить» на сообщение его обращения.');
        return;
      }
      if (!progress.delivery) {
        try {
          // Копируем сообщение без указания аккаунта администратора.
          await copy(recipient, message);
          await checkpoint('delivery', 'sent');
        } catch (error) {
          if (!isPermanent(error)) throw error;
          await checkpoint('delivery', 'failed');
        }
      }
      await send(chatId, progress.delivery === 'sent' ? '✅ Ответ доставлен.'
        : 'Не удалось доставить ответ. Пользователь мог заблокировать бота, либо выбранный тип сообщения не поддерживается.');
      return;
    }

    if (text.startsWith('/start') || text.startsWith('/help')) {
      await send(chatId, 'Привет! Это поддержка ЕГЭ Тиндер 😊 Напиши вопрос или отправь скриншот. Мы ответим тебе в этом чате.');
      return;
    }
    if (text.startsWith('/claim')) return; // код привязки после настройки недействителен

    const name = [message.from?.first_name, message.from?.last_name].filter(Boolean).join(' ');
    const username = message.from?.username ? ` (@${message.from.username})` : '';
    if (!progress.headerId) {
      let header;
      try {
        header = await send(state.ownerId,
          `💬 Новое обращение\nОт: ${name || 'Пользователь'}${username}\nОтветь на это сообщение или на следующее сообщение бота.`);
      } catch (error) {
        if (!isPermanent(error)) throw error;
        await send(chatId, 'Поддержка временно недоступна. Попробуй обратиться позже.');
        return;
      }
      state.routes[header.message_id] = chatId;
      await checkpoint('headerId', header.message_id);
    }
    if (!progress.delivery) {
      try {
        const copied = await copy(state.ownerId, message);
        state.routes[copied.message_id] = chatId;
        await checkpoint('delivery', 'sent');
      } catch (error) {
        if (!isPermanent(error)) throw error;
        await checkpoint('delivery', 'failed');
      }
    }
    await send(chatId, progress.delivery === 'sent' ? '✅ Сообщение передано в поддержку.'
      : 'Поддержка получила уведомление, но полностью передать этот тип сообщения не удалось. Пришли текст или изображение.');
  };
}

async function main() {
  const envFile = join(privateDir, 'bot.env');
  if (!process.env.SUPPORT_BOT_TOKEN) {
    try { process.loadEnvFile(envFile); }
    catch (error) {
      if (error.code !== 'ENOENT') throw new Error('Не удалось прочитать файл bot.env.');
    }
  }
  const token = process.env.SUPPORT_BOT_TOKEN?.trim();
  if (!token || !/^\d+:[A-Za-z0-9_-]+$/.test(token)) {
    console.log(`Укажи SUPPORT_BOT_TOKEN в приватном файле ${envFile}`);
    process.exitCode = 1;
    return;
  }

  const api = createApi(token);
  const me = await api('getMe');
  const webhook = await api('getWebhookInfo');
  if (webhook.url) {
    throw new Error('У этого бота уже настроен webhook. Запуск остановлен, чтобы не прервать существующую работу бота.');
  }

  await mkdir(privateDir, { recursive: true });
  const stateFile = join(privateDir, `state-${me.id}.json`);
  const state = { ownerId: null, offset: 0, routes: {}, pending: null };
  try { Object.assign(state, JSON.parse(await readFile(stateFile, 'utf8'))); }
  catch (error) {
    if (error.code !== 'ENOENT') throw new Error('Не удалось прочитать состояние бота; сохранённые данные оставлены на месте.');
  }
  const save = async () => {
    const temp = `${stateFile}.tmp`;
    await writeFile(temp, JSON.stringify(state), { mode: 0o600 });
    await rename(temp, stateFile);
  };

  const claimCode = randomBytes(8).toString('hex');
  console.log(`Бот поддержки @${me.username} подключён.`);
  if (!state.ownerId) console.log(`Для привязки владельца отправь боту в личном чате: /claim ${claimCode}`);
  else console.log('Владелец уже привязан. Бот ждёт обращения пользователей.');

  const handle = createHandler({ api, state, save, claimCode });
  while (true) {
    try {
      const updates = await api('getUpdates', {
        offset: state.offset,
        timeout: 25,
        allowed_updates: ['message']
      });
      for (const update of updates) {
        try { await handle(update); }
        catch (error) {
          if (!isPermanent(error)) throw error;
          console.warn('Пропущено недоступное сообщение Telegram. Проверь, что владелец не заблокировал бота.');
        }
        state.offset = update.update_id + 1;
        state.pending = null;
        await save();
      }
    } catch (error) {
      if (error?.code === 401 || error?.code === 409) {
        throw new Error('Запуск остановлен: токен недействителен или другой экземпляр бота уже получает сообщения.');
      }
      if (!(error instanceof BotApiError)) throw error;
      console.warn('Временная ошибка Telegram. Повторяем подключение…');
      await delay(Math.max(3000, (error.retryAfter || 0) * 1000));
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error instanceof BotApiError ? 'Telegram API: ' + error.message : error.message);
    process.exitCode = 1;
  });
}
