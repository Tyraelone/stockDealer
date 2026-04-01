import { expect, test } from 'vitest';

import { classifyMarketSession, isQuoteFresh } from '../../../../src/infra/quote-provider/session';

test('treats 10:15 Asia/Shanghai as active', () => {
  expect(classifyMarketSession('2026-04-01T10:15:00+08:00')).toBe('active');
});

test('treats 11:30 Asia/Shanghai as lunch break', () => {
  expect(classifyMarketSession('2026-04-01T11:30:00+08:00')).toBe('lunch_break');
});

test('treats 12:15 Asia/Shanghai as lunch break', () => {
  expect(classifyMarketSession('2026-04-01T12:15:00+08:00')).toBe('lunch_break');
});

test('treats 13:00 Asia/Shanghai as active', () => {
  expect(classifyMarketSession('2026-04-01T13:00:00+08:00')).toBe('active');
});

test('treats 15:00 Asia/Shanghai as market closed', () => {
  expect(classifyMarketSession('2026-04-01T15:00:00+08:00')).toBe('market_closed');
});

test('treats 15:10 Asia/Shanghai as market closed', () => {
  expect(classifyMarketSession('2026-04-01T15:10:00+08:00')).toBe('market_closed');
});

test('marks a 16-minute-old active-session quote as stale', () => {
  expect(
    isQuoteFresh({
      now: '2026-04-01T10:30:00+08:00',
      quoteTime: '2026-04-01T10:14:00+08:00',
      isLatestSameDayQuote: true,
    }),
  ).toBe(false);
});

test('treats a quote exactly 15 minutes old as still fresh during active session', () => {
  expect(
    isQuoteFresh({
      now: '2026-04-01T10:30:00+08:00',
      quoteTime: '2026-04-01T10:15:00+08:00',
      isLatestSameDayQuote: true,
    }),
  ).toBe(true);
});

test('allows the latest same-day quote during lunch break', () => {
  expect(
    isQuoteFresh({
      now: '2026-04-01T12:15:00+08:00',
      quoteTime: '2026-04-01T11:29:00+08:00',
      isLatestSameDayQuote: true,
    }),
  ).toBe(true);
});

test('rejects a same-day lunch-break quote that is not the latest', () => {
  expect(
    isQuoteFresh({
      now: '2026-04-01T12:15:00+08:00',
      quoteTime: '2026-04-01T11:29:00+08:00',
      isLatestSameDayQuote: false,
    }),
  ).toBe(false);
});

test('allows the latest same-day quote after market close', () => {
  expect(
    isQuoteFresh({
      now: '2026-04-01T15:10:00+08:00',
      quoteTime: '2026-04-01T14:59:00+08:00',
      isLatestSameDayQuote: true,
    }),
  ).toBe(true);
});

test('rejects a same-day after-close quote that is not the latest', () => {
  expect(
    isQuoteFresh({
      now: '2026-04-01T15:10:00+08:00',
      quoteTime: '2026-04-01T14:59:00+08:00',
      isLatestSameDayQuote: false,
    }),
  ).toBe(false);
});
