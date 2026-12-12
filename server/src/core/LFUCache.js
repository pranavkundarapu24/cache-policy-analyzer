import { BaseCache } from './BaseCache.js';
import { DoublyLinkedList, ListNode } from './DoublyLinkedList.js';

/**
 * LFU (Least Frequently Used) Cache with O(1) amortized operations.
 * Time: O(1) amortized per get/put/evict via key Map + frequency-bucket DoublyLinkedLists + minFreq pointer.
 * Space: O(n) for capacity n.
 *
 * Ties among keys sharing minFreq are broken by LRU (oldest within the minFreq bucket).
 */
export class LFUCache extends BaseCache {
  constructor(capacity) {
    super(capacity);
    this.freqMap = new Map();
    this.minFreq = 0;
  }

  _getBucket(freq) {
    let bucket = this.freqMap.get(freq);
    if (!bucket) {
      bucket = new DoublyLinkedList();
      this.freqMap.set(freq, bucket);
    }
    return bucket;
  }

  _incrementFreq(node) {
    const oldFreq = node.freq;
    const oldBucket = this.freqMap.get(oldFreq);
    if (oldBucket) {
      oldBucket.remove(node);
      if (oldBucket.size === 0) {
        this.freqMap.delete(oldFreq);
        if (this.minFreq === oldFreq) {
          this.minFreq += 1;
        }
      }
    }

    node.freq += 1;
    this._getBucket(node.freq).addFirst(node);
  }

  get(key) {
    const node = this.map.get(key);
    if (!node) return null;
    this._incrementFreq(node);
    return node.value;
  }

  put(key, value = key) {
    if (this.capacity === 0) {
      return { hit: false, evicted: null };
    }

    const existing = this.map.get(key);
    if (existing) {
      existing.value = value;
      this._incrementFreq(existing);
      return { hit: true, evicted: null };
    }

    let evicted = null;
    if (this.map.size >= this.capacity) {
      const minBucket = this.freqMap.get(this.minFreq);
      const victim = minBucket ? minBucket.removeLast() : null;
      if (victim) {
        this.map.delete(victim.key);
        evicted = victim.key;
        if (minBucket.size === 0) {
          this.freqMap.delete(this.minFreq);
        }
      }
    }

    const node = new ListNode(key, value, 1);
    this._getBucket(1).addFirst(node);
    this.map.set(key, node);
    this.minFreq = 1;
    return { hit: false, evicted };
  }

  /**
   * Returns entries sorted by descending frequency, then MRU to LRU within each bucket.
   */
  entries() {
    const sortedFreqs = Array.from(this.freqMap.keys()).sort((a, b) => b - a);
    const items = [];
    for (const freq of sortedFreqs) {
      const bucket = this.freqMap.get(freq);
      for (const key of bucket.toKeysArray()) {
        items.push({ key, freq });
      }
    }
    return items;
  }
}
