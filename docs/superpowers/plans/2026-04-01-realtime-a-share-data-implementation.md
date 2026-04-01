# Realtime A-Share Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the fixture-only stock loader with a primary-plus-fallback realtime A-share quote pipeline that the author can use during market hours.

**Architecture:** Keep the existing decision engine, explanation renderer, and remote enhancement guardrails intact. Add a new `quote-provider` layer that owns ticker normalization, market-session freshness rules, provider payload parsing, and fallback orchestration. Switch `useAnalyzeStock()` to import the new realtime loader directly rather than routing through the old fixture module.

**Tech Stack:** Tauri v2, React, TypeScript, Vite, Vitest, Testing Library, Zod

---

## Implementation Notes

- Follow TDD strictly: every new behavior starts with a failing test.
- Keep provider adapters isolated so endpoint churn does not leak into the analysis hook or UI.
- Do not modify `src/infra/data-provider/loadLocalSnapshot.ts`; keep it as fixture-only test support.
- Use `Asia/Shanghai` session semantics in code and tests.
- On every analyze request, clear the current visible result before loading the realtime snapshot.
- Do not weaken the 5 same-day 1-minute bar contract without changing the approved spec first.

## Planned File Structure

### Infrastructure
- Create: `src/infra/quote-provider/types.ts`
- Create: `src/infra/quote-provider/normalizeTicker.ts`
- Create: `src/infra/quote-provider/session.ts`
- Create: `src/infra/quote-provider/fetchPrimaryQuote.ts`
- Create: `src/infra/quote-provider/fetchFallbackQuote.ts`
- Create: `src/infra/quote-provider/normalizeQuote.ts`
- Create: `src/infra/quote-provider/loadRealtimeSnapshot.ts`

### Features
- Modify: `src/features/analysis/useAnalyzeStock.ts`
- Modify: `src/features/analysis/AnalysisResultCard.tsx`
- Modify: `src/app/App.tsx`

### Tests
- Create: `tests/unit/infra/quote-provider/normalizeTicker.test.ts`
- Create: `tests/unit/infra/quote-provider/session.test.ts`
- Create: `tests/unit/infra/quote-provider/fetchPrimaryQuote.test.ts`
- Create: `tests/unit/infra/quote-provider/fetchFallbackQuote.test.ts`
- Create: `tests/unit/infra/quote-provider/normalizeQuote.test.ts`
- Create: `tests/unit/infra/quote-provider/loadRealtimeSnapshot.test.ts`
- Modify: `tests/unit/features/analysis/useAnalyzeStock.test.tsx`
- Modify: `tests/integration/analysis-flow.test.tsx`

---

### Task 1: Add Ticker and Snapshot Types

**Files:**
- Create: `src/infra/quote-provider/types.ts`
- Create: `src/infra/quote-provider/normalizeTicker.ts`
- Create: `tests/unit/infra/quote-provider/normalizeTicker.test.ts`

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

  test('rejects prefixed input', () => {
    expect(() => normalizeTicker('sh600519')).toThrow(/6-digit/i);
  });

  test('rejects unsupported code families', () => {
    expect(() => normalizeTicker('510300')).toThrow(/unsupported/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/infra/quote-provider/normalizeTicker.test.ts`
Expected: FAIL because the quote-provider types and normalizer do not exist yet

- [ ] **Step 3: Write minimal type and normalizer implementation**

Create `src/infra/quote-provider/types.ts` with:

```ts
export type Exchange = 'SSE' | 'SZSE';
export type FreshnessState = 'active' | 'lunch_break' | 'market_closed';

export interface NormalizedTicker {
  inputTicker: string;
  exchange: Exchange;
  providerSymbol: string;
}

export interface RealtimeSnapshot {
  ticker: string;
  name: string;
  market: Exchange;
  closes: number[];
  volumes: number[];
  eventRisk: 'positive' | 'none' | 'negative';
  quoteTime: string;
  sourceName: string;
  usedFallback: boolean;
  freshness: FreshnessState;
}
```

Create `normalizeTicker.ts` with the exact v1 prefix rules from the spec.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/infra/quote-provider/normalizeTicker.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/infra/quote-provider/types.ts src/infra/quote-provider/normalizeTicker.ts tests/unit/infra/quote-provider/normalizeTicker.test.ts
git commit -m "feat: add realtime quote ticker normalization"
```

---

### Task 2: Add Market Session and Freshness Rules

**Files:**
- Create: `src/infra/quote-provider/session.ts`
- Create: `tests/unit/infra/quote-provider/session.test.ts`

- [ ] **Step 1: Write the failing session and freshness tests**

```ts
import { expect, test } from 'vitest';

import { classifyMarketSession, isQuoteFresh } from '../../../../src/infra/quote-provider/session';

test('treats 10:15 Asia/Shanghai as active', () => {
  expect(classifyMarketSession('2026-04-01T10:15:00+08:00')).toBe('active');
});

test('treats 12:15 Asia/Shanghai as lunch break', () => {
  expect(classifyMarketSession('2026-04-01T12:15:00+08:00')).toBe('lunch_break');
});

test('treats 15:10 Asia/Shanghai as market closed', () => {
  expect(classifyMarketSession('2026-04-01T15:10:00+08:00')).toBe('market_closed');
});

test('marks a 16-minute-old active-session quote as stale', () => {
  expect(
    isQuoteFresh({
      now: '2026-04-01T10:30:00+08:00',
      quoteTime: '2026-04-01T10:14:00+08:00',
    }),
  ).toBe(false);
});

test('treats a quote exactly 15 minutes old as still fresh during active session', () => {
  expect(
    isQuoteFresh({
      now: '2026-04-01T10:30:00+08:00',
      quoteTime: '2026-04-01T10:15:00+08:00',
    }),
  ).toBe(true);
});

test('allows the latest same-day quote during lunch break', () => {
  expect(
    isQuoteFresh({
      now: '2026-04-01T12:15:00+08:00',
      quoteTime: '2026-04-01T11:29:00+08:00',
    }),
  ).toBe(true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/infra/quote-provider/session.test.ts`
Expected: FAIL because the session module does not exist yet

- [ ] **Step 3: Write minimal session implementation**

Implement `session.ts` with:
- `classifyMarketSession()`
- `isQuoteFresh()`
- explicit boundaries for active windows `09:30-11:30` and `13:00-15:00`

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/infra/quote-provider/session.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/infra/quote-provider/session.ts tests/unit/infra/quote-provider/session.test.ts
git commit -m "feat: add market session freshness rules"
```

---

### Task 3: Add Raw Provider Adapters with Parse and Timeout Tests

**Files:**
- Create: `src/infra/quote-provider/fetchPrimaryQuote.ts`
- Create: `src/infra/quote-provider/fetchFallbackQuote.ts`
- Create: `tests/unit/infra/quote-provider/fetchPrimaryQuote.test.ts`
- Create: `tests/unit/infra/quote-provider/fetchFallbackQuote.test.ts`

- [ ] **Step 1: Write the failing primary provider tests**

Cover these cases in `fetchPrimaryQuote.test.ts`:
- parses a valid payload into a raw provider result
- rejects payloads with missing required fields
- rejects payloads whose symbol does not match the requested ticker
- rejects non-200 responses
- rejects timeout failures from `fetch`

Use an injectable `fetchImpl` rather than global network mocks.

- [ ] **Step 2: Write the failing fallback provider tests**

Cover these cases in `fetchFallbackQuote.test.ts`:
- parses a valid fallback payload
- rejects malformed bars
- preserves provider `quoteTime` when present and allows it to be absent when bar timestamps are usable
- rejects wrong returned ticker
- rejects timeout failures

- [ ] **Step 3: Run tests to verify they fail**

Run:
- `npm test -- tests/unit/infra/quote-provider/fetchPrimaryQuote.test.ts`
- `npm test -- tests/unit/infra/quote-provider/fetchFallbackQuote.test.ts`

Expected: FAIL because the provider adapters do not exist yet

- [ ] **Step 4: Write minimal provider adapter implementations**

Implement both adapters with:
- hardcoded endpoint knowledge isolated inside each file
- 2-second timeout wrapper
- raw response shape validation
- symbol/ticker sanity checks before returning adapter output

Do not normalize into `RealtimeSnapshot` yet; return adapter-specific raw shapes that still preserve bars and provider metadata.

- [ ] **Step 5: Run tests to verify they pass**

Run:
- `npm test -- tests/unit/infra/quote-provider/fetchPrimaryQuote.test.ts`
- `npm test -- tests/unit/infra/quote-provider/fetchFallbackQuote.test.ts`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/infra/quote-provider/fetchPrimaryQuote.ts src/infra/quote-provider/fetchFallbackQuote.ts tests/unit/infra/quote-provider/fetchPrimaryQuote.test.ts tests/unit/infra/quote-provider/fetchFallbackQuote.test.ts
git commit -m "feat: add realtime quote provider adapters"
```

---

### Task 4: Normalize Provider Payloads into the Snapshot Contract

**Files:**
- Create: `src/infra/quote-provider/normalizeQuote.ts`
- Create: `tests/unit/infra/quote-provider/normalizeQuote.test.ts`

- [ ] **Step 1: Write the failing normalizer tests**

Cover these cases:
- converts a longer same-day ascending intraday series into the latest 5 valid 1-minute `closes` and `volumes`
- rejects fewer than 5 same-day bars
- rejects cross-day series
- rejects non-ascending timestamps
- rejects invalid numeric values
- rejects wrong returned ticker
- prefers adapter-provided `quoteTime` when available
- falls back to the latest retained bar time only when the provider lacks a usable quote timestamp

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/infra/quote-provider/normalizeQuote.test.ts`
Expected: FAIL because the normalizer does not exist yet

- [ ] **Step 3: Write minimal normalizer implementation**

Implement provider-agnostic normalization that:
- accepts raw adapter output plus the requested ticker
- selects the latest 5 valid same-day 1-minute bars in ascending order
- validates the exact 5-bar same-day contract after selection
- prefers adapter-provided `quoteTime` and falls back to the last retained bar only when needed
- outputs a `RealtimeSnapshot` with `eventRisk: 'none'`

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/infra/quote-provider/normalizeQuote.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/infra/quote-provider/normalizeQuote.ts tests/unit/infra/quote-provider/normalizeQuote.test.ts
git commit -m "feat: normalize realtime quote payloads"
```

---

### Task 5: Add Primary-First, Fallback-Second Snapshot Loading

**Files:**
- Create: `src/infra/quote-provider/loadRealtimeSnapshot.ts`
- Create: `tests/unit/infra/quote-provider/loadRealtimeSnapshot.test.ts`

- [ ] **Step 1: Write the failing loader tests**

Cover these cases:
- uses primary when primary passes validation and freshness checks
- uses fallback when primary times out
- uses fallback when primary is stale during active session
- allows the latest same-day quote after market close without treating it as active-session stale
- fails when both providers are stale during active session
- fails when both providers throw
- preserves `usedFallback`, `sourceName`, and `freshness` in the returned snapshot

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/infra/quote-provider/loadRealtimeSnapshot.test.ts`
Expected: FAIL because the orchestration module does not exist yet

- [ ] **Step 3: Write minimal loader implementation**

Implement `loadRealtimeSnapshot.ts` to:
- normalize the user ticker
- call the primary adapter first
- normalize and freshness-check the primary payload
- fall back on timeout, malformed payload, wrong ticker, insufficient bars, stale active-session quote, or any adapter error
- return one user-facing error only if both providers fail

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/infra/quote-provider/loadRealtimeSnapshot.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/infra/quote-provider/loadRealtimeSnapshot.ts tests/unit/infra/quote-provider/loadRealtimeSnapshot.test.ts
git commit -m "feat: add realtime snapshot loader"
```

---

### Task 6: Switch the Analysis Hook to the New Loader

**Files:**
- Modify: `src/features/analysis/useAnalyzeStock.ts`
- Modify: `tests/unit/features/analysis/useAnalyzeStock.test.tsx`
- Modify: `tests/integration/analysis-flow.test.tsx`

- [ ] **Step 1: Write the failing hook and integration tests using the current harness shape**

In `useAnalyzeStock.test.tsx`, keep the component harness pattern and add assertions for:
- successful realtime analysis exposes quote metadata on the result
- a failed realtime request clears the visible result and shows an error
- overlapping requests still prefer the newer result

In `analysis-flow.test.tsx`, update the mock seam to `../../src/infra/quote-provider/loadRealtimeSnapshot` and add assertions for:
- realtime analysis path uses the new loader module
- fallback metadata appears in the rendered result when `usedFallback` is true
- stale failure does not leave a stale success card visible

- [ ] **Step 2: Run tests to verify they fail**

Run:
- `npm test -- tests/unit/features/analysis/useAnalyzeStock.test.tsx`
- `npm test -- tests/integration/analysis-flow.test.tsx`

Expected: FAIL because `useAnalyzeStock()` still imports `loadLocalSnapshot`

- [ ] **Step 3: Write minimal hook integration changes**

Modify `useAnalyzeStock.ts` to:
- import `loadRealtimeSnapshot` from `src/infra/quote-provider/loadRealtimeSnapshot`
- change the injected `loadSnapshot` type from `LocalSnapshot` to `RealtimeSnapshot`
- keep request race protection
- clear the current result at the start of each request
- include quote metadata in the returned view model

Suggested shape:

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
git commit -m "feat: connect realtime quotes to analysis"
```

---

### Task 7: Surface Quote Metadata in the Desktop UI and Re-Verify

**Files:**
- Modify: `src/app/App.tsx`
- Modify: `src/features/analysis/AnalysisResultCard.tsx`
- Modify: `tests/integration/analysis-flow.test.tsx`

- [ ] **Step 1: Write the failing UI metadata assertions**

Add assertions for:
- `Data source: <provider sourceName>`
- quote timestamp label
- fallback badge only when `usedFallback` is true
- freshness label for lunch break or market-closed quotes

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/integration/analysis-flow.test.tsx`
Expected: FAIL because the result card does not render quote metadata yet

- [ ] **Step 3: Write minimal UI implementation**

Modify `AnalysisResultCard.tsx` and `App.tsx` to render:
- data source
- quote time
- fallback badge conditionally
- freshness note when not in an active session

Keep all existing action, confidence, reason, risk, and disclaimer content.

- [ ] **Step 4: Run focused tests to verify they pass**

Run: `npm test -- tests/integration/analysis-flow.test.tsx`
Expected: PASS

- [ ] **Step 5: Run full verification**

Run:
- `npm test`
- `npm run tauri:dev`
- `npm run tauri:build`

Expected:
- all tests PASS
- desktop app launches
- desktop build succeeds on the local platform

- [ ] **Step 6: Commit**

```bash
git add src/app/App.tsx src/features/analysis/AnalysisResultCard.tsx tests/integration/analysis-flow.test.tsx src/infra/quote-provider tests/unit/infra/quote-provider tests/unit/features/analysis/useAnalyzeStock.test.tsx
git commit -m "feat: finalize realtime quote experience"
```

---

## Plan Review Notes

- Keep provider URLs, timeout values, and raw response parsing inside the adapter files only.
- Do not re-use `loadLocalSnapshot.ts` as a wrapper around realtime loading; the fixture loader should remain available for isolated tests.
- If the chosen public source does not expose five valid same-day one-minute bars consistently, stop and revisit the approved spec before changing implementation behavior.
