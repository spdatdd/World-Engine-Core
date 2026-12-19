/**
 * Quản lý tải (load) và giải phóng (unload) các vùng thế giới dựa trên vị trí tiêu điểm (camera/player).
 */
export class WorldStreamingManager {
  /**
   * @param {object} options
   * @param {import('../../core/WorldRegionManager.js').WorldRegionManager} options.regionManager
   * @param {import('../../core/WorldCoordinateSystem.js').WorldCoordinateSystem} options.coordinateSystem
   * @param {import('../../core/EventSystem.js').EventSystem} [options.eventSystem]
   * @param {number} [options.loadRadius=90] Bán kính tải vùng (mét).
   * @param {number} [options.unloadRadius=125] Bán kính giải phóng vùng (mét, >= loadRadius để chống nhấp nháy).
   */
  constructor({
    regionManager,
    coordinateSystem,
    eventSystem = null,
    loadRadius = 90,
    unloadRadius = 125
  } = {}) {
    if (!regionManager || !coordinateSystem) {
      throw new Error('WorldStreamingManager requires regionManager and coordinateSystem.');
    }
    this.regionManager = regionManager;
    this.coordinateSystem = coordinateSystem;
    this.eventSystem = eventSystem;
    this.loadRadius = loadRadius;
    this.unloadRadius = Math.max(unloadRadius, loadRadius);

    /** @type {Set<{onLoad?: Function, onUnload?: Function}>} */
    this._hooks = new Set();
    this._disposed = false;
  }

  /**
   * Đăng ký callback khi một vùng được tải hoặc giải phóng.
   */
  registerHook(hook) {
    this._hooks.add(hook);
    return () => this._hooks.delete(hook);
  }

  /**
   * Cập nhật trạng thái streaming theo vị trí tiêu điểm (x, z).
   * Trả về danh sách khóa vùng vừa load và vừa unload.
   */
  updateFocus(focusPos) {
    if (this._disposed || !focusPos) {
      return { loaded: [], unloaded: [] };
    }

    const fx = focusPos.x ?? 0;
    const fz = focusPos.z ?? 0;

    const targetRegions = this.regionManager.getRegionsInRadius(fx, fz, this.loadRadius);
    const loaded = [];
    const unloaded = [];

    // 1. Tải các vùng trong bán kính loadRadius
    for (const region of targetRegions) {
      if (region.state !== 'loaded') {
        this.regionManager.setRegionState(region.key, 'loaded');
        for (const hook of this._hooks) {
          hook.onLoad?.(region);
        }
        this.eventSystem?.emit('streaming:regionLoaded', { region });
        loaded.push(region.key);
      }
    }

    // 2. Giải phóng các vùng vượt quá unloadRadius
    for (const region of this.regionManager.getLoadedRegions()) {
      const dist = Math.hypot(fx - region.bounds.centerX, fz - region.bounds.centerZ);
      if (dist > this.unloadRadius) {
        for (const hook of this._hooks) {
          hook.onUnload?.(region);
        }
        this.regionManager.setRegionState(region.key, 'unloaded');
        this.eventSystem?.emit('streaming:regionUnloaded', { region });
        unloaded.push(region.key);
      }
    }

    return { loaded, unloaded };
  }

  /**
   * Tích hợp vào vòng lặp WorldManager.update(deltaTime, { camera }).
   */
  update(_deltaTime, { camera, focusPosition } = {}) {
    const pos = focusPosition ?? camera?.position;
    if (pos) {
      this.updateFocus(pos);
    }
  }

  getActiveRegionCount() {
    return this.regionManager.getLoadedRegions().length;
  }

  dispose() {
    this._hooks.clear();
    this._disposed = true;
  }
}
