import {
  createSettingsStore,
  CURRENT_DISCLAIMER_VERSION,
} from '../../src/features/settings/settingsStore';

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

test('rejects corrupted persisted settings values during hydration', () => {
  const fakeStorage = createFakeStorage();

  fakeStorage.setItem(
    'stockdealer.settings',
    JSON.stringify({
      enhancementMode: 'false',
      acceptedDisclaimerVersion: 42,
    }),
  );

  const store = createSettingsStore(fakeStorage);

  expect(store.enhancementMode).toBe(false);
  expect(store.acceptedDisclaimerVersion).toBe(null);
});

test('keeps in-memory settings state when persistence fails softly', () => {
  const throwingStorage: Storage = {
    get length() {
      return 0;
    },
    clear() {},
    getItem() {
      return null;
    },
    key() {
      return null;
    },
    removeItem() {},
    setItem() {
      throw new Error('storage unavailable');
    },
  };

  const store = createSettingsStore(throwingStorage);
  const updated = store.setEnhancementMode(true);
  const accepted = store.acceptDisclaimer(CURRENT_DISCLAIMER_VERSION);

  expect(updated.enhancementMode).toBe(true);
  expect(store.enhancementMode).toBe(true);
  expect(accepted.acceptedDisclaimerVersion).toBe(CURRENT_DISCLAIMER_VERSION);
  expect(store.acceptedDisclaimerVersion).toBe(CURRENT_DISCLAIMER_VERSION);
});
