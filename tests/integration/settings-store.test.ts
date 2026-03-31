import { createSettingsStore } from '../../src/features/settings/settingsStore';

function createFakeStorage(): Storage {
  const store = new Map<string, string>();

  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

test('persists enhancement mode and disclaimer acceptance', () => {
  const fakeStorage = createFakeStorage();
  const store = createSettingsStore(fakeStorage);

  store.setEnhancementMode(true);
  store.acceptDisclaimer('v1');

  const reloaded = createSettingsStore(fakeStorage);

  expect(reloaded.enhancementMode).toBe(true);
  expect(reloaded.acceptedDisclaimerVersion).toBe('v1');
});
