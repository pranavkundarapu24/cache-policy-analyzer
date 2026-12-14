import React, { useEffect, useState } from 'react';
import { fetchHealth } from './api.js';
import SimulatorPanel from './components/SimulatorPanel.jsx';
import BenchmarkPanel from './components/BenchmarkPanel.jsx';
import CdnEdgeSimulatorPanel from './components/CdnEdgeSimulatorPanel.jsx';

export default function App() {
  const [activeTab, setActiveTab] = useState('cdn');
  const [health, setHealth] = useState({ status: 'checking' });

  useEffect(() => {
    fetchHealth()
      .then((data) => setHealth({ ...data, status: 'online' }))
      .catch(() => setHealth({ status: 'offline' }));
  }, []);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>Team 15 — CachePolicyAnalyzer</h1>
          <p className="subtitle">
            CDN Edge Cache Serving Video Thumbnails (Hotstar / Netflix-style) · FIFO vs. LRU vs. LFU
          </p>
        </div>
        <div className={`api-status api-${health.status}`}>
          API: {health.status === 'online' ? 'Connected' : health.status === 'checking' ? 'Checking...' : 'Offline'}
        </div>
      </header>

      <nav className="tabs">
        <button
          type="button"
          className={activeTab === 'cdn' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('cdn')}
        >
          CDN Edge Cache Simulator
        </button>
        <button
          type="button"
          className={activeTab === 'simulator' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('simulator')}
        >
          1. Trace Simulator
        </button>
        <button
          type="button"
          className={activeTab === 'benchmarks' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('benchmarks')}
        >
          2. Benchmark Suite
        </button>
      </nav>

      <main>
        {activeTab === 'cdn' && <CdnEdgeSimulatorPanel />}
        {activeTab === 'simulator' && <SimulatorPanel />}
        {activeTab === 'benchmarks' && <BenchmarkPanel />}
      </main>
    </div>
  );
}
