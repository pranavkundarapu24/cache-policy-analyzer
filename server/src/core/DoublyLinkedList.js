/**
 * DoublyLinkedList with sentinel head/tail nodes for O(1) insertion,
 * removal, and tail eviction. Shared by FIFO, LRU, and LFU caches.
 */

export class ListNode {
  constructor(key, value = null, freq = 1) {
    this.key = key;
    this.value = value;
    this.freq = freq;
    this.prev = null;
    this.next = null;
  }
}

export class DoublyLinkedList {
  constructor() {
    this.head = new ListNode(null);
    this.tail = new ListNode(null);
    this.head.next = this.tail;
    this.tail.prev = this.head;
    this.size = 0;
  }

  /**
   * Insert a node right after head (MRU / newest position) in O(1).
   */
  addFirst(node) {
    node.next = this.head.next;
    node.prev = this.head;
    this.head.next.prev = node;
    this.head.next = node;
    this.size += 1;
  }

  /**
   * Remove a specific node from the list in O(1).
   */
  remove(node) {
    if (!node || !node.prev || !node.next) return null;
    node.prev.next = node.next;
    node.next.prev = node.prev;
    node.prev = null;
    node.next = null;
    this.size -= 1;
    return node;
  }

  /**
   * Remove and return the node right before tail (LRU / oldest position) in O(1).
   */
  removeLast() {
    if (this.size === 0) return null;
    return this.remove(this.tail.prev);
  }

  /**
   * Move an existing node to the front (MRU) in O(1).
   */
  moveToFirst(node) {
    this.remove(node);
    this.addFirst(node);
  }

  /**
   * Return keys ordered from head (newest/MRU) to tail (oldest/LRU) for debugging/UI.
   */
  toKeysArray() {
    const keys = [];
    let curr = this.head.next;
    while (curr !== this.tail) {
      keys.push(curr.key);
      curr = curr.next;
    }
    return keys;
  }
}
