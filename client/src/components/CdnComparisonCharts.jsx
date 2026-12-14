import React from 'react';

const POLICY_META = [
  { key: 'FIFO', label: 'FIFO', color: '#6b7280' },
  { key: 'LRU', label: 'LRU', color: '#2563eb' },
  { key: 'LFU', label: 'LFU', color: '#059669' },
];

/**
 * Algorithm Comparison Charts for FIFO, LRU, and LFU:
 * 1. Hit Rate & Origin Bandwidth Saved (%) grouped bars
 * 2. Cumulative Hit Rate progression line chart over the request stream
 * 3. Origin Server Requests & Evictions load bars
 */
export default function CdnComparisonCharts({ statsByPolicy, tracesByPolicy, cursor }) {
  const maxOrigin = Math.max(
    1,
    ...POLICY_META.map((p) => statsByPolicy[p.key]?.originRequests ?? 0),
  );
  const maxEvictions = Math.max(
    1,
    ...POLICY_META.map((p) => statsByPolicy[p.key]?.evictionCount ?? 0),
  );

  // Build cumulative hit-rate points up to current cursor
  const stepCount = Math.max(1, cursor);
  const width = 560;
  const height = 190;
  const padL = 38;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const buildPolyline = (policyKey) => {
    const trace = tracesByPolicy?.[policyKey] || [];
    const limit = Math.min(cursor, trace.length);
    if (limit === 0) return '';
    const points = [];
    for (let i = 0; i < limit; i += 1) {
      const x = limit === 1 ? padL : padL + (i / (Math.max(1, limit - 1))) * plotW;
      const y = padT + (1 - (trace[i].cumulativeHitRate || 0) / 100) * plotH;
      points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return points.join(' ');
  };

  return (
    <div className="cdn-charts-grid">
      {/* Chart 1: Hit Rate & Bandwidth Saved */}
      <div className="cdn-chart-card">
        <div className="cdn-chart-header">
          <h4>Cache Hit Rate & Origin Bandwidth Saved (%)</h4>
          <span className="muted">Higher is better</span>
        </div>
        <div className="cdn-bar-groups">
          {POLICY_META.map((p) => {
            const s = statsByPolicy[p.key];
            return (
              <div key={p.key} className="cdn-bar-group">
                <div className="cdn-bar-group-label">
                  <span className="policy-dot" style={{ background: p.color }} />
                  <strong>{p.label}</strong>
                </div>
                <div className="cdn-dual-bars">
                  <div className="cdn-mini-bar-row">
                    <span className="cdn-mini-label">Hit Rate</span>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${Math.max(2, Math.min(100, s.hitRate))}%`,
                          background: p.color,
                        }}
                      />
                    </div>
                    <span className="cdn-mini-val">{s.hitRate}%</span>
                  </div>
                  <div className="cdn-mini-bar-row">
                    <span className="cdn-mini-label">BW Saved</span>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${Math.max(2, Math.min(100, s.bandwidthSavedPercent))}%`,
                          background: p.color,
                          opacity: 0.65,
                        }}
                      />
                    </div>
                    <span className="cdn-mini-val">{s.bandwidthSavedPercent}%</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chart 2: Cumulative Hit Rate Over Time */}
      <div className="cdn-chart-card">
        <div className="cdn-chart-header">
          <h4>Hit Rate Progression Over Request Stream</h4>
          <div className="cdn-legend">
            {POLICY_META.map((p) => (
              <span key={p.key} className="cdn-legend-item">
                <span className="policy-dot" style={{ background: p.color }} />
                {p.label}
              </span>
            ))}
          </div>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="cdn-line-svg" role="img" aria-label="Hit rate progression line chart">
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = padT + (1 - tick / 100) * plotH;
            return (
              <g key={tick}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#e5e7eb" strokeWidth="1" />
                <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#6b7280">
                  {tick}%
                </text>
              </g>
            );
          })}

          {cursor > 0 ? (
            POLICY_META.map((p) => {
              const pts = buildPolyline(p.key);
              if (!pts) return null;
              return (
                <polyline
                  key={p.key}
                  fill="none"
                  stroke={p.color}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={pts}
                />
              );
            })
          ) : (
            <text
              x={width / 2}
              y={height / 2}
              textAnchor="middle"
              fontSize="12"
              fill="#9ca3af"
            >
              Start simulation to plot hit rate curve
            </text>
          )}

          <text x={padL} y={height - 6} fontSize="10" fill="#6b7280">
            Req #1
          </text>
          <text x={width - padR} y={height - 6} textAnchor="end" fontSize="10" fill="#6b7280">
            Req #{stepCount}
          </text>
        </svg>
      </div>

      {/* Chart 3: Origin Requests & Evictions */}
      <div className="cdn-chart-card cdn-chart-wide">
        <div className="cdn-chart-header">
          <h4>Origin Server Requests & Cache Evictions</h4>
          <span className="muted">Lower is better (fewer misses and evictions)</span>
        </div>
        <div className="cdn-load-grid">
          {POLICY_META.map((p) => {
            const s = statsByPolicy[p.key];
            const originPct = (s.originRequests / maxOrigin) * 100;
            const evictPct = (s.evictionCount / maxEvictions) * 100;
            return (
              <div key={p.key} className="cdn-load-col">
                <div className="cdn-load-head">
                  <span className="policy-dot" style={{ background: p.color }} />
                  <strong>{p.label}</strong>
                </div>
                <div className="cdn-mini-bar-row">
                  <span className="cdn-mini-label">Origin Req</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${Math.max(4, originPct)}%`,
                        background: '#dc2626',
                        opacity: 0.85,
                      }}
                    />
                  </div>
                  <span className="cdn-mini-val">{s.originRequests}</span>
                </div>
                <div className="cdn-mini-bar-row">
                  <span className="cdn-mini-label">Evictions</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${s.evictionCount === 0 ? 0 : Math.max(4, evictPct)}%`,
                        background: '#d97706',
                      }}
                    />
                  </div>
                  <span className="cdn-mini-val">{s.evictionCount}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
