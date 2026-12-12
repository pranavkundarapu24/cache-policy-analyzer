import { BaseCache } from './BaseCache.js';
import { DoublyLinkedList, ListNode } from './DoublyLinkedList.js';

/**
 * LRU (Least Recently Used) Cache.
 * Time: O(1) per get/put/evict using Map + DoublyLinkedList.
 * Space: O(n) for capacity n.
 *
 * Retains recently accessed thumbnails; evicts the tail (least recently used).
 */
export class LRUCache extends BaseCache {
  constructor(capacity) {
    super(capacity);
    this.list = new DoublyLinkedList();
  }

  get(key) {
    const node = this.map.get(key);
    if (!node) return null;
    this.list.moveToFirst(node);
    return node.value;
  }

  put(key, value = key) {
    if (this.capacity === 0) {
      return { hit: false, evicted: null };
    }

    const existing = this.map.get(key);
    if (existing) {
      existing.value = value;
      this.list.moveToFirst(existing);
      return { hit: true, evicted: null };
    }

    let evicted = null;
    if (this.map.size >= this.capacity) {
      const lru = this.list.removeLast();
      if (lru) {
        this.map.delete(lru.key);
        evicted = lru.key;
      }
    }

    const node = new ListNode(key, value);
    this.list.addFirst(node);
    this.map.set(key, node);
    return { hit: false, evicted };
  }

  /**
   * Returns keys ordered from MRU (front) to LRU (next to evict at end).
   */
  entries() {
    return this.list.toKeysArray().map((key) => ({ key }));
  }
}
