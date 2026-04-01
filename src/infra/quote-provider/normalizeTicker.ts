import type { Exchange, NormalizedTicker } from './types';

const SSE_PREFIXES = ['600', '601', '603', '605', '688'] as const;
const SZSE_PREFIXES = ['000', '001', '002', '003', '300', '301'] as const;

function getExchange(prefix: string): Exchange | null {
  if (SSE_PREFIXES.includes(prefix as (typeof SSE_PREFIXES)[number])) {
    return 'SSE';
  }

  if (SZSE_PREFIXES.includes(prefix as (typeof SZSE_PREFIXES)[number])) {
    return 'SZSE';
  }

  return null;
}

export function normalizeTicker(inputTicker: string): NormalizedTicker {
  if (!/^\d{6}$/.test(inputTicker)) {
    throw new Error('Ticker must be a 6-digit mainland A-share code.');
  }

  const exchange = getExchange(inputTicker.slice(0, 3));

  if (!exchange) {
    throw new Error('Unsupported ticker family for v1.');
  }

  return {
    inputTicker,
    exchange,
    providerSymbol: `${exchange === 'SSE' ? 'sh' : 'sz'}${inputTicker}`,
  };
}
