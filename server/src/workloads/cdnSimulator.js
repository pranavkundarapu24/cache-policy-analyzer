import { comparePolicies, POLICY_NAMES } from '../core/simulator.js';
import { CDN_CATALOG_BY_ID } from './cdnCatalog.js';

const DEFAULT_THUMBNAIL_KB = 128;

export function getThumbnailSizeKB(videoId) {
  return CDN_CATALOG_BY_ID[videoId]?.sizeKB ?? DEFAULT_THUMBNAIL_KB;
}

/**
 * Run FIFO, LRU, and LFU on the exact same thumbnail request sequence and enrich
 * each policy result with CDN origin traffic & bandwidth savings metrics.
 */
export function runCdnEdgeComparison(capacity, sequence) {
  const rawResults = comparePolicies(capacity, sequence, { includeTrace: true });

  const totalBandwidthKB = sequence.reduce(
    (sum, videoId) => sum + getThumbnailSizeKB(videoId),
    0,
  );

  const enrichedResults = {};

  for (const policyName of POLICY_NAMES) {
    const base = rawResults[policyName];
    const trace = base.trace || [];
    let savedKB = 0;
    let fetchedKB = 0;
    let runningHits = 0;

    const enrichedTrace = trace.map((stepEntry, idx) => {
      const sizeKB = getThumbnailSizeKB(stepEntry.key);
      if (stepEntry.outcome === 'hit') {
        savedKB += sizeKB;
        runningHits += 1;
      } else {
        fetchedKB += sizeKB;
      }
      const runningTotal = idx + 1;
      const runningHitRate = Number(((runningHits / runningTotal) * 100).toFixed(2));
      return {
        ...stepEntry,
        sizeKB,
        originFetched: stepEntry.outcome === 'miss',
        cumulativeHitRate: runningHitRate,
        cumulativeSavedKB: savedKB,
      };
    });

    const missRate =
      base.totalRequests === 0 ? 0 : Number(((base.misses / base.totalRequests) * 100).toFixed(2));
    const bandwidthSavedPercent =
      totalBandwidthKB === 0 ? 0 : Number(((savedKB / totalBandwidthKB) * 100).toFixed(2));

    enrichedResults[policyName] = {
      ...base,
      missRate,
      originRequests: base.misses,
      totalBandwidthKB,
      originBandwidthSavedKB: savedKB,
      originBandwidthFetchedKB: fetchedKB,
      bandwidthSavedPercent,
      trace: enrichedTrace,
    };
  }

  // Determine best policy by highest hit rate (tie-breaker: most bandwidth saved, then fewest evictions)
  const ranked = [...POLICY_NAMES].sort((a, b) => {
    const resA = enrichedResults[a];
    const resB = enrichedResults[b];
    if (resB.hitRate !== resA.hitRate) return resB.hitRate - resA.hitRate;
    if (resB.originBandwidthSavedKB !== resA.originBandwidthSavedKB) {
      return resB.originBandwidthSavedKB - resA.originBandwidthSavedKB;
    }
    return resA.evictionCount - resB.evictionCount;
  });

  return {
    capacity,
    requestCount: sequence.length,
    totalBandwidthKB,
    bestPolicy: ranked[0],
    results: enrichedResults,
  };
}
