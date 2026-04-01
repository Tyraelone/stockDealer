# Realtime A-Share Data Design

## Goal

Replace the current fixture-only stock snapshot loader with a real A-share quote pipeline that the author can use during market hours.

The first usable version should:

- accept a real A-share ticker such as `600519`
- fetch near-realtime public market data without login
- fall back to a backup public source when the primary source fails
- normalize the response into the existing internal snapshot shape
- preserve the current deterministic decision engine and explanation flow
- show which source was used and the timestamp of the quote

## Non-Goals

This design does not include:

- auto-refresh or background polling
- charts or intraday visualization
- watchlists or multi-stock batch analysis
- broker connectivity
- full event/news analysis
- guaranteed real-time tick accuracy

## User Experience

The author enters an A-share code and clicks analyze.

The app should:

1. fetch the latest available quote data from a primary public source
2. fall back to a secondary public source if the primary source fails or returns unusable data
3. run the existing local decision engine on the normalized snapshot
4. display the analysis together with:
   - quote timestamp
   - data source name
   - whether fallback was used

If both sources fail, the app should show a clear error and must not silently use fixtures as if they were live data.

## Architecture

### Data Provider Boundary

Introduce a small quote provider layer between the UI hook and the existing decision engine.

Recommended modules:

- `src/infra/quote-provider/types.ts`
  - internal types for raw provider payloads and normalized quote snapshots
- `src/infra/quote-provider/fetchPrimaryQuote.ts`
  - calls the primary public source
- `src/infra/quote-provider/fetchFallbackQuote.ts`
  - calls the backup public source
- `src/infra/quote-provider/normalizeQuote.ts`
  - maps provider responses into the internal snapshot shape
- `src/infra/quote-provider/loadRealtimeSnapshot.ts`
  - orchestrates primary-first, fallback-second loading

### Existing Flow Reuse

Keep these layers as they are:

- `evaluateStock()`
- `renderExplanation()`
- remote explanation enhancement guardrails

The only functional change in the analysis path should be replacing `loadLocalSnapshot()` with the new realtime snapshot loader.

## Internal Snapshot Contract

The normalized loader should return a structure compatible with the current decision engine input, plus quote metadata for UI display.

Suggested shape:

```ts
interface RealtimeSnapshot extends Stock {
  closes: number[];
  volumes: number[];
  eventRisk: 'positive' | 'none' | 'negative';
  quoteTime: string;
  sourceName: string;
  usedFallback: boolean;
}
```

Notes:

- `closes` and `volumes` must each contain exactly the latest 5 valid one-minute bars in ascending time order.
- v1 accepts same-day intraday bars only. It must not mix prior trading days into the 5-point series.
- If fewer than 5 valid same-day one-minute bars are available, the loader must fail instead of padding with older sessions.
- `eventRisk` should default to `'none'` in v1 unless a provider exposes a simple, bounded signal we trust.
- `quoteTime` should reflect the provider timestamp, not local fetch time when possible.

## Ticker and Exchange Normalization

V1 supports mainland A-share 6-digit numeric tickers only.

Accepted input:

- bare 6-digit codes such as `600519`, `000001`, `300750`, `688111`

Rejected in v1:

- Hong Kong, US ADR, ETF, index, fund, bond, B-share, and option symbols
- exchange-prefixed input such as `sh600519` or `sz000001`
- any non-6-digit or mixed-format code

Exchange inference rules:

- `600`, `601`, `603`, `605`, `688` => SSE (`sh`)
- `000`, `001`, `002`, `003`, `300`, `301` => SZSE (`sz`)

The provider layer is responsible for converting user input like `600519` into the provider-qualified symbol format it needs.

If the inferred exchange and returned symbol do not match the requested ticker, the response must be rejected.

## Freshness Policy

This feature is meant for market-hours personal use in the `Asia/Shanghai` timezone.

Trading session rules for v1:

- active windows: `09:30-11:30` and `13:00-15:00`
- lunch break: `11:30-13:00`
- outside those windows, the app may still analyze the latest same-day quote but must label it as not from an active session

Freshness thresholds:

- during active windows, quote data older than 15 minutes is stale and must trigger fallback
- during lunch break or after close, the latest same-day quote is acceptable and should be labeled as session-paused or market-closed data
- if both primary and fallback only provide stale data during an active window, the loader must fail with a stale-data error

UI requirement:

- always show provider timestamp
- show a freshness note when the quote is from lunch break or after close
- show a stale-data error instead of pretending old data is current during active trading

## Provider Strategy

### Approach

Use one primary public quote endpoint and one fallback public quote endpoint.

The loader should:

1. validate ticker format
2. request the primary source
3. reject malformed or incomplete payloads
4. normalize the payload into `RealtimeSnapshot`
5. if any of those steps fail, request the fallback source
6. return a user-facing error only if both sources fail

Timeout policy:

- primary source timeout budget: 2 seconds
- fallback source timeout budget: 2 seconds
- network timeout, non-200 response, invalid payload, wrong ticker, stale quote, or insufficient same-day bars all count as primary failure and should trigger fallback
- the app should not compare “better” primary and fallback payloads in v1; it should use the first provider that passes validation and freshness checks

### Validation Rules

Reject a provider response when:

- the ticker does not match the requested stock
- required quote fields are missing
- there are fewer than 5 valid same-day one-minute price or volume points
- any parsed numeric field is `NaN`, zero where invalid, or structurally inconsistent
- timestamps are not in ascending order after normalization
- the quote is stale according to the freshness policy during an active trading window

## UI Changes

The current result card should be extended with a small metadata row:

- data source
- quote time
- fallback badge when applicable
- freshness label when outside active session

The input form should keep manual submit behavior.

No auto-refresh button is required beyond the existing analyze action.

## Error Handling

The app should prefer explicit failure over fake freshness.

Failure cases:

- invalid ticker format
- primary source network or parse failure
- fallback source network or parse failure
- structurally invalid quote series
- stale quote during active market session

User-facing behavior:

- show a short actionable error
- keep prior saved history intact
- clear the current result at the start of a new analyze request
- if the new request fails, leave the screen in an error state with no result card so stale success content cannot be mistaken for fresh output
- do not mutate current result with partial provider data

## Testing

### Unit Tests

- primary provider parses a valid payload
- primary provider rejects malformed payload
- fallback provider parses a valid payload
- normalization produces valid internal snapshot shape
- loader uses fallback when primary fails
- loader surfaces error when both sources fail
- bare ticker maps to the correct exchange-qualified symbol
- unsupported ticker prefixes are rejected
- returned ticker mismatch is rejected
- fewer than 5 same-day bars is rejected
- stale quote during active session triggers fallback or final error
- primary timeout triggers fallback
- normalized series is ascending and same-day only

### Integration Tests

- analyzing a real ticker path uses the realtime loader instead of fixtures
- result view shows source name and quote timestamp
- fallback mode is visible in the rendered result
- provider failure does not leave stale success content on screen
- lunch-break or after-close quote shows freshness label instead of active-session wording

## Risks

- public endpoints may throttle, change schema, or go down without notice
- near-realtime public data may be delayed or incomplete during market hours
- intraday mapping into the current decision engine may need tuning after first real usage

## Recommendation

Build the first version as a primary-plus-fallback manual-refresh pipeline.

That is the narrowest path from the current fixture-driven MVP to something the author can actually use during trading hours, while keeping the existing local analysis core intact.
