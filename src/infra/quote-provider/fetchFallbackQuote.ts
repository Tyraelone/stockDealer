import { normalizeTicker } from './normalizeTicker';
import type { Exchange } from './types';

const FALLBACK_ENDPOINT = 'https://web.ifzq.gtimg.cn/appstock/app/minute/query';
const REQUEST_TIMEOUT_MS = 2000;

type FetchLike = (input: string, init?: RequestInit) => Promise<ResponseLike>;

type ResponseLike = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

export interface FallbackQuoteBar {
  time: string;
  close: number;
  volume: number;
}

export interface FallbackQuote {
  provider: 'fallback';
  sourceName: 'tencent';
  ticker: string;
  name: string;
  market: Exchange;
  providerSymbol: string;
  quoteTime?: string;
  bars: FallbackQuoteBar[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function parseMarket(value: unknown): Exchange | null {
  if (value === 'SSE' || value === 1) {
    return 'SSE';
  }

  if (value === 'SZSE' || value === 0) {
    return 'SZSE';
  }

  return null;
}

function isValidClock(hours: string, minutes: string, seconds: string): boolean {
  return (
    Number(hours) >= 0 &&
    Number(hours) <= 23 &&
    Number(minutes) >= 0 &&
    Number(minutes) <= 59 &&
    Number(seconds) >= 0 &&
    Number(seconds) <= 59
  );
}

function isValidTimezoneOffset(offset: string): boolean {
  if (offset === 'Z') {
    return true;
  }

  const match = offset.match(/^([+-])(\d{2}):(\d{2})$/);

  if (!match) {
    return false;
  }

  const [, , hours, minutes] = match;

  return Number(hours) >= 0 && Number(hours) <= 23 && Number(minutes) >= 0 && Number(minutes) <= 59;
}

function isValidCalendarDate(datePart: string): boolean {
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return false;
  }

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const candidate = new Date(Date.UTC(year, month - 1, day));

  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() + 1 === month &&
    candidate.getUTCDate() === day
  );
}

function normalizeDatePart(value: string): string {
  if (/^\d{8}$/.test(value)) {
    return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
  }

  return value;
}

function parseTimeToken(datePart: string, token: string): string {
  if (/^\d{4}$/.test(token)) {
    const hours = token.slice(0, 2);
    const minutes = token.slice(2, 4);

    if (!isValidClock(hours, minutes, '00')) {
      throw new Error('Malformed fallback quote bar timestamp.');
    }

    return `${datePart}T${hours}:${minutes}:00+08:00`;
  }

  if (/^\d{6}$/.test(token)) {
    const hours = token.slice(0, 2);
    const minutes = token.slice(2, 4);
    const seconds = token.slice(4, 6);

    if (!isValidClock(hours, minutes, seconds)) {
      throw new Error('Malformed fallback quote bar timestamp.');
    }

    return `${datePart}T${hours}:${minutes}:${seconds}+08:00`;
  }

  const match = token.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);

  if (match) {
    const [, hours, minutes, seconds = '00'] = match;

    if (!isValidClock(hours, minutes, seconds)) {
      throw new Error('Malformed fallback quote bar timestamp.');
    }

    return `${datePart}T${hours}:${minutes}:${seconds}+08:00`;
  }

  throw new Error('Malformed fallback quote bar timestamp.');
}

function validateQuoteTime(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (!isString(value)) {
    throw new Error('Malformed fallback quote metadata timestamp.');
  }

  if (/^\d{14}$/.test(value)) {
    const datePart = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
    const hours = value.slice(8, 10);
    const minutes = value.slice(10, 12);
    const seconds = value.slice(12, 14);

    if (!isValidCalendarDate(datePart) || !isValidClock(hours, minutes, seconds)) {
      throw new Error('Malformed fallback quote metadata timestamp.');
    }

    return `${datePart}T${hours}:${minutes}:${seconds}+08:00`;
  }

  const match = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/);
  const datePart = match?.[1];
  const hours = match?.[2];
  const minutes = match?.[3];
  const seconds = match?.[4];
  const offset = match?.[5];

  if (
    !match ||
    !datePart ||
    !hours ||
    !minutes ||
    !seconds ||
    !offset ||
    !isValidCalendarDate(datePart) ||
    !isValidClock(hours, minutes, seconds) ||
    !isValidTimezoneOffset(offset)
  ) {
    throw new Error('Malformed fallback quote metadata timestamp.');
  }

  return value;
}

function parseBar(entry: string, datePart: string): FallbackQuoteBar {
  const parts = entry.split(/\s+/).filter(Boolean);

  if (parts.length < 3) {
    throw new Error('Malformed fallback quote bar.');
  }

  const close = Number(parts[1]);
  const volume = Number(parts[2]);

  if (!Number.isFinite(close) || !Number.isFinite(volume)) {
    throw new Error('Malformed fallback quote bar.');
  }

  return {
    time: parseTimeToken(datePart, parts[0]),
    close,
    volume,
  };
}

async function fetchWithTimeout(url: string, fetchImpl: FetchLike): Promise<ResponseLike> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    return await fetchImpl(url, { signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('Fallback quote timeout.');
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

function buildUrl(providerSymbol: string): string {
  return `${FALLBACK_ENDPOINT}?code=${providerSymbol}`;
}

export async function fetchFallbackQuote(
  ticker: string,
  fetchImpl: FetchLike = globalThis.fetch.bind(globalThis),
): Promise<FallbackQuote> {
  const normalizedTicker = normalizeTicker(ticker);
  const response = await fetchWithTimeout(buildUrl(normalizedTicker.providerSymbol), fetchImpl);

  if (!response.ok) {
    throw new Error(`Fallback quote request failed with status ${response.status}.`);
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new Error('Malformed fallback quote payload.');
  }

  if (!isRecord(payload) || !isRecord(payload.data)) {
    throw new Error('Malformed fallback quote payload.');
  }

  const providerEntry = payload.data[normalizedTicker.providerSymbol];

  if (!isRecord(providerEntry)) {
    throw new Error('Fallback quote ticker mismatch.');
  }

  const topLevelName = providerEntry.name;
  const topLevelMarket = parseMarket(providerEntry.market);
  const qtNode = isRecord(providerEntry.qt) ? providerEntry.qt : null;
  const qtQuote = qtNode?.[normalizedTicker.providerSymbol];
  const qtFields = Array.isArray(qtQuote) ? qtQuote : null;

  if (providerEntry.qt !== undefined && !isString(providerEntry.qt) && !qtNode) {
    throw new Error('Malformed fallback quote metadata timestamp.');
  }

  const name = isString(topLevelName) ? topLevelName : qtFields?.[1];
  const market = topLevelMarket ?? normalizedTicker.exchange;
  const quoteTime = providerEntry.quoteTime ?? (isString(providerEntry.qt) ? providerEntry.qt : qtFields?.[30]);
  const qtTicker = qtFields?.[2];

  if (!isString(name) || !parseMarket(market)) {
    throw new Error('Malformed fallback quote payload.');
  }

  if (
    (isString(providerEntry.ticker) && providerEntry.ticker !== normalizedTicker.inputTicker) ||
    (isString(providerEntry.code) && providerEntry.code !== normalizedTicker.inputTicker) ||
    (isString(providerEntry.symbol) && providerEntry.symbol !== normalizedTicker.providerSymbol) ||
    (isString(providerEntry.exchange) && providerEntry.exchange !== normalizedTicker.exchange) ||
    (isString(qtTicker) && qtTicker !== normalizedTicker.inputTicker) ||
    (topLevelMarket !== null && topLevelMarket !== normalizedTicker.exchange) ||
    market !== normalizedTicker.exchange
  ) {
    throw new Error('Fallback quote ticker mismatch.');
  }

  const dataNode = isRecord(providerEntry.data) ? providerEntry.data : null;

  if (!dataNode) {
    throw new Error('Malformed fallback quote payload.');
  }

  const datePart = isString(dataNode.date) ? normalizeDatePart(dataNode.date) : dataNode.date;
  const rawBars = Array.isArray(dataNode.data) ? dataNode.data : Array.isArray(dataNode.klines) ? dataNode.klines : null;

  if (!isString(datePart) || !isValidCalendarDate(datePart) || !rawBars || !rawBars.every(isString)) {
    throw new Error('Malformed fallback quote payload.');
  }

  const bars = rawBars.map((entry) => parseBar(entry, datePart));
  const validatedQuoteTime = validateQuoteTime(quoteTime);

  return {
    provider: 'fallback',
    sourceName: 'tencent',
    ticker: normalizedTicker.inputTicker,
    name,
    market,
    providerSymbol: normalizedTicker.providerSymbol,
    ...(validatedQuoteTime ? { quoteTime: validatedQuoteTime } : {}),
    bars,
  };
}
