import React, { useEffect, useState } from 'react';
import { fetchPresets, runSimulation } from '../api.js';

const POLICIES = ['FIFO', 'LRU', 'LFU'];
const POLICY_LABELS = {
  FIFO: 'FIFO (Naive Baseline)',
  LRU: 'LRU (Least Recently Used)',
  LFU: 'LFU (Least Frequently Used)',
};

export default function SimulatorPanel() {
  const [presets, setPresets] = useState([]);
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [capacity, setCapacity] = useState(2);
  const [sequenceInput, setSequenceInput] = useState('A, B, A, C');
  const [simulation, setSimulation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchPresets()
      .then(async (data) => {
        if (!active) return;
        const list = data.presets || [];
        setPresets(list);
        if (list.length > 0) {
          const first = list[0];
          setSelectedPresetId(first.id);
          setCapacity(first.capacity);
          setSequenceInput(first.sequence.join(', '));
          const sim = await runSimulation({
            capacity: first.capacity,
            sequence: first.sequence,
          });
          if (active) setSimulation(sim);
        }
      })
      .catch((err) => {
        if (active) setError(`Failed to load presets: ${err.message}`);
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePresetChange = (e) => {
    const id = e.target.value;
    setSelectedPresetId(id);
    const preset = presets.find((p) => p.id === id);
    if (preset) {
      setCapacity(preset.capacity);
      setSequenceInput(preset.sequence.join(', '));
    }
  };

  const handleRun = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await runSimulation({
        capacity: Number(capacity),
        sequence: sequenceInput,
      });
      setSimulation(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const activePreset = presets.find((p) => p.id === selectedPresetId);
  const traceLength = simulation?.results?.FIFO?.trace?.length || 0;

  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Interactive CDN Edge Cache Trace Simulator</h2>
        <p className="muted">
          Feed any thumbnail key sequence and compare FIFO, LRU, and LFU eviction decisions step by step.
        </p>
      </div>

      <form className="controls-grid" onSubmit={handleRun}>
        <label className="field">
          <span>Scenario Preset</span>
          <select value={selectedPresetId} onChange={handlePresetChange}>
            {presets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field field-small">
          <span>Edge Capacity (slots)</span>
          <input
            type="number"
            min="0"
            max="10000"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
          />
        </label>

        <label className="field field-wide">
          <span>Thumbnail Access Sequence (comma or space separated)</span>
          <textarea
            rows={2}
            value={sequenceInput}
            onChange={(e) => setSequenceInput(e.target.value)}
            placeholder="e.g. ipl-live.webp, stranger-ep1.webp, ipl-live.webp, kalki.webp"
          />
        </label>

        <div className="actions">
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Running...' : 'Run Simulation'}
          </button>
          {activePreset && <span className="preset-note">{activePreset.description}</span>}
        </div>
      </form>

      {error && <div className="error-box">{error}</div>}

      {simulation && (
        <>
          <div className="cards-grid">
            {POLICIES.map((policy) => {
              const r = simulation.results[policy];
              return (
                <div key={policy} className={`metric-card policy-${policy.toLowerCase()}`}>
                  <div className="metric-card-title">{POLICY_LABELS[policy]}</div>
                  <div className="metric-big">{r.hitRate}% hit rate</div>
                  <div className="metric-sub">
                    {r.hits} hits / {r.misses} misses · {r.evictionCount} evictions · {r.elapsedMs} ms
                  </div>
                  <div className="cache-state">
                    <span className="cache-label">Final Cache:</span>{' '}
                    {r.finalCache && r.finalCache.length > 0 ? (
                      r.finalCache.map((entry) => (
                        <code key={entry.key} className="cache-pill">
                          {entry.key}
                          {entry.freq !== undefined ? ` (${entry.freq})` : ''}
                        </code>
                      ))
                    ) : (
                      <span className="muted">empty</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {simulation.traceIncluded && traceLength > 0 ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Step</th>
                    <th>Thumbnail Key</th>
                    <th>FIFO (Naive)</th>
                    <th>LRU</th>
                    <th>LFU</th>
                    <th>Divergence</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: traceLength }, (_, idx) => {
                    const fifoStep = simulation.results.FIFO.trace[idx];
                    const lruStep = simulation.results.LRU.trace[idx];
                    const lfuStep = simulation.results.LFU.trace[idx];
                    const diverged =
                      fifoStep.outcome !== lruStep.outcome ||
                      lruStep.outcome !== lfuStep.outcome ||
                      fifoStep.evicted !== lruStep.evicted ||
                      lruStep.evicted !== lfuStep.evicted;

                    return (
                      <tr key={idx} className={diverged ? 'row-diverged' : ''}>
                        <td>#{fifoStep.step}</td>
                        <td>
                          <code>{fifoStep.key}</code>
                        </td>
                        {[fifoStep, lruStep, lfuStep].map((s, pIdx) => (
                          <td key={pIdx}>
                            <span className={`badge badge-${s.outcome}`}>{s.outcome}</span>
                            {s.evicted !== null && (
                              <span className="evict-tag">evicted: {s.evicted}</span>
                            )}
                          </td>
                        ))}
                        <td>{diverged ? 'Policy divergence' : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">
              Per-step trace table is omitted for sequences longer than 500 requests; summary metrics above remain exact.
            </p>
          )}
        </>
      )}
    </section>
  );
}
