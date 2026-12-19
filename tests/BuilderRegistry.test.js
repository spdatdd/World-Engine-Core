import { describe, it, expect, vi } from 'vitest';
import { createWorldEngine, TerrainSystem } from '../src/index.js';

describe('BuilderRegistry', () => {
  it('injects exact shared system instances from WorldManager into builders', () => {
    const world = createWorldEngine({
      terrainOptions: { width: 100, depth: 100, segmentsX: 8, segmentsZ: 8 }
    });
    const registry = world.getSystem('builderRegistry');
    const buildSpy = vi.fn((systems) => {
      expect(systems.terrain).toBe(world.getSystem('terrain'));
      expect(systems.vegetation).toBe(world.getSystem('vegetation'));
      expect(systems.water).toBe(world.getSystem('water'));
      return { ok: true };
    });

    registry.register('cityBuilder', { build: buildSpy });
    const result = registry.build('cityBuilder');

    expect(buildSpy).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: true });
    world.dispose();
  });

  it('rejects builders that create duplicate TerrainSystem/VegetationSystem/WaterSystem instances', () => {
    const world = createWorldEngine({
      terrainOptions: { width: 100, depth: 100, segmentsX: 8, segmentsZ: 8 }
    });
    const registry = world.getSystem('builderRegistry');
    const duplicateTerrain = new TerrainSystem({ width: 50, depth: 50, segmentsX: 4, segmentsZ: 4 });

    expect(() =>
      registry.register('badBuilder', {
        terrain: duplicateTerrain,
        build() {}
      })
    ).toThrow(/Architectural violation/i);

    duplicateTerrain.dispose();
    world.dispose();
  });
});
