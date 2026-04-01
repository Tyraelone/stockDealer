# Realtime A-Share Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the fixture-only stock loader with a primary-plus-fallback realtime A-share quote pipeline that the author can use during market hours.

**Architecture:** Keep the existing decision engine, explanation renderer, and remote enhancement guardrails intact. Add a focused quote-provider layer that normalizes public no-login quote responses into a strict internal snapshot contract, applies ticker/freshness validation, and exposes metadata to the UI.

**Tech Stack:** Tauri v2, React, TypeScript, Vite, Vitest, Testing Library, Zod

---

## Implementation Notes

- Follow TDD strictly: each provider, normalizer, and UI metadata behavior starts with a failing test.
- Keep provider adapters isolated so endpoint churn does not leak into the analysis layer.
- Do not add polling, charts, or news/event scraping in this plan.
- Use `Asia/Shanghai` market-session semantics in code and tests.
- Clear current analysis results before each realtime fetch to avoid stale output being mistaken for fresh data.

## Planned File Structure

### Infrastructure
- Create: `src/infra/quote-provider/types.ts`
- Create: `src/infra/quote-provider/normalizeTicker.ts`
- Create: `src/infra/quote-provider/session.ts`
- Create: `src/infra/quote-provider/fetchPrimaryQuote.ts`
- Create: `src/infra/quote-provider/fetchFallbackQuote.ts`
- Create: `src/infra/quote-provider/normalizeQuote.ts`
- Create: `src/infra/quote-provider/loadRealtimeSnapshot.ts`
- Modify: `src/infra/data-provider/loadLocalSnapshot.ts`

### Features
- Modify: `src/features/analysis/useAnalyzeStock.ts`
- Modify: `src/features/analysis/AnalysisResultCard.tsx`
- Modify: `src/app/App.tsx`

### Tests
- Create: `tests/unit/infra/quote-provider/normalizeTicker.test.ts`
- Create: `tests/unit/infra/quote-provider/session.test.ts`
- Create: `tests/unit/infra/quote-provider/normalizeQuote.test.ts`
- Create: `tests/unit/infra/quote-provider/loadRealtimeSnapshot.test.ts`
- Modify: `tests/unit/features/analysis/useAnalyzeStock.test.tsx`
- Modify: `tests/integration/analysis-flow.test.tsx`

---

### Task 1: Define the Realtime Snapshot Contract

**Files:**
- Create: `src/infra/quote-provider/types.ts`
- Create: `tests/unit/infra/quote-provider/normalizeTicker.test.ts`
- Create: `tests/unit/infra/quote-provider/session.test.ts`

- [ ] **Step 1: Write the failing ticker normalization tests**

```ts
import { describe, expect, test } from 'vitest';

import { normalizeTicker } from '../../../../src/infra/quote-provider/normalizeTicker';

describe('normalizeTicker', () => {
  test('maps 600519 to SSE provider symbol', () => {
    expect(normalizeTicker('600519')).toEqual({
      inputTicker: '600519',
      exchange: 'SSE',
      providerSymbol: 'sh600519',
    });
  });

  test('maps 300750 to SZSE provider symbol', () => {
    expect(normalizeTicker('300750')).toEqual({
      inputTicker: '300750',
      exchange: 'SZSE',
      providerSymbol: 'sz300750',
    });
  });

  test('rejects unsupported formats', () => {
    expect(() => normalizeTicker('sh600519')).toThrow(/6-digit/i);
  });
});
```

- [ ] **Step 2: Write the failing market-session tests**

```ts
import { expect, test } from 'vitest';

import { classifyMarketSession, isQuoteFresh } from '../../../../src/infra/quote-provider/session';

test('treats 10:15 Asia/Shanghai as active session', () => {
  expect(classifyMarketSession('2026-04-01T10:15:00+08:00')).toBe('active');
});

test('treats 12:15 Asia/Shanghai as lunch break', () => {
  expect(classifyMarketSession('2026-04-01T12:15:00+08:00')).toBe('lunch_break');
});

test('marks quotes older than 15 minutes stale during active session', () => {
  expect(
    isQuoteFresh({
      now: '2026-04-01T10:30:00+08:00',
      quoteTime: '2026-04-01T10:14:00+08:00',
    }),
  ).toBe(false);
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run:
- `npm test -- tests/unit/infra/quote-provider/normalizeTicker.test.ts`
- `npm test -- tests/unit/infra/quote-provider/session.test.ts`

Expected: FAIL because quote-provider modules do not exist yet

- [ ] **Step 4: Write minimal contract implementation**

Create `src/infra/quote-provider/types.ts` with:

```ts
export interface NormalizedTicker {
  inputTicker: string;
  exchange: 'SSE' | 'SZSE';
  providerSymbol: string;
}

export interface RealtimeSnapshot {
  ticker: string;
  name: string;
  market: 'SSE' | 'SZSE';
  closes: number[];
  volumes: number[];
  eventRisk: 'positive' | 'none' | 'negative';
  quoteTime: string;
  sourceName: string;
  usedFallback: boolean;
  freshness: 'active' | 'lunch_break' | 'market_closed';
}
```

Create `src/infra/quote-provider/normalizeTicker.ts` and `src/infra/quote-provider/session.ts` with the smallest logic needed to satisfy the tests.

- [ ] **Step 5: Run tests to verify they pass**

Run:
- `npm test -- tests/unit/infra/quote-provider/normalizeTicker.test.ts`
- `npm test -- tests/unit/infra/quote-provider/session.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/infra/quote-provider/types.ts src/infra/quote-provider/normalizeTicker.ts src/infra/quote-provider/session.ts tests/unit/infra/quote-provider/normalizeTicker.test.ts tests/unit/infra/quote-provider/session.test.ts
git commit -m "feat: add realtime quote contracts"
```

---

### Task 2: Normalize Provider Payloads into Engine Input

**Files:**
- Create: `src/infra/quote-provider/normalizeQuote.ts`
- Create: `tests/unit/infra/quote-provider/normalizeQuote.test.ts`

- [ ] **Step 1: Write the failing normalization tests**

```ts
import { expect, test } from 'vitest';

import { normalizePrimaryQuote } from '../../../../src/infra/quote-provider/normalizeQuote';

test('normalizes 5 same-day 1-minute bars into a realtime snapshot', () => {
  const result = normalizePrimaryQuote({
    requestedTicker: '600519',
    sourceName: 'primary',
    usedFallback: false,
    payload: {
      symbol: 'sh600519',
      name: 'Kweichow Moutai',
      bars: [
        { time: '2026-04-01T10:01:00+08:00', close: 1500, volume: 10 },
        { time: '2026-04-01T10:02:00+08:00', close: 1501, volume: 12 },
        { time: '2026-04-01T10:03:00+08:00', close: 1502, volume: 14 },
        { time: '2026-04-01T10:04:00+08:00', close: 1503, volume: 15 },
        { time: '2026-04-01T10:05:00+08:00', close: 1504, volume: 16 },
      ],
    },
  });

  expect(result.closes).toEqual([1500, 1501, 1502, 1503, 1504]);
  expect(result.volumes).toEqual([10, 12, 14, 15, 16]);
  expect(result.quoteTime).toBe('2026-04-01T10:05:00+08:00');
});

test('rejects payloads with fewer than 5 same-day bars', () => {
  expect(() =>
    normalizePrimaryQuote({
      requestedTicker: '600519',
      sourceName: 'primary',
      usedFallback: false,
      payload: {
        symbol: 'sh600519',
        name: 'Kweichow Moutai',
        bars: [{ time: '2026-04-01T10:05:00+08:00', close: 1504, volume: 16 }],
      },
    }),
  ).toThrow(/5 valid same-day/i);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/infra/quote-provider/normalizeQuote.test.ts`
Expected: FAIL because normalizer does not exist

- [ ] **Step 3: Write minimal normalizer implementation**

Create `src/infra/quote-provider/normalizeQuote.ts` with:
- strict symbol-match validation
- ascending same-day one-minute bar validation
- exact 5-bar extraction
- `eventRisk: 'none'` default
- `quoteTime` set from the latest retained bar

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/infra/quote-provider/normalizeQuote.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/infra/quote-provider/normalizeQuote.ts tests/unit/infra/quote-provider/normalizeQuote.test.ts
git commit -m "feat: normalize realtime quote payloads"
```

---

### Task 3: Add Primary and Fallback Quote Loading

**Files:**
- Create: `src/infra/quote-provider/fetchPrimaryQuote.ts`
- Create: `src/infra/quote-provider/fetchFallbackQuote.ts`
- Create: `src/infra/quote-provider/loadRealtimeSnapshot.ts`
- Create: `tests/unit/infra/quote-provider/loadRealtimeSnapshot.test.ts`

- [ ] **Step 1: Write the failing loader tests**

```ts
import { expect, test, vi } from 'vitest';

import { loadRealtimeSnapshot } from '../../../../src/infra/quote-provider/loadRealtimeSnapshot';

test('uses fallback when primary throws', async () => {
  const primary = vi.fn().mockRejectedValue(new Error('timeout'));
  const fallback = vi.fn().mockResolvedValue({
    ticker: '600519',
    name: 'Kweichow Moutai',
    market: 'SSE',
    closes: [1500, 1501, 1502, 1503, 1504],
    volumes: [10, 12, 14, 15, 16],
    eventRisk: 'none',
    quoteTime: '2026-04-01T10:05:00+08:00',
    sourceName: 'fallback',
    usedFallback: true,
    freshness: 'active',
  });

  const result = await loadRealtimeSnapshot('600519', { primary, fallback });

  expect(result.usedFallback).toBe(true);
  expect(fallback).toHaveBeenCalledOnce();
});

test('fails when both providers fail', async () => {
  const primary = vi.fn().mockRejectedValue(new Error('timeout'));
  const fallback = vi.fn().mockRejectedValue(new Error('stale data'));

  await expect(loadRealtimeSnapshot('600519', { primary, fallback })).rejects.toThrow(/Unable to load realtime quote/i);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/infra/quote-provider/loadRealtimeSnapshot.test.ts`
Expected: FAIL because loader module does not exist

- [ ] **Step 3: Write minimal loader implementation**

Implement:
- `fetchPrimaryQuote.ts` with a 2-second timeout wrapper around `fetch`
- `fetchFallbackQuote.ts` with the same timeout wrapper
- `loadRealtimeSnapshot.ts` that:
  - normalizes the ticker
  - tries primary first
  - falls back on timeout, bad payload, wrong ticker, stale quote, or insufficient bars
  - returns the first valid snapshot
  - throws one user-facing error if both fail

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- tests/unit/infra/quote-provider/loadRealtimeSnapshot.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/infra/quote-provider/fetchPrimaryQuote.ts src/infra/quote-provider/fetchFallbackQuote.ts src/infra/quote-provider/loadRealtimeSnapshot.ts tests/unit/infra/quote-provider/loadRealtimeSnapshot.test.ts
git commit -m "feat: add realtime quote loader with fallback"
```

---

### Task 4: Switch Analysis Flow from Fixtures to Realtime Quotes

**Files:**
- Modify: `src/features/analysis/useAnalyzeStock.ts`
- Modify: `tests/unit/features/analysis/useAnalyzeStock.test.tsx`
- Modify: `tests/integration/analysis-flow.test.tsx`

- [ ] **Step 1: Write the failing hook and integration tests**

Add tests for:
- successful realtime analysis returns result metadata
- failed realtime fetch clears prior result and shows error
- fallback result surfaces `usedFallback: true`

Example hook expectation:

```ts
expect(result.current.result?.analysis.sourceMode).toBe('local_template');
expect(result.current.result?.quote.sourceName).toBe('primary');
```

- [ ] **Step 2: Run tests to verify they fail**

Run:
- `npm test -- tests/unit/features/analysis/useAnalyzeStock.test.tsx`
- `npm test -- tests/integration/analysis-flow.test.tsx`

Expected: FAIL because the hook does not yet expose realtime metadata

- [ ] **Step 3: Write minimal integration changes**

Modify `useAnalyzeStock.ts` to:
- replace `loadLocalSnapshot` default with `loadRealtimeSnapshot`
- keep request race protection
- clear stale result before each new request
- include quote metadata on successful result

Suggested view-model extension:

```ts
quote: {
  sourceName: string;
  quoteTime: string;
  usedFallback: boolean;
  freshness: 'active' | 'lunch_break' | 'market_closed';
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run:
- `npm test -- tests/unit/features/analysis/useAnalyzeStock.test.tsx`
- `npm test -- tests/integration/analysis-flow.test.tsx`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/features/analysis/useAnalyzeStock.ts tests/unit/features/analysis/useAnalyzeStock.test.tsx tests/integration/analysis-flow.test.tsx
git commit -m "feat: connect realtime quotes to analysis flow"
```

---

### Task 5: Surface Quote Metadata in the Desktop UI

**Files:**
- Modify: `src/app/App.tsx`
- Modify: `src/features/analysis/AnalysisResultCard.tsx`
- Modify: `tests/integration/analysis-flow.test.tsx`

- [ ] **Step 1: Write the failing UI test**

Add assertions like:

```ts
expect(screen.getByText(/data source/i)).toHaveTextContent('primary');
expect(screen.getByText(/quote time/i)).toBeInTheDocument();
expect(screen.getByText(/fallback used/i)).toBeInTheDocument();
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/integration/analysis-flow.test.tsx`
Expected: FAIL because the result card does not show quote metadata yet

- [ ] **Step 3: Write minimal UI implementation**

Update `AnalysisResultCard.tsx` to render:
- data source label
- quote timestamp
- fallback badge only when `usedFallback` is true
- freshness label for lunch break or market-closed data

Pass the new metadata through `App.tsx`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/integration/analysis-flow.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/App.tsx src/features/analysis/AnalysisResultCard.tsx tests/integration/analysis-flow.test.tsx
git commit -m "feat: show realtime quote metadata"
```

---

### Task 6: Run Full Verification

**Files:**
- Review only: `src/infra/quote-provider`
- Review only: `src/features/analysis`
- Review only: `tests/unit/infra/quote-provider`
- Review only: `tests/integration/analysis-flow.test.tsx`

- [ ] **Step 1: Run the full test suite**

Run: `npm test`
Expected: all unit and integration tests PASS

- [ ] **Step 2: Run the desktop app in dev mode**

Run: `npm run tauri:dev`
Expected: app launches and realtime analysis path is reachable from the stock input form

- [ ] **Step 3: Smoke-check desktop production packaging**

Run: `npm run tauri:build`
Expected: local platform bundle builds successfully after the realtime quote changes

- [ ] **Step 4: Commit any last verification-only fixes**

```bash
git add .
git commit -m "fix: finalize realtime quote integration"
```

---

## Plan Review Notes

- Prefer a small fetch wrapper with injectable `fetchImpl` for unit tests instead of test-global network mocks.
- Provider endpoint details should stay inside `fetchPrimaryQuote.ts` and `fetchFallbackQuote.ts`; do not spread URL or query knowledge into the hook or UI.
- If public providers do not expose 5 valid same-day one-minute bars consistently, stop and revisit the spec before weakening the contract.
