/**
 * Hệ tọa độ chuẩn của World Engine Core:
 * - Trục Y hướng lên (Y-up)
 * - Mặt phẳng X/Z là mặt đất
 * - Đơn vị chuẩn: mét (meter)
 */
export class WorldCoordinateSystem {
  /**
   * @param {object} [options]
   * @param {{x: number, y: number, z: number}} [options.origin]
   * @param {number} [options.regionSize=50] Kích thước mỗi vùng (mét).
   * @param {number} [options.worldWidth=200] Chiều rộng thế giới trục X (mét).
   * @param {number} [options.worldDepth=200] Chiều sâu thế giới trục Z (mét).
   */
  constructor(options = {}) {
    this.upAxis = 'Y';
    this.groundPlane = 'XZ';
    this.unit = 'meter';
    this.origin = {
      x: options.origin?.x ?? 0,
      y: options.origin?.y ?? 0,
      z: options.origin?.z ?? 0
    };
    this.regionSize = options.regionSize ?? 50;
    this.worldWidth = options.worldWidth ?? 200;
    this.worldDepth = options.worldDepth ?? 200;

    if (this.regionSize <= 0) {
      throw new RangeError('regionSize must be greater than 0.');
    }
  }

  /**
   * Chuyển tọa độ thế giới (world) sang tọa độ cục bộ (local) so với gốc tham chiếu.
   */
  worldToLocal(worldPos, referenceOrigin = this.origin) {
    return {
      x: worldPos.x - referenceOrigin.x,
      y: (worldPos.y ?? 0) - (referenceOrigin.y ?? 0),
      z: worldPos.z - referenceOrigin.z
    };
  }

  /**
   * Chuyển tọa độ cục bộ (local) sang tọa độ thế giới (world).
   */
  localToWorld(localPos, referenceOrigin = this.origin) {
    return {
      x: localPos.x + referenceOrigin.x,
      y: (localPos.y ?? 0) + (referenceOrigin.y ?? 0),
      z: localPos.z + referenceOrigin.z
    };
  }

  /**
   * Chuyển tọa độ world (x, z) sang chỉ số vùng (rx, rz) và khóa chuẩn "rx:rz".
   */
  worldToRegionCoords(x, z) {
    const rx = Math.floor((x - this.origin.x) / this.regionSize);
    const rz = Math.floor((z - this.origin.z) / this.regionSize);
    return { rx, rz, key: `${rx}:${rz}` };
  }

  /**
   * Tính phạm vi tọa độ thế giới (mét) của một vùng theo chỉ số (rx, rz).
   */
  regionCoordsToWorldBounds(rx, rz) {
    const minX = this.origin.x + rx * this.regionSize;
    const maxX = minX + this.regionSize;
    const minZ = this.origin.z + rz * this.regionSize;
    const maxZ = minZ + this.regionSize;
    return {
      minX,
      maxX,
      minZ,
      maxZ,
      centerX: minX + this.regionSize * 0.5,
      centerZ: minZ + this.regionSize * 0.5,
      size: this.regionSize
    };
  }

  /**
   * Chuyển tọa độ world (x, z) sang chỉ số ô lưới (grid cell).
   */
  worldToGrid(x, z, cellSize = 1) {
    if (cellSize <= 0) {
      throw new RangeError('cellSize must be greater than 0.');
    }
    return {
      gx: Math.floor((x - this.origin.x) / cellSize),
      gz: Math.floor((z - this.origin.z) / cellSize)
    };
  }

  /**
   * Chuyển chỉ số ô lưới về tâm ô trong tọa độ world.
   */
  gridToWorld(gx, gz, cellSize = 1) {
    if (cellSize <= 0) {
      throw new RangeError('cellSize must be greater than 0.');
    }
    return {
      x: this.origin.x + (gx + 0.5) * cellSize,
      y: this.origin.y,
      z: this.origin.z + (gz + 0.5) * cellSize
    };
  }

  /**
   * Khoảng cách phẳng trên mặt đất XZ (mét).
   */
  distanceXZ(a, b) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    return Math.hypot(dx, dz);
  }

  /**
   * Khoảng cách 3D trong không gian (mét).
   */
  distance3D(a, b) {
    const dx = b.x - a.x;
    const dy = (b.y ?? 0) - (a.y ?? 0);
    const dz = b.z - a.z;
    return Math.hypot(dx, dy, dz);
  }

  /**
   * Phạm vi thế giới mặc định lấy gốc (0, 0) làm trung tâm.
   */
  getWorldBounds() {
    const halfW = this.worldWidth * 0.5;
    const halfD = this.worldDepth * 0.5;
    return {
      minX: this.origin.x - halfW,
      maxX: this.origin.x + halfW,
      minZ: this.origin.z - halfD,
      maxZ: this.origin.z + halfD
    };
  }

  /**
   * Kiểm tra tọa độ (x, z) có nằm trong bounds cho trước hay không.
   */
  isWithinBounds(x, z, bounds = this.getWorldBounds()) {
    return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
  }

  dispose() {
    // Không có tài nguyên GPU cần giải phóng
  }
}
