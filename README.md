# Cache Policy Analyzer

A web-based cache simulation and analysis platform that compares different cache replacement algorithms and demonstrates their practical applications in CDN edge caching and thumbnail image delivery.

## 1. Problem Statement

Modern applications such as Netflix, YouTube and e-commerce platforms handle millions of content requests. Repeatedly fetching the same content from an origin server increases network traffic, server load and response time.

Caching solves this problem by temporarily storing frequently requested data closer to users.

However, cache memory is limited. When the cache becomes full, an existing item must be removed to accommodate new content. Choosing which item to remove directly affects cache performance.

**The problem is to implement and compare different cache replacement policies and identify how they perform under different request workloads and cache capacities.**

This project provides an interactive simulator to analyze these policies and explore their applications in CDN edge servers and thumbnail image caching.

## 2. Proposed Solution

Cache Policy Analyzer provides an interactive platform to:

- Enter custom cache request sequences.
- Configure cache capacity.
- Simulate different cache replacement algorithms.
- Visualize cache hits, misses and evictions.
- Compare cache performance using hit and miss ratios.
- Simulate CDN edge caching scenarios.
- Analyze thumbnail image caching behavior.
- Understand how different caching strategies affect content delivery.

## 3. Naive Approach and Its Limitations

A basic caching approach stores requested items until the cache becomes full. When a new item arrives, an existing item is removed without considering how frequently or recently it was accessed.

This approach does not make intelligent eviction decisions.

### Example

Consider a cache with capacity 3 and the following request sequence:

`A, B, C, A, D`

After the first three requests, the cache contains:

`[A, B, C]`

When A is requested again, it becomes a cache hit.

Now, when D arrives, the cache is full and an item must be removed.

- **Naive FIFO:** Removes A because it was inserted first, even though it was recently accessed.
- **LRU:** Removes B because it is the least recently used item.
- **LFU:** Considers access frequency and removes an item with the lowest frequency.

### Why the Naive Approach Fails

- Ignores access frequency.
- Does not consider recent access patterns.
- Can remove frequently requested content unnecessarily.
- May increase cache misses.
- Can result in repeated requests to the origin server.

### How LRU and LFU Improve It

**LRU (Least Recently Used):** Tracks recent accesses and removes the item that has not been used for the longest time.

**LFU (Least Frequently Used):** Tracks access frequency and removes the item with the lowest usage count.

These algorithms make more informed eviction decisions than a simple insertion-order-based approach.

However, neither is universally better. Their effectiveness depends on the request workload.

## 4. Algorithms Selected

The project implements three cache replacement algorithms.

### 4.1 FIFO – First In First Out

FIFO removes the item that entered the cache first, regardless of how frequently or recently it was accessed.

**Why selected?**

- Simple to understand and implement.
- Provides a baseline for comparing other policies.
- Requires minimal tracking information.

**Time Complexity:**

- Lookup: O(n) with a simple queue implementation.
- Insertion: O(1).
- Eviction: O(1).

**Space Complexity:** O(C).

### 4.2 LRU – Least Recently Used

LRU removes the item that has not been accessed for the longest time.

Whenever an item is accessed, its recent usage is updated.

**Why selected?**

LRU is useful when recently accessed content is likely to be requested again. This makes it suitable for workloads with temporal locality, such as browsing and frequently accessed web resources.

**Time Complexity:**

- Lookup: O(1) average with a HashMap and Doubly Linked List.
- Insertion: O(1).
- Eviction: O(1).

**Space Complexity:** O(C).

### 4.3 LFU – Least Frequently Used

LFU removes the item with the lowest access frequency.

It maintains usage-frequency information to identify less frequently requested items.

**Why selected?**

LFU is useful when certain content is consistently more popular than other content. It can retain frequently requested resources even if they have not been accessed recently.

**Time Complexity:**

- O(1) average operations with suitable frequency buckets and a HashMap.
- Other implementations may require O(log C) or O(C).

**Space Complexity:** O(C).

Here, C represents the maximum cache capacity.

## 5. Algorithm Comparison and Trade-offs

| Algorithm | Advantages                          | Disadvantages                       |
| --------- | ----------------------------------- | ----------------------------------- |
| FIFO      | Simple and low overhead             | Ignores recency and frequency       |
| LRU       | Adapts to recent access patterns    | Older popular items may be evicted  |
| LFU       | Preserves frequently accessed items | May retain outdated popular content |

### Which Algorithm Is Better?

There is no universally best cache replacement algorithm.

- **FIFO:** Suitable as a simple baseline.
- **LRU:** Effective when recently accessed content is likely to be requested again.
- **LFU:** Effective when popularity remains relatively stable over time.

The best choice depends on the workload, cache capacity and access patterns.

## 6. CDN Edge Cache Simulator

A Content Delivery Network (CDN) stores frequently requested content at edge servers located closer to users.

This project simulates how different caching policies behave in an edge caching environment.

**Key Features:**

- Simulates content requests at edge servers.
- Tracks cache hits and misses.
- Demonstrates content eviction.
- Compares different cache replacement policies.
- Shows how edge caching reduces repeated origin-server requests.
- Provides performance statistics and simulation results.

## 7. Thumbnail Cache Policy Analyzer

Thumbnail images are frequently requested when users browse video and media platforms.

For example, when a user opens a streaming application, multiple thumbnail images are loaded. Frequently requested thumbnails can be retained in cache to avoid repeatedly fetching them from the origin server.

The Thumbnail Cache Policy Analyzer demonstrates how different caching algorithms manage thumbnail requests under limited cache capacity.

**Key Features:**

- Simulates thumbnail requests using content keys.
- Supports different thumbnail request workloads.
- Tracks thumbnail cache hits, misses and evictions.
- Compares FIFO, LRU and LFU caching strategies.
- Demonstrates how frequently accessed thumbnails can remain cached.
- Helps identify suitable cache replacement strategies for image-heavy applications.

## 8. Performance Metrics

The simulator evaluates cache performance using the following metrics.

**Cache Hits:** Number of requests where the requested item is already available in the cache.

**Cache Misses:** Number of requests where the requested item is not available in the cache.

**Cache Hit Ratio:**

Hit Ratio = (Cache Hits / Total Requests) × 100

**Cache Miss Ratio:**

Miss Ratio = (Cache Misses / Total Requests) × 100

**Evictions:** Number of items removed from the cache to accommodate new requests.

A higher hit ratio generally indicates better cache performance for the tested workload.

## 9. Benchmark Results

The application provides performance comparisons between FIFO, LRU and LFU using different request sequences and cache capacities.

### Benchmark Methodology

1. Select a request workload.
2. Configure the cache capacity.
3. Run the same workload against FIFO, LRU and LFU.
4. Record the results for each algorithm.f
5. Compare hit ratios, miss ratios and evictions.

### Benchmark Results Table

| Algorithm |   Requests |       Hits |     Misses |  Hit Ratio |
| --------- | ---------: | ---------: | ---------: | ---------: |
| FIFO      | Add result | Add result | Add result | Add result |
| LRU       | Add result | Add result | Add result | Add result |
| LFU       | Add result | Add result | Add result | Add result |

*Replace the placeholders with actual results generated by running the application. Results depend on the request sequence and cache capacity.*

## 10. Screenshots


### CDN Edge Simulator

<img width="2940" height="1912" alt="image" src="https://github.com/user-attachments/assets/7b236344-3fc8-474e-b4d0-ea0bc72e075d" />


### Thumbnail Cache Policy Analyzer

<img width="2940" height="1912" alt="image" src="https://github.com/user-attachments/assets/c36d0d83-1567-4ab9-b900-7a3c050bc8a9" />


## 11. Technology Stack

**Frontend**

- React.js
- Vite
- CSS

**Backend**

- Node.js
- Express.js

**Testing**

- Node.js Test Runner

## 12. Installation and Setup

### Prerequisites

- Node.js
- npm
- Git

### Step 1: Clone the Repository

```bash
git clone https://github.com/pranavkundarapu24/cache-policy-analyzer.git
```

### Step 2: Navigate to the Project

```bash
cd cache-policy-analyzer
```

### Step 3: Install Dependencies

Install dependencies according to the package.json files in the root, client and server directories.

```bash
npm install
```

If the frontend and backend have separate package files, install their dependencies separately.

### Step 4: Run the Application

```bash
npm run dev
```

Use the scripts defined in the respective package.json files if the frontend and backend need to run separately.

### Step 5: Run Tests

```bash
npm test
```

## 13. Project Structure

## Project Structure

```text
cache-policy-analyzer/
│
├── EXPO_PREP.md
├── ONE_SLIDE.md
├── README.md
│
├── client/
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   │
│   ├── public/
│   │   └── thumbnails/
│   │       ├── ai-docu-future.svg
│   │       ├── bahubali-2-remaster.svg
│   │       ├── bumrah-yorkers-2019.svg
│   │       ├── coldplay-mumbai-live.svg
│   │       ├── dune-part-two.svg
│   │       ├── f1-monaco-gp.svg
│   │       ├── inception-2010.svg
│   │       ├── ind-vs-aus-final.svg
│   │       ├── ipl-csk-vs-mi.svg
│   │       ├── kalki-2898.svg
│   │       ├── kohli-100-chase.svg
│   │       ├── mirzapur-s3.svg
│   │       ├── oppenheimer-4k.svg
│   │       ├── panchayat-s3.svg
│   │       ├── retro-standup-2020.svg
│   │       ├── sacred-games-s1.svg
│   │       ├── stranger-things-finale.svg
│   │       └── the-boys-s4.svg
│   │
│   └── src/
│       ├── App.jsx
│       ├── api.js
│       ├── main.jsx
│       ├── styles.css
│       │
│       └── components/
│           ├── BenchmarkPanel.jsx
│           ├── CdnComparisonCharts.jsx
│           ├── CdnEdgeSimulatorPanel.jsx
│           ├── SimulatorPanel.jsx
│           └── ThumbnailImage.jsx
│
├── docs/
│   ├── one-slide-architecture.svg
│   └── screenshot.png
│
├── server/
│   ├── package.json
│   ├── package-lock.json
│   │
│   ├── src/
│   │   ├── app.js
│   │   ├── index.js
│   │   │
│   │   ├── benchmark/
│   │   │   ├── benchmarkRunner.js
│   │   │   └── runBenchmarks.js
│   │   │
│   │   ├── core/
│   │   │   ├── BaseCache.js
│   │   │   ├── DoublyLinkedList.js
│   │   │   ├── FIFOCache.js
│   │   │   ├── LFUCache.js
│   │   │   ├── LRUCache.js
│   │   │   └── simulator.js
│   │   │
│   │   └── workloads/
│   │       ├── cdnCatalog.js
│   │       ├── cdnSimulator.js
│   │       ├── cdnWorkloadGenerator.js
│   │       ├── generators.js
│   │       └── presets.js
│   │
│   └── tests/
│       ├── api.test.js
│       ├── cachePolicies.test.js
│       ├── cdnEdgeSimulator.test.js
│       └── workloadsAndBenchmarks.test.js
│
├── package.json
└── package-lock.json
```

### Key Directories

- **client/** – React frontend built with Vite, including the simulator, benchmark visualizations, CDN edge simulator, and thumbnail cache analyzer interface.
- **server/src/core/** – Core implementations of FIFO, LRU, and LFU cache eviction algorithms.
- **server/src/benchmark/** – Benchmark execution and performance comparison.
- **server/src/workloads/** – Request generators, predefined workloads, and CDN edge simulation logic.
- **server/tests/** – Automated tests for cache policies, APIs, workloads, benchmarks, and CDN simulation.
- **client/public/thumbnails/** – Sample thumbnail assets used by the thumbnail cache policy analyzer.
- **docs/** – Project architecture diagram and screenshot.

## 14. Real-World Applications

- **CDN Edge Servers:** Storing frequently requested content closer to users.
- **Video Streaming Platforms:** Caching thumbnails and media metadata.
- **Web Browsers:** Storing frequently accessed resources.
- **E-commerce:** Caching product images and details.
- **Content Platforms:** Reducing repeated requests to origin servers.

## 15. Conclusion

Cache Policy Analyzer demonstrates how cache replacement algorithms influence system performance under limited memory conditions.

By comparing FIFO, LRU and LFU and extending the analysis to CDN edge caching and thumbnail image delivery, the project provides a practical understanding of caching strategies used in modern applications.

The project highlights that selecting an appropriate caching policy can improve cache hit rates, reduce unnecessary origin requests and make content delivery more efficient.

---

**Repository:** [https://github.com/pranavkundarapu24/cache-policy-analyzer](https://github.com/pranavkundarapu24/cache-policy-analyzer)
