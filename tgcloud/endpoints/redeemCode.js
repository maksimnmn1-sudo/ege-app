import { endpoint, subscriptionService } from '../lib/service.js';

export default function (input, ctx) {
  return endpoint(ctx, userId => subscriptionService.redeemCode(userId, input?.code));
}
