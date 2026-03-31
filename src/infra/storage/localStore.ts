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

export function resolveStorage(storage: unknown): Storage {
  if (
    storage &&
    typeof storage === 'object' &&
    typeof (storage as Storage).getItem === 'function' &&
    typeof (storage as Storage).setItem === 'function'
  ) {
    return storage as Storage;
  }

  return new MemoryStorage();
}

export function createLocalStore<T>(storage: Storage, key: string): LocalStore<T> {
  return {
    load() {
      const rawValue = storage.getItem(key);
      if (!rawValue) {
        return null;
      }

      return JSON.parse(rawValue) as T;
    },
    save(value) {
      storage.setItem(key, JSON.stringify(value));
    },
  };
}
