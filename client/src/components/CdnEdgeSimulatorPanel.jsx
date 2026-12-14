import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchCdnCatalog,
  generateCdnWorkload,
  runCdnSimulation,
} from '../api.js';
import ThumbnailImage from './ThumbnailImage.jsx';
import CdnComparisonCharts from './CdnComparisonCharts.jsx';

const POLICIES = ['FIFO', 'LRU', 'LFU'];

const POLICY_INFO = {
  FIFO: {
    name: 'FIFO',
    fullName: 'First-In, First-Out',
    evictionReason: 'Evicted oldest-inserted thumbnail',
    badgeClass: 'policy-fifo',
  },
  LRU: {
    name: 'LRU',
    fullName: 'Least Recently Used',
    evictionReason: 'Evicted least recently used thumbnail',
    badgeClass: 'policy-lru',
  },
  LFU: {
    name: 'LFU',
    fullName: 'Least Frequently Used',
    evictionReason: 'Evicted least frequently accessed thumbnail',
    badgeClass: 'policy-lfu',
  },
};

const SPEED_OPTIONS = [
  { label: '0.5x', ms: 1400 },
  { label: '1x', ms: 750 },
  { label: '2x', ms: 380 },
  { label: '4x', ms: 180 },
  { label: '8x', ms: 85 },
];

function formatBandwidth(kb) {
  if (kb >= 1024) {
    return `${(kb / 1024).toFixed(2)} MB`;
  }
  return `${kb.toLocaleString()} KB`;
}

function computeStatsUpToCursor(trace, cursor) {
  const limit = Math.min(cursor, trace.length);
  if (limit === 0) {
    return {
      totalRequests: 0,
      hits: 0,
      misses: 0,
      hitRate: 0,
      missRate: 0,
      originRequests: 0,
      evictionCount: 0,
      totalBandwidthKB: 0,
      originBandwidthSavedKB: 0,
      bandwidthSavedPercent: 0,
    };
  }

  let hits = 0;
  let misses = 0;
  let evictionCount = 0;
  let totalBandwidthKB = 0;
  let originBandwidthSavedKB = 0;

  for (let i = 0; i < limit; i += 1) {
    const step = trace[i];
    const sizeKB = step.sizeKB || 128;
    totalBandwidthKB += sizeKB;
    if (step.outcome === 'hit') {
      hits += 1;
      originBandwidthSavedKB += sizeKB;
    } else {
      misses += 1;
    }
    if (step.evicted !== null) {
      evictionCount += 1;
    }
  }

  const hitRate = Number(((hits / limit) * 100).toFixed(2));
  const missRate = Number(((misses / limit) * 100).toFixed(2));
  const bandwidthSavedPercent =
    totalBandwidthKB === 0
      ? 0
      : Number(((originBandwidthSavedKB / totalBandwidthKB) * 100).toFixed(2));

  return {
    totalRequests: limit,
    hits,
    misses,
    hitRate,
    missRate,
    originRequests: misses,
    evictionCount,
    totalBandwidthKB,
    originBandwidthSavedKB,
    bandwidthSavedPercent,
  };
}

export default function CdnEdgeSimulatorPanel() {
  const [mode, setMode] = useState('auto'); // 'auto' | 'manual'
  const [catalog, setCatalog] = useState([]);
  const [categories, setCategories] = useState(['All']);
  const [profiles, setProfiles] = useState([]);
  const [selectedProfile, setSelectedProfile] = useState('prime-time');
  const [requestCount, setRequestCount] = useState(80);
  const [capacity, setCapacity] = useState(5);
  const [activePolicy, setActivePolicy] = useState('LRU');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Automatic Mode state
  const [workload, setWorkload] = useState(null);
  const [simulation, setSimulation] = useState(null);
  const [cursor, setCursor] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [speedMs, setSpeedMs] = useState(750);

  // Manual Mode state
  const [selectedVideoId, setSelectedVideoId] = useState(null);
  const [manualRequests, setManualRequests] = useState([]);
  const [manualSimulation, setManualSimulation] = useState(null);
  const [manualSubmitting, setManualSubmitting] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const catalogById = useMemo(
    () => Object.fromEntries(catalog.map((item) => [item.id, item])),
    [catalog],
  );

  const loadNewWorkloadAndSimulate = useCallback(
    async ({ profile, count, cap, autoStart = false }) => {
      setLoading(true);
      setError('');
      setIsRunning(false);
      try {
        const wl = await generateCdnWorkload({
          profile,
          requestCount: count,
        });
        const sim = await runCdnSimulation({
          capacity: cap,
          sequence: wl.sequence,
        });
        setWorkload(wl);
        setSimulation(sim);
        setCursor(0);
        setIsRunning(autoStart);
      } catch (err) {
        setError(err.message || 'Failed to load CDN simulation.');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Initial load
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchCdnCatalog()
      .then(async (data) => {
        if (!mounted) return;
        setCatalog(data.catalog || []);
        setCategories(data.categories || ['All']);
        setProfiles(data.profiles || []);
        const wl = await generateCdnWorkload({
          profile: 'prime-time',
          requestCount: 80,
          seed: 2026,
        });
        const sim = await runCdnSimulation({
          capacity: 5,
          sequence: wl.sequence,
        });
        if (!mounted) return;
        setWorkload(wl);
        setSimulation(sim);
        setCursor(0);
        setIsRunning(true);
      })
      .catch((err) => {
        if (mounted) setError(err.message || 'Failed to initialize CDN simulator.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const autoTotalSteps = workload?.requests?.length || 0;

  // Automatic Mode playback timer
  useEffect(() => {
    if (mode !== 'auto' || !isRunning || !simulation || autoTotalSteps === 0) return undefined;
    if (cursor >= autoTotalSteps) {
      setIsRunning(false);
      return undefined;
    }

    const timer = setTimeout(() => {
      setCursor((prev) => {
        const next = Math.min(autoTotalSteps, prev + 1);
        if (next >= autoTotalSteps) {
          setIsRunning(false);
        }
        return next;
      });
    }, speedMs);

    return () => clearTimeout(timer);
  }, [mode, isRunning, cursor, autoTotalSteps, speedMs, simulation]);

  const handleModeChange = (nextMode) => {
    if (nextMode === mode) return;
    setIsRunning(false);
    setError('');
    setMode(nextMode);
  };

  const handleCapacityChange = async (newCapValue) => {
    const parsed = Math.max(1, Math.min(12, Number(newCapValue) || 1));
    setCapacity(parsed);
    setIsRunning(false);
    setError('');

    if (mode === 'manual') {
      if (manualRequests.length === 0) return;
      try {
        const sim = await runCdnSimulation({
          capacity: parsed,
          sequence: manualRequests.map((r) => r.videoId),
        });
        setManualSimulation(sim);
      } catch (err) {
        setError(err.message || 'Failed to update cache capacity.');
      }
      return;
    }

    if (!workload?.sequence?.length) return;
    try {
      const sim = await runCdnSimulation({
        capacity: parsed,
        sequence: workload.sequence,
      });
      setSimulation(sim);
      setCursor(0);
    } catch (err) {
      setError(err.message || 'Failed to update cache capacity.');
    }
  };

  const handleGenerateWorkload = () => {
    loadNewWorkloadAndSimulate({
      profile: selectedProfile,
      count: requestCount,
      cap: capacity,
      autoStart: true,
    });
  };

  const handleReset = () => {
    setIsRunning(false);
    setError('');
    if (mode === 'manual') {
      setManualRequests([]);
      setManualSimulation(null);
      return;
    }
    setCursor(0);
  };

  const handleStepForward = () => {
    if (!simulation || cursor >= autoTotalSteps) return;
    setIsRunning(false);
    setCursor((prev) => Math.min(autoTotalSteps, prev + 1));
  };

  const handleFinishAll = () => {
    if (!simulation) return;
    setIsRunning(false);
    setCursor(autoTotalSteps);
  };

  // Automatic Mode quick manual append (preserves existing behavior)
  const handleAutoGalleryRequest = async (video) => {
    if (!workload) return;
    setIsRunning(false);
    const nextStep = workload.requests.length + 1;
    const newReq = {
      step: nextStep,
      videoId: video.id,
      userId: 'user_interactive',
      location: 'Live Dashboard · Manual',
      trafficType: 'Manual Request',
    };
    const nextRequests = [...workload.requests, newReq];
    const nextSequence = nextRequests.map((r) => r.videoId);
    try {
      const sim = await runCdnSimulation({
        capacity,
        sequence: nextSequence,
      });
      setWorkload({
        ...workload,
        requestCount: nextRequests.length,
        requests: nextRequests,
        sequence: nextSequence,
      });
      setSimulation(sim);
      setCursor(nextRequests.length);
    } catch (err) {
      setError(err.message || 'Failed to simulate manual request.');
    }
  };

  // Manual Mode: single-thumbnail request using backend FIFO/LRU/LFU simulation
  const handleManualModeRequest = async () => {
    if (!selectedVideoId || manualSubmitting) return;
    const selectedVideo = catalogById[selectedVideoId];
    if (!selectedVideo) return;

    setManualSubmitting(true);
    setError('');

    const nextStep = manualRequests.length + 1;
    const newReq = {
      step: nextStep,
      videoId: selectedVideoId,
      userId: 'user_manual',
      location: 'Manual Selection Mode',
      trafficType: 'Manual Request',
    };
    const nextRequests = [...manualRequests, newReq];
    const nextSequence = nextRequests.map((r) => r.videoId);

    try {
      const sim = await runCdnSimulation({
        capacity,
        sequence: nextSequence,
      });
      setManualRequests(nextRequests);
      setManualSimulation(sim);
    } catch (err) {
      setError(err.message || 'Failed to process manual thumbnail request.');
    } finally {
      setManualSubmitting(false);
    }
  };

  // Unified active view values derived from current mode
  const activeSimulation = mode === 'manual' ? manualSimulation : simulation;
  const activeRequestsList = mode === 'manual' ? manualRequests : workload?.requests || [];
  const activeCursor = mode === 'manual' ? manualRequests.length : cursor;
  const totalSteps = mode === 'manual' ? manualRequests.length : autoTotalSteps;

  const activeTrace = activeSimulation?.results?.[activePolicy]?.trace || [];
  const currentStepData = activeCursor > 0 ? activeTrace[activeCursor - 1] : null;
  const currentRequest = activeCursor > 0 ? activeRequestsList[activeCursor - 1] : null;
  const currentVideo = currentRequest ? catalogById[currentRequest.videoId] : null;
  const currentCacheEntries = currentStepData?.cacheState || [];
  const cachedKeySet = useMemo(
    () => new Set(currentCacheEntries.map((e) => e.key)),
    [currentCacheEntries],
  );

  // Recent eviction (either current step or last step that had an eviction)
  const lastEvictionStep = useMemo(() => {
    for (let i = Math.min(activeCursor, activeTrace.length) - 1; i >= 0; i -= 1) {
      if (activeTrace[i].evicted !== null) {
        return activeTrace[i];
      }
    }
    return null;
  }, [activeTrace, activeCursor]);

  const statsByPolicy = useMemo(() => {
    const out = {};
    for (const p of POLICIES) {
      const trace = activeSimulation?.results?.[p]?.trace || [];
      out[p] = computeStatsUpToCursor(trace, activeCursor);
    }
    return out;
  }, [activeSimulation, activeCursor]);

  const tracesByPolicy = useMemo(
    () => ({
      FIFO: activeSimulation?.results?.FIFO?.trace || [],
      LRU: activeSimulation?.results?.LRU?.trace || [],
      LFU: activeSimulation?.results?.LFU?.trace || [],
    }),
    [activeSimulation],
  );

  const leaderPolicy = useMemo(() => {
    if (activeCursor === 0) return null;
    return [...POLICIES].sort((a, b) => {
      const sa = statsByPolicy[a];
      const sb = statsByPolicy[b];
      if (sb.hitRate !== sa.hitRate) return sb.hitRate - sa.hitRate;
      if (sb.originBandwidthSavedKB !== sa.originBandwidthSavedKB) {
        return sb.originBandwidthSavedKB - sa.originBandwidthSavedKB;
      }
      return sa.evictionCount - sb.evictionCount;
    })[0];
  }, [statsByPolicy, activeCursor]);

  const recentFeedItems = useMemo(() => {
    if (activeCursor === 0) return [];
    const startIdx = mode === 'manual' ? 0 : Math.max(0, activeCursor - 25);
    const slice = activeRequestsList.slice(startIdx, activeCursor);
    return [...slice].reverse();
  }, [activeRequestsList, activeCursor, mode]);

  const filteredCatalog = useMemo(() => {
    if (selectedCategory === 'All') return catalog;
    return catalog.filter((item) => item.category === selectedCategory);
  }, [catalog, selectedCategory]);

  const selectedManualVideo = selectedVideoId ? catalogById[selectedVideoId] : null;
  const activeStats = statsByPolicy[activePolicy];
  const isMiss = currentStepData?.outcome === 'miss';
  const isHit = currentStepData?.outcome === 'hit';
  const evictedVideo = currentStepData?.evicted ? catalogById[currentStepData.evicted] : null;
  const lastEvictedVideo = lastEvictionStep?.evicted ? catalogById[lastEvictionStep.evicted] : null;

  return (
    <section className="panel cdn-panel">
      <div className="cdn-top-header">
        <div>
          <div className="cdn-eyebrow">STREAMING EDGE MONITORING · NETFLIX / DISNEY+ HOTSTAR MODEL</div>
          <h2>CDN Edge Cache Simulator</h2>
          <p className="muted">
            Watch how a regional CDN edge server caches popular video thumbnails locally to absorb traffic spikes and cut origin server load.
          </p>
        </div>
        <div className="cdn-progress-pill">
          <span>{mode === 'manual' ? 'Manual Mode Requests' : 'Stream Progress'}</span>
          <strong>
            {mode === 'manual'
              ? `${activeCursor} request${activeCursor === 1 ? '' : 's'} sent`
              : `${activeCursor} / ${totalSteps} requests`}
          </strong>
          <div className="cdn-progress-track">
            <div
              className="cdn-progress-fill"
              style={{
                width:
                  mode === 'manual'
                    ? `${activeCursor > 0 ? 100 : 0}%`
                    : `${totalSteps ? (activeCursor / totalSteps) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}

      {/* Controls Bar */}
      <div className="cdn-controls-panel">
        <div className="mode-switcher-row">
          <div className="mode-switcher-label">
            <strong>Simulation Mode</strong>
            <span className="muted">
              {mode === 'auto'
                ? 'Automatic Mode generates realistic user traffic and streams requests continuously.'
                : 'Manual Mode lets you click any thumbnail in the gallery and send one request at a time.'}
            </span>
          </div>
          <div className="mode-toggle" role="tablist" aria-label="Simulation Mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'auto'}
              className={mode === 'auto' ? 'mode-btn active' : 'mode-btn'}
              onClick={() => handleModeChange('auto')}
            >
              Automatic Mode
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'manual'}
              className={mode === 'manual' ? 'mode-btn active' : 'mode-btn'}
              onClick={() => handleModeChange('manual')}
            >
              Manual Mode
            </button>
          </div>
        </div>

        {mode === 'auto' ? (
          <div className="cdn-playback-actions">
            <button
              type="button"
              className="btn-primary"
              disabled={loading || !simulation}
              onClick={() => {
                if (cursor >= autoTotalSteps) {
                  setCursor(0);
                  setIsRunning(true);
                } else {
                  setIsRunning((r) => !r);
                }
              }}
            >
              {isRunning
                ? 'Pause Simulation'
                : cursor >= autoTotalSteps
                  ? 'Replay Simulation'
                  : cursor > 0
                    ? 'Resume Simulation'
                    : 'Start Simulation'}
            </button>

            <button
              type="button"
              className="btn-secondary"
              disabled={loading || !simulation || cursor >= autoTotalSteps}
              onClick={handleStepForward}
            >
              Step +1
            </button>

            <button
              type="button"
              className="btn-secondary"
              disabled={loading || !simulation || cursor >= autoTotalSteps}
              onClick={handleFinishAll}
            >
              Run All ({autoTotalSteps})
            </button>

            <button
              type="button"
              className="btn-secondary"
              disabled={loading || !simulation}
              onClick={handleReset}
            >
              Reset
            </button>

            <button
              type="button"
              className="btn-accent"
              disabled={loading}
              onClick={handleGenerateWorkload}
            >
              Generate Another Workload
            </button>
          </div>
        ) : (
          <div className="manual-action-bar">
            <div className="manual-selected-summary">
              {selectedManualVideo ? (
                <>
                  <div className="manual-mini-thumb-wrap">
                    <ThumbnailImage video={selectedManualVideo} className="manual-mini-thumb" />
                  </div>
                  <div>
                    <div className="manual-selected-label">Selected Thumbnail</div>
                    <div className="manual-selected-title">{selectedManualVideo.title}</div>
                    <div className="manual-selected-meta">
                      <code>{selectedManualVideo.id}</code> · {selectedManualVideo.category} ·{' '}
                      <span
                        className={`cache-status-pill ${
                          cachedKeySet.has(selectedManualVideo.id) ? 'status-cached' : 'status-uncached'
                        }`}
                      >
                        {cachedKeySet.has(selectedManualVideo.id) ? 'Cached' : 'Not Cached'}
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="manual-empty-selection">
                  <strong>No thumbnail selected</strong>
                  <span className="muted">
                    Click any thumbnail card in the gallery below to select it, then click{' '}
                    <strong>Request Thumbnail</strong>.
                  </span>
                </div>
              )}
            </div>

            <div className="manual-action-buttons">
              <button
                type="button"
                className="btn-primary btn-request-prominent"
                disabled={!selectedManualVideo || manualSubmitting}
                onClick={handleManualModeRequest}
              >
                {manualSubmitting ? 'Requesting...' : 'Request Thumbnail'}
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={manualSubmitting || (manualRequests.length === 0 && !selectedVideoId)}
                onClick={handleReset}
              >
                Reset Cache & History
              </button>
            </div>
          </div>
        )}

        <div className="cdn-settings-grid">
          <label className="field">
            <span>Visualized Edge Policy</span>
            <div className="segmented-control">
              {POLICIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={activePolicy === p ? `seg-btn active seg-${p.toLowerCase()}` : 'seg-btn'}
                  onClick={() => setActivePolicy(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          </label>

          <label className="field">
            <span>Edge Cache Capacity: <strong>{capacity} thumbnails</strong></span>
            <input
              type="range"
              min="2"
              max="12"
              value={capacity}
              onChange={(e) => handleCapacityChange(e.target.value)}
            />
          </label>

          {mode === 'auto' && (
            <>
              <label className="field">
                <span>Workload Pattern</span>
                <select
                  value={selectedProfile}
                  onChange={(e) => setSelectedProfile(e.target.value)}
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Requests in Stream</span>
                <select
                  value={requestCount}
                  onChange={(e) => setRequestCount(Number(e.target.value))}
                >
                  {[50, 80, 120, 160].map((n) => (
                    <option key={n} value={n}>
                      {n} requests
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Simulation Speed</span>
                <div className="segmented-control">
                  {SPEED_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      className={speedMs === opt.ms ? 'seg-btn active' : 'seg-btn'}
                      onClick={() => setSpeedMs(opt.ms)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </label>
            </>
          )}
        </div>
      </div>

      {/* Request Flow & Origin Server Indicator */}
      <div className="cdn-pipeline-grid">
        {/* Incoming Request Node */}
        <div className="pipeline-card">
          <div className="pipeline-label">1. INCOMING VIEWER REQUEST</div>
          {currentRequest && currentVideo ? (
            <div className="pipeline-req-body">
              <div className="pipeline-thumb-wrap">
                <ThumbnailImage video={currentVideo} className="pipeline-thumb" />
              </div>
              <div className="pipeline-req-meta">
                <div className="pipeline-req-title">{currentVideo.title}</div>
                <div className="muted">
                  <code>{currentVideo.id}</code> · {currentVideo.category} · {currentVideo.sizeKB} KB
                </div>
                <div className="pipeline-user-row">
                  <span className="user-pill">{currentRequest.userId}</span>
                  <span className="muted">{currentRequest.location}</span>
                  <span className="traffic-pill">{currentRequest.trafficType}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="pipeline-empty">
              {mode === 'manual' ? (
                <>
                  Select a thumbnail from the gallery below and click{' '}
                  <strong>Request Thumbnail</strong> to test one edge request.
                </>
              ) : (
                <>
                  Press <strong>Start Simulation</strong> or <strong>Step +1</strong> to begin
                  streaming thumbnail requests.
                </>
              )}
            </div>
          )}
        </div>

        {/* Edge Cache Status Node */}
        <div
          className={`pipeline-card pipeline-edge ${
            isHit ? 'status-hit' : isMiss ? 'status-miss' : ''
          }`}
        >
          <div className="pipeline-label">2. CDN EDGE SERVER ({activePolicy})</div>
          {currentStepData ? (
            <div className="edge-status-body">
              <div className={`outcome-banner ${isHit ? 'banner-hit' : 'banner-miss'}`}>
                {isHit ? 'EDGE CACHE HIT' : 'EDGE CACHE MISS'}
              </div>
              <p className="edge-status-detail">
                {isHit
                  ? `Served "${currentVideo?.title}" directly from edge memory (~6 ms latency, 0 KB origin fetch).`
                  : `Not in edge cache — fetching from Origin Server and inserting into ${activePolicy} cache.`}
              </p>
              {evictedVideo && (
                <div className="eviction-alert">
                  <strong>EVICTED:</strong> {evictedVideo.title} (<code>{evictedVideo.id}</code>) ·{' '}
                  {POLICY_INFO[activePolicy].evictionReason}
                </div>
              )}
              <div className="cross-policy-strip">
                {POLICIES.map((p) => {
                  const pStep = tracesByPolicy[p]?.[activeCursor - 1];
                  if (!pStep) return null;
                  return (
                    <span
                      key={p}
                      className={`mini-policy-pill ${
                        pStep.outcome === 'hit' ? 'mini-hit' : 'mini-miss'
                      }`}
                    >
                      {p}: {pStep.outcome.toUpperCase()}
                      {pStep.evicted ? ` (evicted ${pStep.evicted})` : ''}
                    </span>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="pipeline-empty">
              Edge cache holds up to <strong>{capacity}</strong> hot thumbnails using{' '}
              <strong>{POLICY_INFO[activePolicy].fullName}</strong>.
            </div>
          )}
        </div>

        {/* Origin Server Indicator */}
        <div className={`pipeline-card pipeline-origin ${isMiss ? 'origin-active' : 'origin-idle'}`}>
          <div className="pipeline-label">3. ORIGIN SERVER INDICATOR</div>
          <div className="origin-indicator-row">
            <span className={`origin-dot ${isMiss ? 'dot-busy' : 'dot-idle'}`} />
            <strong>
              {isMiss
                ? 'ORIGIN FETCH ACTIVE'
                : currentStepData
                  ? 'STANDBY — SERVED AT EDGE'
                  : 'ORIGIN READY'}
            </strong>
          </div>
          <p className="edge-status-detail">
            {isMiss
              ? `Origin transferring ${currentVideo?.sizeKB || 128} KB thumbnail (${currentVideo?.id}) to edge cache (~145 ms RTT).`
              : currentStepData
                ? 'Zero origin bandwidth consumed on this request.'
                : 'Origin only serves thumbnails on Edge Cache Misses.'}
          </p>
          <div className="origin-counters">
            <div>
              <span className="muted">Origin Requests ({activePolicy})</span>
              <strong>{activeStats.originRequests}</strong>
            </div>
            <div>
              <span className="muted">Bandwidth Saved</span>
              <strong className="text-green">
                {formatBandwidth(activeStats.originBandwidthSavedKB)}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* CDN Edge Cache Visualization (Thumbnail Cards) */}
      <div className="cdn-section-block">
        <div className="cdn-section-head">
          <div>
            <h3>
              CDN Edge Cache Visualization · {activePolicy} ({currentCacheEntries.length} / {capacity} slots)
            </h3>
            <p className="muted">
              {activePolicy === 'FIFO' &&
                'Ordered from newest-inserted (left) to oldest-inserted (right — evicted next when full).'}
              {activePolicy === 'LRU' &&
                'Ordered from Most Recently Used (left) to Least Recently Used (right — evicted next when full).'}
              {activePolicy === 'LFU' &&
                'Ordered by highest access frequency (left) to lowest frequency / LRU tie-break (right — evicted next when full).'}
            </p>
          </div>
          {lastEvictedVideo && (
            <div className="last-evicted-chip">
              <span className="badge badge-miss">Last Evicted</span>
              <span>{lastEvictedVideo.title}</span>
              <span className="muted">(step #{lastEvictionStep.step})</span>
            </div>
          )}
        </div>

        <div className="edge-cache-grid">
          {currentCacheEntries.map((entry, idx) => {
            const video = catalogById[entry.key];
            const isCurrentTarget = currentStepData?.key === entry.key;
            const isJustHit = isCurrentTarget && isHit;
            const isJustInserted = isCurrentTarget && isMiss;
            const isNextVictim =
              currentCacheEntries.length >= capacity && idx === currentCacheEntries.length - 1;

            return (
              <div
                key={entry.key}
                className={`cache-slot-card ${
                  isJustHit ? 'slot-hit' : isJustInserted ? 'slot-inserted' : ''
                } ${isNextVictim ? 'slot-victim' : ''}`}
              >
                <div className="slot-top-bar">
                  <span className="slot-rank">Slot #{idx + 1}</span>
                  {isJustHit && <span className="badge badge-hit">HIT</span>}
                  {isJustInserted && <span className="badge badge-inserted">ORIGIN INSERT</span>}
                  {!isJustHit && !isJustInserted && isNextVictim && (
                    <span className="badge badge-victim">NEXT EVICT</span>
                  )}
                </div>
                <div className="slot-thumb-box">
                  <ThumbnailImage video={video} className="slot-thumb-img" />
                </div>
                <div className="slot-body">
                  <div className="slot-title" title={video?.title || entry.key}>
                    {video?.title || entry.key}
                  </div>
                  <div className="slot-meta">
                    <span>{video?.category || 'Thumbnail'}</span>
                    <span>{video?.sizeKB || 128} KB</span>
                  </div>
                  <div className="slot-policy-foot">
                    {activePolicy === 'LFU' && (
                      <span className="freq-pill">Accesses: {entry.freq ?? 1}</span>
                    )}
                    {activePolicy === 'LRU' && (
                      <span className="order-pill">
                        {idx === 0 ? 'Most Recent' : isNextVictim ? 'Least Recent' : `Recency #${idx + 1}`}
                      </span>
                    )}
                    {activePolicy === 'FIFO' && (
                      <span className="order-pill">
                        {idx === 0 ? 'Newest In' : isNextVictim ? 'Oldest In' : `Queue #${idx + 1}`}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {Array.from({ length: Math.max(0, capacity - currentCacheEntries.length) }).map((_, idx) => (
            <div key={`empty-${idx}`} className="cache-slot-card slot-empty">
              <div className="slot-empty-inner">
                <span>Empty Edge Slot</span>
                <small className="muted">Waiting for origin fill</small>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Request Feed / History + Active Stats */}
      <div className="cdn-two-col">
        <div className="cdn-section-block">
          <div className="cdn-section-head">
            <div>
              <h3>{mode === 'manual' ? 'Manual Request History' : 'Live Incoming Request Feed'}</h3>
              <p className="muted">
                {mode === 'manual'
                  ? `History of manually requested thumbnails evaluated against the ${activePolicy} edge cache.`
                  : `Most recent thumbnail requests evaluated against the ${activePolicy} edge cache.`}
              </p>
            </div>
          </div>
          <div className="request-feed-list">
            {recentFeedItems.length === 0 ? (
              <div className="muted feed-empty">
                {mode === 'manual'
                  ? 'No manual requests yet. Select a thumbnail below and click Request Thumbnail.'
                  : 'No requests processed yet. Press Start Simulation!'}
              </div>
            ) : (
              recentFeedItems.map((req) => {
                const video = catalogById[req.videoId];
                const stepTrace = activeTrace[req.step - 1];
                const hit = stepTrace?.outcome === 'hit';
                const evictedMeta = stepTrace?.evicted ? catalogById[stepTrace.evicted] : null;
                return (
                  <div
                    key={`${req.step}-${req.videoId}`}
                    className={`feed-row ${hit ? 'feed-hit' : 'feed-miss'}`}
                  >
                    <div className="feed-step">#{req.step}</div>
                    <div className="feed-thumb-wrap">
                      <ThumbnailImage video={video} className="feed-thumb" />
                    </div>
                    <div className="feed-info">
                      <div className="feed-title">{video?.title || req.videoId}</div>
                      <div className="feed-sub">
                        {mode === 'manual' ? (
                          <>
                            <code>{req.videoId}</code> ·{' '}
                            <span className={hit ? 'text-green' : 'text-red'}>
                              {hit
                                ? 'Origin: Bypassed (Edge Hit)'
                                : `Origin: Fetched (${video?.sizeKB || 128} KB)`}
                            </span>
                          </>
                        ) : (
                          <>
                            <span>{req.userId}</span> · <span>{req.location}</span> ·{' '}
                            <span className="traffic-inline">{req.trafficType}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="feed-outcome">
                      <span className={`badge ${hit ? 'badge-hit' : 'badge-miss'}`}>
                        {hit ? 'EDGE CACHE HIT' : 'EDGE CACHE MISS'}
                      </span>
                      {stepTrace?.evicted && (
                        <span className="evict-tag">
                          evicted: {evictedMeta ? evictedMeta.title : stepTrace.evicted}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Fair Comparison Cards */}
        <div className="cdn-section-block">
          <div className="cdn-section-head">
            <div>
              <h3>FIFO vs. LRU vs. LFU Comparison</h3>
              <p className="muted">
                All three policies evaluated on the exact same {activeCursor}-request stream (capacity {capacity}).
              </p>
            </div>
            {leaderPolicy && (
              <span className="winner-pill">
                Current Leader: <strong>{leaderPolicy}</strong> ({statsByPolicy[leaderPolicy].hitRate}% hit rate)
              </span>
            )}
          </div>

          <div className="cdn-compare-cards">
            {POLICIES.map((p) => {
              const s = statsByPolicy[p];
              const isLeader = leaderPolicy === p;
              return (
                <div
                  key={p}
                  className={`cdn-stat-card policy-${p.toLowerCase()} ${
                    activePolicy === p ? 'stat-card-focused' : ''
                  }`}
                  onClick={() => setActivePolicy(p)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setActivePolicy(p);
                  }}
                >
                  <div className="stat-card-top">
                    <div>
                      <strong>{p}</strong>
                      <span className="muted"> · {POLICY_INFO[p].fullName}</span>
                    </div>
                    {isLeader && <span className="leader-tag">BEST</span>}
                  </div>
                  <div className="stat-metrics-grid">
                    <div>
                      <span className="stat-label">Total Requests</span>
                      <strong className="stat-value">{s.totalRequests}</strong>
                    </div>
                    <div>
                      <span className="stat-label">Cache Hits</span>
                      <strong className="stat-value text-green">{s.hits}</strong>
                    </div>
                    <div>
                      <span className="stat-label">Cache Misses</span>
                      <strong className="stat-value text-red">{s.misses}</strong>
                    </div>
                    <div>
                      <span className="stat-label">Origin Requests</span>
                      <strong className="stat-value">{s.originRequests}</strong>
                    </div>
                    <div>
                      <span className="stat-label">Hit Rate</span>
                      <strong className="stat-value text-green">{s.hitRate}%</strong>
                    </div>
                    <div>
                      <span className="stat-label">Miss Rate</span>
                      <strong className="stat-value text-red">{s.missRate}%</strong>
                    </div>
                    <div>
                      <span className="stat-label">Evictions</span>
                      <strong className="stat-value">{s.evictionCount}</strong>
                    </div>
                    <div>
                      <span className="stat-label">BW Saved</span>
                      <strong className="stat-value">
                        {formatBandwidth(s.originBandwidthSavedKB)} ({s.bandwidthSavedPercent}%)
                      </strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Algorithm Comparison Charts */}
      <div className="cdn-section-block">
        <div className="cdn-section-head">
          <div>
            <h3>Algorithm Comparison Charts</h3>
            <p className="muted">
              Side-by-side visualization of cache efficiency, origin request reduction, and real-time hit-rate progression.
            </p>
          </div>
        </div>
        <CdnComparisonCharts
          statsByPolicy={statsByPolicy}
          tracesByPolicy={tracesByPolicy}
          cursor={activeCursor}
        />
      </div>

      {/* Video Thumbnail Gallery */}
      <div className="cdn-section-block">
        <div className="cdn-section-head">
          <div>
            <h3>Streaming Video Thumbnail Gallery ({filteredCatalog.length} titles)</h3>
            <p className="muted">
              {mode === 'manual'
                ? 'Click any thumbnail card to select it, then click Request Thumbnail to send one request to the edge cache.'
                : 'Mock Netflix / Hotstar catalog served by the origin server. Click Request Thumbnail to test a manual edge request.'}
            </p>
          </div>
          <div className="gallery-filters">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={selectedCategory === cat ? 'filter-btn active' : 'filter-btn'}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {mode === 'manual' && (
          <div className="gallery-manual-toolbar">
            <div className="gallery-manual-status">
              {selectedManualVideo ? (
                <>
                  <span>Selected:</span> <strong>{selectedManualVideo.title}</strong>{' '}
                  <code>({selectedManualVideo.id})</code>
                  <span
                    className={`cache-status-pill ${
                      cachedKeySet.has(selectedManualVideo.id) ? 'status-cached' : 'status-uncached'
                    }`}
                  >
                    {cachedKeySet.has(selectedManualVideo.id) ? 'Cached' : 'Not Cached'}
                  </span>
                </>
              ) : (
                <span className="muted">Click any thumbnail card below to select it.</span>
              )}
            </div>
            <button
              type="button"
              className="btn-primary btn-request-prominent"
              disabled={!selectedManualVideo || manualSubmitting}
              onClick={handleManualModeRequest}
            >
              {manualSubmitting ? 'Requesting...' : 'Request Thumbnail'}
            </button>
          </div>
        )}

        <div className="thumbnail-gallery-grid">
          {filteredCatalog.map((video) => {
            const isCached = cachedKeySet.has(video.id);
            const isSelected = mode === 'manual' && selectedVideoId === video.id;
            return (
              <div
                key={video.id}
                className={`gallery-card ${isCached ? 'gallery-cached' : ''} ${
                  mode === 'manual' ? 'gallery-selectable' : ''
                } ${isSelected ? 'gallery-selected' : ''}`}
                onClick={mode === 'manual' ? () => setSelectedVideoId(video.id) : undefined}
                role={mode === 'manual' ? 'button' : undefined}
                tabIndex={mode === 'manual' ? 0 : undefined}
                onKeyDown={
                  mode === 'manual'
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedVideoId(video.id);
                        }
                      }
                    : undefined
                }
              >
                <div className="gallery-thumb-box">
                  <ThumbnailImage video={video} className="gallery-thumb-img" />
                  <span
                    className={`gallery-cache-badge ${
                      isCached ? 'badge-is-cached' : 'badge-not-cached'
                    }`}
                  >
                    {isCached ? `Cached (${activePolicy})` : 'Not Cached'}
                  </span>
                  {isSelected && <span className="selected-overlay-pill">SELECTED</span>}
                </div>
                <div className="gallery-card-body">
                  <div className="gallery-cat-row">
                    <span className="cat-badge">{video.category}</span>
                    <span className={`pop-badge pop-${video.popularity.toLowerCase()}`}>
                      {video.popularity} ({video.popularityScore})
                    </span>
                  </div>
                  <div className="gallery-title">{video.title}</div>
                  <div className="gallery-meta-row">
                    <code>{video.id}</code>
                    <span>{video.sizeKB} KB</span>
                  </div>
                  {mode === 'manual' ? (
                    <div className="gallery-select-hint">
                      {isSelected ? 'Selected for next request' : 'Click card to select'}
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn-gallery-req"
                      onClick={() => handleAutoGalleryRequest(video)}
                    >
                      Request Thumbnail
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
