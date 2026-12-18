export const PRICE_STARS = 185;
export const PERIOD_SECONDS = 30 * 24 * 60 * 60;
export const OFFER_VERSION = '2026-12-18-draft-2';
export const SUPPORT_BOT = 'ege_tinder_support_bot';
const CHECKOUT_WINDOW = 15 * 60;
const INVOICE_LIFETIME = 24 * 60 * 60;

export class SubscriptionError extends Error {}

const payloadFor = id => `monthly:${id}`;
function parsePayload(payload) {
  return /^monthly:([a-f0-9]{32})$/.exec(payload || '')?.[1] ?? null;
}

export function formatCode(code) {
  return code.match(/.{4}/g).join('-');
}

// Every redeemed, non-refunded payment adds one month, starting at redemption.
// Early renewals extend the current end date. A refund removes that period.
export function accessEnd(redeemedTimes) {
  return redeemedTimes.sort((a, b) => a - b)
    .reduce((end, redeemedAt) => Math.max(end, redeemedAt) + PERIOD_SECONDS, 0);
}

export function createSubscriptionService({ db, api, now = () => Math.floor(Date.now() / 1000) }) {
  async function getStatus(userId) {
    const time = now();
    const redeemed = await db.all(`SELECT redeemed_at FROM star_payments
      WHERE user_id = :user AND redeemed_at IS NOT NULL AND refunded_at IS NULL`, { ':user': userId });
    const pending = await db.all(`SELECT code FROM star_payments
      WHERE user_id = :user AND redeemed_at IS NULL AND refunded_at IS NULL ORDER BY paid_at`, { ':user': userId });
    const billing = await db.get(`SELECT MAX(p.billing_until) AS end_date,
      MAX(CASE WHEN i.canceled_at IS NULL THEN p.billing_until ELSE 0 END) AS renewal_date
      FROM star_payments p JOIN star_invoices i ON i.id = p.invoice_id
      WHERE p.user_id = :user`, { ':user': userId });
    const end = accessEnd(redeemed.map(row => row.redeemed_at));
    return {
      unlimited: end > time,
      unlimitedUntil: end * 1000,
      billingActive: (billing?.end_date || 0) > time,
      billingUntil: (billing?.end_date || 0) * 1000,
      renewalActive: (billing?.renewal_date || 0) > time,
      nextChargeAt: (billing?.renewal_date || 0) * 1000,
      pendingCodes: pending.map(row => formatCode(row.code)),
      price: PRICE_STARS
    };
  }

  async function createInvoice(userId, acceptance) {
    if (acceptance?.offerAccepted !== true || acceptance.offerVersion !== OFFER_VERSION) {
      throw new SubscriptionError('Перед оплатой необходимо принять актуальную оферту.');
    }
    const status = await getStatus(userId);
    if (status.billingActive) throw new SubscriptionError('У тебя уже есть оформленная подписка. Проверь полученные коды.');
    const { id } = await db.get('SELECT lower(hex(randomblob(16))) AS id');
    await db.run(`INSERT INTO star_invoices (id, user_id, amount, created_at, offer_version, offer_accepted_at)
      VALUES (:id, :user, :amount, :time, :version, :time)`, {
      ':id': id, ':user': userId, ':amount': PRICE_STARS, ':time': now(), ':version': OFFER_VERSION
    });
    const invoiceUrl = await api.createInvoiceLink({
      title: 'Безлимит ЕГЭ Тиндер',
      description: '30 дней безлимита после ввода кода. Каждые 30 дней автоматически списываются Stars и выдаётся новый код. Продление можно отменить.',
      payload: payloadFor(id),
      currency: 'XTR',
      prices: [{ label: 'Безлимит на 30 дней', amount: PRICE_STARS }],
      subscription_period: PERIOD_SECONDS
    });
    return { invoiceUrl };
  }

  async function approveCheckout(query) {
    const invoiceId = parsePayload(query.invoice_payload);
    const time = now();
    let ok = false;
    if (invoiceId && query.currency === 'XTR') {
      // Conditional update serializes simultaneous checkouts by the same buyer.
      const result = await db.run(`UPDATE star_invoices SET checkout_id = :query, checkout_at = :time
        WHERE id = :id AND user_id = :user AND amount = :amount AND created_at >= :min_created
          AND offer_version = :version AND offer_accepted_at IS NOT NULL
          AND (checkout_id IS NULL OR checkout_id = :query)
          AND NOT EXISTS (SELECT 1 FROM star_payments WHERE user_id = :user
            AND billing_until > :time)
          AND NOT EXISTS (SELECT 1 FROM star_invoices AS other WHERE other.user_id = :user
            AND other.id <> :id AND other.checkout_at > :recent)
        `, {
        ':query': query.id, ':time': time, ':id': invoiceId, ':user': query.from.id,
        ':amount': query.total_amount, ':min_created': time - INVOICE_LIFETIME, ':recent': time - CHECKOUT_WINDOW,
        ':version': OFFER_VERSION
      });
      ok = result.rowsAffected > 0;
    }
    await api.answerPreCheckoutQuery({ pre_checkout_query_id: query.id, ok,
      ...(ok ? {} : { error_message: 'Счёт устарел или подписка уже оформлена. Открой приложение, чтобы проверить статус.' }) });
    return ok;
  }

  async function recordPayment(userId, payment, paidAt = now()) {
    const id = parsePayload(payment.invoice_payload);
    if (!id || payment.currency !== 'XTR' || !payment.is_recurring ||
        !payment.telegram_payment_charge_id || !Number.isInteger(payment.subscription_expiration_date)) {
      throw new SubscriptionError('Получен платёж с неизвестными параметрами.');
    }
    const invoice = await db.get('SELECT * FROM star_invoices WHERE id = :id', { ':id': id });
    if (!invoice || invoice.user_id !== userId || invoice.amount !== payment.total_amount || !invoice.checkout_id) {
      throw new SubscriptionError('Платёж не соответствует зарегистрированному счёту.');
    }
    const charge = payment.telegram_payment_charge_id;

    // charge_id makes recurring deliveries idempotent; the database also makes codes unique.
    let recorded;
    for (let attempt = 0; attempt < 3; attempt++) {
      await db.run(`INSERT OR IGNORE INTO star_payments (charge_id, invoice_id, user_id, amount, code,
        paid_at, billing_until, first_payment, refunded_at)
        VALUES (:charge, :invoice, :user, :amount, upper(hex(randomblob(8))), :paid, :until, :first,
          (SELECT refunded_at FROM star_refunds WHERE charge_id = :charge AND user_id = :user AND amount = :amount))`, {
        ':charge': charge, ':invoice': id, ':user': userId, ':amount': payment.total_amount,
        ':paid': paidAt, ':until': payment.subscription_expiration_date, ':first': payment.is_first_recurring ? 1 : 0
      });
      recorded = await db.get('SELECT * FROM star_payments WHERE charge_id = :charge', { ':charge': charge });
      if (recorded) break;
    }
    if (!recorded || recorded.user_id !== userId || recorded.invoice_id !== id) {
      throw new SubscriptionError('Не удалось надёжно записать платёж.');
    }
    if (!recorded.notified_at && !recorded.redeemed_at && !recorded.refunded_at) {
      try {
        await api.sendMessage({ chat_id: userId,
          text: `✅ Оплата ${recorded.amount} ⭐ получена.\n\nТвой одноразовый код: ${formatCode(recorded.code)}\nВведи его в профиле ЕГЭ Тиндер, чтобы получить 30 дней безлимита. При следующем автоматическом списании придёт новый код.\n\nЕсли не сохранил код, отправь /code.` });
        await db.run('UPDATE star_payments SET notified_at = :time WHERE charge_id = :charge', { ':time': now(), ':charge': charge });
      } catch {
        // Код уже в базе, его также можно получить в Mini App или через /code.
      }
    }
    return recorded;
  }

  async function redeemCode(userId, input) {
    const code = typeof input === 'string' ? input.replace(/[\s-]/g, '').toUpperCase() : '';
    if (!/^[0-9A-F]{16}$/.test(code)) throw new SubscriptionError('Проверь формат кода.');
    const result = await db.run(`UPDATE star_payments SET redeemed_at = :time
      WHERE code = :code AND user_id = :user AND redeemed_at IS NULL AND refunded_at IS NULL`, {
      ':time': now(), ':code': code, ':user': userId
    });
    if (result.rowsAffected !== 1) {
      throw new SubscriptionError('Код недействителен, уже использован или принадлежит другому аккаунту.');
    }
    return getStatus(userId);
  }

  async function refundPayment(userId, payment) {
    if (payment.currency !== 'XTR') return;
    await db.run(`INSERT OR IGNORE INTO star_refunds (charge_id, user_id, amount, refunded_at)
      VALUES (:charge, :user, :amount, :time)`, {
      ':time': now(), ':user': userId, ':charge': payment.telegram_payment_charge_id, ':amount': payment.total_amount
    });
    await db.run(`UPDATE star_payments SET refunded_at = :time WHERE user_id = :user
      AND charge_id = :charge AND amount = :amount AND refunded_at IS NULL`, {
      ':time': now(), ':user': userId, ':charge': payment.telegram_payment_charge_id, ':amount': payment.total_amount
    });
  }

  async function cancelSubscription(userId) {
    const active = await db.all(`SELECT i.id, first.charge_id FROM star_invoices i
      JOIN star_payments first ON first.invoice_id = i.id AND first.first_payment = 1
      WHERE i.user_id = :user AND i.canceled_at IS NULL AND EXISTS (SELECT 1 FROM star_payments p
        WHERE p.invoice_id = i.id AND p.billing_until > :time)`, { ':user': userId, ':time': now() });
    if (!active.length) throw new SubscriptionError('Активное автопродление не найдено.');
    for (const invoice of active) {
      await api.editUserStarSubscription({ user_id: userId, telegram_payment_charge_id: invoice.charge_id, is_canceled: true });
      await db.run('UPDATE star_invoices SET canceled_at = :time WHERE id = :id', { ':time': now(), ':id': invoice.id });
    }
    return getStatus(userId);
  }

  return { getStatus, createInvoice, approveCheckout, recordPayment, redeemCode, refundPayment, cancelSubscription };
}
