/**
 * Quản lý phân vùng thế giới theo lưới (region grid) dựa trên WorldCoordinateSystem.
 */
export class WorldRegionManager {
  /**
   * @param {object} options
   * @param {import('./WorldCoordinateSystem.js').WorldCoordinateSystem} options.coordinateSystem
   * @param {import('./EventSystem.js').EventSystem} [options.eventSystem]
   */
  constructor({ coordinateSystem, eventSystem = null } = {}) {
    if (!coordinateSystem) {
      throw new Error('WorldRegionManager requires a WorldCoordinateSystem instance.');
    }
    this.coordinateSystem = coordinateSystem;
    this.eventSystem = eventSystem;
    /** @type {Map<string, object>} */
    this._regions = new Map();
  }

  /**
   * Lấy vùng theo chỉ số (rx, rz), tự khởi tạo nếu chưa tồn tại.
   */
  getOrCreateRegion(rx, rz, metadata = {}) {
    const key = `${rx}:${rz}`;
    if (this._regions.has(key)) {
      return this._regions.get(key);
    }

    const bounds = this.coordinateSystem.regionCoordsToWorldBounds(rx, rz);
    const region = {
      key,
      rx,
      rz,
      bounds,
      state: 'unloaded',
      entities: new Set(),
      metadata: { ...metadata }
    };

    this._regions.set(key, region);
    this.eventSystem?.emit('region:created', { region });
    return region;
  }

  /**
   * Lấy hoặc tạo vùng chứa tọa độ world (x, z).
   */
  getRegionAtWorld(x, z) {
    const { rx, rz } = this.coordinateSystem.worldToRegionCoords(x, z);
    return this.getOrCreateRegion(rx, rz);
  }

  /**
   * Tìm vùng theo khóa "rx:rz".
   */
  getRegionByKey(key) {
    return this._regions.get(key) ?? null;
  }

  /**
   * Cập nhật trạng thái tải của vùng ('unloaded' | 'loading' | 'loaded').
   */
  setRegionState(key, state) {
    const validStates = new Set(['unloaded', 'loading', 'loaded']);
    if (!validStates.has(state)) {
      throw new Error(`Invalid region state: ${state}`);
    }
    const region = this._regions.get(key);
    if (!region) {
      throw new Error(`Region not found: ${key}`);
    }
    const previousState = region.state;
    if (previousState === state) return region;

    region.state = state;
    this.eventSystem?.emit('region:stateChanged', { region, previousState, state });
    return region;
  }

  /**
   * Gắn một đối tượng/entity vào vùng tương ứng.
   */
  registerEntity(key, entity) {
    const region = this._regions.get(key);
    if (!region) {
      throw new Error(`Region not found: ${key}`);
    }
    region.entities.add(entity);
    return region;
  }

  /**
   * Gỡ đối tượng khỏi vùng.
   */
  unregisterEntity(key, entity) {
    const region = this._regions.get(key);
    if (!region) return false;
    return region.entities.delete(entity);
  }

  /**
   * Liệt kê (và khởi tạo nếu chưa có) toàn bộ các vùng nằm trong bán kính tính theo mét quanh (x, z).
   */
  getRegionsInRadius(x, z, radiusMeters) {
    const size = this.coordinateSystem.regionSize;
    const min = this.coordinateSystem.worldToRegionCoords(x - radiusMeters, z - radiusMeters);
    const max = this.coordinateSystem.worldToRegionCoords(x + radiusMeters, z + radiusMeters);
    const results = [];

    for (let rx = min.rx; rx <= max.rx; rx += 1) {
      for (let rz = min.rz; rz <= max.rz; rz += 1) {
        const bounds = this.coordinateSystem.regionCoordsToWorldBounds(rx, rz);
        const closestX = Math.max(bounds.minX, Math.min(x, bounds.maxX));
        const closestZ = Math.max(bounds.minZ, Math.min(z, bounds.maxZ));
        const dist = Math.hypot(x - closestX, z - closestZ);

        if (dist <= radiusMeters + size * 1e-6) {
          results.push(this.getOrCreateRegion(rx, rz));
        }
      }
    }
    return results;
  }

  /**
   * Khởi tạo toàn bộ lưới vùng bao phủ phạm vi thế giới.
   */
  initializeWorldGrid(bounds = this.coordinateSystem.getWorldBounds()) {
    const min = this.coordinateSystem.worldToRegionCoords(bounds.minX, bounds.minZ);
    const max = this.coordinateSystem.worldToRegionCoords(bounds.maxX - 1e-6, bounds.maxZ - 1e-6);
    const created = [];

    for (let rx = min.rx; rx <= max.rx; rx += 1) {
      for (let rz = min.rz; rz <= max.rz; rz += 1) {
        created.push(this.getOrCreateRegion(rx, rz));
      }
    }
    return created;
  }

  getAllRegions() {
    return Array.from(this._regions.values());
  }

  getLoadedRegions() {
    return this.getAllRegions().filter((r) => r.state === 'loaded');
  }

  dispose() {
    for (const region of this._regions.values()) {
      region.entities.clear();
    }
    this._regions.clear();
  }
}
