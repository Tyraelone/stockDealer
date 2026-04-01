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

function isValidMarket(value: unknown): value is Exchange {
  return value === 'SSE' || value === 'SZSE';
}

function parseTimeToken(datePart: string, token: string): string {
  if (/^\d{4}$/.test(token)) {
    return `${datePart}T${token.slice(0, 2)}:${token.slice(2, 4)}:00+08:00`;
  }

  if (/^\d{6}$/.test(token)) {
    return `${datePart}T${token.slice(0, 2)}:${token.slice(2, 4)}:${token.slice(4, 6)}+08:00`;
  }

  const match = token.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);

  if (match) {
    const [, hours, minutes, seconds = '00'] = match;

    return `${datePart}T${hours}:${minutes}:${seconds}+08:00`;
  }

  throw new Error('Malformed fallback quote bar timestamp.');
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

  const name = providerEntry.name;
  const market = providerEntry.market;
  const quoteTime = providerEntry.quoteTime ?? providerEntry.qt;

  if (!isString(name) || !isValidMarket(market)) {
    throw new Error('Malformed fallback quote payload.');
  }

  if (
    (isString(providerEntry.ticker) && providerEntry.ticker !== normalizedTicker.inputTicker) ||
    (isString(providerEntry.code) && providerEntry.code !== normalizedTicker.inputTicker) ||
    (isString(providerEntry.symbol) && providerEntry.symbol !== normalizedTicker.providerSymbol) ||
    (isString(providerEntry.exchange) && providerEntry.exchange !== normalizedTicker.exchange) ||
    market !== normalizedTicker.exchange
  ) {
    throw new Error('Fallback quote ticker mismatch.');
  }

  const dataNode = isRecord(providerEntry.data) ? providerEntry.data : null;

  if (!dataNode) {
    throw new Error('Malformed fallback quote payload.');
  }

  const datePart = dataNode.date;
  const rawBars = Array.isArray(dataNode.data) ? dataNode.data : Array.isArray(dataNode.klines) ? dataNode.klines : null;

  if (!isString(datePart) || !rawBars || !rawBars.every(isString)) {
    throw new Error('Malformed fallback quote payload.');
  }

  const bars = rawBars.map((entry) => parseBar(entry, datePart));

  return {
    provider: 'fallback',
    sourceName: 'tencent',
    ticker: normalizedTicker.inputTicker,
    name,
    market,
    providerSymbol: normalizedTicker.providerSymbol,
    ...(isString(quoteTime) ? { quoteTime } : {}),
    bars,
  };
}
