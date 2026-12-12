import test from 'node:test';
import assert from 'node:assert/strict';
import { FIFOCache } from '../src/core/FIFOCache.js';
import { LRUCache } from '../src/core/LRUCache.js';
import { LFUCache } from '../src/core/LFUCache.js';
import { comparePolicies, runPolicy } from '../src/core/simulator.js';

test('Example 1 (FIFO vs. LRU Divergence): cap=2, sequence A, B, A, C', () => {
  const results = comparePolicies(2, ['A', 'B', 'A', 'C'], { includeTrace: true });

  assert.deepEqual(
    results.LRU.trace.map((t) => t.outcome),
    ['miss', 'miss', 'hit', 'miss']
  );
  assert.deepEqual(results.LRU.evictions, ['B']);
  assert.deepEqual(
    results.LRU.finalCache.map((e) => e.key),
    ['C', 'A']
  );

  assert.deepEqual(
    results.FIFO.trace.map((t) => t.outcome),
    ['miss', 'miss', 'hit', 'miss']
  );
  assert.deepEqual(results.FIFO.evictions, ['A']);
  assert.deepEqual(
    results.FIFO.finalCache.map((e) => e.key),
    ['C', 'B']
  );
});

test('Example 2 (LRU vs. LFU Divergence): cap=2, sequence A, A, A, B, C, D', () => {
  const results = comparePolicies(2, ['A', 'A', 'A', 'B', 'C', 'D'], { includeTrace: true });

  assert.deepEqual(
    results.LRU.trace.map((t) => t.outcome),
    ['miss', 'hit', 'hit', 'miss', 'miss', 'miss']
  );
  assert.deepEqual(results.LRU.evictions, ['A', 'B']);

  assert.deepEqual(
    results.LFU.trace.map((t) => t.outcome),
    ['miss', 'hit', 'hit', 'miss', 'miss', 'miss']
  );
  assert.deepEqual(results.LFU.evictions, ['B', 'C']);
  assert.ok(results.LFU.finalCache.some((entry) => entry.key === 'A' && entry.freq === 3));
});

test('PDF Exercise: cap=2, sequence X, Y, X, Z, X, W', () => {
  const results = comparePolicies(2, ['X', 'Y', 'X', 'Z', 'X', 'W'], { includeTrace: true });

  assert.deepEqual(
    results.LRU.trace.map((t) => t.outcome),
    ['miss', 'miss', 'hit', 'miss', 'hit', 'miss']
  );
  assert.deepEqual(results.LRU.evictions, ['Y', 'Z']);
  assert.ok(results.LRU.finalCache.some((e) => e.key === 'X'));

  assert.deepEqual(
    results.LFU.trace.map((t) => t.outcome),
    ['miss', 'miss', 'hit', 'miss', 'hit', 'miss']
  );
  assert.deepEqual(results.LFU.evictions, ['Y', 'Z']);
  assert.ok(results.LFU.finalCache.some((e) => e.key === 'X' && e.freq === 3));
});

test('LFU breaks ties by LRU within the minimum frequency bucket', () => {
  const lfu = new LFUCache(2);
  lfu.put('thumb-1', 'v1'); // freq 1
  lfu.put('thumb-2', 'v2'); // freq 1 (MRU in bucket 1), thumb-1 is LRU in bucket 1
  assert.equal(lfu.get('thumb-1'), 'v1'); // thumb-1 now freq 2; minFreq remains 1
  lfu.put('thumb-3', 'v3'); // evicts thumb-2 (freq 1)
  assert.equal(lfu.has('thumb-2'), false);
  assert.equal(lfu.has('thumb-1'), true);
  assert.equal(lfu.has('thumb-3'), true);

  // Now thumb-1 has freq 2, thumb-3 has freq 1 -> insert thumb-4 evicts thumb-3
  lfu.put('thumb-4', 'v4');
  assert.equal(lfu.has('thumb-3'), false);
  assert.equal(lfu.has('thumb-1'), true);

  // Tie at minFreq=1 after another insert: promote thumb-4 so both have freq 2, check LRU tie break
  assert.equal(lfu.get('thumb-4'), 'v4'); // thumb-1 freq 2 (LRU), thumb-4 freq 2 (MRU)
  const evictRes = lfu.put('thumb-5', 'v5'); // both freq 2 -> evicts thumb-1 (LRU)
  assert.equal(evictRes.evicted, 'thumb-1');
});

test('Edge cases: capacity 0, capacity 1, invalid capacity, empty sequence', () => {
  assert.throws(() => new LRUCache(-1), RangeError);
  assert.throws(() => new LFUCache(1.5), RangeError);
  assert.throws(() => new FIFOCache('2'), RangeError);

  const zeroRes = comparePolicies(0, ['A', 'A', 'B']);
  for (const policy of ['FIFO', 'LRU', 'LFU']) {
    assert.equal(zeroRes[policy].hits, 0);
    assert.equal(zeroRes[policy].misses, 3);
    assert.equal(zeroRes[policy].hitRate, 0);
  }

  const capOne = comparePolicies(1, ['A', 'A', 'B', 'B', 'A'], { includeTrace: true });
  for (const policy of ['FIFO', 'LRU', 'LFU']) {
    assert.equal(capOne[policy].hits, 2);
    assert.equal(capOne[policy].misses, 3);
    assert.deepEqual(capOne[policy].evictions, ['A', 'B']);
  }

  const emptyRes = runPolicy('LRU', 4, []);
  assert.equal(emptyRes.totalRequests, 0);
  assert.equal(emptyRes.hitRate, 0);
});

test('Edge case: Yesterday viral hit gone cold causes LFU to underperform LRU', () => {
  // 'old-viral-match' is hammered early (10 hits), then traffic shifts completely
  // to a new working set ['new-1', 'new-2'] on capacity=2.
  const sequence = [
    ...Array(10).fill('old-viral-match'),
    'new-1',
    'new-2',
    'new-1',
    'new-2',
    'new-1',
    'new-2',
  ];

  const res = comparePolicies(2, sequence);
  // LRU adapts to ['new-1', 'new-2'] and hits repeatedly; LFU keeps 'old-viral-match' stuck at freq=10
  assert.ok(
    res.LRU.hitRate > res.LFU.hitRate,
    `Expected LRU (${res.LRU.hitRate}%) > LFU (${res.LFU.hitRate}%) on cold-shift workload`
  );
});
