import test from 'node:test';
import assert from 'node:assert/strict';
import { runAllBenchmarks } from '../src/benchmark/benchmarkRunner.js';

test('Required Benchmark Invariant: LRU wins recency-biased, LFU wins Zipfian, LRU wins viral-gone-cold', () => {
  const report = runAllBenchmarks({
    capacity: 50,
    totalRequests: 10000,
    catalogSize: 1000,
  });

  const recency = report.scenarios.find((s) => s.id === 'recency-biased');
  const zipfian = report.scenarios.find((s) => s.id === 'zipfian-skewed');
  const cold = report.scenarios.find((s) => s.id === 'viral-gone-cold');

  assert.equal(recency.winner, 'LRU', 'LRU should win recency-biased workload');
  assert.ok(recency.policies.LRU.hitRate > recency.policies.FIFO.hitRate);
  assert.ok(recency.policies.LRU.hitRate > recency.policies.LFU.hitRate);

  assert.equal(zipfian.winner, 'LFU', 'LFU should win skewed/Zipfian workload');
  assert.ok(zipfian.policies.LFU.hitRate > zipfian.policies.FIFO.hitRate);
  assert.ok(zipfian.policies.LFU.hitRate > zipfian.policies.LRU.hitRate);

  assert.equal(cold.winner, 'LRU', 'LRU should beat LFU on viral-gone-cold edge case');
  assert.ok(cold.policies.LRU.hitRate > cold.policies.LFU.hitRate);
});
