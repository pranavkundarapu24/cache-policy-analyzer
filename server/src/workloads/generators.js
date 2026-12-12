/**
 * Deterministic PRNG (Mulberry32) so CDN thumbnail benchmarks are 100% reproducible.
 */
export function createSeededRng(seed = 42) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Format a catalog index as a realistic Hotstar/Netflix CDN edge thumbnail key.
 */
export function formatThumbnailKey(id) {
  return `thumb:${String(id).padStart(4, '0')}.webp`;
}

/**
 * Recency-Biased CDN Workload (Sliding Active Show/Live Window):
 * Models viewers bingeing episodes or switching to fresh live streams across time epochs.
 * Within each epoch, most requests hit a compact active working set; between epochs,
 * the active working set shifts forward.
 *
 * Expected winner: LRU (adapts quickly to the current working set; LFU is polluted by past epochs).
 */
export function generateRecencyBiasedWorkload({
  totalRequests = 20000,
  catalogSize = 1000,
  windowSize = 40,
  epochLength = 800,
  windowShift = 35,
  inWindowProbability = 0.88,
  seed = 1501,
} = {}) {
  const rng = createSeededRng(seed);
  const sequence = new Array(totalRequests);

  for (let i = 0; i < totalRequests; i += 1) {
    const epoch = Math.floor(i / epochLength);
    const windowStart = (epoch * windowShift) % catalogSize;

    let itemId;
    if (rng() < inWindowProbability) {
      // Bias slightly toward the most recent items inside the active window
      const offset = Math.floor(Math.pow(rng(), 1.3) * windowSize);
      itemId = (windowStart + offset) % catalogSize;
    } else {
      itemId = Math.floor(rng() * catalogSize);
    }

    sequence[i] = formatThumbnailKey(itemId);
  }

  return sequence;
}

/**
 * Skewed / Zipfian CDN Workload (Blockbuster Trending + Long-Tail Catalog Scans):
 * Models a Netflix/Hotstar edge node where the top-ranked trending thumbnails
 * follow a Zipfian popularity curve, punctuated by occasional deep-catalog scroll scans.
 *
 * Expected winner: LFU (retains globally popular thumbnails despite long-tail scan bursts).
 */
export function generateZipfianWorkload({
  totalRequests = 20000,
  catalogSize = 1000,
  zipfExponent = 1.15,
  scanBurstProbability = 0.12,
  seed = 1502,
} = {}) {
  const rng = createSeededRng(seed);

  // Precompute Zipf CDF in O(catalogSize) for O(log catalogSize) sampling
  const cdf = new Float64Array(catalogSize);
  let cumulative = 0;
  for (let rank = 1; rank <= catalogSize; rank += 1) {
    cumulative += 1 / Math.pow(rank, zipfExponent);
    cdf[rank - 1] = cumulative;
  }
  for (let i = 0; i < catalogSize; i += 1) {
    cdf[i] /= cumulative;
  }

  const sampleZipf = () => {
    const u = rng();
    let lo = 0;
    let hi = catalogSize - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cdf[mid] < u) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    return lo;
  };

  const sequence = new Array(totalRequests);
  let scanCursor = Math.floor(catalogSize * 0.4);

  for (let i = 0; i < totalRequests; i += 1) {
    let itemId;
    if (rng() < scanBurstProbability) {
      // Sequential one-hit-wonder catalog scroll (causes LRU thrashing, absorbed by LFU freq=1)
      itemId = scanCursor;
      scanCursor = (scanCursor + 1) % catalogSize;
    } else {
      itemId = sampleZipf();
    }
    sequence[i] = formatThumbnailKey(itemId);
  }

  return sequence;
}

/**
 * Tested Edge Case Workload: "Yesterday's Viral Hit Gone Cold"
 * Phase 1: A small set of live-event thumbnails gets hammered heavily.
 * Phase 2: The live event ends and traffic moves exclusively to a new set of show thumbnails.
 * Demonstrates LFU frequency pollution causing LFU to underperform LRU.
 */
export function generateViralGoneColdWorkload({
  totalRequests = 6000,
  hotPoolSize = 30,
  newPoolSize = 40,
  phaseSplit = 0.35,
  seed = 1503,
} = {}) {
  const rng = createSeededRng(seed);
  const sequence = new Array(totalRequests);
  const splitIndex = Math.floor(totalRequests * phaseSplit);

  for (let i = 0; i < totalRequests; i += 1) {
    if (i < splitIndex) {
      const id = Math.floor(rng() * hotPoolSize);
      sequence[i] = `live-match:${String(id).padStart(3, '0')}.webp`;
    } else {
      const id = Math.floor(rng() * newPoolSize);
      sequence[i] = `weekend-movie:${String(id).padStart(3, '0')}.webp`;
    }
  }

  return sequence;
}
