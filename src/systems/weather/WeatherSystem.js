import * as THREE from 'three';

/**
 * Hệ thống thời tiết và sương mù (clear, misty, foggy) gắn trực tiếp với THREE.Scene.
 */
export class WeatherSystem {
  /**
   * @param {object} [options]
   * @param {THREE.Scene} [options.scene]
   * @param {import('../../core/EventSystem.js').EventSystem} [options.eventSystem]
   * @param {string} [options.initialState='clear']
   */
  constructor({ scene = null, eventSystem = null, initialState = 'clear' } = {}) {
    this.scene = scene;
    this.eventSystem = eventSystem;
    this._state = initialState;
    this._windVector = new THREE.Vector2(1.2, 0.4);
    this._disposed = false;

    this.setWeather(initialState);
  }

  /**
   * Áp dụng trạng thái thời tiết và sương mù tuyến tính / hàm mũ.
   * @param {'clear' | 'misty' | 'foggy'} state
   */
  setWeather(state) {
    const configs = {
      clear: { fogColor: 0x9ec9eb, density: 0.0038, wind: [1.2, 0.4] },
      misty: { fogColor: 0xb7cad8, density: 0.0085, wind: [2.4, 0.9] },
      foggy: { fogColor: 0xaab7c2, density: 0.0155, wind: [3.6, 1.5] }
    };

    const cfg = configs[state];
    if (!cfg) {
      throw new Error(`Unknown weather state: "${state}".`);
    }

    this._state = state;
    this._windVector.set(cfg.wind[0], cfg.wind[1]);

    if (this.scene) {
      this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.density);
    }

    this.eventSystem?.emit('weather:changed', { state, fogDensity: cfg.density });
  }

  getWeather() {
    return this._state;
  }

  getWindVector() {
    return this._windVector.clone();
  }

  /**
   * Chuyển vòng tròn qua các trạng thái thời tiết (tiện cho HUD demo).
   */
  cycleWeather() {
    const order = ['clear', 'misty', 'foggy'];
    const next = order[(order.indexOf(this._state) + 1) % order.length];
    this.setWeather(next);
    return next;
  }

  update(_deltaTime) {
    // Sẵn sàng mở rộng hạt mưa / mây ở Phase 2
  }

  dispose() {
    if (this._disposed) return;
    if (this.scene) {
      this.scene.fog = null;
    }
    this._disposed = true;
  }
}
