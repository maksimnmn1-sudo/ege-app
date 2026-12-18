import { api, db, EndpointError } from 'sdk';
import { createSubscriptionService, SubscriptionError } from './subscriptions.js';

export const subscriptionService = createSubscriptionService({ api, db });

export async function endpoint(ctx, action) {
  const userId = ctx.initData?.user?.id;
  if (!Number.isSafeInteger(userId)) throw new EndpointError('Войди через Telegram.');
  try { return await action(userId); }
  catch (error) {
    if (error instanceof SubscriptionError) throw new EndpointError(error.message);
    throw error;
  }
}
