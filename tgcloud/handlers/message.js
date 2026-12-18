import { api } from 'sdk';
import { subscriptionService } from '../lib/service.js';
import { SUPPORT_BOT } from '../lib/subscriptions.js';

export default async function (message) {
  const userId = message.chat?.type === 'private' ? message.chat.id : message.from?.id;
  if (!Number.isSafeInteger(userId)) return;

  if (message.successful_payment) {
    await subscriptionService.recordPayment(userId, message.successful_payment, message.date);
    return;
  }
  if (message.refunded_payment) {
    await subscriptionService.refundPayment(userId, message.refunded_payment);
    return;
  }
  if (message.chat.type !== 'private') return;

  const command = message.text?.split(/\s/)[0]?.split('@')[0];
  if (command === '/code') {
    const status = await subscriptionService.getStatus(userId);
    const text = status.pendingCodes.length ? `Твои неиспользованные коды:\n${status.pendingCodes.join('\n')}\n\nВведи код в профиле приложения.`
      : 'Неиспользованных кодов пока нет. Если оплата прошла, но код не появился, напиши в поддержку.';
    await api.sendMessage({ chat_id: userId, text });
  } else if (command === '/paysupport' || command === '/help') {
    await api.sendMessage({ chat_id: userId, text: `По вопросам платежей, кодов и возвратов напиши в поддержку: https://t.me/${SUPPORT_BOT}` });
  } else if (command === '/start') {
    await api.sendMessage({ chat_id: userId, text: 'Привет! Открой ЕГЭ Тиндер, чтобы тренироваться. Оплата и активация кода доступны в профиле. Команда /code покажет неиспользованные коды, /paysupport — помощь с оплатой.' });
  }
}
