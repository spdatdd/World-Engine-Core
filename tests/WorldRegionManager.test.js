import { describe, it, expect, vi } from 'vitest';
import { EventSystem } from '../src/core/EventSystem.js';
import { WorldCoordinateSystem } from '../src/core/WorldCoordinateSystem.js';
import { WorldRegionManager } from '../src/core/WorldRegionManager.js';

describe('WorldRegionManager', () => {
  it('creates and retrieves regions by world coordinates and initializes world grid', () => {
    const coords = new WorldCoordinateSystem({ regionSize: 50, worldWidth: 200, worldDepth: 200 });
    const events = new EventSystem();
    const manager = new WorldRegionManager({ coordinateSystem: coords, eventSystem: events });

    const grid = manager.initializeWorldGrid();
    expect(grid.length).toBe(16); // 4x4 regions for 200m x 200m with 50m regionSize

    const region = manager.getRegionAtWorld(25, -25);
    expect(region.key).toBe('0:-1');
    expect(manager.getRegionByKey('0:-1')).toBe(region);
  });

  it('tracks region state transitions and entities with events', () => {
    const coords = new WorldCoordinateSystem({ regionSize: 50 });
    const events = new EventSystem();
    const onStateChange = vi.fn();
    events.on('region:stateChanged', onStateChange);

    const manager = new WorldRegionManager({ coordinateSystem: coords, eventSystem: events });
    const region = manager.getOrCreateRegion(0, 0);
    manager.setRegionState(region.key, 'loaded');
    manager.registerEntity(region.key, { id: 'tree_1' });

    expect(manager.getLoadedRegions().length).toBe(1);
    expect(region.entities.size).toBe(1);
    expect(onStateChange).toHaveBeenCalledTimes(1);

    manager.dispose();
    expect(manager.getAllRegions().length).toBe(0);
  });
});
