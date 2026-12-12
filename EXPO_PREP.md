# Team 15 — 10-Minute Expo & Interview Prep Guide

## 1. Worked PDF Exercise (`Capacity: 2`, Sequence: `X, Y, X, Z, X, W`)

### LRU Trace
- `X` -> **miss**, cache: `[X]`
- `Y` -> **miss**, cache: `[Y, X]` (MRU=`Y`, LRU=`X`)
- `X` -> **hit**, cache: `[X, Y]` (MRU=`X`, LRU=`Y`)
- `Z` -> **miss**, evicts **`Y`** (LRU), cache: `[Z, X]`
- `X` -> **hit**, cache: `[X, Z]`
- `W` -> **miss**, evicts **`Z`** (LRU), cache: `[W, X]`
- **Outcomes:** `[miss, miss, hit, miss, hit, miss]` | **Evictions:** `Y`, `Z` | **Longest survivor:** `X` (re-accessed before becoming LRU).

### LFU Trace
- `X` -> **miss**, `X(1)`
- `Y` -> **miss**, `Y(1), X(1)` (`minFreq = 1`, bucket `1`: `[Y, X]`)
- `X` -> **hit**, `X(2), Y(1)` (`minFreq = 1`)
- `Z` -> **miss**, evicts **`Y`** (only key in `minFreq = 1`), `Z(1), X(2)`
- `X` -> **hit**, `X(3), Z(1)`
- `W` -> **miss**, evicts **`Z`** (`minFreq = 1`), `W(1), X(3)`
- **Outcomes:** `[miss, miss, hit, miss, hit, miss]` | **Evictions:** `Y`, `Z` | **Longest survivor:** `X` (accumulates `freq = 3`).

---

## 2. 60-Second STAR Pitch (0:00–1:00)

- **Situation:** "Streaming platforms like Hotstar and Netflix serve millions of video thumbnails from CDN edge servers with tight RAM capacity."
- **Task:** "When edge cache fills up, we have to decide which thumbnail to evict in O(1) time—because naive FIFO discards active thumbnails purely by insertion age."
- **Action:** "We built CachePolicyAnalyzer comparing FIFO, O(1) LRU (HashMap + doubly linked list), and O(1) amortized LFU (HashMap + frequency buckets) across real-time trace simulation and 20,000-request CDN workloads."
- **Result:** "We proved neither policy universally wins across 20,000 simulated CDN requests (capacity 50): LRU beat FIFO by **+9.62 percentage points** (78.04% vs. 68.42%, while LFU collapsed to 6.55%) on recency-biased binge traffic, whereas LFU beat FIFO by **+13.83 percentage points** (61.12% vs. 47.29%, and LRU 52.99%) on Zipfian viral traffic—and on our 'yesterday's viral hit gone cold' edge case, LRU outperformed LFU by **+32.00 percentage points** (98.83% vs. 66.83%)."

---

## 3. Suggested 3-Member Split (10 Minutes)
- **Member 1 (0:00–4:00):** 60s STAR Pitch + Live Demo Walkthrough (Trace Simulator preset + custom sequence + Benchmark Suite).
- **Member 2 (4:00–6:00):** Algorithm Explanation — Why FIFO fails, O(1) LRU (`Map + DLL`) & O(1) amortized LFU (`Map + freqMap + minFreq`).
- **Member 3 (6:00–8:00):** Benchmark Results & Tested Edge Case ("Yesterday's Viral Hit Gone Cold").
- **All 3 Members (8:00–10:00):** Live Q&A (any member can answer any of the 3 interview questions).

---

## 4. Interview Questions — Crisp Answers

1. **Walk through how O(1) LRU uses a HashMap and doubly linked list:**
   - The HashMap maps `key -> DLLNode` for $O(1)$ lookup.
   - The doubly linked list keeps MRU near `head` and LRU near `tail` using sentinel nodes.
   - `get(key)`: HashMap lookup -> unlink node in $O(1)$ via `prev`/`next` pointers -> insert after `head`.
   - `put(key)`: On hit, update value + move to `head`. On miss at capacity, remove `tail.prev` in $O(1)$, delete its key from HashMap, and insert the new node at `head`.

2. **How LFU tracks frequency without rescanning all cached items, and how it breaks ties:**
   - Each node stores its integer `freq`. `freqMap` maps `freq -> DoublyLinkedList` (bucket). A `minFreq` variable tracks the lowest non-empty frequency.
   - On access: unlink node from `freqMap[freq]`, if that bucket was `minFreq` and becomes empty increment `minFreq`, then insert node at the head of `freqMap[freq + 1]`.
   - On miss at capacity: evict `tail.prev` from `freqMap[minFreq]` (which breaks ties by **LRU** among keys sharing `minFreq`), then set `minFreq = 1` for the newly inserted item.

3. **Real access pattern where LFU underperforms LRU:**
   - **"Yesterday's viral hit gone cold"**: e.g., an IPL cricket final thumbnail builds `freq = 1000` during the match, then the match ends and traffic shifts to weekend movies. Because LFU never decays old counts, those stale thumbnails stay pinned in cache and force active movie thumbnails to thrash, whereas LRU evicts the cold match thumbnails immediately.
