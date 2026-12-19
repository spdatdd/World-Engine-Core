import { describe, it, expect, vi } from 'vitest';
import { EventSystem } from '../src/core/EventSystem.js';
import { WorldCoordinateSystem } from '../src/core/WorldCoordinateSystem.js';
import { WorldRegionManager } from '../src/core/WorldRegionManager.js';
import { WorldStreamingManager } from '../src/systems/streaming/WorldStreamingManager.js';

describe('WorldStreamingManager', () => {
  it('loads regions within loadRadius and unloads regions beyond unloadRadius', () => {
    const eventSystem = new EventSystem();
    const coordinateSystem = new WorldCoordinateSystem({ regionSize: 50, worldWidth: 200, worldDepth: 200 });
    const regionManager = new WorldRegionManager({ coordinateSystem, eventSystem });
    const streaming = new WorldStreamingManager({
      regionManager,
      coordinateSystem,
      eventSystem,
      loadRadius: 40,
      unloadRadius: 70
    });

    const onLoad = vi.fn();
    const onUnload = vi.fn();
    streaming.registerHook({ onLoad, onUnload });

    const first = streaming.updateFocus({ x: 0, z: 0 });
    expect(first.loaded.length).toBeGreaterThan(0);
    expect(onLoad).toHaveBeenCalled();

    const moved = streaming.updateFocus({ x: 300, z: 300 });
    expect(moved.unloaded.length).toBeGreaterThan(0);
    expect(onUnload).toHaveBeenCalled();

    streaming.dispose();
    regionManager.dispose();
    eventSystem.dispose();
  });
});
