import * as THREE from 'three';
import { EventSystem } from './EventSystem.js';
import { WorldCoordinateSystem } from './WorldCoordinateSystem.js';
import { WorldRegionManager } from './WorldRegionManager.js';

/**
 * WorldManager là trung tâm điều phối vòng đời và quản lý duy nhất một instance
 * cho mỗi shared system trong cùng một thế giới 3D.
 *
 * Quy tắc kiến trúc bắt buộc:
 * - Mỗi shared system chỉ có 1 instance trong 1 WorldManager.
 * - TerrainSystem phải được khởi tạo trước VegetationSystem và inject cùng 1 instance.
 * - Cấm thay thế instance của hệ thống sau khi các hệ thống phụ thuộc đã được khởi tạo.
 */
export class WorldManager {
  /**
   * @param {object} [options]
   * @param {THREE.Scene} [options.scene]
   * @param {object} [options.coordinateOptions]
   */
  constructor(options = {}) {
    this.scene = options.scene ?? new THREE.Scene();
    this.options = options;

    /** @type {Map<string, any>} */
    this._systems = new Map();
    /** @type {string[]} Thứ tự đăng ký để dispose theo chiều ngược lại */
    this._initOrder = [];
    /** @type {Set<string>} Các hệ thống đã bị khóa thay thế */
    this._lockedSystems = new Set();

    this._initialized = false;
    this._disposed = false;

    // Khởi tạo ngay các thành phần lõi nền tảng
    const eventSystem = new EventSystem();
    const coordinateSystem = new WorldCoordinateSystem(options.coordinateOptions);
    const regionManager = new WorldRegionManager({ coordinateSystem, eventSystem });

    this.registerSystem('eventSystem', eventSystem);
    this.registerSystem('coordinateSystem', coordinateSystem);
    this.registerSystem('regionManager', regionManager);
  }

  get isInitialized() {
    return this._initialized;
  }

  get isDisposed() {
    return this._disposed;
  }

  /**
   * Đăng ký một shared system (duy nhất 1 instance cho mỗi tên).
   * Ném lỗi nếu hệ thống đã tồn tại hoặc đã bị khóa.
   */
  registerSystem(name, instance, { lockDependencies = [] } = {}) {
    if (this._disposed) {
      throw new Error('Cannot register system on a disposed WorldManager.');
    }
    if (typeof name !== 'string' || !name) {
      throw new TypeError('System name must be a non-empty string.');
    }
    if (!instance) {
      throw new TypeError(`System instance for "${name}" cannot be null or undefined.`);
    }
    if (this._lockedSystems.has(name)) {
      throw new Error(`System "${name}" is locked because dependent systems are already initialized.`);
    }
    if (this._systems.has(name)) {
      throw new Error(`System "${name}" is already registered. Replacing shared systems is forbidden.`);
    }

    // Khóa các hệ thống phụ thuộc mà hệ thống mới này đang dựa vào
    for (const depName of lockDependencies) {
      if (!this._systems.has(depName)) {
        throw new Error(`Dependency "${depName}" must be registered before "${name}".`);
      }
      this._lockedSystems.add(depName);
    }

    this._systems.set(name, instance);
    this._initOrder.push(name);
    this.getSystem('eventSystem')?.emit('world:systemRegistered', { name, instance });
    return instance;
  }

  /**
   * Truy xuất shared system theo tên.
   */
  getSystem(name) {
    return this._systems.get(name) ?? null;
  }

  /**
   * Kiểm tra sự tồn tại của shared system.
   */
  hasSystem(name) {
    return this._systems.has(name);
  }

  /**
   * Trả về bản sao bất biến (Object.freeze) chứa tham chiếu trực tiếp đến tất cả shared systems.
   * Builder nhận object này để dùng chung instance, không tự nhân bản.
   */
  getSharedSystems() {
    const shared = { scene: this.scene, worldManager: this };
    for (const [name, instance] of this._systems.entries()) {
      shared[name] = instance;
    }
    return Object.freeze(shared);
  }

  /**
   * Khởi tạo bộ shared systems chuẩn của World Engine Core theo đúng thứ tự phụ thuộc.
   * Nhận factories/instances đã tạo hoặc sử dụng các class chuẩn được truyền vào.
   */
  initialize(systemFactories = {}) {
    if (this._disposed) {
      throw new Error('Cannot initialize a disposed WorldManager.');
    }
    if (this._initialized) {
      return this;
    }

    const eventSystem = this.getSystem('eventSystem');
    const coordinateSystem = this.getSystem('coordinateSystem');
    const regionManager = this.getSystem('regionManager');

    const initStep = (name, factory, deps = []) => {
      if (this.hasSystem(name)) return this.getSystem(name);
      if (typeof factory !== 'function') return null;
      const instance = factory(this.getSharedSystems());
      if (instance) {
        this.registerSystem(name, instance, { lockDependencies: deps });
      }
      return instance;
    };

    // 1. Assets
    initStep('assetCatalog', systemFactories.assetCatalog, ['eventSystem']);
    initStep('assetLoader', systemFactories.assetLoader, ['assetCatalog', 'eventSystem']);

    // 2. Terrain PHẢI được khởi tạo trước Water và Vegetation
    initStep('terrain', systemFactories.terrain, ['coordinateSystem', 'eventSystem']);
    initStep('water', systemFactories.water, ['terrain', 'eventSystem']);
    initStep('vegetation', systemFactories.vegetation, ['terrain', 'eventSystem']);

    // 3. Môi trường, LOD, va chạm, streaming và hiệu năng
    initStep('lighting', systemFactories.lighting, ['eventSystem']);
    initStep('weather', systemFactories.weather, ['eventSystem']);
    initStep('lod', systemFactories.lod, ['eventSystem']);
    initStep('collision', systemFactories.collision, ['terrain']);
    initStep('streaming', systemFactories.streaming, ['regionManager', 'coordinateSystem', 'eventSystem']);
    initStep('performance', systemFactories.performance, ['eventSystem']);

    // 4. BuilderRegistry
    initStep('builderRegistry', systemFactories.builderRegistry, ['eventSystem']);

    // Khóa toàn bộ các hệ thống sau khi initialize hoàn tất
    for (const key of this._systems.keys()) {
      this._lockedSystems.add(key);
    }

    regionManager.initializeWorldGrid(coordinateSystem.getWorldBounds());
    this._initialized = true;
    eventSystem.emit('world:initialized', { worldManager: this });
    return this;
  }

  /**
   * Cập nhật vòng lặp frame cho các hệ thống hỗ trợ update().
   * @param {number} deltaTime Thời gian trôi qua giữa 2 frame (giây).
   * @param {object} [context] { camera, renderer, elapsedTime }
   */
  update(deltaTime, context = {}) {
    if (this._disposed) return;

    const updatableOrder = ['water', 'weather', 'lod', 'streaming', 'performance'];
    for (const name of updatableOrder) {
      const sys = this._systems.get(name);
      if (sys && typeof sys.update === 'function') {
        sys.update(deltaTime, context);
      }
    }

    this.getSystem('eventSystem')?.emit('world:update', { deltaTime, context });
  }

  /**
   * Giải phóng toàn bộ tài nguyên (geometry, material, texture, event listener) theo thứ tự ngược lại.
   */
  dispose() {
    if (this._disposed) return;

    const eventSystem = this.getSystem('eventSystem');
    eventSystem?.emit('world:disposing', { worldManager: this });

    for (let i = this._initOrder.length - 1; i >= 0; i -= 1) {
      const name = this._initOrder[i];
      const sys = this._systems.get(name);
      if (sys && typeof sys.dispose === 'function') {
        sys.dispose();
      }
    }

    this._systems.clear();
    this._initOrder = [];
    this._lockedSystems.clear();
    this._initialized = false;
    this._disposed = true;
  }
}
