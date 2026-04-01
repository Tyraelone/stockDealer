import { createLocalStore } from '../../infra/storage/localStore';
import { z } from 'zod';

export interface WatchlistEntry {
  ticker: string;
  name?: string;
  lastAction?: 'buy' | 'watch' | 'avoid';
  lastConfidence?: number;
  lastFreshness?: 'active' | 'lunch_break' | 'market_closed';
  lastSourceName?: string;
  lastUsedFallback?: boolean;
  lastAnalyzedAt?: string;
  pinned?: boolean;
}

export interface WatchlistStore {
  entries: WatchlistEntry[];
  hydrate(): WatchlistEntry[];
  addEntry(entry: WatchlistEntry): WatchlistEntry[];
  syncAnalysis(
    entry: Pick<
      WatchlistEntry,
      | 'ticker'
      | 'name'
      | 'lastAction'
      | 'lastConfidence'
      | 'lastFreshness'
      | 'lastSourceName'
      | 'lastUsedFallback'
      | 'lastAnalyzedAt'
    >,
  ): WatchlistEntry[];
  togglePinned(ticker: string): WatchlistEntry[];
  removeEntry(ticker: string): WatchlistEntry[];
  listEntries(): WatchlistEntry[];
}

const WATCHLIST_STORAGE_KEY = 'stockdealer.watchlist';
const MAX_WATCHLIST_ENTRIES = 12;
const watchlistEntrySchema = z.object({
  ticker: z.string().trim().min(1),
  name: z.string().trim().min(1).optional(),
  lastAction: z.enum(['buy', 'watch', 'avoid']).optional(),
  lastConfidence: z.number().min(0).max(100).optional(),
  lastFreshness: z.enum(['active', 'lunch_break', 'market_closed']).optional(),
  lastSourceName: z.string().trim().min(1).optional(),
  lastUsedFallback: z.boolean().optional(),
  lastAnalyzedAt: z.string().trim().min(1).optional(),
  pinned: z.boolean().optional(),
});

export function createWatchlistStore(storage: Storage): WatchlistStore {
  const localStore = createLocalStore<WatchlistEntry[]>(storage, WATCHLIST_STORAGE_KEY);
  let entries = hydrateEntries(localStore.load());

  return {
    get entries() {
      return entries;
    },
    hydrate() {
      entries = hydrateEntries(localStore.load());
      return entries;
    },
    addEntry(entry) {
      const nextEntry = normalizeEntry(entry);
      const existing = entries.find((item) => item.ticker === nextEntry.ticker);
      const merged = withPinnedState({
        ...existing,
        ...nextEntry,
      }, nextEntry.pinned ?? existing?.pinned);

      entries = sortEntries([merged, ...entries.filter((item) => item.ticker !== nextEntry.ticker)])
        .slice(0, MAX_WATCHLIST_ENTRIES);
      localStore.save(entries);
      return entries;
    },
    syncAnalysis(entry) {
      const nextEntry = normalizeEntry(entry);
      const existing = entries.find((item) => item.ticker === nextEntry.ticker);

      if (!existing) {
        return entries;
      }

      const merged = {
        ...existing,
        ...nextEntry,
      };

      entries = sortEntries([merged, ...entries.filter((item) => item.ticker !== nextEntry.ticker)])
        .slice(0, MAX_WATCHLIST_ENTRIES);
      localStore.save(entries);
      return entries;
    },
    togglePinned(ticker) {
      const target = entries.find((item) => item.ticker === ticker);

      if (!target) {
        return entries;
      }

      const updatedEntry = {
        ...target,
      };
      const nextPinned = !target.pinned;

      entries = sortEntries([withPinnedState(updatedEntry, nextPinned), ...entries.filter((item) => item.ticker !== ticker)])
        .slice(0, MAX_WATCHLIST_ENTRIES);
      localStore.save(entries);
      return entries;
    },
    removeEntry(ticker) {
      entries = entries.filter((item) => item.ticker !== ticker);
      localStore.save(entries);
      return entries;
    },
    listEntries() {
      return entries;
    },
  };
}

function hydrateEntries(entries: WatchlistEntry[] | null | unknown) {
  if (!Array.isArray(entries)) {
    return [];
  }

  return sortEntries(entries.flatMap((entry) => {
    const parsed = watchlistEntrySchema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  })).slice(0, MAX_WATCHLIST_ENTRIES);
}

function normalizeEntry(entry: WatchlistEntry) {
  const normalized: WatchlistEntry = {
    ticker: entry.ticker.trim(),
  };

  const name = entry.name?.trim();
  const lastSourceName = entry.lastSourceName?.trim();
  const lastAnalyzedAt = entry.lastAnalyzedAt?.trim();

  if (name) {
    normalized.name = name;
  }

  if (entry.lastAction) {
    normalized.lastAction = entry.lastAction;
  }

  if (typeof entry.lastConfidence === 'number') {
    normalized.lastConfidence = entry.lastConfidence;
  }

  if (entry.lastFreshness) {
    normalized.lastFreshness = entry.lastFreshness;
  }

  if (lastSourceName) {
    normalized.lastSourceName = lastSourceName;
  }

  if (typeof entry.lastUsedFallback === 'boolean') {
    normalized.lastUsedFallback = entry.lastUsedFallback;
  }

  if (lastAnalyzedAt) {
    normalized.lastAnalyzedAt = lastAnalyzedAt;
  }

  if (entry.pinned) {
    normalized.pinned = true;
  }

  return normalized;
}

function sortEntries(entries: WatchlistEntry[]) {
  const pinnedEntries = entries.filter((entry) => entry.pinned);
  const regularEntries = entries.filter((entry) => !entry.pinned);

  return [...pinnedEntries, ...regularEntries];
}

function withPinnedState(entry: WatchlistEntry, pinned: boolean | undefined) {
  if (pinned) {
    return {
      ...entry,
      pinned: true,
    };
  }

  const { pinned: _pinned, ...rest } = entry;
  return rest;
}
