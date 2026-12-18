import { api } from 'sdk';
import { subscriptionService } from '../lib/service.js';

export default async function (query) {
  try { await subscriptionService.approveCheckout(query); }
  catch {
    await api.answerPreCheckoutQuery({ pre_checkout_query_id: query.id, ok: false,
      error_message: 'Не удалось проверить счёт. Попробуй ещё раз позже.' });
  }
}
