import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

async function withServer(run) {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /api/health and /api/presets return expected payloads', async () => {
  await withServer(async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.team, 15);

    const presetsRes = await fetch(`${baseUrl}/api/presets`);
    assert.equal(presetsRes.status, 200);
    const presetsData = await presetsRes.json();
    assert.ok(Array.isArray(presetsData.presets) && presetsData.presets.length >= 4);
  });
});

test('POST /api/simulate computes FIFO vs LRU divergence and validates bad input', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ capacity: 2, sequence: 'A, B, A, C' }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.deepEqual(data.results.LRU.evictions, ['B']);
    assert.deepEqual(data.results.FIFO.evictions, ['A']);

    const badRes = await fetch(`${baseUrl}/api/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ capacity: -5, sequence: 'A, B' }),
    });
    assert.equal(badRes.status, 400);
  });
});

test('POST /api/benchmark runs live workloads and returns winner gaps', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/benchmark`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ capacity: 30, totalRequests: 5000, catalogSize: 400 }),
    });
    assert.equal(res.status, 200);
    const report = await res.json();
    assert.equal(report.scenarios.length, 3);
    const recency = report.scenarios.find((s) => s.id === 'recency-biased');
    const zipfian = report.scenarios.find((s) => s.id === 'zipfian-skewed');
    assert.equal(recency.winner, 'LRU');
    assert.equal(zipfian.winner, 'LFU');
  });
});

test('GET /api/cdn/catalog, POST /api/cdn/workload, and POST /api/cdn/simulate work end-to-end', async () => {
  await withServer(async (baseUrl) => {
    const catRes = await fetch(`${baseUrl}/api/cdn/catalog`);
    assert.equal(catRes.status, 200);
    const catData = await catRes.json();
    assert.ok(Array.isArray(catData.catalog) && catData.catalog.length >= 16);
    assert.ok(Array.isArray(catData.profiles) && catData.profiles.length >= 4);

    const wlRes = await fetch(`${baseUrl}/api/cdn/workload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile: 'trending-spike', requestCount: 60, seed: 42 }),
    });
    assert.equal(wlRes.status, 200);
    const wlData = await wlRes.json();
    assert.equal(wlData.requestCount, 60);
    assert.equal(wlData.sequence.length, 60);

    const simRes = await fetch(`${baseUrl}/api/cdn/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ capacity: 4, sequence: wlData.sequence }),
    });
    assert.equal(simRes.status, 200);
    const simData = await simRes.json();
    assert.equal(simData.capacity, 4);
    assert.equal(simData.requestCount, 60);
    assert.ok(simData.results.FIFO && simData.results.LRU && simData.results.LFU);
    assert.equal(simData.results.LRU.originRequests, simData.results.LRU.misses);
  });
});

test('POST /api/cdn/simulate handles single manual request and repeated cache hit accurately', async () => {
  await withServer(async (baseUrl) => {
    const firstRes = await fetch(`${baseUrl}/api/cdn/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ capacity: 3, sequence: ['panchayat-s3'] }),
    });
    assert.equal(firstRes.status, 200);
    const firstData = await firstRes.json();
    assert.equal(firstData.results.LRU.finalCache.length, 1);
    assert.equal(firstData.results.LRU.finalCache[0].key, 'panchayat-s3');
    assert.equal(firstData.results.LRU.misses, 1);
    assert.equal(firstData.results.LRU.hits, 0);

    const repeatRes = await fetch(`${baseUrl}/api/cdn/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ capacity: 3, sequence: ['panchayat-s3', 'panchayat-s3'] }),
    });
    assert.equal(repeatRes.status, 200);
    const repeatData = await repeatRes.json();
    assert.equal(repeatData.results.LRU.finalCache.length, 1);
    assert.equal(repeatData.results.LRU.hits, 1);
    assert.equal(repeatData.results.LRU.misses, 1);
    assert.equal(repeatData.results.LRU.hitRate, 50);
    assert.equal(repeatData.results.LRU.trace[1].outcome, 'hit');
  });
});
