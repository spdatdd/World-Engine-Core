/**
 * Theo dõi FPS, thời gian khung hình (ms) và thông số render (draw calls, triangles).
 */
export class PerformanceMonitor {
  /**
   * @param {object} [options]
   * @param {import('../../core/EventSystem.js').EventSystem} [options.eventSystem]
   * @param {number} [options.sampleWindow=30] Số frame trung bình trượt.
   */
  constructor({ eventSystem = null, sampleWindow = 30 } = {}) {
    this.eventSystem = eventSystem;
    this.sampleWindow = Math.max(1, sampleWindow);
    this._frameTimes = [];
    this._metrics = {
      fps: 0,
      frameTimeMs: 0,
      drawCalls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0
    };
    this._disposed = false;
  }

  /**
   * Cập nhật mẫu hiệu năng mỗi frame.
   * @param {number} deltaTime Giây.
   * @param {object} [context] { renderer }
   */
  update(deltaTime, { renderer = null } = {}) {
    if (this._disposed || deltaTime <= 0) return;

    const ms = deltaTime * 1000;
    this._frameTimes.push(ms);
    if (this._frameTimes.length > this.sampleWindow) {
      this._frameTimes.shift();
    }

    const avgMs = this._frameTimes.reduce((sum, v) => sum + v, 0) / this._frameTimes.length;
    this._metrics.frameTimeMs = Number(avgMs.toFixed(2));
    this._metrics.fps = avgMs > 0 ? Math.round(1000 / avgMs) : 0;

    if (renderer?.info) {
      this._metrics.drawCalls = renderer.info.render?.calls ?? 0;
      this._metrics.triangles = renderer.info.render?.triangles ?? 0;
      this._metrics.geometries = renderer.info.memory?.geometries ?? 0;
      this._metrics.textures = renderer.info.memory?.textures ?? 0;
    }

    this.eventSystem?.emit('performance:updated', this.getMetrics());
  }

  getMetrics() {
    return { ...this._metrics };
  }

  reset() {
    this._frameTimes = [];
    this._metrics.fps = 0;
    this._metrics.frameTimeMs = 0;
  }

  dispose() {
    this._frameTimes = [];
    this._disposed = true;
  }
}
