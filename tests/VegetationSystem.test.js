import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { TerrainSystem } from '../src/systems/terrain/TerrainSystem.js';
import { WaterSystem } from '../src/systems/water/WaterSystem.js';
import { VegetationSystem } from '../src/systems/vegetation/VegetationSystem.js';

describe('VegetationSystem', () => {
  it('requires a shared TerrainSystem instance', () => {
    expect(() => new VegetationSystem({})).toThrow(/TerrainSystem/i);
  });

  it('scatters vegetation with InstancedMesh respecting terrain height and avoiding water', () => {
    const scene = new THREE.Scene();
    const terrain = new TerrainSystem({
      scene,
      width: 100,
      depth: 100,
      segmentsX: 16,
      segmentsZ: 16,
      heightFunction: (x, z) => (Math.hypot(x, z) < 15 ? -2 : 4)
    });
    const water = new WaterSystem({ terrain, scene });
    water.createLake({ id: 'lake', centerX: 0, centerZ: 0, radiusX: 15, radiusZ: 15, waterLevel: 0 });

    const vegetation = new VegetationSystem({ terrain, water, scene });
    expect(vegetation.terrain).toBe(terrain);

    const layer = vegetation.scatter({
      layerId: 'pines',
      preset: 'pine',
      count: 40,
      minHeight: 0.5,
      maxHeight: 10,
      seed: 99
    });

    expect(layer.transforms.length).toBeGreaterThan(0);
    expect(layer.meshes[0]).toBeInstanceOf(THREE.InstancedMesh);

    for (const t of layer.transforms) {
      expect(t.y).toBeCloseTo(terrain.getHeightAt(t.x, t.z), 5);
      expect(water.isUnderwater(t.x, t.z)).toBe(false);
    }

    vegetation.dispose();
    expect(vegetation.getTotalInstanceCount()).toBe(0);
    water.dispose();
    terrain.dispose();
  });
});
