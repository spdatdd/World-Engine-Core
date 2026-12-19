import { describe, it, expect } from 'vitest';
import { createWorldEngine, TerrainSystem } from '../src/index.js';

describe('WorldManager lifecycle & architectural rules', () => {
  it('enforces single instance per shared system and injects the exact TerrainSystem into VegetationSystem', () => {
    const world = createWorldEngine({
      terrainOptions: { width: 200, depth: 200, segmentsX: 16, segmentsZ: 16 }
    });

    const terrain = world.getSystem('terrain');
    const vegetation = world.getSystem('vegetation');
    const water = world.getSystem('water');

    expect(world.isInitialized).toBe(true);
    expect(terrain).toBeTruthy();
    expect(vegetation).toBeTruthy();
    expect(water).toBeTruthy();

    // Quy tắc 5: VegetationSystem và WaterSystem dùng chính xác cùng 1 instance TerrainSystem
    expect(vegetation.terrain).toBe(terrain);
    expect(water.terrain).toBe(terrain);

    // Quy tắc 6: Cấm thay thế instance sau khi hệ thống phụ thuộc đã được khởi tạo
    const replacement = new TerrainSystem({ width: 50, depth: 50, segmentsX: 4, segmentsZ: 4 });
    expect(() => world.registerSystem('terrain', replacement)).toThrow(/locked|already registered/i);
    replacement.dispose();

    // Cập nhật frame không lỗi
    world.update(0.016, { focusPosition: { x: 0, z: 0 } });
    expect(world.getSystem('performance').getMetrics().fps).toBeGreaterThan(0);

    // Quy tắc 7: Dispose dọn dẹp sạch toàn bộ shared systems và listener
    world.dispose();
    expect(world.isDisposed).toBe(true);
    expect(world.getSystem('terrain')).toBeNull();
    expect(world.scene.children.length).toBe(0);
  });
});
