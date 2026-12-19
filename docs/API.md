# World Engine Core – API Reference (Phase 1)

## Core

### `WorldManager`
- `registerSystem(name, instance, { lockDependencies })`: Đăng ký shared system duy nhất; ném lỗi nếu trùng hoặc hệ thống đã bị khóa.
- `getSystem(name)` / `hasSystem(name)`: Truy xuất hoặc kiểm tra shared system.
- `getSharedSystems()`: Trả về object bất biến (`Object.freeze`) chứa toàn bộ shared systems và `scene`.
- `initialize(systemFactories)`: Khởi tạo toàn bộ shared systems theo đúng thứ tự phụ thuộc và khóa thay thế.
- `update(deltaTime, context)`: Cập nhật các hệ thống theo frame (`water`, `weather`, `lod`, `streaming`, `performance`).
- `dispose()`: Giải phóng toàn bộ hệ thống và tài nguyên theo thứ tự ngược.

### `WorldCoordinateSystem`
- `worldToLocal(worldPos, origin?)` / `localToWorld(localPos, origin?)`
- `worldToRegionCoords(x, z)` → `{ rx, rz, key }`
- `regionCoordsToWorldBounds(rx, rz)` → `{ minX, maxX, minZ, maxZ, centerX, centerZ, size }`
- `worldToGrid(x, z, cellSize)` / `gridToWorld(gx, gz, cellSize)`
- `distanceXZ(a, b)` / `distance3D(a, b)` / `getWorldBounds()` / `isWithinBounds(x, z, bounds?)`

### `WorldRegionManager`
- `getOrCreateRegion(rx, rz, metadata?)` / `getRegionAtWorld(x, z)` / `getRegionByKey(key)`
- `setRegionState(key, 'unloaded' | 'loading' | 'loaded')`
- `registerEntity(key, entity)` / `unregisterEntity(key, entity)`
- `getRegionsInRadius(x, z, radiusMeters)` / `initializeWorldGrid(bounds?)`
- `getAllRegions()` / `getLoadedRegions()` / `dispose()`

### `EventSystem`
- `on(eventName, handler)` → hàm `unsubscribe`
- `once(eventName, handler)` / `off(eventName, handler)` / `emit(eventName, payload)`
- `listenerCount(eventName?)` / `clear(eventName?)` / `dispose()`

## Assets

### `AssetCatalog`
- `register(entry)` / `registerMany(entries)` / `loadFromJSON(catalogData)`
- `get(id)` / `has(id)` / `remove(id)` / `getAll()`
- `getByCategory(category)` / `getByLicense(license)` / `search({ category, license, tag, query })`
- `validateLicense(id, allowedLicenses?)` / `listCategories()` / `dispose()`

### `AssetLoader`
- `loadURL(url, { useCache })` / `loadById(id, options)`
- `cloneFromCache(url)` / `hasCached(url)` / `release(url)` / `dispose()`

## Shared Systems

### `TerrainSystem`
- `getHeightAt(x, z)` → độ cao trục Y (mét)
- `getNormalAt(x, z, sampleStep?)` → `THREE.Vector3` đơn vị
- `getSlopeAt(x, z, sampleStep?)` → góc nghiêng (radian)
- `getBounds()` / `isWithinBounds(x, z)` / `getMesh()` / `dispose()`

### `VegetationSystem`
- `scatter({ layerId, preset, parts, count, minHeight, maxHeight, maxSlopeRad, minScale, maxScale, avoidWater, waterMargin, bounds, seed })`
- `getLayer(layerId)` / `removeLayer(layerId)` / `getTotalInstanceCount()` / `getLayerSummary()` / `dispose()`

### `WaterSystem`
- `createLake(options)` / `createPond(options)` / `createRiver(options)` / `removeBody(id)`
- `getWaterBodyAt(x, z)` / `getWaterLevelAt(x, z)` / `isUnderwater(x, z, y?)` / `getWaterDepthAt(x, z)`
- `getAllBodies()` / `update(deltaTime)` / `dispose()`

### `LightingSystem` & `WeatherSystem`
- `LightingSystem`: `setPreset('daylight' | 'sunset' | 'overcast')`, `getPreset()`, `dispose()`
- `WeatherSystem`: `setWeather('clear' | 'misty' | 'foggy')`, `cycleWeather()`, `getWeather()`, `getWindVector()`, `dispose()`

### `LODManager`, `CollisionManager`, `WorldStreamingManager`, `PerformanceMonitor`
- `LODManager`: `register(id, levels, position)`, `unregister(id)`, `update(deltaTime, { camera })`, `dispose()`
- `CollisionManager`: `registerBox(id, min, max, tag)`, `registerSphere(id, center, radius, tag)`, `checkPointCollision(point)`, `checkSphereCollision(center, radius)`, `dispose()`
- `WorldStreamingManager`: `registerHook({ onLoad, onUnload })`, `updateFocus(focusPos)`, `update(deltaTime, { camera, focusPosition })`, `getActiveRegionCount()`, `dispose()`
- `PerformanceMonitor`: `update(deltaTime, { renderer })`, `getMetrics()`, `reset()`, `dispose()`

## Integration

### `BuilderRegistry`
- `register(name, builder)` / `build(name, options)` / `buildAll(optionsByBuilder)`
- `get(name)` / `has(name)` / `list()` / `unregister(name)` / `dispose()`
