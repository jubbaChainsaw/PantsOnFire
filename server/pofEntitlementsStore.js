import { composeEntitlements, normalizeEntitlementSources } from './entitlementSources.js';

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS pof_entitlements (
  user_id TEXT PRIMARY KEY,
  tier_id TEXT NOT NULL DEFAULT 'fibber',
  addon_twist_truth BOOLEAN NOT NULL DEFAULT false,
  unlocked_theme_pack_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source TEXT NOT NULL DEFAULT 'default'
);
ALTER TABLE pof_entitlements ADD COLUMN IF NOT EXISTS sources JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE pof_entitlements ADD COLUMN IF NOT EXISTS stripe_ledger JSONB NOT NULL DEFAULT '[]'::jsonb;
`;

function parseJson(value, fallback) {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function rowFromDb(record) {
  if (!record) return undefined;
  const rawPacks = record.unlocked_theme_pack_ids;
  const packs = Array.isArray(rawPacks)
    ? rawPacks
    : typeof rawPacks === 'string'
      ? JSON.parse(rawPacks)
      : [];
  const sources = parseJson(record.sources, null);
  const stripeLedger = parseJson(record.stripe_ledger, []);
  if (sources && (sources.revenuecat || sources.stripe)) {
    if (sources.stripe && !Array.isArray(sources.stripe.stripeLedger)) {
      sources.stripe.stripeLedger = Array.isArray(stripeLedger) ? stripeLedger : [];
    }
    return composeEntitlements(sources);
  }
  return {
    tierId: String(record.tier_id || 'fibber'),
    addonTwistTruth: Boolean(record.addon_twist_truth),
    unlockedThemePackIds: packs,
    updatedAt: record.updated_at ? new Date(record.updated_at).toISOString() : null,
    source: String(record.source || 'default'),
    stripeLedger: Array.isArray(stripeLedger) ? stripeLedger : [],
  };
}

function rowToDb(row) {
  const sources = normalizeEntitlementSources(row);
  const merged = composeEntitlements(sources);
  return {
    tier_id: merged.tierId,
    addon_twist_truth: merged.addonTwistTruth,
    unlocked_theme_pack_ids: JSON.stringify(merged.unlockedThemePackIds || []),
    updated_at: merged.updatedAt || new Date().toISOString(),
    source: merged.source || 'merged',
    sources: JSON.stringify(merged.sources || sources),
    stripe_ledger: JSON.stringify(merged.stripeLedger || []),
  };
}

export async function ensurePoFEntitlementsSchema(pool) {
  if (!pool) return;
  const statements = SCHEMA_SQL.split(';').map((statement) => statement.trim()).filter(Boolean);
  for (const statement of statements) {
    await pool.query(statement);
  }
}

/**
 * Postgres-backed entitlements when DATABASE_URL is set.
 * @param {import('pg').Pool} pool
 */
export function createPostgresEntitlementsStore(pool) {
  return {
    async get(userId) {
      const id = String(userId || '').trim();
      if (!id) return undefined;
      const res = await pool.query(
        `SELECT tier_id, addon_twist_truth, unlocked_theme_pack_ids, updated_at, source, sources, stripe_ledger
         FROM pof_entitlements WHERE user_id = $1`,
        [id],
      );
      return rowFromDb(res.rows[0]);
    },
    async set(userId, row) {
      const id = String(userId || '').trim();
      if (!id) return;
      const db = rowToDb(row);
      await pool.query(
        `INSERT INTO pof_entitlements (user_id, tier_id, addon_twist_truth, unlocked_theme_pack_ids, updated_at, source, sources, stripe_ledger)
         VALUES ($1, $2, $3, $4::jsonb, $5::timestamptz, $6, $7::jsonb, $8::jsonb)
         ON CONFLICT (user_id) DO UPDATE SET
           tier_id = EXCLUDED.tier_id,
           addon_twist_truth = EXCLUDED.addon_twist_truth,
           unlocked_theme_pack_ids = EXCLUDED.unlocked_theme_pack_ids,
           updated_at = EXCLUDED.updated_at,
           source = EXCLUDED.source,
           sources = EXCLUDED.sources,
           stripe_ledger = EXCLUDED.stripe_ledger`,
        [
          id,
          db.tier_id,
          db.addon_twist_truth,
          db.unlocked_theme_pack_ids,
          db.updated_at,
          db.source,
          db.sources,
          db.stripe_ledger,
        ],
      );
    },
    async updateSource(userId, source, mutate) {
      const id = String(userId || '').trim();
      if (!id) return null;
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const existing = await client.query(
          `SELECT tier_id, addon_twist_truth, unlocked_theme_pack_ids, updated_at, source, sources, stripe_ledger
           FROM pof_entitlements WHERE user_id = $1 FOR UPDATE`,
          [id],
        );
        const current = rowFromDb(existing.rows[0]);
        const sources = normalizeEntitlementSources(current);
        sources[source] = mutate(sources[source]) || sources[source];
        const composed = composeEntitlements(sources);
        const db = rowToDb(composed);
        await client.query(
          `INSERT INTO pof_entitlements (user_id, tier_id, addon_twist_truth, unlocked_theme_pack_ids, updated_at, source, sources, stripe_ledger)
           VALUES ($1, $2, $3, $4::jsonb, $5::timestamptz, $6, $7::jsonb, $8::jsonb)
           ON CONFLICT (user_id) DO UPDATE SET
             tier_id = EXCLUDED.tier_id,
             addon_twist_truth = EXCLUDED.addon_twist_truth,
             unlocked_theme_pack_ids = EXCLUDED.unlocked_theme_pack_ids,
             updated_at = EXCLUDED.updated_at,
             source = EXCLUDED.source,
             sources = EXCLUDED.sources,
             stripe_ledger = EXCLUDED.stripe_ledger`,
          [id, db.tier_id, db.addon_twist_truth, db.unlocked_theme_pack_ids, db.updated_at, db.source, db.sources, db.stripe_ledger],
        );
        await client.query('COMMIT');
        return composed;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
