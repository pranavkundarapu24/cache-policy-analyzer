/**
 * Shared base contract and capacity validation for cache eviction policies.
 */
export class BaseCache {
  constructor(capacity) {
    if (!Number.isInteger(capacity) || capacity < 0) {
      throw new RangeError(`Cache capacity must be a non-negative integer, received: ${capacity}`);
    }
    this.capacity = capacity;
    this.map = new Map();
  }

  get size() {
    return this.map.size;
  }

  has(key) {
    return this.map.has(key);
  }

  /**
   * Simulate a CDN edge cache request for a key:
   * - On hit: refreshes policy metadata (if applicable) and returns { hit: true, evicted: null }.
   * - On miss: fetches from origin and inserts into cache (evicting if full), returning { hit: false, evicted }.
   */
  access(key, value = key) {
    if (this.capacity === 0) {
      return { hit: false, evicted: null, value };
    }
    if (this.map.has(key)) {
      const cached = this.get(key);
      return { hit: true, evicted: null, value: cached };
    }
    const { evicted } = this.put(key, value);
    return { hit: false, evicted, value };
  }
}
