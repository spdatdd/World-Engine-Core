/**
 * Đăng ký các Builder (City Builder, Natural Environment Builder, Settlement Builder...)
 * và inject chính xác cùng một bộ shared systems từ WorldManager.
 *
 * Bảo vệ quy tắc kiến trúc:
 * - Cấm Builder tự tạo bản sao TerrainSystem, VegetationSystem hoặc WaterSystem.
 */
export class BuilderRegistry {
  /**
   * @param {object} options
   * @param {import('../core/WorldManager.js').WorldManager} options.worldManager
   * @param {import('../core/EventSystem.js').EventSystem} [options.eventSystem]
   */
  constructor({ worldManager, eventSystem = null } = {}) {
    if (!worldManager) {
      throw new Error('BuilderRegistry requires a WorldManager instance.');
    }
    this.worldManager = worldManager;
    this.eventSystem = eventSystem ?? worldManager.getSystem('eventSystem');

    /** @type {Map<string, object>} */
    this._builders = new Map();
    this._disposed = false;
  }

  /**
   * Kiểm tra Builder không chứa bản sao độc lập của TerrainSystem/VegetationSystem/WaterSystem.
   */
  _assertNoDuplicateCoreSystems(name, builder) {
    const shared = this.worldManager.getSharedSystems();
    const guarded = [
      ['terrain', shared.terrain],
      ['terrainSystem', shared.terrain],
      ['vegetation', shared.vegetation],
      ['vegetationSystem', shared.vegetation],
      ['water', shared.water],
      ['waterSystem', shared.water]
    ];

    for (const [prop, sharedInstance] of guarded) {
      if (builder[prop] && sharedInstance && builder[prop] !== sharedInstance) {
        throw new Error(
          `Architectural violation in builder "${name}": property "${prop}" must reference the shared instance from WorldManager, not a duplicate.`
        );
      }
    }
  }

  /**
   * Đăng ký Builder và inject ngay shared systems từ WorldManager.
   */
  register(name, builder) {
    if (this._disposed) {
      throw new Error('BuilderRegistry has been disposed.');
    }
    if (typeof name !== 'string' || !name.trim()) {
      throw new TypeError('Builder name must be a non-empty string.');
    }
    if (!builder || typeof builder !== 'object') {
      throw new TypeError('Builder must be an object instance.');
    }
    if (typeof builder.build !== 'function') {
      throw new TypeError(`Builder "${name}" must implement a build(systems, options) method.`);
    }
    if (this._builders.has(name)) {
      throw new Error(`Builder "${name}" is already registered.`);
    }

    this._assertNoDuplicateCoreSystems(name, builder);

    const sharedSystems = this.worldManager.getSharedSystems();
    if (typeof builder.injectSystems === 'function') {
      builder.injectSystems(sharedSystems);
    } else {
      builder.systems = sharedSystems;
    }

    this._assertNoDuplicateCoreSystems(name, builder);
    this._builders.set(name, builder);
    this.eventSystem?.emit('builder:registered', { name, builder });
    return builder;
  }

  /**
   * Thực thi build cho một Builder đã đăng ký với đúng bộ shared systems hiện tại.
   */
  build(name, options = {}) {
    const builder = this._builders.get(name);
    if (!builder) {
      throw new Error(`Builder not found: "${name}".`);
    }

    const sharedSystems = this.worldManager.getSharedSystems();
    const result = builder.build(sharedSystems, options);

    // Kiểm tra lại sau khi build để chắc chắn không tự tạo bản sao ngầm
    this._assertNoDuplicateCoreSystems(name, builder);
    this.eventSystem?.emit('builder:built', { name, result });
    return result;
  }

  /**
   * Thực thi lần lượt toàn bộ Builder đã đăng ký.
   */
  buildAll(optionsByBuilder = {}) {
    const results = {};
    for (const name of this._builders.keys()) {
      results[name] = this.build(name, optionsByBuilder[name] ?? {});
    }
    return results;
  }

  get(name) {
    return this._builders.get(name) ?? null;
  }

  has(name) {
    return this._builders.has(name);
  }

  list() {
    return Array.from(this._builders.keys());
  }

  unregister(name) {
    const builder = this._builders.get(name);
    if (!builder) return false;
    builder.dispose?.();
    this._builders.delete(name);
    return true;
  }

  dispose() {
    if (this._disposed) return;
    for (const name of Array.from(this._builders.keys())) {
      this.unregister(name);
    }
    this._disposed = true;
  }
}
