import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { TerrainSystem } from '../src/systems/terrain/TerrainSystem.js';

describe('TerrainSystem', () => {
  it('computes height, normal, slope, and bounds for a 200m x 200m terrain', () => {
    const scene = new THREE.Scene();
    const terrain = new TerrainSystem({
      scene,
      width: 200,
      depth: 200,
      segmentsX: 20,
      segmentsZ: 20,
      heightFunction: (x) => x * 0.5 // Độ dốc đều theo trục X
    });

    const bounds = terrain.getBounds();
    expect(bounds.minX).toBe(-100);
    expect(bounds.maxX).toBe(100);
    expect(bounds.minZ).toBe(-100);
    expect(bounds.maxZ).toBe(100);
    expect(terrain.getHeightAt(10, 0)).toBeCloseTo(5, 5);

    const normal = terrain.getNormalAt(0, 0);
    expect(normal.length()).toBeCloseTo(1, 5);
    expect(normal.y).toBeGreaterThan(0);

    const slope = terrain.getSlopeAt(0, 0);
    expect(slope).toBeCloseTo(Math.atan(0.5), 3);

    terrain.dispose();
    expect(terrain.getMesh()).toBeNull();
    expect(scene.children.length).toBe(0);
  });
});
