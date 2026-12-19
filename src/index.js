import { EventSystem } from './core/EventSystem.js';
import { WorldCoordinateSystem } from './core/WorldCoordinateSystem.js';
import { WorldRegionManager } from './core/WorldRegionManager.js';
import { WorldManager } from './core/WorldManager.js';
import { AssetCatalog } from './assets/AssetCatalog.js';
import { AssetLoader, disposeObject3D } from './assets/AssetLoader.js';
import { TerrainSystem, defaultNaturalHeightFn } from './systems/terrain/TerrainSystem.js';
import { VegetationSystem } from './systems/vegetation/VegetationSystem.js';
import { WaterSystem } from './systems/water/WaterSystem.js';
import { LightingSystem } from './systems/lighting/LightingSystem.js';
import { WeatherSystem } from './systems/weather/WeatherSystem.js';
import { LODManager } from './systems/lod/LODManager.js';
import { CollisionManager } from './systems/collision/CollisionManager.js';
import { WorldStreamingManager } from './systems/streaming/WorldStreamingManager.js';
import { PerformanceMonitor } from './systems/performance/PerformanceMonitor.js';
import { BuilderRegistry } from './integration/BuilderRegistry.js';

/**
 * Khởi tạo nhanh một WorldManager hoàn chỉnh với toàn bộ shared systems chuẩn Phase 1
 * theo đúng thứ tự phụ thuộc (TerrainSystem -> WaterSystem -> VegetationSystem -> ...).
 */
export function createWorldEngine(options = {}) {
  const worldManager = new WorldManager({
    scene: options.scene,
    coordinateOptions: options.coordinateOptions
  });

  worldManager.initialize({
    assetCatalog: ({ eventSystem }) =>
      new AssetCatalog({
        initialAssets: options.initialAssets ?? [],
        eventSystem
      }),
    assetLoader: ({ assetCatalog, eventSystem }) =>
      new AssetLoader({
        assetCatalog,
        eventSystem,
        gltfLoader: options.gltfLoader
      }),
    terrain: ({ scene, eventSystem }) =>
      new TerrainSystem({
        scene,
        eventSystem,
        ...(options.terrainOptions ?? {})
      }),
    water: ({ terrain, scene, eventSystem }) =>
      new WaterSystem({
        terrain,
        scene,
        eventSystem
      }),
    vegetation: ({ terrain, water, scene, eventSystem }) =>
      new VegetationSystem({
        terrain,
        water,
        scene,
        eventSystem
      }),
    lighting: ({ scene, eventSystem }) =>
      new LightingSystem({
        scene,
        eventSystem,
        ...(options.lightingOptions ?? {})
      }),
    weather: ({ scene, eventSystem }) =>
      new WeatherSystem({
        scene,
        eventSystem,
        ...(options.weatherOptions ?? {})
      }),
    lod: ({ scene, eventSystem }) => new LODManager({ scene, eventSystem }),
    collision: ({ terrain }) => new CollisionManager({ terrain }),
    streaming: ({ regionManager, coordinateSystem, eventSystem }) =>
      new WorldStreamingManager({
        regionManager,
        coordinateSystem,
        eventSystem,
        ...(options.streamingOptions ?? {})
      }),
    performance: ({ eventSystem }) => new PerformanceMonitor({ eventSystem }),
    builderRegistry: ({ worldManager: wm, eventSystem }) =>
      new BuilderRegistry({ worldManager: wm, eventSystem })
  });

  return worldManager;
}

export {
  EventSystem,
  WorldCoordinateSystem,
  WorldRegionManager,
  WorldManager,
  AssetCatalog,
  AssetLoader,
  disposeObject3D,
  TerrainSystem,
  defaultNaturalHeightFn,
  VegetationSystem,
  WaterSystem,
  LightingSystem,
  WeatherSystem,
  LODManager,
  CollisionManager,
  WorldStreamingManager,
  PerformanceMonitor,
  BuilderRegistry
};
