import { createLocalStore } from '../../infra/storage/localStore';
import { z } from 'zod';

export interface HistoryEntry {
  ticker: string;
  name?: string;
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
const historyEntrySchema = z.object({
  ticker: z.string().trim().min(1),
  name: z.string().trim().min(1).optional(),
  action: z.enum(['buy', 'watch', 'avoid']),
  createdAt: z.string().trim().min(1),
});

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

function hydrateEntries(entries: HistoryEntry[] | null | unknown) {
  if (!Array.isArray(entries)) {
    return [];
  }

  return entries.flatMap((entry) => {
    const parsed = historyEntrySchema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
}
