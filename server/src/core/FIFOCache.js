import { BaseCache } from './BaseCache.js';
import { DoublyLinkedList, ListNode } from './DoublyLinkedList.js';

/**
 * FIFO (First-In, First-Out) Cache — Naive baseline.
 * Time: O(1) per get/put/evict using Map + doubly linked queue.
 * Space: O(n) for capacity n.
 *
 * Evicts the oldest-inserted key regardless of how recently or frequently it was accessed.
 */
export class FIFOCache extends BaseCache {
  constructor(capacity) {
    super(capacity);
    this.queue = new DoublyLinkedList();
  }

  get(key) {
    const node = this.map.get(key);
    return node ? node.value : null;
  }

  put(key, value = key) {
    if (this.capacity === 0) {
      return { hit: false, evicted: null };
    }

    const existing = this.map.get(key);
    if (existing) {
      existing.value = value;
      // FIFO does NOT reorder on access or update
      return { hit: true, evicted: null };
    }

    let evicted = null;
    if (this.map.size >= this.capacity) {
      const oldest = this.queue.removeLast();
      if (oldest) {
        this.map.delete(oldest.key);
        evicted = oldest.key;
      }
    }

    const node = new ListNode(key, value);
    this.queue.addFirst(node);
    this.map.set(key, node);
    return { hit: false, evicted };
  }

  /**
   * Returns keys ordered from newest-inserted to oldest-inserted (next to evict at end).
   */
  entries() {
    return this.queue.toKeysArray().map((key) => ({ key }));
  }
}
