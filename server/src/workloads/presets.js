/**
 * Curated CDN edge thumbnail trace presets for instant interactive demos
 * (including the exact specification examples + Hotstar/Netflix story traces).
 */
export const DEMO_PRESETS = [
  {
    id: 'hotstar-fifo-vs-lru',
    name: 'Example 1: FIFO vs. LRU Divergence (Live Match Thumbnail)',
    description:
      'Same hit/miss pattern [miss, miss, hit, miss], but FIFO evicts the re-accessed thumbnail A while LRU protects it.',
    capacity: 2,
    sequence: ['A', 'B', 'A', 'C'],
  },
  {
    id: 'netflix-lru-vs-lfu',
    name: 'Example 2: LRU vs. LFU Divergence (Viral Blockbuster vs. New Releases)',
    description:
      'Same hit/miss pattern, but LRU evicts heavily accessed A once B becomes newer, whereas LFU retains A.',
    capacity: 2,
    sequence: ['A', 'A', 'A', 'B', 'C', 'D'],
  },
  {
    id: 'pdf-exercise',
    name: 'PDF Exercise: Trace X, Y, X, Z, X, W (Capacity 2)',
    description:
      'Verification sequence from the specification: X survives longest under both LRU and LFU.',
    capacity: 2,
    sequence: ['X', 'Y', 'X', 'Z', 'X', 'W'],
  },
  {
    id: 'hotstar-binge-carousel',
    name: 'CDN Story: Hotstar/Netflix Thumbnail Carousel (Capacity 4)',
    description:
      'Edge cache serving video thumbnails during live cricket + trending shows scroll.',
    capacity: 4,
    sequence: [
      'ipl-live.webp',
      'ipl-live.webp',
      'stranger-ep1.webp',
      'stranger-ep2.webp',
      'ipl-live.webp',
      'panchayat-s3.webp',
      'mirzapur-thumb.webp',
      'ipl-live.webp',
      'stranger-ep2.webp',
      'kalki-trailer.webp',
      'ipl-live.webp',
      'panchayat-s3.webp',
    ],
  },
  {
    id: 'viral-gone-cold-edge-case',
    name: 'Edge Case: Yesterday’s Viral Hit Gone Cold (Capacity 3)',
    description:
      'Yesterday’s live match thumbnail builds high frequency, then goes cold while new thumbnails compete for space.',
    capacity: 3,
    sequence: [
      'yesterday-final.webp',
      'yesterday-final.webp',
      'yesterday-final.webp',
      'yesterday-final.webp',
      'new-show-1.webp',
      'new-show-2.webp',
      'new-show-3.webp',
      'new-show-1.webp',
      'new-show-2.webp',
      'new-show-3.webp',
      'new-show-1.webp',
      'new-show-2.webp',
    ],
  },
];
