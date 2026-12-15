import { defaultEntitlements, mergeEntitlementsRow } from './entitlementsRoutes.js';

const SOURCE_NAMES = ['revenuecat', 'stripe'];

function emptySource(source) {
  return {
    tierId: 'fibber',
    addonTwistTruth: false,
    unlockedThemePackIds: [],
    updatedAt: null,
    source,
    stripeLedger: source === 'stripe' ? [] : undefined,
    entitlementIds: source === 'revenuecat' ? [] : undefined,
  };
}

export function normalizeEntitlementSources(row) {
  const sources = {
    revenuecat: emptySource('revenuecat'),
    stripe: emptySource('stripe'),
  };
  const stored = row?.sources;
  if (stored && typeof stored === 'object') {
    for (const name of SOURCE_NAMES) {
      if (stored[name] && typeof stored[name] === 'object') {
        sources[name] = {
          ...emptySource(name),
          ...stored[name],
          source: name,
          unlockedThemePackIds: Array.isArray(stored[name].unlockedThemePackIds)
            ? stored[name].unlockedThemePackIds
            : [],
          stripeLedger: name === 'stripe' && Array.isArray(stored[name].stripeLedger)
            ? stored[name].stripeLedger
            : sources[name].stripeLedger,
        };
      }
    }
    if (stored.revenuecat || stored.stripe) return sources;
  }
  if (!row) return sources;
  const hinted = row.source === 'stripe' ? 'stripe' : 'revenuecat';
  sources[hinted] = {
    ...emptySource(hinted),
    tierId: row.tierId || 'fibber',
    addonTwistTruth: Boolean(row.addonTwistTruth),
    unlockedThemePackIds: Array.isArray(row.unlockedThemePackIds) ? row.unlockedThemePackIds : [],
    updatedAt: row.updatedAt || null,
    stripeLedger: Array.isArray(row.stripeLedger) ? row.stripeLedger : sources[hinted].stripeLedger,
    entitlementIds: Array.isArray(row.entitlementIds) ? row.entitlementIds : sources[hinted].entitlementIds,
  };
  return sources;
}

export function composeEntitlements(sources) {
  const normalized = normalizeEntitlementSources({ sources });
  const merged = mergeEntitlementsRow(
    {
      ...defaultEntitlements(),
      ...normalized.revenuecat,
    },
    {
      ...defaultEntitlements(),
      ...normalized.stripe,
    },
  );
  merged.sources = normalized;
  merged.stripeLedger = Array.isArray(normalized.stripe.stripeLedger)
    ? normalized.stripe.stripeLedger
    : [];
  merged.entitlementIds = Array.isArray(normalized.revenuecat.entitlementIds)
    ? normalized.revenuecat.entitlementIds
    : [];
  return merged;
}

const userTails = new Map();

async function withUserLock(userId, fn) {
  const key = String(userId || '').trim();
  const prev = userTails.get(key) || Promise.resolve();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const tail = prev.then(() => gate, () => gate);
  userTails.set(key, tail);
  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (userTails.get(key) === tail) userTails.delete(key);
  }
}

/**
 * Replace one billing source and recompose. The read of the other source
 * happens inside the lock, after any in-flight purchase has committed.
 */
export async function updateEntitlementSource(store, userId, source, mutate) {
  const id = String(userId || '').trim();
  if (!id) return null;
  if (typeof store?.updateSource === 'function') {
    return store.updateSource(id, source, mutate);
  }
  return withUserLock(id, async () => {
    const prev = await Promise.resolve(store.get(id));
    const sources = normalizeEntitlementSources(prev);
    const nextSource = mutate(sources[source] || emptySource(source));
    sources[source] = nextSource || sources[source];
    const composed = composeEntitlements(sources);
    await Promise.resolve(store.set(id, composed));
    return composed;
  });
}

export function publicEntitlements(row) {
  const composed = row?.sources ? composeEntitlements(row.sources) : composeEntitlements(normalizeEntitlementSources(row));
  return {
    tierId: composed.tierId,
    addonTwistTruth: composed.addonTwistTruth,
    unlockedThemePackIds: composed.unlockedThemePackIds,
  };
}
