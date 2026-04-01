import { fetchFallbackQuote } from './fetchFallbackQuote';
import { fetchPrimaryQuote } from './fetchPrimaryQuote';
import { normalizeQuote } from './normalizeQuote';
import { normalizeTicker } from './normalizeTicker';
import { classifyMarketSession, isQuoteFresh } from './session';
import type { RealtimeSnapshot } from './types';

type LoaderDependencies = {
  fetchPrimary?: typeof fetchPrimaryQuote;
  fetchFallback?: typeof fetchFallbackQuote;
  now?: () => string;
};

const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

function toShanghaiParts(timestamp: string) {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid timestamp.');
  }

  const shanghaiDate = new Date(date.getTime() + SHANGHAI_OFFSET_MS);

  return {
    year: shanghaiDate.getUTCFullYear(),
    month: shanghaiDate.getUTCMonth() + 1,
    day: shanghaiDate.getUTCDate(),
    hours: shanghaiDate.getUTCHours(),
    minutes: shanghaiDate.getUTCMinutes(),
  };
}

function isLatestSameDayQuote(nowTimestamp: string, quoteTime: string): boolean {
  const nowParts = toShanghaiParts(nowTimestamp);
  const quoteParts = toShanghaiParts(quoteTime);

  if (
    nowParts.year !== quoteParts.year ||
    nowParts.month !== quoteParts.month ||
    nowParts.day !== quoteParts.day
  ) {
    return false;
  }

  const session = classifyMarketSession(nowTimestamp);

  if (session === 'lunch_break') {
    return quoteParts.hours === 11 && (quoteParts.minutes === 29 || quoteParts.minutes === 30);
  }

  if (session === 'market_closed') {
    return (
      (quoteParts.hours === 14 && quoteParts.minutes === 59) ||
      (quoteParts.hours === 15 && quoteParts.minutes === 0)
    );
  }

  return true;
}

function withFreshness(snapshot: RealtimeSnapshot, nowTimestamp: string): RealtimeSnapshot {
  return {
    ...snapshot,
    freshness: classifyMarketSession(nowTimestamp),
  };
}

function isFresh(snapshot: RealtimeSnapshot, latestBarTime: string, nowTimestamp: string): boolean {
  return isQuoteFresh({
    now: nowTimestamp,
    quoteTime: snapshot.quoteTime,
    isLatestSameDayQuote: isLatestSameDayQuote(nowTimestamp, latestBarTime),
  });
}

export async function loadRealtimeSnapshot(
  ticker: string,
  dependencies: LoaderDependencies = {},
): Promise<RealtimeSnapshot> {
  const {
    fetchPrimary = fetchPrimaryQuote,
    fetchFallback = fetchFallbackQuote,
    now = () => new Date().toISOString(),
  } = dependencies;
  const normalizedTicker = normalizeTicker(ticker).inputTicker;
  const nowTimestamp = now();

  try {
    const primaryQuote = await fetchPrimary(normalizedTicker);
    const primarySnapshot = normalizeQuote(primaryQuote, normalizedTicker);
    const latestPrimaryBarTime = primaryQuote.bars[primaryQuote.bars.length - 1]?.time;

    if (latestPrimaryBarTime && isFresh(primarySnapshot, latestPrimaryBarTime, nowTimestamp)) {
      return withFreshness(primarySnapshot, nowTimestamp);
    }
  } catch {
    // Fall through to fallback provider.
  }

  try {
    const fallbackQuote = await fetchFallback(normalizedTicker);
    const fallbackSnapshot = normalizeQuote(fallbackQuote, normalizedTicker);
    const latestFallbackBarTime = fallbackQuote.bars[fallbackQuote.bars.length - 1]?.time;

    if (latestFallbackBarTime && isFresh(fallbackSnapshot, latestFallbackBarTime, nowTimestamp)) {
      return withFreshness(fallbackSnapshot, nowTimestamp);
    }
  } catch {
    // Return one user-facing error below if fallback also fails.
  }

  throw new Error('Realtime quote unavailable from both providers.');
}
