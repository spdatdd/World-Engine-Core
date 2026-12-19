import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { TerrainSystem } from '../src/systems/terrain/TerrainSystem.js';
import { WaterSystem } from '../src/systems/water/WaterSystem.js';

describe('WaterSystem', () => {
  it('supports lakes, ponds, rivers, and accurate water surface/depth queries', () => {
    const scene = new THREE.Scene();
    const terrain = new TerrainSystem({
      scene,
      width: 100,
      depth: 100,
      segmentsX: 10,
      segmentsZ: 10,
      heightFunction: () => -3
    });
    const water = new WaterSystem({ terrain, scene });

    water.createLake({ id: 'lake_1', centerX: 0, centerZ: 0, radiusX: 20, radiusZ: 15, waterLevel: 1.5 });
    water.createRiver({
      id: 'river_1',
      points: [
        { x: 30, z: -20 },
        { x: 30, z: 20 }
      ],
      width: 6,
      waterLevel: 0.5
    });

    expect(water.getWaterLevelAt(0, 0)).toBe(1.5);
    expect(water.isUnderwater(0, 0)).toBe(true);
    expect(water.getWaterDepthAt(0, 0)).toBeCloseTo(4.5, 5);

    expect(water.getWaterLevelAt(30, 0)).toBe(0.5);
    expect(water.getWaterLevelAt(45, 0)).toBeNull();
    expect(water.isUnderwater(45, 0)).toBe(false);

    water.dispose();
    expect(water.getAllBodies().length).toBe(0);
    terrain.dispose();
  });
});
