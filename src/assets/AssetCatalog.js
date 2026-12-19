/**
 * Quản lý metadata, phân loại (category) và giấy phép (license) cho tài nguyên 3D.
 */
export class AssetCatalog {
  /**
   * @param {object} [options]
   * @param {Array<object>} [options.initialAssets]
   * @param {import('../core/EventSystem.js').EventSystem} [options.eventSystem]
   */
  constructor({ initialAssets = [], eventSystem = null } = {}) {
    this.eventSystem = eventSystem;
    /** @type {Map<string, object>} */
    this._entries = new Map();

    if (Array.isArray(initialAssets) && initialAssets.length > 0) {
      this.registerMany(initialAssets);
    }
  }

  /**
   * Đăng ký một mục tài nguyên kèm kiểm tra metadata bắt buộc.
   */
  register(entry) {
    if (!entry || typeof entry !== 'object') {
      throw new TypeError('Asset entry must be an object.');
    }
    const requiredFields = ['id', 'category', 'url', 'license'];
    for (const field of requiredFields) {
      if (typeof entry[field] !== 'string' || !entry[field].trim()) {
        throw new Error(`Asset entry is missing required field: "${field}".`);
      }
    }

    const normalized = {
      id: entry.id.trim(),
      name: entry.name ?? entry.id.trim(),
      category: entry.category.trim().toLowerCase(),
      format: (entry.format ?? 'glb').toLowerCase(),
      url: entry.url.trim(),
      license: entry.license.trim(),
      source: entry.source ?? 'unknown',
      triangles: entry.triangles ?? null,
      lodLevels: entry.lodLevels ?? 1,
      tags: Array.isArray(entry.tags) ? [...entry.tags] : [],
      metadata: entry.metadata ? { ...entry.metadata } : {}
    };

    this._entries.set(normalized.id, normalized);
    this.eventSystem?.emit('asset:registered', { asset: normalized });
    return normalized;
  }

  registerMany(entries) {
    return entries.map((entry) => this.register(entry));
  }

  /**
   * Nạp danh mục từ object JSON (ví dụ nội dung của data/asset-catalog.json).
   */
  loadFromJSON(catalogData) {
    if (!catalogData || !Array.isArray(catalogData.assets)) {
      throw new TypeError('Invalid catalog JSON: expected an object with an "assets" array.');
    }
    return this.registerMany(catalogData.assets);
  }

  get(id) {
    return this._entries.get(id) ?? null;
  }

  has(id) {
    return this._entries.has(id);
  }

  remove(id) {
    return this._entries.delete(id);
  }

  getAll() {
    return Array.from(this._entries.values());
  }

  getByCategory(category) {
    const key = category.trim().toLowerCase();
    return this.getAll().filter((item) => item.category === key);
  }

  getByLicense(license) {
    const key = license.trim().toLowerCase();
    return this.getAll().filter((item) => item.license.toLowerCase() === key);
  }

  /**
   * Tìm kiếm kết hợp theo category, license, tag và từ khóa tên.
   */
  search({ category, license, tag, query } = {}) {
    return this.getAll().filter((item) => {
      if (category && item.category !== category.trim().toLowerCase()) return false;
      if (license && item.license.toLowerCase() !== license.trim().toLowerCase()) return false;
      if (tag && !item.tags.includes(tag)) return false;
      if (query) {
        const q = query.trim().toLowerCase();
        const inName = item.name.toLowerCase().includes(q);
        const inId = item.id.toLowerCase().includes(q);
        const inTags = item.tags.some((t) => t.toLowerCase().includes(q));
        if (!inName && !inId && !inTags) return false;
      }
      return true;
    });
  }

  listCategories() {
    return Array.from(new Set(this.getAll().map((item) => item.category)));
  }

  /**
   * Xác thực license của tài nguyên có nằm trong danh sách cho phép hay không.
   */
  validateLicense(id, allowedLicenses = ['CC0-1.0', 'CC-BY-4.0', 'MIT']) {
    const item = this.get(id);
    if (!item) return false;
    const allowedSet = new Set(allowedLicenses.map((l) => l.toLowerCase()));
    return allowedSet.has(item.license.toLowerCase());
  }

  get size() {
    return this._entries.size;
  }

  dispose() {
    this._entries.clear();
  }
}
