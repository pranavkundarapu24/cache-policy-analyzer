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
