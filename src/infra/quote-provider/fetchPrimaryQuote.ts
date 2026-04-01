import { normalizeTicker } from './normalizeTicker';
import type { Exchange } from './types';

const PRIMARY_ENDPOINT = 'https://push2his.eastmoney.com/api/qt/stock/kline/get';
const REQUEST_TIMEOUT_MS = 2000;

type FetchLike = (input: string, init?: RequestInit) => Promise<ResponseLike>;

type ResponseLike = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

export interface PrimaryQuoteBar {
  time: string;
  close: number;
  volume: number;
}

export interface PrimaryQuote {
  provider: 'primary';
  sourceName: 'eastmoney';
  ticker: string;
  name: string;
  market: Exchange;
  providerSymbol: string;
  quoteTime?: string;
  bars: PrimaryQuoteBar[];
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

function toShanghaiTimestamp(value: string): string {
  const match = value.match(/^(\d{4}-\d{2}-\d{2})(?:[ T])(\d{2}):(\d{2})(?::(\d{2}))?$/);

  if (!match) {
    throw new Error('Malformed primary quote bar timestamp.');
  }

  const [, datePart, hours, minutes, seconds = '00'] = match;

  if (!isValidCalendarDate(datePart)) {
    throw new Error('Malformed primary quote bar timestamp.');
  }

  if (!isValidClock(hours, minutes, seconds)) {
    throw new Error('Malformed primary quote bar timestamp.');
  }

  return `${datePart}T${hours}:${minutes}:${seconds}+08:00`;
}

function validateQuoteTime(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (!isString(value)) {
    throw new Error('Malformed primary quote metadata timestamp.');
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
    throw new Error('Malformed primary quote metadata timestamp.');
  }

  return value;
}

function parseBar(entry: string): PrimaryQuoteBar {
  const parts = entry.split(',').map((part) => part.trim());

  if (parts.length < 3) {
    throw new Error('Malformed primary quote bar.');
  }

  const closeIndex = parts.length >= 6 ? 2 : 1;
  const volumeIndex = parts.length >= 6 ? 5 : 2;
  const close = Number(parts[closeIndex]);
  const volume = Number(parts[volumeIndex]);

  if (!Number.isFinite(close) || !Number.isFinite(volume)) {
    throw new Error('Malformed primary quote bar.');
  }

  return {
    time: toShanghaiTimestamp(parts[0]),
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
      throw new Error('Primary quote timeout.');
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

function buildUrl(providerSymbol: string, exchange: Exchange): string {
  const secid = `${exchange === 'SSE' ? '1' : '0'}.${providerSymbol.slice(2)}`;

  return `${PRIMARY_ENDPOINT}?secid=${secid}&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56&klt=1&fqt=0&end=20500101&lmt=5`;
}

export async function fetchPrimaryQuote(
  ticker: string,
  fetchImpl: FetchLike = globalThis.fetch.bind(globalThis),
): Promise<PrimaryQuote> {
  const normalizedTicker = normalizeTicker(ticker);
  const response = await fetchWithTimeout(
    buildUrl(normalizedTicker.providerSymbol, normalizedTicker.exchange),
    fetchImpl,
  );

  if (!response.ok) {
    throw new Error(`Primary quote request failed with status ${response.status}.`);
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new Error('Malformed primary quote payload.');
  }

  if (!isRecord(payload) || !isRecord(payload.data)) {
    throw new Error('Malformed primary quote payload.');
  }

  const data = payload.data;
  const code = data.code;
  const name = data.name;
  const market = parseMarket(data.market);
  const klines = data.klines;
  const quoteTime = data.quoteTime;

  if (!isString(code) || !isString(name) || !market || !Array.isArray(klines)) {
    throw new Error('Malformed primary quote payload.');
  }

  if (code !== normalizedTicker.inputTicker) {
    throw new Error('Primary quote ticker mismatch.');
  }

  if (market !== normalizedTicker.exchange) {
    throw new Error('Primary quote market mismatch.');
  }

  if (!klines.every(isString)) {
    throw new Error('Malformed primary quote payload.');
  }

  const bars = klines.map(parseBar);
  const validatedQuoteTime = validateQuoteTime(quoteTime);

  return {
    provider: 'primary',
    sourceName: 'eastmoney',
    ticker: normalizedTicker.inputTicker,
    name,
    market,
    providerSymbol: normalizedTicker.providerSymbol,
    ...(validatedQuoteTime ? { quoteTime: validatedQuoteTime } : {}),
    bars,
  };
}
