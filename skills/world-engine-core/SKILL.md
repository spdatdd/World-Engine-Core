---
name: world-engine-core
description: Use when developing City Builder, Natural Environment Builder, or Settlement Builder modules on top of World Engine Core (Three.js, Y-up, meter units). Enforces shared system injection via WorldManager and BuilderRegistry, prevents duplicate terrain/vegetation/water systems, and ensures proper GPU disposal.
---

# World Engine Core – AI Agent Skill Guide

## 1. Non-Negotiable Architecture Rules

1. **Single Shared WorldManager:** Never instantiate standalone `TerrainSystem`, `VegetationSystem`, or `WaterSystem` inside any Builder. Always consume injected instances from `BuilderRegistry`.
2. **Coordinate Standard:** Y-up, XZ ground plane, 1 unit = 1 meter. Query `systems.terrain.getHeightAt(x, z)` and `systems.terrain.getSlopeAt(x, z)` before placing any building, road, prop, or tree.
3. **Water Awareness:** Always check `systems.water.isUnderwater(x, z)` and `systems.water.getWaterLevelAt(x, z)` before placing structures or vegetation.
4. **GPU Hygiene:** Every Builder must implement `dispose()` to remove its own `THREE.Group` from `systems.scene` and dispose geometries, materials, textures, and event listeners it created (never dispose shared systems owned by `WorldManager`).

## 2. Builder Integration Pattern

```js
export class ExampleSettlementBuilder {
  constructor() {
    this._group = null;
    this._unsubs = [];
  }

  build(systems, options = {}) {
    const { scene, terrain, water, vegetation, collision, eventSystem } = systems;
    // 1. Place structures on flat, dry terrain using terrain.getHeightAt & terrain.getSlopeAt
    // 2. Register static colliders via collision.registerBox(...)
    // 3. Register vegetation layers via vegetation.scatter(...) instead of creating new VegetationSystem
    this._unsubs.push(eventSystem.on('weather:changed', () => {}));
    return { status: 'ok' };
  }

  dispose() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
    // Dispose builder-owned meshes/materials here
  }
}
```

## 3. Guidelines by Builder Type

- **City Builder:** Snap road networks and city blocks to `systems.coordinateSystem.worldToGrid()` and `systems.terrain.getHeightAt(x, z)`. Reject plots where `terrain.getSlopeAt(x, z) > 0.25` or `water.isUnderwater(x, z)` is true. Register buildings in `systems.collision` and `systems.lod`.
- **Natural Environment Builder:** Populate biome layers through `systems.vegetation.scatter()` using `InstancedMesh` and register GLB assets in `systems.assetCatalog` with verified licenses (`CC0-1.0`, `CC-BY-4.0`) before loading via `systems.assetLoader`.
- **Settlement Builder:** Combine flat-ground detection (`terrain.getSlopeAt`), shoreline proximity (`water.getWaterBodyAt`), and `WorldRegionManager.registerEntity()` so villages stream cleanly with `WorldStreamingManager`.

## 4. Verification Checklist Before Finishing Any Builder

- Run `npm test` and confirm zero architectural violations in `BuilderRegistry`.
- Run `npm run build` and verify clean ES module bundling.
- Confirm `world.dispose()` leaves zero leaked listeners or scene children.
