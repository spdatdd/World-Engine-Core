# World Engine Core – Architecture (Phase 1)

## 1. Hệ tọa độ & Đơn vị chuẩn

- **Hệ trục:** Y-up (Y là độ cao), mặt phẳng X/Z là mặt đất.
- **Đơn vị:** 1 đơn vị Three.js = 1 mét.
- **Phân vùng (Region):** Chia lưới vuông kích thước mặc định `50m × 50m` (`key = "rx:rz"`), tâm thế giới mặc định `(0, 0, 0)` cho vùng `200m × 200m`.

## 2. Quy tắc kiến trúc bắt buộc

1. `WorldManager` là nguồn chân lý duy nhất quản lý vòng đời và registry của mọi shared systems.
2. Mỗi shared system chỉ tồn tại **một instance duy nhất** trong một `WorldManager`.
3. Mọi Builder phải đăng ký qua `BuilderRegistry` và nhận shared systems qua dependency injection (`Object.freeze(sharedSystems)`).
4. **Cấm** Builder tự khởi tạo bản sao `TerrainSystem`, `VegetationSystem` hoặc `WaterSystem`. `BuilderRegistry` kiểm tra và ném lỗi `Architectural violation` nếu phát hiện vi phạm.
5. `TerrainSystem` luôn được khởi tạo **trước** `WaterSystem` và `VegetationSystem`, đồng thời inject **cùng một instance** (`===`).
6. Sau khi các hệ thống phụ thuộc đã được khởi tạo, `WorldManager` khóa đăng ký hệ thống đó (`_lockedSystems`) để ngăn thay thế instance lúc chạy.
7. Mọi hệ thống đều triển khai `dispose()` để giải phóng rõ ràng `BufferGeometry`, `Material`, `Texture`, shadow map và event listener theo thứ tự ngược lại khi `WorldManager.dispose()` được gọi.

## 3. Đồ thị phụ thuộc khởi tạo (Initialization Order)

```text
EventSystem
 └── WorldCoordinateSystem
      └── WorldRegionManager
           ├── AssetCatalog ──> AssetLoader
           ├── TerrainSystem (khởi tạo trước, khóa sau khi có phụ thuộc)
           │    ├── WaterSystem (nhận TerrainSystem)
           │    ├── VegetationSystem (nhận TerrainSystem + WaterSystem)
           │    └── CollisionManager (nhận TerrainSystem)
           ├── LightingSystem
           ├── WeatherSystem
           ├── LODManager
           ├── WorldStreamingManager (nhận WorldRegionManager + WorldCoordinateSystem)
           ├── PerformanceMonitor
           └── BuilderRegistry (inject toàn bộ shared systems cho Builder)
```

## 4. Tối ưu PC & Android

- Sử dụng `THREE.InstancedMesh` cho toàn bộ thảm thực vật nhằm giữ số draw calls ở mức tối thiểu.
- Tự động giới hạn `devicePixelRatio` (tối đa `1.5` trên mobile, `2.0` trên PC), giảm độ phân giải shadow map và mật độ lưới địa hình trên thiết bị di động.
- Hỗ trợ streaming theo bán kính `loadRadius` / `unloadRadius` có vùng đệm (hysteresis) để tránh tải/xóa liên tục ở ranh giới vùng.
