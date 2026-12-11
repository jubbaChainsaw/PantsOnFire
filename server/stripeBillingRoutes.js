import Stripe from 'stripe';
import { mergeEntitlementsRow, defaultEntitlements } from './entitlementsRoutes.js';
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
      const next = mergeEntitlementsRow(
        prev ? mergeEntitlementsRow(defaultEntitlements(), prev) : defaultEntitlements(),
        patch,
      );
      await Promise.resolve(entitlementStore.set(userId, next));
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
      const row = stored
        ? mergeEntitlementsRow(defaultEntitlements(), stored)
        : defaultEntitlements();
      res.json({
        tierId: row.tierId,
        addonTwistTruth: row.addonTwistTruth,
        unlockedThemePackIds: row.unlockedThemePackIds,
      });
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
          await revokeStripeCharge(entitlementStore, event.data.object, event.type);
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

const TIER_RANK = { fibber: 0, local_liar: 1, suspect: 2, host_most: 3 };

function activeLedger(row) {
  return (Array.isArray(row?.stripeLedger) ? row.stripeLedger : []).filter((entry) => entry?.status === 'active');
}

async function grantPaidCheckoutSession(entitlementStore, session, referralHooks) {
  if (String(session?.payment_status || '') !== 'paid') return;
  const userId = String(session.metadata?.userId || session.client_reference_id || '').trim();
  const kind = String(session.metadata?.kind || '').trim();
  const productId = String(session.metadata?.productId || '').trim();
  const sessionId = String(session.id || '').trim();
  if (!userId || !kind || !productId || !sessionId) return;
  const patch = stripePurchaseToEntitlementPatch(kind, productId);
  if (!patch) return;
  const prev = await Promise.resolve(entitlementStore.get(userId));
  const ledger = Array.isArray(prev?.stripeLedger) ? [...prev.stripeLedger] : [];
  if (ledger.some((entry) => entry.sessionId === sessionId && entry.status === 'active')) return;
  ledger.push({
    sessionId,
    paymentIntentId: String(session.payment_intent || ''),
    kind,
    productId,
    status: 'active',
  });
  const next = mergeEntitlementsRow(
    prev ? mergeEntitlementsRow(defaultEntitlements(), prev) : defaultEntitlements(),
    patch,
  );
  next.stripeLedger = ledger;
  await Promise.resolve(entitlementStore.set(userId, next));
  if (referralHooks?.onInviteeFirstPaidPurchase && isFirstPaidEntitlementTransition(prev, next)) {
    await referralHooks.onInviteeFirstPaidPurchase(userId, 'stripe');
  }
}

async function revokeStripeCharge(entitlementStore, charge, reason) {
  const userId = String(charge?.metadata?.userId || '').trim();
  const paymentIntentId = String(charge?.payment_intent || '').trim();
  if (!userId) {
    console.error('[billing] refund or dispute missing user id', reason);
    return;
  }
  const prev = await Promise.resolve(entitlementStore.get(userId));
  if (!prev) return;
  const ledger = (Array.isArray(prev.stripeLedger) ? prev.stripeLedger : []).map((entry) => ({ ...entry }));
  let changed = false;
  for (const entry of ledger) {
    if (entry.status !== 'active') continue;
    if (paymentIntentId && entry.paymentIntentId === paymentIntentId) {
      entry.status = reason === 'charge.dispute.created' ? 'disputed' : 'refunded';
      changed = true;
    }
  }
  if (!changed) return;
  const stillActive = activeLedger({ stripeLedger: ledger });
  const next = { ...prev, stripeLedger: ledger, updatedAt: new Date().toISOString() };
  const refunded = ledger.filter((entry) => entry.status !== 'active');
  for (const entry of refunded) {
    const stillThere = stillActive.some((active) => active.kind === entry.kind && active.productId === entry.productId);
    if (stillThere) continue;
    if (entry.kind === 'addon' && entry.productId === 'twist_truth') next.addonTwistTruth = false;
    if (entry.kind === 'dlc') {
      next.unlockedThemePackIds = (next.unlockedThemePackIds || []).filter((id) => id !== entry.productId);
    }
    if (entry.kind === 'tier' && next.tierId === entry.productId) {
      const remainingTier = stillActive
        .filter((active) => active.kind === 'tier')
        .map((active) => active.productId)
        .sort((a, b) => (TIER_RANK[b] || 0) - (TIER_RANK[a] || 0))[0];
      next.tierId = remainingTier || 'fibber';
    }
  }
  await Promise.resolve(entitlementStore.set(userId, next));
}

