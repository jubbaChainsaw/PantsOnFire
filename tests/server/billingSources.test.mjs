import test from 'node:test';
import assert from 'node:assert/strict';
import { mountEntitlementsRoutes } from '../../server/entitlementsRoutes.js';
import { updateEntitlementSource } from '../../server/entitlementSources.js';
import {
  grantPaidCheckoutSession,
  resolveChargeForRevocation,
  revokeStripeCharge,
} from '../../server/stripeBillingRoutes.js';

function createAppStub() {
  const handlers = new Map();
  return {
    handlers,
    post(path, handler) {
      handlers.set(`POST ${path}`, handler);
    },
    get() {},
  };
}

function createResStub() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('revenuecat lookup does not clobber a stripe grant that commits while it is in flight', async () => {
  process.env.REVENUECAT_WEBHOOK_SECRET = 'test-secret';
  let releaseLookup;
  const lookupGate = new Promise((resolve) => {
    releaseLookup = resolve;
  });
  const app = createAppStub();
  const store = new Map();
  mountEntitlementsRoutes(app, {
    store,
    fetchSubscriber: async () => {
      await lookupGate;
      return {
        subscriber: {
          entitlements: {
            suspect: { expires_date: new Date(Date.now() + 60_000).toISOString() },
          },
        },
      };
    },
  });
  const webhook = app.handlers.get('POST /api/billing/revenuecat');
  const res = createResStub();
  const pending = webhook(
    {
      headers: { authorization: 'Bearer test-secret' },
      body: { event: { type: 'RENEWAL', app_user_id: 'user-1' } },
    },
    res,
  );
  await updateEntitlementSource(store, 'user-1', 'stripe', () => ({
    tierId: 'host_most',
    addonTwistTruth: false,
    unlockedThemePackIds: ['pack-a'],
    source: 'stripe',
    stripeLedger: [{
      sessionId: 'cs_1',
      paymentIntentId: 'pi_1',
      kind: 'dlc',
      productId: 'pack-a',
      status: 'active',
    }],
  }));
  releaseLookup();
  await pending;
  const row = store.get('user-1');
  assert.equal(res.statusCode, 200);
  assert.equal(row.tierId, 'host_most');
  assert.ok(row.unlockedThemePackIds.includes('pack-a'));
  assert.equal(row.sources.revenuecat.tierId, 'suspect');
  assert.equal(row.stripeLedger[0].status, 'active');
  delete process.env.REVENUECAT_WEBHOOK_SECRET;
});

test('a refunded checkout session is not granted again when the completion event is replayed', async () => {
  const store = new Map();
  const session = {
    id: 'cs_replay',
    payment_status: 'paid',
    payment_intent: 'pi_replay',
    metadata: { userId: 'user-2', kind: 'dlc', productId: 'pack-a' },
  };
  await grantPaidCheckoutSession(store, session);
  assert.equal(store.get('user-2').unlockedThemePackIds.includes('pack-a'), true);
  await revokeStripeCharge(store, {
    metadata: { userId: 'user-2' },
    payment_intent: 'pi_replay',
  }, 'charge.refunded');
  assert.equal(store.get('user-2').stripeLedger[0].status, 'refunded');
  assert.equal(store.get('user-2').unlockedThemePackIds.includes('pack-a'), false);
  await grantPaidCheckoutSession(store, session);
  assert.equal(store.get('user-2').stripeLedger[0].status, 'refunded');
  assert.equal(store.get('user-2').unlockedThemePackIds.includes('pack-a'), false);
});

test('a dispute object is resolved through the charge before the ledger is updated', async () => {
  const store = new Map();
  await grantPaidCheckoutSession(store, {
    id: 'cs_dispute',
    payment_status: 'paid',
    payment_intent: 'pi_dispute',
    metadata: { userId: 'user-3', kind: 'dlc', productId: 'pack-b' },
  });
  const stripe = {
    charges: {
      async retrieve() {
        return { id: 'ch_1', payment_intent: 'pi_dispute', metadata: {} };
      },
    },
    paymentIntents: {
      async retrieve() {
        return { id: 'pi_dispute', metadata: { userId: 'user-3' } };
      },
    },
  };
  const charge = await resolveChargeForRevocation(
    { id: 'dp_1', charge: 'ch_1' },
    'charge.dispute.created',
    stripe,
  );
  await revokeStripeCharge(store, charge, 'charge.dispute.created');
  assert.equal(store.get('user-3').stripeLedger[0].status, 'disputed');
  assert.equal(store.get('user-3').unlockedThemePackIds.includes('pack-b'), false);
});

test('malformed entitlement expiry dates do not grant access', async () => {
  const { mapRevenueCatEntitlements, collectActiveEntitlementIds } = await import('../../server/entitlementsRoutes.js');
  const ids = collectActiveEntitlementIds({
    entitlements: {
      host_most: { expires_date: 'not-a-date' },
      suspect: { expires_date: new Date(Date.now() - 1000).toISOString(), grace_period_expires_date: new Date(Date.now() + 60_000).toISOString() },
    },
  });
  const mapped = mapRevenueCatEntitlements(ids);
  assert.equal(ids.includes('host_most'), false);
  assert.equal(ids.includes('suspect'), true);
  assert.equal(mapped.tierId, 'suspect');
});
