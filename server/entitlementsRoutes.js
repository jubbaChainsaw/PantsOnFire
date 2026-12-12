import { timingSafeEqual } from 'node:crypto';
import { resolveInternalThemePackIdFromStoreKey } from '../src/billing/googlePlayProductCatalog.js';
import { resolveAuthUserFromBearer } from './resolveAuthUser.js';
import { isFirstPaidEntitlementTransition } from './referralEntitlements.js';
import { publicEntitlements, updateEntitlementSource } from './entitlementSources.js';

const TIER_FIBBER = 'fibber';
const TIER_LOCAL_LIAR = 'local_liar';
const TIER_SUSPECT = 'suspect';
const TIER_HOST_MOST = 'host_most';

const TIER_RANK = {
  [TIER_FIBBER]: 0,
  [TIER_LOCAL_LIAR]: 1,
  [TIER_SUSPECT]: 2,
  [TIER_HOST_MOST]: 3,
};

function normalizePackIds(ids) {
  const out = [];
  const seen = new Set();
  for (const raw of Array.isArray(ids) ? ids : []) {
    const id = String(raw || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function pickHigherTier(a, b) {
  const ra = TIER_RANK[a] ?? 0;
  const rb = TIER_RANK[b] ?? 0;
  return rb > ra ? b : a;
}

export function defaultEntitlements() {
  return {
    tierId: TIER_FIBBER,
    addonTwistTruth: false,
    unlockedThemePackIds: [],
    updatedAt: null,
    source: 'default',
  };
}

export function mergeEntitlementsRow(prev, next) {
  const base = { ...defaultEntitlements(), ...prev };
  return {
    tierId: pickHigherTier(String(base.tierId || TIER_FIBBER), String(next.tierId || TIER_FIBBER)),
    addonTwistTruth: Boolean(base.addonTwistTruth || next.addonTwistTruth),
    unlockedThemePackIds: normalizePackIds([
      ...(base.unlockedThemePackIds || []),
      ...(next.unlockedThemePackIds || []),
    ]),
    updatedAt: new Date().toISOString(),
    source: next.source || base.source || 'merged',
  };
}

/**
 * Map active RevenueCat entitlement identifiers to our row shape.
 * Configure entitlement identifiers in RevenueCat to match these keys, or set
 * REVENUECAT_ENTITLEMENT_TIER_JSON e.g. {"premium_host":"host_most"}.
 */
export function mapRevenueCatEntitlements(activeEntitlementIds) {
  const ids = new Set(
    (Array.isArray(activeEntitlementIds) ? activeEntitlementIds : [])
      .map((id) => String(id || '').trim())
      .filter(Boolean),
  );
  let tierId = TIER_FIBBER;
  let addonTwistTruth = false;
  const unlockedThemePackIds = [];

  let customMap = {};
  const raw = String(process.env.REVENUECAT_ENTITLEMENT_TIER_JSON || '').trim();
  if (raw) {
    try {
      customMap = JSON.parse(raw);
    } catch {
      customMap = {};
    }
  }

  for (const id of ids) {
    if (customMap[id]) {
      const mapped = String(customMap[id] || '').trim();
      if (mapped && TIER_RANK[mapped] != null) {
        tierId = pickHigherTier(tierId, mapped);
      }
      continue;
    }
    if (id === 'host_most' || id === 'host_with_most' || id === 'tier_host_most') {
      tierId = pickHigherTier(tierId, TIER_HOST_MOST);
    } else if (id === 'suspect' || id === 'tier_suspect') {
      tierId = pickHigherTier(tierId, TIER_SUSPECT);
    } else if (id === 'local_liar' || id === 'tier_local_liar') {
      tierId = pickHigherTier(tierId, TIER_LOCAL_LIAR);
    } else if (id === 'twist_truth' || id === 'twist_the_truth') {
      addonTwistTruth = true;
    } else if (id.startsWith('dlc_pack_')) {
      unlockedThemePackIds.push(
        resolveInternalThemePackIdFromStoreKey(id),
      );
    }
  }

  return {
    tierId,
    addonTwistTruth,
    unlockedThemePackIds: normalizePackIds(unlockedThemePackIds),
    source: 'revenuecat',
  };
}

export function collectActiveEntitlementIds(subscriber) {
  const ents = subscriber?.entitlements || {};
  const ids = [];
  const now = Date.now();
  for (const [key, value] of Object.entries(ents)) {
    if (!value || typeof value !== 'object') continue;
    const expires = value.expires_date;
    const grace = value.grace_period_expires_date;
    if (!expires && !grace) {
      ids.push(key);
      continue;
    }
    const expiryMs = expires ? Date.parse(String(expires)) : NaN;
    const graceMs = grace ? Date.parse(String(grace)) : NaN;
    if (expires && !Number.isFinite(expiryMs)) continue;
    const until = Math.max(
      Number.isFinite(expiryMs) ? expiryMs : 0,
      Number.isFinite(graceMs) ? graceMs : 0,
    );
    if (until > now) ids.push(key);
  }
  return ids;
}

function extractSubscriberFromBody(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.subscriber) return body.subscriber;
  if (body.event?.subscriber) return body.event.subscriber;
  return null;
}

function extractAppUserId(body) {
  if (!body || typeof body !== 'object') return '';
  return String(
    body.app_user_id ||
      body.event?.app_user_id ||
      body.original_app_user_id ||
      body.event?.original_app_user_id ||
      '',
  ).trim();
}

function timingSafeStringEqual(a, b) {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

async function fetchRevenueCatSubscriber(appUserId) {
  const apiKey = String(process.env.REVENUECAT_REST_API_KEY || process.env.REVENUECAT_SECRET_API_KEY || '').trim();
  if (!apiKey) return { error: 'revenuecat-api-not-configured' };
  const response = await fetch(
    `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(appUserId)}`,
    { headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' } },
  );
  if (!response.ok) return { error: 'revenuecat-lookup-failed', status: response.status };
  const body = await response.json();
  return { subscriber: body?.subscriber || null };
}

export function mountEntitlementsRoutes(app, { store, referralHooks, fetchSubscriber } = {}) {
  // The store may be a Map (dev) or an async get/set adapter (e.g. Redis).
  const entitlementStore = store || new Map();
  const webhookSecret = String(process.env.REVENUECAT_WEBHOOK_SECRET || '').trim();

  app.get('/api/me/entitlements', async (req, res) => {
    const resolved = await resolveAuthUserFromBearer(req);
    if (resolved.error) {
      const status =
        resolved.error === 'missing-token'
          ? 401
          : resolved.error === 'server-auth-not-configured'
            ? 503
            : 401;
      res.status(status).json({ error: resolved.error });
      return;
    }
    const userId = resolved.userId;
    const stored = await Promise.resolve(entitlementStore.get(userId));
    res.json(publicEntitlements(stored));
  });

  app.post('/api/billing/revenuecat', async (req, res) => {
    if (!webhookSecret) {
      res.status(503).json({ error: 'webhook-not-configured' });
      return;
    }
    const auth = String(req.headers.authorization || '').trim();
    if (!timingSafeStringEqual(auth, `Bearer ${webhookSecret}`)) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    const body = req.body;
    const appUserId = extractAppUserId(body);
    if (!appUserId) {
      res.status(400).json({ error: 'missing-app-user-id' });
      return;
    }
    let subscriber = null;
    if (typeof fetchSubscriber === 'function') {
      const lookedUp = await fetchSubscriber(appUserId, body);
      if (lookedUp?.error) {
        res.status(503).json({ error: lookedUp.error });
        return;
      }
      subscriber = lookedUp?.subscriber || lookedUp || null;
    } else if (String(process.env.REVENUECAT_REST_API_KEY || process.env.REVENUECAT_SECRET_API_KEY || '').trim()) {
      const lookedUp = await fetchRevenueCatSubscriber(appUserId);
      if (lookedUp.error) {
        res.status(503).json({ error: lookedUp.error });
        return;
      }
      subscriber = lookedUp.subscriber;
    } else {
      subscriber = extractSubscriberFromBody(body);
      if (!subscriber) {
        res.status(503).json({ error: 'revenuecat-api-not-configured' });
        return;
      }
    }
    const mapped = mapRevenueCatEntitlements(collectActiveEntitlementIds(subscriber));
    const prev = await Promise.resolve(entitlementStore.get(appUserId));
    const nextRow = await updateEntitlementSource(entitlementStore, appUserId, 'revenuecat', () => ({
      ...mapped,
      entitlementIds: collectActiveEntitlementIds(subscriber),
      updatedAt: new Date().toISOString(),
      source: 'revenuecat',
    }));
    if (
      referralHooks?.onInviteeFirstPaidPurchase &&
      isFirstPaidEntitlementTransition(prev, nextRow)
    ) {
      await referralHooks.onInviteeFirstPaidPurchase(appUserId, 'revenuecat');
    }
    res.json({ ok: true, userId: appUserId });
  });

  return { entitlementStore };
}
