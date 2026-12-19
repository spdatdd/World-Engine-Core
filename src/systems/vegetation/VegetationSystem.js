import * as THREE from 'three';

/**
 * Bộ sinh số giả ngẫu nhiên nhẹ (Mulberry32) để phân bố cây cối tái lặp được.
 */
function createSeededRandom(seed = 1337) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Hệ thống thảm thực vật dùng chung (Shared VegetationSystem).
 * Bắt buộc nhận đúng instance TerrainSystem từ WorldManager để bám sát địa hình
 * và sử dụng THREE.InstancedMesh nhằm tối ưu draw call cho PC & Android.
 */
export class VegetationSystem {
  /**
   * @param {object} options
   * @param {import('../terrain/TerrainSystem.js').TerrainSystem} options.terrain
   * @param {import('../water/WaterSystem.js').WaterSystem} [options.water]
   * @param {THREE.Scene} [options.scene]
   * @param {import('../../core/EventSystem.js').EventSystem} [options.eventSystem]
   */
  constructor({ terrain, water = null, scene = null, eventSystem = null } = {}) {
    if (!terrain) {
      throw new Error('VegetationSystem requires a shared TerrainSystem instance.');
    }
    this.terrain = terrain;
    this.water = water;
    this.scene = scene;
    this.eventSystem = eventSystem;

    /** @type {Map<string, {id: string, group: THREE.Group, meshes: THREE.InstancedMesh[], geometries: THREE.BufferGeometry[], materials: THREE.Material[], transforms: Array<object>}>} */
    this._layers = new Map();
    this._disposed = false;
  }

  /**
   * Tạo sẵn hình khối cây/bụi tối giản cho InstancedMesh khi chưa nạp GLB ngoài.
   */
  _createPresetParts(preset) {
    if (preset === 'pine') {
      const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.2, 6);
      trunkGeo.translate(0, 1.1, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 });

      const crownGeo = new THREE.ConeGeometry(1.45, 4.8, 7);
      crownGeo.translate(0, 4.2, 0);
      const crownMat = new THREE.MeshStandardMaterial({ color: 0x2a5a32, roughness: 0.85 });

      return [
        { geometry: trunkGeo, material: trunkMat, castShadow: true },
        { geometry: crownGeo, material: crownMat, castShadow: true }
      ];
    }

    if (preset === 'oak') {
      const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 2.5, 7);
      trunkGeo.translate(0, 1.25, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.92 });

      const crownGeo = new THREE.DodecahedronGeometry(1.85, 0);
      crownGeo.translate(0, 3.6, 0);
      const crownMat = new THREE.MeshStandardMaterial({ color: 0x3f7a38, roughness: 0.85 });

      return [
        { geometry: trunkGeo, material: trunkMat, castShadow: true },
        { geometry: crownGeo, material: crownMat, castShadow: true }
      ];
    }

    // Mặc định: bụi cây / thảm cỏ ('bush' | 'grass')
    const bushGeo = new THREE.DodecahedronGeometry(0.65, 0);
    bushGeo.scale(1.2, 0.75, 1.2);
    bushGeo.translate(0, 0.35, 0);
    const bushMat = new THREE.MeshStandardMaterial({
      color: preset === 'grass' ? 0x61963c : 0x3b6e35,
      roughness: 0.9
    });
    return [{ geometry: bushGeo, material: bushMat, castShadow: false }];
  }

  /**
   * Phân bố thực vật bằng InstancedMesh bám theo độ cao và độ dốc của TerrainSystem.
   */
  scatter({
    layerId,
    preset = 'pine',
    parts = null,
    count = 100,
    minHeight = 0.6,
    maxHeight = 16,
    maxSlopeRad = 0.55,
    minScale = 0.8,
    maxScale = 1.35,
    avoidWater = true,
    waterMargin = 0.4,
    bounds = null,
    seed = 42
  } = {}) {
    if (this._disposed) {
      throw new Error('VegetationSystem has been disposed.');
    }
    if (!layerId) {
      throw new TypeError('layerId is required for VegetationSystem.scatter().');
    }

    // Nếu lớp đã tồn tại, giải phóng lớp cũ trước khi tạo lại
    if (this._layers.has(layerId)) {
      this.removeLayer(layerId);
    }

    const activeBounds = bounds ?? this.terrain.getBounds();
    const rand = createSeededRandom(seed);
    const transforms = [];
    const maxAttempts = Math.max(count * 8, 50);

    for (let attempt = 0; attempt < maxAttempts && transforms.length < count; attempt += 1) {
      const x = activeBounds.minX + rand() * (activeBounds.maxX - activeBounds.minX);
      const z = activeBounds.minZ + rand() * (activeBounds.maxZ - activeBounds.minZ);
      const y = this.terrain.getHeightAt(x, z);

      if (y < minHeight || y > maxHeight) continue;

      if (avoidWater && this.water) {
        const waterLevel = this.water.getWaterLevelAt(x, z);
        if (waterLevel !== null && y <= waterLevel + waterMargin) continue;
      }

      const slope = this.terrain.getSlopeAt(x, z);
      if (slope > maxSlopeRad) continue;

      const scale = minScale + rand() * (maxScale - minScale);
      const rotationY = rand() * Math.PI * 2;
      transforms.push({ x, y, z, scale, rotationY });
    }

    const meshParts = Array.isArray(parts) && parts.length > 0 ? parts : this._createPresetParts(preset);
    const group = new THREE.Group();
    group.name = `VegetationLayer_${layerId}`;

    const meshes = [];
    const geometries = [];
    const materials = [];
    const dummy = new THREE.Object3D();

    for (const part of meshParts) {
      geometries.push(part.geometry);
      materials.push(part.material);

      const instancedMesh = new THREE.InstancedMesh(part.geometry, part.material, Math.max(transforms.length, 1));
      instancedMesh.count = transforms.length;
      instancedMesh.castShadow = Boolean(part.castShadow);
      instancedMesh.receiveShadow = true;

      for (let i = 0; i < transforms.length; i += 1) {
        const t = transforms[i];
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.rotationY, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        instancedMesh.setMatrixAt(i, dummy.matrix);
      }

      instancedMesh.instanceMatrix.needsUpdate = true;
      instancedMesh.computeBoundingSphere();
      group.add(instancedMesh);
      meshes.push(instancedMesh);
    }

    if (this.scene) {
      this.scene.add(group);
    }

    const layer = { id: layerId, group, meshes, geometries, materials, transforms };
    this._layers.set(layerId, layer);
    this.eventSystem?.emit('vegetation:scattered', { layerId, count: transforms.length });
    return layer;
  }

  getLayer(layerId) {
    return this._layers.get(layerId) ?? null;
  }

  removeLayer(layerId) {
    const layer = this._layers.get(layerId);
    if (!layer) return false;

    if (this.scene) {
      this.scene.remove(layer.group);
    }
    for (const geo of layer.geometries) geo.dispose();
    for (const mat of layer.materials) mat.dispose();
    this._layers.delete(layerId);
    return true;
  }

  getTotalInstanceCount() {
    let total = 0;
    for (const layer of this._layers.values()) {
      total += layer.transforms.length;
    }
    return total;
  }

  getLayerSummary() {
    return Array.from(this._layers.values()).map((layer) => ({
      id: layer.id,
      count: layer.transforms.length,
      instancedMeshes: layer.meshes.length
    }));
  }

  dispose() {
    if (this._disposed) return;
    for (const layerId of Array.from(this._layers.keys())) {
      this.removeLayer(layerId);
    }
    this._disposed = true;
  }
}
