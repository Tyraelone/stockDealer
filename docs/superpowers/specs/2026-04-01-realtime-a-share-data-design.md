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

- `closes` and `volumes` should be recent intraday or short-horizon data points that can still drive the current trend/volume heuristics.
- `eventRisk` should default to `'none'` in v1 unless a provider exposes a simple, bounded signal we trust.
- `quoteTime` should reflect the provider timestamp, not local fetch time when possible.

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

### Validation Rules

Reject a provider response when:

- the ticker does not match the requested stock
- required quote fields are missing
- there are not enough price or volume points to run the engine
- any parsed numeric field is `NaN`, zero where invalid, or structurally inconsistent

## UI Changes

The current result card should be extended with a small metadata row:

- data source
- quote time
- fallback badge when applicable

The input form should keep manual submit behavior.

No auto-refresh button is required beyond the existing analyze action.

## Error Handling

The app should prefer explicit failure over fake freshness.

Failure cases:

- invalid ticker format
- primary source network or parse failure
- fallback source network or parse failure
- structurally invalid quote series

User-facing behavior:

- show a short actionable error
- keep prior saved history intact
- do not mutate current result with partial provider data

## Testing

### Unit Tests

- primary provider parses a valid payload
- primary provider rejects malformed payload
- fallback provider parses a valid payload
- normalization produces valid internal snapshot shape
- loader uses fallback when primary fails
- loader surfaces error when both sources fail

### Integration Tests

- analyzing a real ticker path uses the realtime loader instead of fixtures
- result view shows source name and quote timestamp
- fallback mode is visible in the rendered result
- provider failure does not leave stale success content on screen

## Risks

- public endpoints may throttle, change schema, or go down without notice
- near-realtime public data may be delayed or incomplete during market hours
- intraday mapping into the current decision engine may need tuning after first real usage

## Recommendation

Build the first version as a primary-plus-fallback manual-refresh pipeline.

That is the narrowest path from the current fixture-driven MVP to something the author can actually use during trading hours, while keeping the existing local analysis core intact.
