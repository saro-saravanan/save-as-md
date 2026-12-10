import { describe, it, expect, vi } from 'vitest';
import { createTabsClient } from '../src/background/tabs-client.js';

function fakeTabs() {
  const updated = new Set();
  const removed = new Set();
  const api = {
    tabs: {
      create: vi.fn(async () => ({ id: 5 })),
      update: vi.fn(async () => {}),
      get: vi.fn(async () => ({ status: 'complete', url: 'https://ex.com/app#/doc/2' })),
      remove: vi.fn(async () => {}),
      onUpdated: { addListener: (f) => updated.add(f), removeListener: (f) => updated.delete(f) },
      onRemoved: { addListener: (f) => removed.add(f), removeListener: (f) => removed.delete(f) },
    },
  };
  return { api, fire: (...a) => [...updated].forEach((f) => f(...a)), close: (id) => [...removed].forEach((f) => f(id)), updated };
}

describe('tabs client', () => {
  it('opens a background tab', async () => {
    const { api } = fakeTabs();
    expect(await createTabsClient(api).open()).toBe(5);
    expect(api.tabs.create).toHaveBeenCalledWith({ url: 'about:blank', active: false });
  });

  it('resolves with where the tab ended up once the new page has loaded', async () => {
    const { api, fire, updated } = fakeTabs();
    let current = 'about:blank';
    api.tabs.get = vi.fn(async () => ({ status: 'complete', url: current }));
    const loading = createTabsClient(api).load(5, 'https://ex.com/doc/1');
    fire(5, { status: 'complete' }); // the old page, before navigation starts
    fire(6, { status: 'loading' });
    fire(5, { status: 'loading' });
    fire(5, { status: 'complete' }); // the new tab's own about:blank finishing late
    await Promise.resolve();
    current = 'https://login.ex.com/';
    fire(5, { status: 'complete' });
    await expect(loading).resolves.toBe('https://login.ex.com/');
    expect(updated.size).toBe(0);
  });

  it('settles a #fragment-only navigation that never reports loading', async () => {
    vi.useFakeTimers();
    try {
      const { api } = fakeTabs();
      const loading = createTabsClient(api, { sameDocumentMs: 100 }).load(5, 'https://ex.com/app#/doc/2');
      await vi.advanceTimersByTimeAsync(100);
      await expect(loading).resolves.toBe('https://ex.com/app#/doc/2');
    } finally {
      vi.useRealTimers();
    }
  });

  it('fails if the tab is closed', async () => {
    const { api, close } = fakeTabs();
    const loading = createTabsClient(api).load(5, 'https://ex.com/doc/1');
    close(5);
    await expect(loading).rejects.toThrow('closed');
  });
});
