import { describe, it, expect, vi } from 'vitest';
import { EventSystem } from '../src/core/EventSystem.js';

describe('EventSystem', () => {
  it('supports on, once, off, emit, and unsubscribe', () => {
    const events = new EventSystem();
    const onHandler = vi.fn();
    const onceHandler = vi.fn();

    const unsub = events.on('ping', onHandler);
    events.once('ping', onceHandler);

    events.emit('ping', { step: 1 });
    events.emit('ping', { step: 2 });

    expect(onHandler).toHaveBeenCalledTimes(2);
    expect(onceHandler).toHaveBeenCalledTimes(1);

    unsub();
    events.emit('ping', { step: 3 });
    expect(onHandler).toHaveBeenCalledTimes(2);
    expect(events.listenerCount('ping')).toBe(0);
  });

  it('clears listeners and prevents new subscriptions after dispose', () => {
    const events = new EventSystem();
    events.on('test', () => {});
    expect(events.listenerCount()).toBe(1);

    events.dispose();
    expect(events.listenerCount()).toBe(0);
    expect(() => events.on('test', () => {})).toThrow();
  });
});
