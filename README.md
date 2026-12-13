# Team 15 — CachePolicyAnalyzer

**Story:** CDN edge cache serving video thumbnails (Hotstar / Netflix-style)  
**Stack:** Node.js + Express backend, React + Vite frontend

Team Members

K.Pranav Kumar            24311A05HU

Sonu Varma Reddy Ponnala  24311A0571

K.Dilip Reddy             24311A05F1

---

## 1. Problem Statement

A CDN edge server sits close to viewers and caches video thumbnails (`thumb:0042.webp`, `ipl-live.webp`) in bounded memory (capacity `n`). When a viewer requests a thumbnail:
- **Cache Hit:** Served immediately from edge memory.
- **Cache Miss:** Fetched from origin storage and inserted into edge memory; if full, an eviction policy decides which existing thumbnail to discard.

This project implements and benchmarks **FIFO** (naive baseline), **LRU** (Least Recently Used), and **LFU** (Least Frequently Used) over identical CDN request streams to prove why no single eviction policy dominates all traffic patterns.

---

## 2. Why the Naive Approach (FIFO) Fails & Algorithm Trade-offs

- **FIFO (Naive Baseline):** Evicts the oldest-inserted thumbnail regardless of whether viewers are still requesting it every second. A live-match thumbnail inserted early gets evicted once `n` newer thumbnails pass through the queue.
- **LRU (Least Recently Used):** Promotes any accessed thumbnail to the head of a doubly linked list. Excels on **recency-biased** workloads (viewers bingeing episodes or switching active shows across time windows), because the active working set stays near the head.
- **LFU (Least Frequently Used):** Tracks per-key access counts in frequency buckets. Excels on **skewed / Zipfian** workloads (top trending blockbusters absorb most traffic despite occasional deep-catalog scroll scans that would pollute LRU).
- **Trade-off / Tested Edge Case ("Yesterday's Viral Hit Gone Cold"):** LFU suffers from *frequency pollution*: a live-match thumbnail that accumulated high frequency yesterday remains stuck in cache even after traffic moves on, causing LFU to underperform LRU on phase-shifted workloads.

---

## 3. Time & Space Complexity

| Policy | Time (per `get` / `put` / `evict`) | Space (for capacity `n`) | Data Structures |
| --- | --- | --- | --- |
| **FIFO** | $O(1)$ | $O(n)$ | HashMap + Doubly Linked Queue |
| **LRU** | $O(1)$ | $O(n)$ | HashMap + Doubly Linked List |
| **LFU** | $O(1)$ amortized | $O(n)$ | HashMap + Frequency-Bucket Doubly Linked Lists + `minFreq` pointer |

---

## 4. Project Structure

```text
team15-cache-policy-analyzer/
├── server/
│   ├── package.json
│   ├── src/
│   │   ├── core/
│   │   │   ├── BaseCache.js          # Shared capacity validation & access() contract
│   │   │   ├── DoublyLinkedList.js   # Shared O(1) sentinel doubly linked list
│   │   │   ├── FIFOCache.js          # O(1) FIFO baseline
│   │   │   ├── LRUCache.js           # O(1) LRU implementation
│   │   │   ├── LFUCache.js           # O(1) amortized LFU with LRU tie-breaker
│   │   │   └── simulator.js          # Side-by-side policy runner & trace recorder
│   │   ├── workloads/
│   │   │   ├── generators.js         # Seeded recency-biased, Zipfian, & cold-shift generators
│   │   │   └── presets.js            # Interactive demo presets + PDF examples
│   │   ├── benchmark/
│   │   │   ├── benchmarkRunner.js    # Benchmark aggregation & gap calculations
│   │   │   └── runBenchmarks.js      # CLI benchmark script (writes benchmark-results.json)
│   │   ├── app.js                    # Express API (/api/health, /api/presets, /api/simulate, /api/benchmark)
│   │   └── index.js                  # HTTP server entrypoint (port 5000)
│   └── tests/
│       ├── cachePolicies.test.js     # Unit tests (PDF examples, exercise, tie-breaking, edge cases)
│       └── workloadsAndBenchmarks.test.js
└── client/
    ├── package.json
    ├── vite.config.js                # Proxies /api to http://localhost:5000
    └── src/
        ├── App.jsx
        ├── api.js
        └── components/
            ├── SimulatorPanel.jsx
            └── BenchmarkPanel.jsx
```

---

## 5. Setup & Verification Instructions

### Prerequisites
- Node.js 18+ (for native `node --test` and ESM support)

### Step 1 — Run Core Tests (No external packages required)
```bash
cd server
npm test
```

### Step 2 — Run Benchmark Script & Record Measured Numbers
```bash
cd server
npm run benchmark
```
This runs `FIFO`, `LRU`, and `LFU` across `20,000` requests (`capacity = 50`, `catalog = 1,000`) for:
1. **Recency-Biased CDN Browsing** (LRU wins)
2. **Skewed / Zipfian Trending Catalog + Scans** (LFU wins)
3. **Edge Case: Yesterday's Viral Hit Gone Cold** (LRU beats LFU)

### Step 3 — Start Backend API & React UI

**Local development (2 terminals):**
```bash
# Terminal 1: Backend API (http://localhost:5000)
cd server
npm install
npm run test:api
npm start

# Terminal 2: React Frontend (http://localhost:5173)
cd client
npm install
npm run dev
```

**Single-service production build / deploy (Railway / Render):**
```bash
npm run install:all
npm run build
npm start
```
When `client/dist` is built, the Express server automatically serves the React UI and `/api/*` from the same origin.

---

## 6. Benchmark Results

Measured live against the backend engine (`N = 20,000` requests for scenarios 1–2, `N = 6,000` for edge case 3, `capacity = 50`, `catalog = 1,000`). Run `npm run benchmark` from the repository root to re-verify or refresh:

<!-- BENCHMARK_TABLE_START -->
| Workload (cap = 50) | FIFO Hit Rate | LRU Hit Rate | LFU Hit Rate | Winner & Measured Gap |
| --- | --- | --- | --- | --- |
| 1. Recency-Biased CDN Browsing (Sliding Active Window) (`N = 20,000`) | 68.42% (13,684 hits) | 78.04% (15,608 hits) | 6.55% (1,311 hits) | **LRU** (+9.62% pts vs. FIFO) |
| 2. Skewed / Zipfian Trending Catalog + Deep-Scroll Scans (`N = 20,000`) | 47.29% (9,458 hits) | 52.99% (10,598 hits) | 61.12% (12,224 hits) | **LFU** (+13.83% pts vs. FIFO) |
| 3. Edge Case: Yesterday’s Viral Hit Gone Cold (`N = 6,000`) | 98.83% (5,930 hits) | 98.83% (5,930 hits) | 66.83% (4,010 hits) | **LRU** (+32% pts vs. LFU) |
<!-- BENCHMARK_TABLE_END -->

---

## 7. Application Screenshot

![CachePolicyAnalyzer Benchmark Suite](docs/screenshot.png)
