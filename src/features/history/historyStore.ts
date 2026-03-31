import { createLocalStore } from '../../infra/storage/localStore';

export interface HistoryEntry {
  ticker: string;
  action: 'buy' | 'watch' | 'avoid';
  createdAt: string;
}

export interface HistoryStore {
  entries: HistoryEntry[];
  addEntry(entry: HistoryEntry): void;
  hydrate(): void;
  listEntries(): HistoryEntry[];
}

const HISTORY_STORAGE_KEY = 'stockdealer.history';
const MAX_HISTORY_ENTRIES = 10;

export function createHistoryStore(storage: Storage): HistoryStore {
  const localStore = createLocalStore<HistoryEntry[]>(storage, HISTORY_STORAGE_KEY);
  let entries = hydrateEntries(localStore.load());

  return {
    get entries() {
      return entries;
    },
    addEntry(entry) {
      entries = [entry, ...entries].slice(0, MAX_HISTORY_ENTRIES);
      localStore.save(entries);
    },
    hydrate() {
      entries = hydrateEntries(localStore.load());
    },
    listEntries() {
      return entries;
    },
  };
}

function hydrateEntries(entries: HistoryEntry[] | null) {
  return entries ?? [];
}
