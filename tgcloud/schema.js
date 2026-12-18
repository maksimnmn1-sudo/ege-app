import { table, integer, text, index } from 'sdk/db';

export const starInvoices = table('star_invoices', {
  id: text('id').primaryKey(),
  userId: integer('user_id').notNull(),
  amount: integer('amount').notNull(),
  createdAt: integer('created_at').notNull(),
  offerVersion: text('offer_version'),
  offerAcceptedAt: integer('offer_accepted_at'),
  checkoutId: text('checkout_id'),
  checkoutAt: integer('checkout_at'),
  canceledAt: integer('canceled_at')
}, t => ({ userIdx: index('star_invoices_user_idx').on(t.userId) }));

export const starPayments = table('star_payments', {
  chargeId: text('charge_id').primaryKey(),
  invoiceId: text('invoice_id').notNull(),
  userId: integer('user_id').notNull(),
  amount: integer('amount').notNull(),
  code: text('code').notNull().unique(),
  paidAt: integer('paid_at').notNull(),
  billingUntil: integer('billing_until').notNull(),
  firstPayment: integer('first_payment').notNull().default(0),
  redeemedAt: integer('redeemed_at'),
  refundedAt: integer('refunded_at'),
  notifiedAt: integer('notified_at')
}, t => ({
  userIdx: index('star_payments_user_idx').on(t.userId),
  invoiceIdx: index('star_payments_invoice_idx').on(t.invoiceId)
}));

export const starRefunds = table('star_refunds', {
  chargeId: text('charge_id').primaryKey(),
  userId: integer('user_id').notNull(),
  amount: integer('amount').notNull(),
  refundedAt: integer('refunded_at').notNull()
});
