import Stripe from 'stripe';
import { mergeEntitlementsRow, defaultEntitlements } from './entitlementsRoutes.js';
import { publicEntitlements, updateEntitlementSource } from './entitlementSources.js';
import { resolveStripePriceId, stripePurchaseToEntitlementPatch } from './stripeCatalog.js';
import { resolveAuthUserFromBearer } from './resolveAuthUser.js';
import { buildBillingCatalog } from './billingCatalog.js';
import { isFirstPaidEntitlementTransition } from './referralEntitlements.js';

function getStripe() {
  const key = String(process.env.STRIPE_SECRET_KEY || '').trim();
  if (!key) return null;
  return new Stripe(key, { apiVersion: '2024-11-20.acacia' });
}

async function verifyBillingUser(req) {
  const resolved = await resolveAuthUserFromBearer(req);
  if (resolved.error) return { error: resolved.error };
  return { userId: resolved.userId };
}

function checkoutUrls() {
  const success =
    String(process.env.STRIPE_CHECKOUT_SUCCESS_URL || '').trim() ||
    'https://www.pantsonfire.app/?pofScreen=store&checkout=success';
  const cancel =
    String(process.env.STRIPE_CHECKOUT_CANCEL_URL || '').trim() ||
    'https://www.pantsonfire.app/?pofScreen=store&checkout=cancel';
  return { success, cancel };
}

export function mountStripeBillingRoutes(app, { store, referralHooks } = {}) {
  const entitlementStore = store || new Map();
  const simulate = String(process.env.POF_BILLING_SIMULATE || '').trim() === '1';

  app.get('/api/billing/catalog', async (_req, res) => {
    try {
      const catalog = await buildBillingCatalog();
      res.json(catalog);
    } catch (err) {
      console.error('[billing] catalog failed', err);
      res.status(500).json({ error: 'catalog-failed' });
    }
  });

  app.post('/api/billing/stripe/checkout-session', async (req, res) => {
    const stripe = getStripe();
    if (!stripe) {
      res.status(503).json({ error: 'stripe-not-configured' });
      return;
    }
    const auth = await verifyBillingUser(req);
    if (auth.error) {
      res.status(auth.error === 'missing-token' ? 401 : 503).json({ error: auth.error });
      return;
    }
    const kind = String(req.body?.kind || '').trim();
    const productId = String(req.body?.productId || '').trim();
    const priceId = resolveStripePriceId(kind, productId);
    if (!kind || !productId || !priceId) {
      res.status(400).json({ error: 'invalid-product' });
      return;
    }
    const { success, cancel } = checkoutUrls();
    try {
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        line_items: [{ price: priceId, quantity: 1 }],
        success_url: success,
        cancel_url: cancel,
        client_reference_id: auth.userId,
        metadata: {
          userId: auth.userId,
          kind,
          productId,
        },
        payment_intent_data: {
          metadata: {
            userId: auth.userId,
            kind,
            productId,
          },
        },
      });
      res.json({ url: session.url, sessionId: session.id });
    } catch (err) {
      console.error('[billing] stripe session failed', err);
      res.status(500).json({ error: 'stripe-session-failed' });
    }
  });

  if (simulate) {
    app.post('/api/billing/simulate-purchase', async (req, res) => {
      const kind = String(req.body?.kind || '').trim();
      const productId = String(req.body?.productId || '').trim();
      const userId = String(req.body?.userId || '').trim();
      if (!userId || !kind || !productId) {
        res.status(400).json({ error: 'invalid-body' });
        return;
      }
      const patch = stripePurchaseToEntitlementPatch(kind, productId);
      if (!patch) {
        res.status(400).json({ error: 'invalid-product' });
        return;
      }
      const prev = await Promise.resolve(entitlementStore.get(userId));
      const next = await updateEntitlementSource(entitlementStore, userId, 'stripe', (current) => (
        mergeEntitlementsRow(current || defaultEntitlements(), { ...patch, source: 'stripe' })
      ));
      if (
        referralHooks?.onInviteeFirstPaidPurchase &&
        isFirstPaidEntitlementTransition(prev, next)
      ) {
        await referralHooks.onInviteeFirstPaidPurchase(userId, 'stripe-simulate');
      }
      res.json({
        ok: true,
        entitlements: {
          tierId: next.tierId,
          addonTwistTruth: next.addonTwistTruth,
          unlockedThemePackIds: next.unlockedThemePackIds,
        },
      });
    });

    app.get('/api/billing/dev/entitlements/:userId', async (req, res) => {
      const userId = String(req.params.userId || '').trim();
      if (!userId) {
        res.status(400).json({ error: 'missing-user-id' });
        return;
      }
      const stored = await Promise.resolve(entitlementStore.get(userId));
      res.json(publicEntitlements(stored));
    });
  }
}

export function mountStripeWebhook(app, { store, referralHooks } = {}) {
  const entitlementStore = store || new Map();
  const stripe = getStripe();
  const webhookSecret = String(process.env.STRIPE_WEBHOOK_SECRET || '').trim();

  app.post(
    '/api/billing/stripe/webhook',
    expressRawJson,
    async (req, res) => {
      if (!stripe || !webhookSecret) {
        res.status(503).send('stripe-webhook-not-configured');
        return;
      }
      const sig = req.headers['stripe-signature'];
      let event;
      try {
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
      } catch (err) {
        console.error('[billing] stripe webhook signature failed', err);
        res.status(400).send('invalid-signature');
        return;
      }
      try {
        if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
          await grantPaidCheckoutSession(entitlementStore, event.data.object, referralHooks);
        } else if (event.type === 'checkout.session.async_payment_failed') {
          console.error('[billing] async payment failed', event.data.object?.id || '');
        } else if (event.type === 'charge.refunded' || event.type === 'charge.dispute.created') {
          const charge = await resolveChargeForRevocation(event.data.object, event.type, stripe);
          await revokeStripeCharge(entitlementStore, charge, event.type);
        }
      } catch (err) {
        console.error('[billing] stripe webhook handler failed', err);
        res.status(500).json({ error: 'webhook-handler-failed' });
        return;
      }
      res.json({ received: true });
    },
  );
}

function expressRawJson(req, res, next) {
  const chunks = [];
  req.on('data', (chunk) => chunks.push(chunk));
  req.on('end', () => {
    req.body = Buffer.concat(chunks);
    next();
  });
}

export async function resolveChargeForRevocation(object, eventType, stripe) {
  if (eventType !== 'charge.dispute.created') return object;
  const chargeId = String(object?.charge || '').trim();
  if (!chargeId || typeof stripe?.charges?.retrieve !== 'function') {
    const error = new Error('dispute-charge-unresolved');
    error.code = 'dispute-charge-unresolved';
    throw error;
  }
  const charge = await stripe.charges.retrieve(chargeId);
  if (!charge?.metadata?.userId && charge?.payment_intent && typeof stripe.paymentIntents?.retrieve === 'function') {
    const paymentIntent = await stripe.paymentIntents.retrieve(String(charge.payment_intent));
    charge.metadata = { ...(charge.metadata || {}), ...(paymentIntent?.metadata || {}) };
  }
  return charge;
}

function stripeSourceFromLedger(ledger) {
  let next = { ...defaultEntitlements(), source: 'stripe', stripeLedger: ledger };
  for (const entry of ledger) {
    if (entry.status !== 'active') continue;
    const patch = stripePurchaseToEntitlementPatch(entry.kind, entry.productId);
    if (!patch) continue;
    next = mergeEntitlementsRow(next, { ...patch, source: 'stripe' });
  }
  next.stripeLedger = ledger;
  next.source = 'stripe';
  next.updatedAt = new Date().toISOString();
  return next;
}

export async function grantPaidCheckoutSession(entitlementStore, session, referralHooks) {
  if (String(session?.payment_status || '') !== 'paid') return;
  const userId = String(session.metadata?.userId || session.client_reference_id || '').trim();
  const kind = String(session.metadata?.kind || '').trim();
  const productId = String(session.metadata?.productId || '').trim();
  const sessionId = String(session.id || '').trim();
  if (!userId || !kind || !productId || !sessionId) return;
  const patch = stripePurchaseToEntitlementPatch(kind, productId);
  if (!patch) return;
  const prev = await Promise.resolve(entitlementStore.get(userId));
  let applied = false;
  const next = await updateEntitlementSource(entitlementStore, userId, 'stripe', (current) => {
    const ledger = Array.isArray(current?.stripeLedger) ? current.stripeLedger.map((entry) => ({ ...entry })) : [];
    if (ledger.some((entry) => entry.sessionId === sessionId)) return current;
    applied = true;
    ledger.push({
      sessionId,
      paymentIntentId: String(session.payment_intent || ''),
      kind,
      productId,
      status: 'active',
    });
    return stripeSourceFromLedger(ledger);
  });
  if (!applied) return;
  if (referralHooks?.onInviteeFirstPaidPurchase && isFirstPaidEntitlementTransition(prev, next)) {
    await referralHooks.onInviteeFirstPaidPurchase(userId, 'stripe');
  }
}

export async function revokeStripeCharge(entitlementStore, charge, reason) {
  const userId = String(charge?.metadata?.userId || '').trim();
  const paymentIntentId = String(charge?.payment_intent || '').trim();
  if (!userId || !paymentIntentId) {
    console.error('[billing] refund or dispute missing user id or payment intent', reason);
    return;
  }
  const status = reason === 'charge.dispute.created' ? 'disputed' : 'refunded';
  await updateEntitlementSource(entitlementStore, userId, 'stripe', (current) => {
    const ledger = (Array.isArray(current?.stripeLedger) ? current.stripeLedger : []).map((entry) => ({ ...entry }));
    let changed = false;
    for (const entry of ledger) {
      if (entry.status !== 'active') continue;
      if (entry.paymentIntentId === paymentIntentId) {
        entry.status = status;
        changed = true;
      }
    }
    if (!changed) return current;
    return stripeSourceFromLedger(ledger);
  });
}

