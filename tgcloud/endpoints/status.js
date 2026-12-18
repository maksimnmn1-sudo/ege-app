import { endpoint, subscriptionService } from '../lib/service.js';

export default function (_, ctx) {
  return endpoint(ctx, userId => subscriptionService.getStatus(userId));
}
