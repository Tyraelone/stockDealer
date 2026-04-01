import { createWatchlistStore } from '../../src/features/watchlist/watchlistStore';

class FakeStorage implements Storage {
  private store = new Map<string, string>();

  get length() {
    return this.store.size;
  }

  clear() {
    this.store.clear();
  }

  getItem(key: string) {
    return this.store.get(key) ?? null;
  }

  key(index: number) {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string) {
    this.store.delete(key);
  }

  setItem(key: string, value: string) {
    this.store.set(key, value);
  }
}

test('persists watchlist entries and restores them on reload', () => {
  const fakeStorage = new FakeStorage();
  const store = createWatchlistStore(fakeStorage);

  store.addEntry({
    ticker: '600519',
    name: 'Kweichow Moutai',
    lastAction: 'buy',
    lastConfidence: 82,
    lastFreshness: 'active',
    lastSourceName: 'eastmoney',
    lastUsedFallback: false,
    lastAnalyzedAt: '2026-04-01T10:15:00Z',
  });

  const reloaded = createWatchlistStore(fakeStorage);
  expect(reloaded.entries).toEqual([
    {
      ticker: '600519',
      name: 'Kweichow Moutai',
      lastAction: 'buy',
      lastConfidence: 82,
      lastFreshness: 'active',
      lastSourceName: 'eastmoney',
      lastUsedFallback: false,
      lastAnalyzedAt: '2026-04-01T10:15:00Z',
    },
  ]);
});

test('deduplicates by ticker and keeps the newest name', () => {
  const fakeStorage = new FakeStorage();
  const store = createWatchlistStore(fakeStorage);

  store.addEntry({ ticker: '600519', name: 'Old Name' });
  store.addEntry({
    ticker: '600519',
    name: 'Kweichow Moutai',
    lastAction: 'watch',
    lastConfidence: 57,
    lastFreshness: 'lunch_break',
    lastSourceName: 'tencent',
    lastUsedFallback: true,
    lastAnalyzedAt: '2026-04-01T10:20:00Z',
  });

  expect(store.entries).toEqual([
    {
      ticker: '600519',
      name: 'Kweichow Moutai',
      lastAction: 'watch',
      lastConfidence: 57,
      lastFreshness: 'lunch_break',
      lastSourceName: 'tencent',
      lastUsedFallback: true,
      lastAnalyzedAt: '2026-04-01T10:20:00Z',
    },
  ]);
});

test('drops malformed persisted watchlist entries during hydration', () => {
  const fakeStorage = new FakeStorage();
  fakeStorage.setItem(
    'stockdealer.watchlist',
    JSON.stringify([
      { ticker: '600519', name: 'Kweichow Moutai' },
      { ticker: '', name: 123 },
    ]),
  );

  const store = createWatchlistStore(fakeStorage);

  expect(store.entries).toEqual([
    {
      ticker: '600519',
      name: 'Kweichow Moutai',
    },
  ]);
});

test('updates tracked analysis metadata without auto-adding new tickers', () => {
  const fakeStorage = new FakeStorage();
  const store = createWatchlistStore(fakeStorage);

  store.addEntry({ ticker: '600519', name: 'Kweichow Moutai' });
  store.syncAnalysis({
    ticker: '600519',
    name: 'Kweichow Moutai',
    lastAction: 'buy',
    lastConfidence: 78,
    lastFreshness: 'market_closed',
    lastSourceName: 'eastmoney',
    lastUsedFallback: false,
    lastAnalyzedAt: '2026-04-01T10:30:00Z',
  });
  store.syncAnalysis({
    ticker: '000001',
    name: 'Ping An Bank',
    lastAction: 'watch',
    lastConfidence: 61,
    lastFreshness: 'active',
    lastSourceName: 'tencent',
    lastUsedFallback: true,
    lastAnalyzedAt: '2026-04-01T10:31:00Z',
  });

  expect(store.entries).toEqual([
    {
      ticker: '600519',
      name: 'Kweichow Moutai',
      lastAction: 'buy',
      lastConfidence: 78,
      lastFreshness: 'market_closed',
      lastSourceName: 'eastmoney',
      lastUsedFallback: false,
      lastAnalyzedAt: '2026-04-01T10:30:00Z',
    },
  ]);
});

test('pins tracked tickers to the top and persists pin state across reloads', () => {
  const fakeStorage = new FakeStorage();
  const store = createWatchlistStore(fakeStorage);

  store.addEntry({ ticker: '600519', name: 'Kweichow Moutai' });
  store.addEntry({ ticker: '000001', name: 'Ping An Bank' });
  store.togglePinned('600519');

  expect(store.entries).toEqual([
    {
      ticker: '600519',
      name: 'Kweichow Moutai',
      pinned: true,
    },
    {
      ticker: '000001',
      name: 'Ping An Bank',
    },
  ]);

  const reloaded = createWatchlistStore(fakeStorage);

  expect(reloaded.entries).toEqual([
    {
      ticker: '600519',
      name: 'Kweichow Moutai',
      pinned: true,
    },
    {
      ticker: '000001',
      name: 'Ping An Bank',
    },
  ]);
});
