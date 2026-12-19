# World Engine Core – Phase 1

Nền tảng lõi thế giới 3D dạng mô-đun xây dựng bằng **JavaScript ES Modules**, **Three.js**, **Vite** và **Vitest**. Thiết kế theo hệ tọa độ chuẩn **Y-up**, mặt đất **X/Z**, đơn vị **mét**, tối ưu cho cả **PC và Android**, và cho phép nhiều Builder (City Builder, Natural Environment Builder, Settlement Builder) dùng chung một bộ shared systems duy nhất từ `WorldManager`.

## Cài đặt & Chạy (Windows CMD)

```cmd
npm install
npm run dev
```

## Kiểm thử & Build Production

```cmd
npm test
npm run build
```

## Sử dụng nhanh như thư viện

```js
import { createWorldEngine } from './src/index.js';

const world = createWorldEngine({
  coordinateOptions: { regionSize: 50, worldWidth: 200, worldDepth: 200 },
  terrainOptions: { width: 200, depth: 200, maxHeight: 18, waterLevel: 0.2 }
});

const registry = world.getSystem('builderRegistry');
registry.register('myBuilder', {
  build(systems) {
    const groundY = systems.terrain.getHeightAt(10, -5);
    systems.water.createPond({ id: 'oasis', centerX: 0, centerZ: 0, radius: 12, waterLevel: 0 });
    return { groundY };
  }
});

registry.build('myBuilder');
```

## Tài liệu chi tiết

- Kiến trúc & thứ tự phụ thuộc: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Tài liệu API từng hệ thống: [docs/API.md](docs/API.md)
- Hướng dẫn AI Agent tích hợp Builder: [skills/world-engine-core/SKILL.md](skills/world-engine-core/SKILL.md)
- Trạng thái triển khai & quyết định kỹ thuật: [note.md](note.md)
