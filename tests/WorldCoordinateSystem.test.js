import { describe, it, expect } from 'vitest';
import { WorldCoordinateSystem } from '../src/core/WorldCoordinateSystem.js';

describe('WorldCoordinateSystem', () => {
  it('uses Y-up, XZ ground plane, and meter units by default', () => {
    const coords = new WorldCoordinateSystem({ regionSize: 50, worldWidth: 200, worldDepth: 200 });
    expect(coords.upAxis).toBe('Y');
    expect(coords.groundPlane).toBe('XZ');
    expect(coords.unit).toBe('meter');
  });

  it('converts between world and local coordinates accurately', () => {
    const coords = new WorldCoordinateSystem({ origin: { x: 10, y: 2, z: -5 } });
    const local = coords.worldToLocal({ x: 25, y: 7, z: 15 });
    expect(local).toEqual({ x: 15, y: 5, z: 20 });

    const back = coords.localToWorld(local);
    expect(back).toEqual({ x: 25, y: 7, z: 15 });
  });

  it('maps world XZ positions to region coordinates and bounds', () => {
    const coords = new WorldCoordinateSystem({ regionSize: 50 });
    expect(coords.worldToRegionCoords(0, 0)).toEqual({ rx: 0, rz: 0, key: '0:0' });
    expect(coords.worldToRegionCoords(-1, -1)).toEqual({ rx: -1, rz: -1, key: '-1:-1' });
    expect(coords.worldToRegionCoords(75, 100)).toEqual({ rx: 1, rz: 2, key: '1:2' });

    const bounds = coords.regionCoordsToWorldBounds(1, -1);
    expect(bounds).toEqual({
      minX: 50,
      maxX: 100,
      minZ: -50,
      maxZ: 0,
      centerX: 75,
      centerZ: -25,
      size: 50
    });
  });

  it('converts between grid cells and world centers and computes distances', () => {
    const coords = new WorldCoordinateSystem();
    const cell = coords.worldToGrid(12.4, -3.2, 2);
    expect(cell).toEqual({ gx: 6, gz: -2 });
    expect(coords.gridToWorld(6, -2, 2)).toEqual({ x: 13, y: 0, z: -3 });
    expect(coords.distanceXZ({ x: 0, z: 0 }, { x: 3, z: 4 })).toBe(5);
    expect(coords.isWithinBounds(50, -50)).toBe(true);
    expect(coords.isWithinBounds(150, 0)).toBe(false);
  });
});
