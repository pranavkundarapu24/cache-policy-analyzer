const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export function fetchHealth() {
  return requestJson('/api/health');
}

export function fetchPresets() {
  return requestJson('/api/presets');
}

export function runSimulation({ capacity, sequence }) {
  return requestJson('/api/simulate', {
    method: 'POST',
    body: JSON.stringify({ capacity, sequence, includeTrace: true }),
  });
}

export function runBenchmarks({ capacity, totalRequests, catalogSize }) {
  return requestJson('/api/benchmark', {
    method: 'POST',
    body: JSON.stringify({ capacity, totalRequests, catalogSize }),
  });
}

export function fetchCdnCatalog() {
  return requestJson('/api/cdn/catalog');
}

export function generateCdnWorkload({ profile, requestCount, seed }) {
  return requestJson('/api/cdn/workload', {
    method: 'POST',
    body: JSON.stringify({ profile, requestCount, seed }),
  });
}

export function runCdnSimulation({ capacity, sequence }) {
  return requestJson('/api/cdn/simulate', {
    method: 'POST',
    body: JSON.stringify({ capacity, sequence }),
  });
}
