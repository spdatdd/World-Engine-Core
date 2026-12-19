/**
 * Hệ thống sự kiện dùng chung cho toàn bộ World Engine Core.
 * Hỗ trợ on/once/off/emit và dọn dẹp toàn bộ listener khi dispose.
 */
export class EventSystem {
  constructor() {
    /** @type {Map<string, Set<Function>>} */
    this._listeners = new Map();
    this._disposed = false;
  }

  /**
   * Đăng ký lắng nghe sự kiện.
   * @param {string} eventName
   * @param {Function} handler
   * @returns {() => void} Hàm hủy đăng ký nhanh.
   */
  on(eventName, handler) {
    if (this._disposed) {
      throw new Error('EventSystem has been disposed.');
    }
    if (typeof eventName !== 'string' || !eventName) {
      throw new TypeError('eventName must be a non-empty string.');
    }
    if (typeof handler !== 'function') {
      throw new TypeError('handler must be a function.');
    }

    if (!this._listeners.has(eventName)) {
      this._listeners.set(eventName, new Set());
    }
    this._listeners.get(eventName).add(handler);

    return () => this.off(eventName, handler);
  }

  /**
   * Đăng ký lắng nghe sự kiện đúng một lần.
   * @param {string} eventName
   * @param {Function} handler
   * @returns {() => void}
   */
  once(eventName, handler) {
    const wrapper = (payload) => {
      this.off(eventName, wrapper);
      handler(payload);
    };
    return this.on(eventName, wrapper);
  }

  /**
   * Hủy đăng ký một handler khỏi sự kiện.
   * @param {string} eventName
   * @param {Function} handler
   */
  off(eventName, handler) {
    const set = this._listeners.get(eventName);
    if (!set) return;
    set.delete(handler);
    if (set.size === 0) {
      this._listeners.delete(eventName);
    }
  }

  /**
   * Phát sự kiện tới toàn bộ listener đã đăng ký.
   * @param {string} eventName
   * @param {*} [payload]
   */
  emit(eventName, payload) {
    if (this._disposed) return;
    const set = this._listeners.get(eventName);
    if (!set || set.size === 0) return;

    // Sao chép mảng để tránh lỗi khi listener tự hủy trong lúc emit
    for (const handler of Array.from(set)) {
      handler(payload);
    }
  }

  /**
   * Trả về số lượng listener hiện tại của một sự kiện (hoặc tổng tất cả).
   * @param {string} [eventName]
   * @returns {number}
   */
  listenerCount(eventName) {
    if (eventName) {
      return this._listeners.get(eventName)?.size ?? 0;
    }
    let total = 0;
    for (const set of this._listeners.values()) {
      total += set.size;
    }
    return total;
  }

  /**
   * Xóa listener của một sự kiện cụ thể hoặc toàn bộ sự kiện.
   * @param {string} [eventName]
   */
  clear(eventName) {
    if (eventName) {
      this._listeners.delete(eventName);
    } else {
      this._listeners.clear();
    }
  }

  dispose() {
    this._listeners.clear();
    this._disposed = true;
  }
}
