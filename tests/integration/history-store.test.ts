import { createHistoryStore } from '../../src/features/history/historyStore';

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

test('persists recent analyses and restores them on reload', () => {
  const fakeStorage = new FakeStorage();
  const store = createHistoryStore(fakeStorage);

  store.addEntry({
    ticker: '600519',
    name: 'Kweichow Moutai',
    action: 'buy',
    createdAt: '2026-03-31T00:00:00Z',
  });

  const reloaded = createHistoryStore(fakeStorage);
  expect(reloaded.entries[0].ticker).toBe('600519');
  expect(reloaded.entries[0].name).toBe('Kweichow Moutai');
});

test('treats corrupted persisted json as empty history', () => {
  const fakeStorage = new FakeStorage();
  fakeStorage.setItem('stockdealer.history', '{bad json');

  const store = createHistoryStore(fakeStorage);

  expect(store.entries).toEqual([]);
});

test('treats valid non-array persisted payloads as empty history', () => {
  const fakeStorage = new FakeStorage();
  fakeStorage.setItem('stockdealer.history', JSON.stringify({}));

  const store = createHistoryStore(fakeStorage);

  expect(store.entries).toEqual([]);
});

test('drops malformed persisted history entries during hydration', () => {
  const fakeStorage = new FakeStorage();
  fakeStorage.setItem(
    'stockdealer.history',
    JSON.stringify([
      {
        ticker: '600519',
        name: 'Kweichow Moutai',
        action: 'buy',
        createdAt: '2026-03-31T00:00:00Z',
      },
      {
        ticker: '',
        action: 'moon',
        createdAt: 123,
      },
    ]),
  );

  const store = createHistoryStore(fakeStorage);

  expect(store.entries).toEqual([
    {
      ticker: '600519',
      name: 'Kweichow Moutai',
      action: 'buy',
      createdAt: '2026-03-31T00:00:00Z',
    },
  ]);
});
