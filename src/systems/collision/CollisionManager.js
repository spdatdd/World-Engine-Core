import * as THREE from 'three';

/**
 * Hệ thống kiểm tra va chạm nhẹ (AABB / Sphere / mặt địa hình) dùng chung cho các Builder.
 */
export class CollisionManager {
  /**
   * @param {object} [options]
   * @param {import('../terrain/TerrainSystem.js').TerrainSystem} [options.terrain]
   */
  constructor({ terrain = null } = {}) {
    this.terrain = terrain;
    /** @type {Map<string, {id: string, type: 'box'|'sphere', shape: THREE.Box3|THREE.Sphere, tag: string}>} */
    this._colliders = new Map();
    this._disposed = false;
  }

  registerBox(id, min, max, tag = 'static') {
    const box = new THREE.Box3(
      new THREE.Vector3(min.x, min.y, min.z),
      new THREE.Vector3(max.x, max.y, max.z)
    );
    const entry = { id, type: 'box', shape: box, tag };
    this._colliders.set(id, entry);
    return entry;
  }

  registerSphere(id, center, radius, tag = 'static') {
    const sphere = new THREE.Sphere(new THREE.Vector3(center.x, center.y, center.z), radius);
    const entry = { id, type: 'sphere', shape: sphere, tag };
    this._colliders.set(id, entry);
    return entry;
  }

  unregister(id) {
    return this._colliders.delete(id);
  }

  /**
   * Kiểm tra một điểm 3D có va chạm với bất kỳ collider nào (hoặc chìm dưới địa hình) hay không.
   */
  checkPointCollision(point, { includeTerrain = true } = {}) {
    const vec = new THREE.Vector3(point.x, point.y, point.z);
    const hits = [];

    for (const entry of this._colliders.values()) {
      if (entry.shape.containsPoint(vec)) {
        hits.push(entry.id);
      }
    }

    if (includeTerrain && this.terrain) {
      const groundY = this.terrain.getHeightAt(point.x, point.z);
      if (point.y < groundY) {
        hits.push('terrain');
      }
    }

    return { collided: hits.length > 0, hits };
  }

  /**
   * Kiểm tra va chạm hình cầu (ví dụ nhân vật hoặc công trình mới đặt).
   */
  checkSphereCollision(center, radius, { excludeId = null } = {}) {
    const testSphere = new THREE.Sphere(new THREE.Vector3(center.x, center.y, center.z), radius);
    const hits = [];

    for (const entry of this._colliders.values()) {
      if (entry.id === excludeId) continue;
      const intersects =
        entry.type === 'box'
          ? entry.shape.intersectsSphere(testSphere)
          : entry.shape.intersectsSphere(testSphere);
      if (intersects) {
        hits.push(entry.id);
      }
    }

    return { collided: hits.length > 0, hits };
  }

  get count() {
    return this._colliders.size;
  }

  dispose() {
    this._colliders.clear();
    this._disposed = true;
  }
}
