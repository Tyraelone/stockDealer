import type { FreshnessState } from './types';

const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;
const ACTIVE_FRESHNESS_WINDOW_MS = 15 * 60 * 1000;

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
    minutesSinceMidnight: shanghaiDate.getUTCHours() * 60 + shanghaiDate.getUTCMinutes(),
    epochMs: date.getTime(),
  };
}

function sameShanghaiDay(leftTimestamp: string, rightTimestamp: string) {
  const left = toShanghaiParts(leftTimestamp);
  const right = toShanghaiParts(rightTimestamp);

  return left.year === right.year && left.month === right.month && left.day === right.day;
}

export function classifyMarketSession(timestamp: string): FreshnessState {
  const { minutesSinceMidnight } = toShanghaiParts(timestamp);

  if (minutesSinceMidnight >= 9 * 60 + 30 && minutesSinceMidnight < 11 * 60 + 30) {
    return 'active';
  }

  if (minutesSinceMidnight >= 13 * 60 && minutesSinceMidnight < 15 * 60) {
    return 'active';
  }

  if (minutesSinceMidnight >= 11 * 60 + 30 && minutesSinceMidnight < 13 * 60) {
    return 'lunch_break';
  }

  return 'market_closed';
}

export function isQuoteFresh({
  now,
  quoteTime,
  isLatestSameDayQuote,
}: {
  now: string;
  quoteTime: string;
  isLatestSameDayQuote: boolean;
}): boolean {
  const nowParts = toShanghaiParts(now);
  const quoteParts = toShanghaiParts(quoteTime);

  if (quoteParts.epochMs > nowParts.epochMs) {
    return false;
  }

  if (!sameShanghaiDay(now, quoteTime)) {
    return false;
  }

  const session = classifyMarketSession(now);

  if (session === 'active') {
    return nowParts.epochMs - quoteParts.epochMs <= ACTIVE_FRESHNESS_WINDOW_MS;
  }

  return isLatestSameDayQuote;
}
