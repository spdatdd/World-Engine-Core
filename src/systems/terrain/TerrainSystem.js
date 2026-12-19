import * as THREE from 'three';

/**
 * Hàm sinh độ cao tự nhiên quyết định (deterministic) cho địa hình 200m x 200m,
 * kết hợp nhiều tầng sóng (fBm đơn giản) và một lòng hồ tự nhiên ở gần trung tâm.
 */
export function defaultNaturalHeightFn(x, z, { maxHeight = 18, lakeCenter = { x: 12, z: -8 }, lakeRadius = 28 } = {}) {
  // Đồi núi đa tầng bằng tổ hợp sin/cos không cần thư viện ngoài
  const h1 = Math.sin(x * 0.025) * Math.cos(z * 0.025) * 0.55;
  const h2 = Math.sin(x * 0.055 + 1.3) * Math.sin(z * 0.048 + 0.7) * 0.25;
  const h3 = Math.cos((x + z) * 0.095) * 0.1;
  const ridge = Math.abs(Math.sin(x * 0.018 - z * 0.022)) * 0.35;

  let height = (h1 + h2 + h3 + ridge + 0.45) * (maxHeight * 0.55);

  // Nâng nhẹ vùng biên tạo cảm giác thung lũng bao quanh
  const edgeDist = Math.hypot(x, z) / 115;
  height += Math.pow(Math.max(0, edgeDist - 0.55), 2) * maxHeight * 0.75;

  // Khoét lòng hồ tự nhiên tại lakeCenter
  const distToLake = Math.hypot(x - lakeCenter.x, z - lakeCenter.z);
  if (distToLake < lakeRadius * 1.45) {
    const t = Math.max(0, 1 - distToLake / (lakeRadius * 1.45));
    const smooth = t * t * (3 - 2 * t);
    height -= smooth * 7.8;
  }

  return height;
}

/**
 * Hệ thống địa hình dùng chung (Shared TerrainSystem).
 * Quản lý mesh địa hình, truy vấn độ cao, độ dốc, pháp tuyến (normal) và phạm vi (bounds).
 */
export class TerrainSystem {
  /**
   * @param {object} [options]
   * @param {THREE.Scene} [options.scene]
   * @param {import('../../core/EventSystem.js').EventSystem} [options.eventSystem]
   * @param {number} [options.width=200] Chiều rộng theo trục X (mét).
   * @param {number} [options.depth=200] Chiều sâu theo trục Z (mét).
   * @param {number} [options.segmentsX=100]
   * @param {number} [options.segmentsZ=100]
   * @param {number} [options.maxHeight=18]
   * @param {number} [options.waterLevel=0]
   * @param {(x: number, z: number) => number} [options.heightFunction]
   */
  constructor(options = {}) {
    this.scene = options.scene ?? null;
    this.eventSystem = options.eventSystem ?? null;

    this.width = options.width ?? 200;
    this.depth = options.depth ?? 200;
    this.segmentsX = options.segmentsX ?? 100;
    this.segmentsZ = options.segmentsZ ?? 100;
    this.maxHeight = options.maxHeight ?? 18;
    this.waterLevel = options.waterLevel ?? 0;

    this._heightFn =
      typeof options.heightFunction === 'function'
        ? options.heightFunction
        : (x, z) => defaultNaturalHeightFn(x, z, { maxHeight: this.maxHeight });

    this._minY = Infinity;
    this._maxY = -Infinity;
    this._mesh = null;
    this._geometry = null;
    this._material = null;
    this._disposed = false;

    this._buildMesh();
  }

  _buildMesh() {
    const geometry = new THREE.PlaneGeometry(this.width, this.depth, this.segmentsX, this.segmentsZ);
    geometry.rotateX(-Math.PI / 2);

    const pos = geometry.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this._heightFn(x, z);
      pos.setY(i, y);

      if (y < this._minY) this._minY = y;
      if (y > this._maxY) this._maxY = y;
    }

    geometry.computeVertexNormals();
    const normals = geometry.attributes.normal;

    // Tô màu theo độ cao và độ dốc để địa hình trực quan ngay cả khi chưa nạp texture ngoài
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      const ny = normals.getY(i);
      const slope = Math.acos(Math.max(-1, Math.min(1, ny)));

      if (y < this.waterLevel - 0.6) {
        color.setHex(0x3a4f52); // Đáy hồ
      } else if (y < this.waterLevel + 0.9) {
        color.setHex(0xc8b58a); // Bờ cát / sỏi ven nước
      } else if (slope > 0.55) {
        color.setHex(0x767a7d); // Vách đá dốc
      } else if (y > this.maxHeight * 0.65) {
        color.setHex(0x8e968f); // Đồi cao
      } else {
        color.setHex(0x4f7f44); // Thảm cỏ tự nhiên
      }

      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'SharedTerrainMesh';
    mesh.receiveShadow = true;

    this._geometry = geometry;
    this._material = material;
    this._mesh = mesh;

    if (this.scene) {
      this.scene.add(mesh);
    }

    this.eventSystem?.emit('terrain:ready', { bounds: this.getBounds() });
  }

  /**
   * Trả về độ cao địa hình (mét, trục Y) tại tọa độ thế giới (x, z).
   */
  getHeightAt(x, z) {
    return this._heightFn(x, z);
  }

  /**
   * Tính vector pháp tuyến (normal) đơn vị tại (x, z) bằng sai phân hữu hạn.
   */
  getNormalAt(x, z, sampleStep = 0.5) {
    const hL = this.getHeightAt(x - sampleStep, z);
    const hR = this.getHeightAt(x + sampleStep, z);
    const hD = this.getHeightAt(x, z - sampleStep);
    const hU = this.getHeightAt(x, z + sampleStep);

    const normal = new THREE.Vector3(hL - hR, 2 * sampleStep, hD - hU);
    return normal.normalize();
  }

  /**
   * Tính độ dốc tại (x, z) theo đơn vị radian (0 = mặt phẳng ngang).
   */
  getSlopeAt(x, z, sampleStep = 0.5) {
    const normal = this.getNormalAt(x, z, sampleStep);
    return Math.acos(Math.max(-1, Math.min(1, normal.y)));
  }

  /**
   * Trả về phạm vi không gian (bounds) của địa hình theo mét.
   */
  getBounds() {
    const halfW = this.width * 0.5;
    const halfD = this.depth * 0.5;
    return {
      minX: -halfW,
      maxX: halfW,
      minZ: -halfD,
      maxZ: halfD,
      minY: this._minY,
      maxY: this._maxY,
      width: this.width,
      depth: this.depth
    };
  }

  isWithinBounds(x, z) {
    const b = this.getBounds();
    return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
  }

  getMesh() {
    return this._mesh;
  }

  dispose() {
    if (this._disposed) return;
    if (this._mesh && this.scene) {
      this.scene.remove(this._mesh);
    }
    this._geometry?.dispose();
    this._material?.dispose();
    this._mesh = null;
    this._geometry = null;
    this._material = null;
    this._disposed = true;
  }
}
