import * as THREE from 'three';

/**
 * Tính khoảng cách từ điểm (px, pz) đến đoạn thẳng AB trên mặt phẳng XZ.
 */
function pointToSegmentDistanceXZ(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq === 0) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + t * abx;
  const cz = az + t * abz;
  return Math.hypot(px - cx, pz - cz);
}

/**
 * Hệ thống mặt nước dùng chung (Shared WaterSystem).
 * Hỗ trợ tạo ao (pond), hồ (lake), sông (river) và truy vấn mực nước / độ sâu theo tọa độ XZ.
 */
export class WaterSystem {
  /**
   * @param {object} [options]
   * @param {import('../terrain/TerrainSystem.js').TerrainSystem} [options.terrain]
   * @param {THREE.Scene} [options.scene]
   * @param {import('../../core/EventSystem.js').EventSystem} [options.eventSystem]
   */
  constructor({ terrain = null, scene = null, eventSystem = null } = {}) {
    this.terrain = terrain;
    this.scene = scene;
    this.eventSystem = eventSystem;

    /** @type {Map<string, object>} */
    this._bodies = new Map();
    this._elapsed = 0;
    this._disposed = false;
  }

  /**
   * Tạo một hồ nước hình tròn/elip trên mặt phẳng XZ.
   */
  createLake({
    id = 'main_lake',
    centerX = 12,
    centerZ = -8,
    radiusX = 28,
    radiusZ = 24,
    waterLevel = 0.0,
    color = 0x2b7fa8,
    opacity = 0.82
  } = {}) {
    const geometry = new THREE.CircleGeometry(1, 48);
    geometry.rotateX(-Math.PI / 2);
    geometry.scale(radiusX, 1, radiusZ);

    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.14,
      metalness: 0.15,
      transparent: true,
      opacity
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `WaterLake_${id}`;
    mesh.position.set(centerX, waterLevel, centerZ);
    mesh.receiveShadow = true;

    const body = {
      id,
      type: 'lake',
      centerX,
      centerZ,
      radiusX,
      radiusZ,
      waterLevel,
      mesh,
      geometry,
      material
    };

    return this._registerBody(body);
  }

  /**
   * Tạo ao nhỏ (dạng đặc biệt của hồ với bán kính đều).
   */
  createPond({ id = 'pond_1', centerX = 0, centerZ = 0, radius = 10, waterLevel = 0.0, color = 0x3588a8 } = {}) {
    const body = this.createLake({
      id,
      centerX,
      centerZ,
      radiusX: radius,
      radiusZ: radius,
      waterLevel,
      color
    });
    body.type = 'pond';
    return body;
  }

  /**
   * Tạo đoạn sông đi qua chuỗi điểm XZ với bề rộng tính theo mét.
   */
  createRiver({ id = 'river_1', points = [], width = 8, waterLevel = 0.0, color = 0x2679a6, opacity = 0.84 } = {}) {
    if (!Array.isArray(points) || points.length < 2) {
      throw new Error('River requires at least 2 points.');
    }

    const halfW = width * 0.5;
    const vertices = [];
    const indices = [];

    for (let i = 0; i < points.length; i += 1) {
      const curr = points[i];
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dz = next.z - prev.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;

      vertices.push(curr.x + nx * halfW, waterLevel, curr.z + nz * halfW);
      vertices.push(curr.x - nx * halfW, waterLevel, curr.z - nz * halfW);

      if (i < points.length - 1) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity,
      side: THREE.DoubleSide
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `WaterRiver_${id}`;
    mesh.receiveShadow = true;

    const body = {
      id,
      type: 'river',
      points: points.map((p) => ({ x: p.x, z: p.z })),
      width,
      waterLevel,
      mesh,
      geometry,
      material
    };

    return this._registerBody(body);
  }

  _registerBody(body) {
    if (this._bodies.has(body.id)) {
      this.removeBody(body.id);
    }
    this._bodies.set(body.id, body);
    if (this.scene && body.mesh) {
      this.scene.add(body.mesh);
    }
    this.eventSystem?.emit('water:bodyAdded', { id: body.id, type: body.type });
    return body;
  }

  removeBody(id) {
    const body = this._bodies.get(id);
    if (!body) return false;
    if (this.scene && body.mesh) {
      this.scene.remove(body.mesh);
    }
    body.geometry?.dispose();
    body.material?.dispose();
    this._bodies.delete(id);
    return true;
  }

  _containsXZ(body, x, z) {
    if (body.type === 'lake' || body.type === 'pond') {
      const dx = (x - body.centerX) / body.radiusX;
      const dz = (z - body.centerZ) / body.radiusZ;
      return dx * dx + dz * dz <= 1;
    }

    if (body.type === 'river') {
      const halfW = body.width * 0.5;
      for (let i = 0; i < body.points.length - 1; i += 1) {
        const a = body.points[i];
        const b = body.points[i + 1];
        if (pointToSegmentDistanceXZ(x, z, a.x, a.z, b.x, b.z) <= halfW) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Trả về water body tại tọa độ (x, z) hoặc null nếu không có mặt nước.
   */
  getWaterBodyAt(x, z) {
    for (const body of this._bodies.values()) {
      if (this._containsXZ(body, x, z)) {
        return body;
      }
    }
    return null;
  }

  /**
   * Trả về mực nước (mét, trục Y) tại (x, z), hoặc null nếu ngoài vùng nước.
   */
  getWaterLevelAt(x, z) {
    const body = this.getWaterBodyAt(x, z);
    return body ? body.waterLevel : null;
  }

  /**
   * Kiểm tra vị trí (x, z) hoặc điểm 3D (x, z, y) có đang ngập nước hay không.
   */
  isUnderwater(x, z, y = null) {
    const level = this.getWaterLevelAt(x, z);
    if (level === null) return false;
    const sampleY = y !== null ? y : this.terrain ? this.terrain.getHeightAt(x, z) : level - 1;
    return sampleY < level;
  }

  /**
   * Độ sâu cột nước tại (x, z) tính bằng mét (0 nếu trên cạn).
   */
  getWaterDepthAt(x, z) {
    const level = this.getWaterLevelAt(x, z);
    if (level === null) return 0;
    const terrainY = this.terrain ? this.terrain.getHeightAt(x, z) : level;
    return Math.max(0, level - terrainY);
  }

  getAllBodies() {
    return Array.from(this._bodies.values());
  }

  /**
   * Tạo dao động mặt nước nhẹ theo thời gian thực.
   */
  update(deltaTime = 0) {
    if (this._disposed) return;
    this._elapsed += deltaTime;
    const waveOffset = Math.sin(this._elapsed * 1.4) * 0.035;
    for (const body of this._bodies.values()) {
      if (body.mesh) {
        body.mesh.position.y = body.waterLevel + waveOffset;
      }
    }
  }

  dispose() {
    if (this._disposed) return;
    for (const id of Array.from(this._bodies.keys())) {
      this.removeBody(id);
    }
    this._disposed = true;
  }
}
