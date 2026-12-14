import { createSeededRng } from './generators.js';
import { CDN_VIDEO_CATALOG } from './cdnCatalog.js';

const SIMULATED_USERS = [
  { userId: 'user_ananya', location: 'Mumbai · Smart TV' },
  { userId: 'user_rohan', location: 'Bengaluru · Mobile' },
  { userId: 'user_maya', location: 'Delhi · Web' },
  { userId: 'user_arjun', location: 'Hyderabad · Fire TV' },
  { userId: 'user_zara', location: 'Chennai · Apple TV' },
  { userId: 'user_vikram', location: 'Pune · Android TV' },
  { userId: 'user_neha', location: 'Kolkata · Mobile' },
  { userId: 'user_kabir', location: 'Ahmedabad · Smart TV' },
];

export const CDN_WORKLOAD_PROFILES = Object.freeze([
  {
    id: 'prime-time',
    name: 'Prime-Time Streaming Mix',
    description:
      'Popular movies and shows repeat heavily, punctuated by trending spikes and occasional older-video requests.',
  },
  {
    id: 'trending-spike',
    name: 'Live Cricket & Viral Spike',
    description:
      'Sudden burst spikes on live cricket & trending trailers alongside background catalog browsing.',
  },
  {
    id: 'binge-shift',
    name: 'Active Carousel Shift',
    description:
      'Traffic shifts from live sports/trending in Phase 1 to evening movies & web series in Phase 2.',
  },
  {
    id: 'catalog-scroll',
    name: 'Deep Catalog Scroll + Blockbusters',
    description:
      'Repeated hits on top blockbusters mixed with sequential scrolls through older archive titles.',
  },
]);

function pickWeighted(rng, items) {
  let total = 0;
  for (const item of items) {
    total += item.popularityScore;
  }
  let target = rng() * total;
  for (const item of items) {
    target -= item.popularityScore;
    if (target <= 0) return item;
  }
  return items[items.length - 1];
}

/**
 * Generate a realistic streaming platform thumbnail request sequence.
 */
export function generateCdnWorkload({
  profile = 'prime-time',
  requestCount = 80,
  seed = Date.now() & 0xfffffff,
} = {}) {
  const validProfile = CDN_WORKLOAD_PROFILES.some((p) => p.id === profile)
    ? profile
    : 'prime-time';
  const count = Math.max(10, Math.min(400, Number(requestCount) || 80));
  const numericSeed = Number(seed) || 1500;
  const rng = createSeededRng(numericSeed);

  const viralPool = CDN_VIDEO_CATALOG.filter((v) => v.popularity === 'Viral');
  const highPool = CDN_VIDEO_CATALOG.filter((v) => v.popularity === 'High');
  const popularPool = [...viralPool, ...highPool];
  const olderPool = CDN_VIDEO_CATALOG.filter(
    (v) => v.popularity === 'Low' || v.popularity === 'Medium',
  );
  const phase1Pool = CDN_VIDEO_CATALOG.filter(
    (v) => v.category === 'Cricket Highlights' || v.category === 'Trending Videos',
  );
  const phase2Pool = CDN_VIDEO_CATALOG.filter(
    (v) => v.category === 'Movies' || v.category === 'Web Series',
  );

  const spikeTargetA = viralPool[Math.floor(rng() * viralPool.length)] || CDN_VIDEO_CATALOG[0];
  const spikeTargetB =
    viralPool[(viralPool.indexOf(spikeTargetA) + 1) % viralPool.length] || CDN_VIDEO_CATALOG[1];

  const requests = [];
  let scrollIndex = 0;
  let activeUser = SIMULATED_USERS[0];

  for (let i = 0; i < count; i += 1) {
    const progress = i / count;
    // Users switch frequently, occasionally keeping a 2-3 request browsing burst
    if (i === 0 || rng() < 0.72) {
      activeUser = SIMULATED_USERS[Math.floor(rng() * SIMULATED_USERS.length)];
    }

    let video;
    let trafficType = 'Popular Repeat';

    if (validProfile === 'trending-spike') {
      const inSpikeA = progress >= 0.18 && progress <= 0.36;
      const inSpikeB = progress >= 0.62 && progress <= 0.8;
      if ((inSpikeA || inSpikeB) && rng() < 0.72) {
        video = inSpikeA ? spikeTargetA : spikeTargetB;
        trafficType = 'Trending Spike';
      } else if (rng() < 0.22) {
        video = olderPool[Math.floor(rng() * olderPool.length)];
        trafficType = 'Older Catalog';
      } else {
        video = pickWeighted(rng, popularPool);
        trafficType = 'Popular Repeat';
      }
    } else if (validProfile === 'binge-shift') {
      const inPhase1 = progress < 0.45;
      if (rng() < 0.82) {
        const pool = inPhase1 ? phase1Pool : phase2Pool;
        video = pickWeighted(rng, pool);
        trafficType = inPhase1 ? 'Trending Spike' : 'Binge Browse';
      } else {
        video = olderPool[Math.floor(rng() * olderPool.length)];
        trafficType = 'Older Catalog';
      }
    } else if (validProfile === 'catalog-scroll') {
      if (rng() < 0.34) {
        video = CDN_VIDEO_CATALOG[scrollIndex % CDN_VIDEO_CATALOG.length];
        scrollIndex += 1;
        trafficType =
          video.popularity === 'Low' || video.popularity === 'Medium'
            ? 'Older Catalog'
            : 'Catalog Scroll';
      } else {
        video = pickWeighted(rng, popularPool);
        trafficType = 'Popular Repeat';
      }
    } else {
      // prime-time default
      const inBurst = (progress >= 0.2 && progress <= 0.34) || (progress >= 0.65 && progress <= 0.78);
      if (inBurst && rng() < 0.6) {
        video = progress < 0.5 ? spikeTargetA : spikeTargetB;
        trafficType = 'Trending Spike';
      } else if (rng() < 0.16) {
        video = olderPool[Math.floor(rng() * olderPool.length)];
        trafficType = 'Older Catalog';
      } else if (rng() < 0.24) {
        video = pickWeighted(rng, CDN_VIDEO_CATALOG);
        trafficType = 'Binge Browse';
      } else {
        video = pickWeighted(rng, popularPool);
        trafficType = 'Popular Repeat';
      }
    }

    requests.push({
      step: i + 1,
      videoId: video.id,
      userId: activeUser.userId,
      location: activeUser.location,
      trafficType,
    });
  }

  return {
    profile: validProfile,
    seed: numericSeed,
    requestCount: requests.length,
    sequence: requests.map((r) => r.videoId),
    requests,
  };
}
