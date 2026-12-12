import { FIFOCache } from './FIFOCache.js';
import { LRUCache } from './LRUCache.js';
import { LFUCache } from './LFUCache.js';

export const POLICY_REGISTRY = Object.freeze({
  FIFO: FIFOCache,
  LRU: LRUCache,
  LFU: LFUCache,
});

export const POLICY_NAMES = Object.freeze(Object.keys(POLICY_REGISTRY));

/**
 * Run a single cache policy over an access sequence.
 * Uses process.hrtime.bigint() when available for sub-millisecond precision.
 */
export function runPolicy(policyName, capacity, sequence, options = {}) {
  const CacheClass = POLICY_REGISTRY[policyName];
  if (!CacheClass) {
    throw new Error(`Unsupported cache policy: ${policyName}`);
  }
  if (!Array.isArray(sequence)) {
    throw new TypeError('Access sequence must be an array of keys.');
  }

  const { includeTrace = false } = options;
  const cache = new CacheClass(capacity);

  let hits = 0;
  let misses = 0;
  const evictions = [];
  const trace = includeTrace ? [] : null;

  const startNs = process.hrtime.bigint();

  for (let i = 0; i < sequence.length; i += 1) {
    const key = sequence[i];
    const { hit, evicted } = cache.access(key);

    if (hit) {
      hits += 1;
    } else {
      misses += 1;
    }

    if (evicted !== null) {
      evictions.push(evicted);
    }

    if (includeTrace) {
      trace.push({
        step: i + 1,
        key,
        outcome: hit ? 'hit' : 'miss',
        evicted,
        cacheState: cache.entries(),
      });
    }
  }

  const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1e6;
  const totalRequests = sequence.length;
  const hitRate = totalRequests === 0 ? 0 : (hits / totalRequests) * 100;

  return {
    policy: policyName,
    capacity,
    totalRequests,
    hits,
    misses,
    hitRate: Number(hitRate.toFixed(2)),
    evictionCount: evictions.length,
    evictions: includeTrace ? evictions : undefined,
    elapsedMs: Number(elapsedMs.toFixed(4)),
    finalCache: includeTrace ? cache.entries() : undefined,
    trace: includeTrace ? trace : undefined,
  };
}

/**
 * Compare FIFO, LRU, and LFU side-by-side on the exact same capacity and sequence.
 */
export function comparePolicies(capacity, sequence, options = {}) {
  const results = {};
  for (const policyName of POLICY_NAMES) {
    results[policyName] = runPolicy(policyName, capacity, sequence, options);
  }
  return results;
}
