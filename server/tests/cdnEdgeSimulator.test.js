import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CDN_VIDEO_CATALOG, CDN_CATALOG_BY_ID } from '../src/workloads/cdnCatalog.js';
import {
  CDN_WORKLOAD_PROFILES,
  generateCdnWorkload,
} from '../src/workloads/cdnWorkloadGenerator.js';
import { runCdnEdgeComparison } from '../src/workloads/cdnSimulator.js';

test('CDN video catalog contains all required categories, fields, and local thumbnail assets', () => {
  assert.ok(CDN_VIDEO_CATALOG.length >= 16);
  const categories = new Set(CDN_VIDEO_CATALOG.map((v) => v.category));
  for (const requiredCat of ['Movies', 'Web Series', 'Cricket Highlights', 'Trending Videos']) {
    assert.ok(categories.has(requiredCat), `Missing category: ${requiredCat}`);
  }

  for (const item of CDN_VIDEO_CATALOG) {
    assert.ok(item.id && typeof item.id === 'string');
    assert.ok(item.title && typeof item.title === 'string');
    assert.ok(item.image && item.image.startsWith('/thumbnails/'));
    assert.ok(item.popularity && item.popularityScore > 0);
    assert.ok(item.sizeKB > 0);
    const localThumbPath = path.resolve('../client/public', item.image.replace(/^\//, ''));
    assert.ok(fs.existsSync(localThumbPath), `Missing SVG thumbnail: ${localThumbPath}`);
  }
});

test('CDN workload generator is deterministic by seed and respects profile & count', () => {
  for (const profile of CDN_WORKLOAD_PROFILES) {
    const wlA = generateCdnWorkload({ profile: profile.id, requestCount: 80, seed: 777 });
    const wlB = generateCdnWorkload({ profile: profile.id, requestCount: 80, seed: 777 });
    assert.equal(wlA.requestCount, 80);
    assert.deepEqual(wlA.sequence, wlB.sequence);
    assert.equal(wlA.requests.length, 80);

    const uniqueUsers = new Set(wlA.requests.map((r) => r.userId));
    assert.ok(uniqueUsers.size >= 3, 'Should simulate multiple distinct users');

    for (const req of wlA.requests) {
      assert.ok(CDN_CATALOG_BY_ID[req.videoId], `Unknown videoId in workload: ${req.videoId}`);
      assert.ok(req.trafficType);
    }
  }
});

test('runCdnEdgeComparison evaluates FIFO, LRU, and LFU fairly on the same sequence', () => {
  const sequence = [
    'ind-vs-aus-final',
    'ipl-csk-vs-mi',
    'ind-vs-aus-final',
    'panchayat-s3',
    'ind-vs-aus-final',
    'kalki-2898',
  ];
  const report = runCdnEdgeComparison(2, sequence);
  assert.equal(report.capacity, 2);
  assert.equal(report.requestCount, 6);

  const fifo = report.results.FIFO;
  const lru = report.results.LRU;
  const lfu = report.results.LFU;

  // All policies run on the exact same 6 requests
  assert.equal(fifo.hits + fifo.misses, 6);
  assert.equal(lru.hits + lru.misses, 6);
  assert.equal(lfu.hits + lfu.misses, 6);

  // Under LRU & LFU, ind-vs-aus-final stays protected and hits twice (steps 3 and 5)
  assert.equal(lru.hits, 2);
  assert.equal(lfu.hits, 2);
  // Under FIFO, ind-vs-aus-final is evicted at step 4 (when panchayat-s3 enters) so step 5 misses
  assert.equal(fifo.hits, 1);

  // Origin requests equal misses and bandwidth saved + fetched equals total bandwidth
  for (const policy of [fifo, lru, lfu]) {
    assert.equal(policy.originRequests, policy.misses);
    assert.equal(
      policy.originBandwidthSavedKB + policy.originBandwidthFetchedKB,
      report.totalBandwidthKB,
    );
    assert.equal(Number((policy.hitRate + policy.missRate).toFixed(1)), 100);
  }
});

test('Manual mode single-thumbnail requests insert only one item and repeated requests hit', () => {
  // 1st manual request for a single thumbnail with capacity 4
  const step1 = runCdnEdgeComparison(4, ['kalki-2898']);
  for (const policyName of ['FIFO', 'LRU', 'LFU']) {
    const res = step1.results[policyName];
    assert.equal(res.totalRequests, 1);
    assert.equal(res.hits, 0);
    assert.equal(res.misses, 1);
    assert.equal(res.originRequests, 1);
    assert.equal(res.evictionCount, 0);
    assert.equal(res.finalCache.length, 1);
    assert.equal(res.finalCache[0].key, 'kalki-2898');
    assert.equal(res.trace[0].outcome, 'miss');
  }

  // 2nd manual request for the same thumbnail must produce a cache hit and keep size 1
  const step2 = runCdnEdgeComparison(4, ['kalki-2898', 'kalki-2898']);
  for (const policyName of ['FIFO', 'LRU', 'LFU']) {
    const res = step2.results[policyName];
    assert.equal(res.totalRequests, 2);
    assert.equal(res.hits, 1);
    assert.equal(res.misses, 1);
    assert.equal(res.hitRate, 50);
    assert.equal(res.missRate, 50);
    assert.equal(res.originRequests, 1);
    assert.equal(res.evictionCount, 0);
    assert.equal(res.finalCache.length, 1);
    assert.equal(res.trace[1].outcome, 'hit');
    assert.equal(res.originBandwidthSavedKB, 162);
  }
  assert.equal(step2.results.LFU.finalCache[0].freq, 2);
});
