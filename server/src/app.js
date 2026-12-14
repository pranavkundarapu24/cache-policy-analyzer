import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { comparePolicies, POLICY_NAMES } from './core/simulator.js';
import { DEMO_PRESETS } from './workloads/presets.js';
import { runAllBenchmarks } from './benchmark/benchmarkRunner.js';
import { CDN_VIDEO_CATALOG, CDN_CATEGORIES } from './workloads/cdnCatalog.js';
import { CDN_WORKLOAD_PROFILES, generateCdnWorkload } from './workloads/cdnWorkloadGenerator.js';
import { runCdnEdgeComparison } from './workloads/cdnSimulator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST_DIR = path.resolve(__dirname, '../../client/dist');

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'CachePolicyAnalyzer',
      team: 15,
      story: 'CDN edge cache serving video thumbnails (Hotstar/Netflix-style)',
      policies: POLICY_NAMES,
    });
  });

  app.get('/api/presets', (_req, res) => {
    res.json({ presets: DEMO_PRESETS });
  });

  /**
   * POST /api/simulate
   * Body: { capacity: number, sequence: string[] | string, includeTrace?: boolean }
   */
  app.post('/api/simulate', (req, res) => {
    try {
      const { capacity, sequence, includeTrace = true } = req.body ?? {};
      const parsedCapacity = Number(capacity);
      if (!Number.isInteger(parsedCapacity) || parsedCapacity < 0 || parsedCapacity > 100000) {
        return res.status(400).json({
          error: 'capacity must be an integer between 0 and 100000.',
        });
      }

      const normalizedSequence = Array.isArray(sequence)
        ? sequence.map((item) => String(item).trim()).filter(Boolean)
        : typeof sequence === 'string'
          ? sequence
              .split(/[\s,]+/)
              .map((item) => item.trim())
              .filter(Boolean)
          : null;

      if (!normalizedSequence || normalizedSequence.length === 0) {
        return res.status(400).json({
          error: 'sequence must be a non-empty array or comma/space-separated string of keys.',
        });
      }

      if (normalizedSequence.length > 50000) {
        return res.status(400).json({
          error: 'sequence exceeds interactive limit of 50000 requests; use /api/benchmark for large runs.',
        });
      }

      const shouldIncludeTrace = Boolean(includeTrace) && normalizedSequence.length <= 500;
      const results = comparePolicies(parsedCapacity, normalizedSequence, {
        includeTrace: shouldIncludeTrace,
      });

      return res.json({
        capacity: parsedCapacity,
        requestCount: normalizedSequence.length,
        traceIncluded: shouldIncludeTrace,
        results,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Simulation failed.' });
    }
  });

  /**
   * POST /api/benchmark
   * Body: { capacity?: number, totalRequests?: number, catalogSize?: number }
   */
  app.post('/api/benchmark', (req, res) => {
    try {
      const { capacity = 50, totalRequests = 20000, catalogSize = 1000 } = req.body ?? {};
      const parsedCapacity = Number(capacity);
      const parsedRequests = Number(totalRequests);
      const parsedCatalog = Number(catalogSize);

      if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 5000) {
        return res.status(400).json({ error: 'capacity must be an integer between 1 and 5000.' });
      }
      if (!Number.isInteger(parsedRequests) || parsedRequests < 100 || parsedRequests > 200000) {
        return res.status(400).json({ error: 'totalRequests must be an integer between 100 and 200000.' });
      }
      if (!Number.isInteger(parsedCatalog) || parsedCatalog < 10 || parsedCatalog > 50000) {
        return res.status(400).json({ error: 'catalogSize must be an integer between 10 and 50000.' });
      }

      const report = runAllBenchmarks({
        capacity: parsedCapacity,
        totalRequests: parsedRequests,
        catalogSize: parsedCatalog,
      });
      return res.json(report);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Benchmark failed.' });
    }
  });

  /**
   * GET /api/cdn/catalog
   * Returns mock streaming thumbnail catalog, categories, and workload profiles.
   */
  app.get('/api/cdn/catalog', (_req, res) => {
    res.json({
      catalog: CDN_VIDEO_CATALOG,
      categories: CDN_CATEGORIES,
      profiles: CDN_WORKLOAD_PROFILES,
    });
  });

  /**
   * POST /api/cdn/workload
   * Body: { profile?: string, requestCount?: number, seed?: number }
   */
  app.post('/api/cdn/workload', (req, res) => {
    try {
      const { profile = 'prime-time', requestCount = 80, seed } = req.body ?? {};
      const parsedCount = Number(requestCount);
      if (!Number.isInteger(parsedCount) || parsedCount < 10 || parsedCount > 400) {
        return res.status(400).json({
          error: 'requestCount must be an integer between 10 and 400.',
        });
      }
      const workload = generateCdnWorkload({
        profile,
        requestCount: parsedCount,
        seed: seed !== undefined ? Number(seed) : undefined,
      });
      return res.json(workload);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to generate CDN workload.' });
    }
  });

  /**
   * POST /api/cdn/simulate
   * Body: { capacity: number, sequence: string[] }
   */
  app.post('/api/cdn/simulate', (req, res) => {
    try {
      const { capacity, sequence } = req.body ?? {};
      const parsedCapacity = Number(capacity);
      if (!Number.isInteger(parsedCapacity) || parsedCapacity < 0 || parsedCapacity > 1000) {
        return res.status(400).json({
          error: 'capacity must be an integer between 0 and 1000.',
        });
      }

      const normalizedSequence = Array.isArray(sequence)
        ? sequence.map((item) => String(item).trim()).filter(Boolean)
        : null;

      if (!normalizedSequence || normalizedSequence.length === 0) {
        return res.status(400).json({
          error: 'sequence must be a non-empty array of video IDs.',
        });
      }

      if (normalizedSequence.length > 500) {
        return res.status(400).json({
          error: 'sequence exceeds CDN visual simulation limit of 500 requests.',
        });
      }

      const report = runCdnEdgeComparison(parsedCapacity, normalizedSequence);
      return res.json(report);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'CDN simulation failed.' });
    }
  });

  // Optional single-service production hosting: serve built React app if client/dist exists
  if (fs.existsSync(path.join(CLIENT_DIST_DIR, 'index.html'))) {
    app.use(express.static(CLIENT_DIST_DIR));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(CLIENT_DIST_DIR, 'index.html'));
    });
  }

  return app;
}
