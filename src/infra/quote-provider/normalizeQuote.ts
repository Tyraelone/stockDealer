import type { FallbackQuote } from './fetchFallbackQuote';
import type { PrimaryQuote } from './fetchPrimaryQuote';
import { normalizeTicker } from './normalizeTicker';
import { classifyMarketSession } from './session';
import type { RealtimeSnapshot } from './types';

type RawQuote = PrimaryQuote | FallbackQuote;
type RawBar = RawQuote['bars'][number];

const ONE_MINUTE_MS = 60 * 1000;
const REQUIRED_BAR_COUNT = 5;
const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

function toEpochMs(timestamp: string): number {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    throw new Error('Realtime snapshot contains an invalid timestamp.');
  }

  return date.getTime();
}

function toShanghaiDayKey(timestamp: string): string {
  const epochMs = toEpochMs(timestamp);
  const shanghaiDate = new Date(epochMs + SHANGHAI_OFFSET_MS);
  const year = shanghaiDate.getUTCFullYear();
  const month = String(shanghaiDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shanghaiDate.getUTCDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function assertMatchesRequestedTicker(rawQuote: RawQuote, requestedTicker: string) {
  const normalizedTicker = normalizeTicker(requestedTicker);

  if (
    rawQuote.ticker !== normalizedTicker.inputTicker ||
    rawQuote.market !== normalizedTicker.exchange ||
    rawQuote.providerSymbol !== normalizedTicker.providerSymbol
  ) {
    throw new Error('Realtime snapshot ticker mismatch.');
  }
}

function assertBarsAreUsable(bars: RawBar[]) {
  if (bars.length < REQUIRED_BAR_COUNT) {
    throw new Error('Realtime snapshot requires five same-day bars.');
  }

  const dayKey = toShanghaiDayKey(bars[0].time);
  let previousEpochMs: number | null = null;

  for (const bar of bars) {
    if (!Number.isFinite(bar.close) || bar.close <= 0 || !Number.isFinite(bar.volume) || bar.volume <= 0) {
      throw new Error('Realtime snapshot bars must contain valid numeric values.');
    }

    if (toShanghaiDayKey(bar.time) !== dayKey) {
      throw new Error('Realtime snapshot bars must be same-day only.');
    }

    const epochMs = toEpochMs(bar.time);

    if (previousEpochMs !== null && epochMs <= previousEpochMs) {
      throw new Error('Realtime snapshot bars must be in ascending order.');
    }

    previousEpochMs = epochMs;
  }
}

function selectRetainedBars(bars: RawBar[]): RawBar[] {
  const retainedBars = bars.slice(-REQUIRED_BAR_COUNT);

  if (retainedBars.length !== REQUIRED_BAR_COUNT) {
    throw new Error('Realtime snapshot requires five same-day bars.');
  }

  for (let index = 1; index < retainedBars.length; index += 1) {
    const currentEpochMs = toEpochMs(retainedBars[index].time);
    const previousEpochMs = toEpochMs(retainedBars[index - 1].time);

    if (currentEpochMs - previousEpochMs !== ONE_MINUTE_MS) {
      throw new Error('Realtime snapshot requires five contiguous 1-minute bars.');
    }
  }

  return retainedBars;
}

export function normalizeQuote(rawQuote: RawQuote, requestedTicker: string): RealtimeSnapshot {
  assertMatchesRequestedTicker(rawQuote, requestedTicker);
  assertBarsAreUsable(rawQuote.bars);

  const retainedBars = selectRetainedBars(rawQuote.bars);
  const quoteTime = rawQuote.quoteTime ?? retainedBars[retainedBars.length - 1].time;

  return {
    ticker: rawQuote.ticker,
    name: rawQuote.name,
    market: rawQuote.market,
    closes: retainedBars.map((bar) => bar.close),
    volumes: retainedBars.map((bar) => bar.volume),
    eventRisk: 'none',
    quoteTime,
    sourceName: rawQuote.sourceName,
    usedFallback: rawQuote.provider === 'fallback',
    freshness: classifyMarketSession(quoteTime),
  };
}
