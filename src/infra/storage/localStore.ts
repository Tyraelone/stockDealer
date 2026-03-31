export interface LocalStore<T> {
  load(): T | null;
  save(value: T): void;
}

class MemoryStorage implements Storage {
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

const fallbackStorage = new MemoryStorage();

export function resolveStorage(storage: unknown): Storage {
  if (
    storage &&
    typeof storage === 'object' &&
    typeof (storage as Storage).getItem === 'function' &&
    typeof (storage as Storage).setItem === 'function'
  ) {
    return storage as Storage;
  }

  return fallbackStorage;
}

export function createLocalStore<T>(storage: Storage, key: string): LocalStore<T> {
  return {
    load() {
      let rawValue: string | null;
      try {
        rawValue = storage.getItem(key);
      } catch {
        return null;
      }

      if (!rawValue) {
        return null;
      }

      try {
        return JSON.parse(rawValue) as T;
      } catch {
        return null;
      }
    },
    save(value) {
      try {
        storage.setItem(key, JSON.stringify(value));
      } catch {
        // Ignore storage failures in this shared infra layer and keep the app usable.
      }
    },
  };
}
