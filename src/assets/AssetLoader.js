import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Giải phóng toàn bộ geometry, material và texture bên trong một THREE.Object3D.
 */
export function disposeObject3D(root) {
  if (!root || typeof root.traverse !== 'function') return;

  const textures = new Set();
  const materials = new Set();
  const geometries = new Set();

  root.traverse((node) => {
    if (node.geometry) {
      geometries.add(node.geometry);
    }
    if (node.material) {
      const matList = Array.isArray(node.material) ? node.material : [node.material];
      for (const mat of matList) {
        if (!mat) continue;
        materials.add(mat);
        for (const value of Object.values(mat)) {
          if (value && value.isTexture) {
            textures.add(value);
          }
        }
      }
    }
  });

  for (const tex of textures) tex.dispose?.();
  for (const mat of materials) mat.dispose?.();
  for (const geo of geometries) geo.dispose?.();
}

/**
 * Tải tài nguyên GLB/GLTF kèm bộ nhớ đệm (cache), chống tải trùng và quản lý giải phóng GPU.
 */
export class AssetLoader {
  /**
   * @param {object} [options]
   * @param {import('./AssetCatalog.js').AssetCatalog} [options.assetCatalog]
   * @param {import('../core/EventSystem.js').EventSystem} [options.eventSystem]
   * @param {object} [options.gltfLoader] Cho phép inject loader tùy chỉnh khi test.
   */
  constructor({ assetCatalog = null, eventSystem = null, gltfLoader = null } = {}) {
    this.assetCatalog = assetCatalog;
    this.eventSystem = eventSystem;
    this._gltfLoader = gltfLoader ?? new GLTFLoader();

    /** @type {Map<string, object>} Cache theo URL */
    this._cache = new Map();
    /** @type {Map<string, Promise<object>>} Promise đang tải để gộp yêu cầu trùng */
    this._pending = new Map();
    this._disposed = false;
  }

  /**
   * Tải mô hình GLB/GLTF trực tiếp qua URL và lưu cache.
   */
  async loadURL(url, { useCache = true } = {}) {
    if (this._disposed) {
      throw new Error('AssetLoader has been disposed.');
    }
    if (typeof url !== 'string' || !url.trim()) {
      throw new TypeError('url must be a non-empty string.');
    }

    const normalizedUrl = url.trim();
    if (useCache && this._cache.has(normalizedUrl)) {
      return this._cache.get(normalizedUrl);
    }
    if (useCache && this._pending.has(normalizedUrl)) {
      return this._pending.get(normalizedUrl);
    }

    const promise = new Promise((resolve, reject) => {
      this._gltfLoader.load(
        normalizedUrl,
        (gltf) => {
          this._pending.delete(normalizedUrl);
          if (this._disposed) {
            disposeObject3D(gltf.scene);
            reject(new Error('AssetLoader was disposed while loading asset.'));
            return;
          }
          if (useCache) {
            this._cache.set(normalizedUrl, gltf);
          }
          this.eventSystem?.emit('asset:loaded', { url: normalizedUrl, gltf });
          resolve(gltf);
        },
        undefined,
        (error) => {
          this._pending.delete(normalizedUrl);
          this.eventSystem?.emit('asset:error', { url: normalizedUrl, error });
          reject(error);
        }
      );
    });

    if (useCache) {
      this._pending.set(normalizedUrl, promise);
    }
    return promise;
  }

  /**
   * Tải mô hình thông qua ID trong AssetCatalog.
   */
  async loadById(id, options = {}) {
    if (!this.assetCatalog) {
      throw new Error('AssetCatalog is not attached to AssetLoader.');
    }
    const entry = this.assetCatalog.get(id);
    if (!entry) {
      throw new Error(`Asset not found in catalog: "${id}".`);
    }
    const gltf = await this.loadURL(entry.url, options);
    return { entry, gltf };
  }

  /**
   * Tạo bản clone scene từ tài nguyên đã cache để tái sử dụng geometry/material.
   */
  cloneFromCache(url) {
    const cached = this._cache.get(url);
    if (!cached || !cached.scene) return null;
    return cached.scene.clone(true);
  }

  hasCached(url) {
    return this._cache.has(url);
  }

  get cacheSize() {
    return this._cache.size;
  }

  /**
   * Giải phóng một mục cụ thể khỏi cache và bộ nhớ GPU.
   */
  release(url) {
    const cached = this._cache.get(url);
    if (!cached) return false;
    disposeObject3D(cached.scene);
    this._cache.delete(url);
    return true;
  }

  /**
   * Giải phóng toàn bộ tài nguyên đã cache.
   */
  dispose() {
    for (const cached of this._cache.values()) {
      disposeObject3D(cached.scene);
    }
    this._cache.clear();
    this._pending.clear();
    this._disposed = true;
  }
}
