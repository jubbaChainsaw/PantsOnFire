import { AsyncLocalStorage } from 'node:async_hooks';

const lockContext = new AsyncLocalStorage();

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Per-code critical section. The in-process queue is re-entrant for the code
 * already held on this async chain. A distributed ticket, when provided, is
 * acquired once per outermost entry. Revision conflicts retry the whole
 * mutation from a fresh read. Exhaustion returns lock-timeout and does not
 * pretend the lobby was deleted.
 */
export function createLobbyCoordinator({
  acquireDistributed = null,
  maxAttempts = 5,
  lockWaitMs = 2500,
} = {}) {
  const tails = new Map();

  async function runLocked(code, fn) {
    const key = String(code || '').trim().toUpperCase();
    if (!key) return fn();
    const held = lockContext.getStore();
    if (held?.has(key)) return fn();

    const prev = tails.get(key) || Promise.resolve();
    let releaseLocal;
    const gate = new Promise((resolve) => {
      releaseLocal = resolve;
    });
    const tail = prev.then(() => gate, () => gate);
    tails.set(key, tail);
    await prev.catch(() => {});
    const nextHeld = new Set(held || []);
    nextHeld.add(key);
    try {
      return await lockContext.run(nextHeld, async () => {
        let ticket = null;
        if (acquireDistributed) {
          const deadline = Date.now() + lockWaitMs;
          while (!ticket && Date.now() < deadline) {
            ticket = await acquireDistributed(key);
            if (!ticket) await delay(20 + Math.floor(Math.random() * 30));
          }
          if (!ticket) return { error: 'lock-timeout' };
        }
        try {
          for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
            try {
              return await fn();
            } catch (error) {
              if (error?.code !== 'cas-conflict') throw error;
              if (attempt === maxAttempts - 1) return { error: 'lock-timeout' };
              await delay(10 + Math.floor(Math.random() * 20));
            }
          }
          return { error: 'lock-timeout' };
        } finally {
          if (ticket) {
            try {
              await ticket.release();
            } catch {
              /* the lock TTL is the backstop */
            }
          }
        }
      });
    } finally {
      releaseLocal();
      if (tails.get(key) === tail) tails.delete(key);
    }
  }

  return { runLocked };
}

export function casConflict() {
  const error = new Error('cas-conflict');
  error.code = 'cas-conflict';
  return error;
}

export const LOBBY_CAS_LUA = `
local current = redis.call('GET', KEYS[1])
local expected = ARGV[1]
local payload = ARGV[2]
local ttl = tonumber(ARGV[3])
local rev = '0'
if current then
  local matched = string.match(current, '"rev":(%d+)')
  if matched then rev = matched end
end
if rev ~= expected then
  return 0
end
redis.call('SET', KEYS[1], payload, 'EX', ttl)
return 1
`;

export const LOBBY_DELETE_LUA = `
local current = redis.call('GET', KEYS[1])
local expected = ARGV[1]
local rev = '0'
if current then
  local matched = string.match(current, '"rev":(%d+)')
  if matched then rev = matched end
end
if rev ~= expected then
  return 0
end
return redis.call('DEL', KEYS[1])
`;

export const LOBBY_UNLOCK_LUA = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
else
  return 0
end
`;
