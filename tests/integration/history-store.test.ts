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
    action: 'buy',
    createdAt: '2026-03-31T00:00:00Z',
  });

  const reloaded = createHistoryStore(fakeStorage);
  expect(reloaded.entries[0].ticker).toBe('600519');
});
