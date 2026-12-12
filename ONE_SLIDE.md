# Team 15 — Single-Slide Visual & 10-Minute Cue Card

Remember the Expo rule: **One slide maximum — architecture diagram or benchmark chart, whichever tells the story faster.**

---

## Architecture & Policy Decision Diagram (For Your 1 Slide)

```mermaid
flowchart LR
    U["Viewer App<br/>(Hotstar / Netflix Carousel)"] -->|"GET thumb:0042.webp"| E["CDN Edge Cache<br/>(Fixed Capacity n)"]
    E -->|"Cache Hit — O(1)"| U
    E -->|"Cache Miss — Fetch Origin"| O["Origin Video Storage"]
    E -->|"Full? Pick Eviction Policy"| P{"Policy Engine"}
    P -->|"FIFO (Naive)<br/>Map + Queue"| F["Evicts Oldest Inserted<br/>(Ignores hot/recent reuse)"]
    P -->|"LRU<br/>Map + Doubly Linked List"| R["Evicts Least Recently Used<br/>(Wins Recency-Biased)"]
    P -->|"LFU<br/>Map + Freq Buckets + minFreq"| Q["Evicts Lowest Frequency<br/>(Wins Skewed / Zipfian)"]
```

---

## 10-Minute Stage Timing & Speaker Handoff

| Time | Segment | Speaker | What to Do / Show |
| --- | --- | --- | --- |
| **0:00–1:00** | **STAR Pitch** | Member 1 | No slides read aloud — deliver 60s Hotstar/Netflix CDN thumbnail story + headline benchmark gap. |
| **1:00–4:00** | **Live Demo** | Member 1 / 2 | Open live deploy (or backup video immediately if slow): run **Example 1** (`A,B,A,C`) & **Hotstar Carousel**, then click **Run Live Benchmark** on tab 2. |
| **4:00–6:00** | **Algorithms & Complexity** | Member 2 | Explain why FIFO fails, how LRU uses `Map + DLL` for $O(1)$, and how LFU uses `Map + freqMap + minFreq` for $O(1)$ amortized with LRU tie-breaking. |
| **6:00–8:00** | **Benchmarks & Edge Case** | Member 3 | Walk through measured numbers: LRU wins recency-biased, LFU wins Zipfian, and show **"Yesterday's viral hit gone cold"** where LFU loses to LRU. |
| **8:00–10:00** | **Live Q&A** | All 3 | Answer the 3 interview questions + follow-ups without notes or re-running scripts. |
