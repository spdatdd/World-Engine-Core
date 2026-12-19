# Project Note – World Engine Core (Phase 1)

## Trạng thái triển khai
- **Core:** `EventSystem`, `WorldCoordinateSystem`, `WorldRegionManager`, `WorldManager` — Hoàn thành.
- **Assets:** `AssetCatalog`, `AssetLoader`, `data/asset-catalog.json` — Hoàn thành.
- **Shared Systems:** `TerrainSystem`, `VegetationSystem` (InstancedMesh), `WaterSystem` (lake/pond/river), `LightingSystem`, `WeatherSystem`, `LODManager`, `CollisionManager`, `WorldStreamingManager`, `PerformanceMonitor` — Hoàn thành.
- **Integration:** `BuilderRegistry`, `src/index.js` (`createWorldEngine`) — Hoàn thành.
- **Demo & Tests:** Demo 200m × 200m (`src/main.js`, `index.html`) + 10 bộ kiểm thử Vitest (`tests/*.test.js`) — Hoàn thành.
- **Docs & AI Skill:** `README.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `skills/world-engine-core/SKILL.md` — Hoàn thành.

## Quyết định kiến trúc chính
1. **Singleton & Khóa phụ thuộc trong `WorldManager`:** Mỗi shared system chỉ đăng ký 1 lần; khi hệ thống phụ thuộc được khởi tạo (ví dụ `VegetationSystem` phụ thuộc `TerrainSystem`), hệ thống nền bị khóa (`_lockedSystems`) để ngăn thay thế runtime.
2. **Bảo vệ ranh giới Builder:** `BuilderRegistry` inject object `Object.freeze(sharedSystems)` và kiểm tra không cho phép Builder giữ bản sao riêng của `TerrainSystem`, `VegetationSystem` hoặc `WaterSystem`.
3. **Hiệu năng PC + Android:** Toàn bộ thảm thực vật dùng `THREE.InstancedMesh`; demo tự điều chỉnh `pixelRatio`, `shadowMapSize` và mật độ lưới trên thiết bị di động.
4. **Dọn dẹp GPU tường minh:** `WorldManager.dispose()` giải phóng ngược thứ tự khởi tạo; `AssetLoader` có hàm `disposeObject3D()` giải phóng geometry, material và texture.
