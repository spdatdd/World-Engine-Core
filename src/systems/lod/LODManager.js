import * as THREE from 'three';

/**
 * Quản lý Level of Detail (LOD) cho các đối tượng 3D theo khoảng cách tới camera.
 */
export class LODManager {
  /**
   * @param {object} [options]
   * @param {THREE.Scene} [options.scene]
   * @param {import('../../core/EventSystem.js').EventSystem} [options.eventSystem]
   */
  constructor({ scene = null, eventSystem = null } = {}) {
    this.scene = scene;
    this.eventSystem = eventSystem;
    /** @type {Map<string, THREE.LOD>} */
    this._lods = new Map();
    this._disposed = false;
  }

  /**
   * Đăng ký đối tượng LOD mới với danh sách mức chi tiết [{ object, distance }].
   */
  register(id, levels = [], position = { x: 0, y: 0, z: 0 }) {
    if (this._disposed) {
      throw new Error('LODManager has been disposed.');
    }
    if (!id || !Array.isArray(levels) || levels.length === 0) {
      throw new Error('LODManager.register requires an id and at least one LOD level.');
    }

    if (this._lods.has(id)) {
      this.unregister(id);
    }

    const lod = new THREE.LOD();
    lod.name = `LOD_${id}`;
    lod.position.set(position.x ?? 0, position.y ?? 0, position.z ?? 0);

    for (const level of levels) {
      lod.addLevel(level.object, level.distance ?? 0);
    }

    this._lods.set(id, lod);
    if (this.scene) {
      this.scene.add(lod);
    }
    return lod;
  }

  unregister(id) {
    const lod = this._lods.get(id);
    if (!lod) return false;
    if (this.scene) {
      this.scene.remove(lod);
    }
    this._lods.delete(id);
    return true;
  }

  get(id) {
    return this._lods.get(id) ?? null;
  }

  get count() {
    return this._lods.size;
  }

  /**
   * Cập nhật mức LOD dựa trên camera hiện tại.
   */
  update(_deltaTime, { camera } = {}) {
    if (this._disposed || !camera) return;
    for (const lod of this._lods.values()) {
      lod.update(camera);
    }
  }

  dispose() {
    if (this._disposed) return;
    for (const id of Array.from(this._lods.keys())) {
      this.unregister(id);
    }
    this._disposed = true;
  }
}
