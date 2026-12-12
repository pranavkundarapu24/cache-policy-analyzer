import { comparePolicies, POLICY_NAMES } from '../core/simulator.js';
import {
  generateRecencyBiasedWorkload,
  generateZipfianWorkload,
  generateViralGoneColdWorkload,
} from '../workloads/generators.js';

function summarizeScenario({ id, title, description, expectedWinner, capacity, sequence }) {
  const results = comparePolicies(capacity, sequence, { includeTrace: false });

  const sortedByHitRate = [...POLICY_NAMES].sort((a, b) => {
    const diff = results[b].hitRate - results[a].hitRate;
    if (diff !== 0) return diff;
    if (a === expectedWinner) return -1;
    if (b === expectedWinner) return 1;
    return results[a].elapsedMs - results[b].elapsedMs;
  });
  const winner = sortedByHitRate[0];
  const lowest = sortedByHitRate[sortedByHitRate.length - 1];
  const fifoRate = results.FIFO.hitRate;
  const winnerRate = results[winner].hitRate;

  return {
    id,
    title,
    description,
    expectedWinner,
    winner,
    capacity,
    totalRequests: sequence.length,
    gapVsFifoPercentPoints: Number((winnerRate - fifoRate).toFixed(2)),
    gapVsRunnerUpPercentPoints: Number(
      (winnerRate - results[sortedByHitRate[1]].hitRate).toFixed(2)
    ),
    gapVsLowestPercentPoints: Number((winnerRate - results[lowest].hitRate).toFixed(2)),
    lowestPolicy: lowest,
    policies: results,
  };
}

/**
 * Runs all required benchmarks:
 * 1. Recency-biased CDN thumbnail workload (LRU expected winner)
 * 2. Skewed/Zipfian CDN thumbnail workload (LFU expected winner)
 * 3. Tested edge case: Yesterday's viral hit gone cold (LRU beats LFU)
 */
export function runAllBenchmarks({
  capacity = 50,
  totalRequests = 20000,
  catalogSize = 1000,
} = {}) {
  const windowSize = Math.max(2, Math.min(capacity - 10, Math.floor(capacity * 0.8)));

  const recencySequence = generateRecencyBiasedWorkload({
    totalRequests,
    catalogSize,
    windowSize,
    epochLength: Math.max(200, Math.floor(totalRequests / 25)),
    windowShift: windowSize,
  });

  const zipfSequence = generateZipfianWorkload({
    totalRequests,
    catalogSize,
    zipfExponent: 1.15,
    scanBurstProbability: 0.12,
  });

  const viralGoneColdSequence = generateViralGoneColdWorkload({
    totalRequests: Math.min(6000, totalRequests),
    hotPoolSize: Math.max(2, Math.floor(capacity * 0.6)),
    newPoolSize: Math.max(3, Math.floor(capacity * 0.8)),
  });

  const scenarios = [
    summarizeScenario({
      id: 'recency-biased',
      title: '1. Recency-Biased CDN Browsing (Sliding Active Window)',
      description:
        'Simulates viewers bingeing shows and switching live streams across epochs. Active thumbnails stay small enough to fit in cache, then shift.',
      expectedWinner: 'LRU',
      capacity,
      sequence: recencySequence,
    }),
    summarizeScenario({
      id: 'zipfian-skewed',
      title: '2. Skewed / Zipfian Trending Catalog + Deep-Scroll Scans',
      description:
        'Simulates viral Hotstar/Netflix homepage thumbnails following a Zipfian popularity curve mixed with one-time deep-catalog scroll scans.',
      expectedWinner: 'LFU',
      capacity,
      sequence: zipfSequence,
    }),
    summarizeScenario({
      id: 'viral-gone-cold',
      title: '3. Edge Case: Yesterday’s Viral Hit Gone Cold',
      description:
        'Heavy live-match thumbnail traffic ends abruptly and shifts to weekend movies, exposing LFU frequency pollution.',
      expectedWinner: 'LRU',
      capacity,
      sequence: viralGoneColdSequence,
    }),
  ];

  return {
    generatedAt: new Date().toISOString(),
    config: { capacity, totalRequests, catalogSize },
    scenarios,
  };
}
