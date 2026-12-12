import React, { useState } from 'react';
import { runBenchmarks } from '../api.js';

const POLICIES = ['FIFO', 'LRU', 'LFU'];

export default function BenchmarkPanel() {
  const [capacity, setCapacity] = useState(50);
  const [totalRequests, setTotalRequests] = useState(20000);
  const [catalogSize, setCatalogSize] = useState(1000);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRun = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await runBenchmarks({
        capacity: Number(capacity),
        totalRequests: Number(totalRequests),
        catalogSize: Number(catalogSize),
      });
      setReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <h2>CDN Thumbnail Benchmark Suite (FIFO vs. LRU vs. LFU)</h2>
        <p className="muted">
          Runs live synthetic Hotstar/Netflix edge request streams on the backend to quantify the trade-off across workloads.
        </p>
      </div>

      <form className="controls-grid" onSubmit={handleRun}>
        <label className="field field-small">
          <span>Cache Capacity</span>
          <input
            type="number"
            min="1"
            max="5000"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
          />
        </label>

        <label className="field field-small">
          <span>Requests (N)</span>
          <input
            type="number"
            min="100"
            max="200000"
            step="1"
            value={totalRequests}
            onChange={(e) => setTotalRequests(e.target.value)}
          />
        </label>

        <label className="field field-small">
          <span>Thumbnail Catalog</span>
          <input
            type="number"
            min="10"
            max="50000"
            step="1"
            value={catalogSize}
            onChange={(e) => setCatalogSize(e.target.value)}
          />
        </label>

        <div className="actions">
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Benchmarking...' : 'Run Live Benchmark'}
          </button>
        </div>
      </form>

      {error && <div className="error-box">{error}</div>}

      {report && (
        <div className="benchmark-list">
          {report.scenarios.map((scenario) => (
            <div key={scenario.id} className="scenario-card">
              <div className="scenario-head">
                <div>
                  <h3>{scenario.title}</h3>
                  <p className="muted">{scenario.description}</p>
                </div>
                <div className="winner-pill">
                  Winner: <strong>{scenario.winner}</strong>{' '}
                  {scenario.gapVsFifoPercentPoints > 0
                    ? `(+${scenario.gapVsFifoPercentPoints}% pts vs FIFO)`
                    : `(+${scenario.gapVsLowestPercentPoints ?? 0}% pts vs ${scenario.lowestPolicy || 'lowest'})`}
                </div>
              </div>

              <div className="bars-wrap">
                {POLICIES.map((policy) => {
                  const stats = scenario.policies[policy];
                  return (
                    <div key={policy} className="bar-row">
                      <div className="bar-label">
                        <strong>{policy}</strong>
                        <span className="muted">{stats.hitRate}%</span>
                      </div>
                      <div className="bar-track">
                        <div
                          className={`bar-fill bar-${policy.toLowerCase()}`}
                          style={{ width: `${Math.max(2, Math.min(100, stats.hitRate))}%` }}
                        />
                      </div>
                      <div className="bar-meta">
                        {stats.hits.toLocaleString()} hits · {stats.evictionCount.toLocaleString()} evictions ·{' '}
                        {stats.elapsedMs} ms
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
