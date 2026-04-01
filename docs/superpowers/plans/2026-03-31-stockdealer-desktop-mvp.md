# StockDealer Desktop MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Windows + macOS desktop MVP that analyzes one A-share stock locally, produces a bounded decision result, stores history locally, and optionally enhances the explanation with a remote AI service.

**Architecture:** The desktop app uses Tauri v2 with a React + TypeScript UI. The core analysis path is local-first: local market snapshot input flows into a deterministic decision engine, then into a template-based explainer. An optional remote enhancement step may rewrite the explanation for readability, but it must never change the local action, confidence, risks, or wait condition.

**Tech Stack:** Tauri v2, React, TypeScript, Vite, Vitest, Testing Library, Zod, Zustand

---

## Implementation Notes

- Follow TDD strictly: every production behavior starts with a failing test.
- Keep files small and responsibility-focused.
- Prefer fixtures over mocks for decision-engine tests.
- Do not add charts, watchlists, broker integration, or social scraping in this plan.
- Local storage should start with simple JSON-backed state; only introduce SQLite if JSON becomes a blocker.

## Planned File Structure

### App Shell
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `index.html`
- Create: `src/main.tsx`
- Create: `src/app/App.tsx`
- Create: `src/app/routes.tsx`
- Create: `src/styles/app.css`
- Create: `src-tauri/Cargo.toml`
- Create: `src-tauri/tauri.conf.json`
- Create: `src-tauri/src/main.rs`

### Domain and Schemas
- Create: `src/domain/schemas/analysis.ts`
- Create: `src/domain/schemas/stock.ts`
- Create: `src/domain/decision-engine/types.ts`
- Create: `src/domain/decision-engine/evaluateStock.ts`
- Create: `src/domain/explanation-template/renderExplanation.ts`

### Features
- Create: `src/features/stock-input/StockInputForm.tsx`
- Create: `src/features/analysis/useAnalyzeStock.ts`
- Create: `src/features/analysis/AnalysisResultCard.tsx`
- Create: `src/features/history/historyStore.ts`
- Create: `src/features/history/HistoryPanel.tsx`
- Create: `src/features/settings/settingsStore.ts`
- Create: `src/features/settings/SettingsPanel.tsx`

### Infrastructure
- Create: `src/infra/data-provider/loadLocalSnapshot.ts`
- Create: `src/infra/data-provider/fixtures.ts`
- Create: `src/infra/remote-explainer/enhanceExplanation.ts`
- Create: `src/infra/storage/localStore.ts`

### Tests
- Create: `tests/unit/domain/schemas/analysis.test.ts`
- Create: `tests/unit/domain/decision-engine/evaluateStock.test.ts`
- Create: `tests/unit/domain/explanation-template/renderExplanation.test.ts`
- Create: `tests/unit/infra/remote-explainer/enhanceExplanation.test.ts`
- Create: `tests/integration/analysis-flow.test.tsx`
- Create: `tests/integration/history-store.test.ts`
- Create: `tests/integration/settings-store.test.ts`

---

### Task 1: Scaffold the Desktop App

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `index.html`
- Create: `src/main.tsx`
- Create: `src/app/App.tsx`
- Create: `src/styles/app.css`
- Create: `src-tauri/Cargo.toml`
- Create: `src-tauri/tauri.conf.json`
- Create: `src-tauri/src/main.rs`
- Test: `tests/integration/analysis-flow.test.tsx`

- [ ] **Step 1: Write the failing smoke test**

```tsx
import { render, screen } from '@testing-library/react';
import App from '../../../src/app/App';

test('renders stock analysis shell', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: /stockdealer/i })).toBeInTheDocument();
  expect(screen.getByText(/analyze one a-share stock/i)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/integration/analysis-flow.test.tsx`
Expected: FAIL because app files do not exist yet

- [ ] **Step 3: Write minimal implementation**

```tsx
export default function App() {
  return (
    <main>
      <h1>StockDealer</h1>
      <p>Analyze one A-share stock with a local-first desktop assistant.</p>
    </main>
  );
}
```

- [ ] **Step 4: Add project scripts and desktop scaffolding**

Run:
- `npm create vite@latest . -- --template react-ts`
- `npm install`
- `npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom`
- `npm install zustand zod`
- `npm install @tauri-apps/api`
- `cargo install create-tauri-app || true`
- `npm install -D @tauri-apps/cli`
- `npx tauri init`

Expected: local app scaffold exists for React + Tauri

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- tests/integration/analysis-flow.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add .
git commit -m "chore: scaffold stockdealer desktop app"
```

---

### Task 2: Define the Core Analysis Schema

**Files:**
- Create: `src/domain/schemas/analysis.ts`
- Create: `src/domain/schemas/stock.ts`
- Test: `tests/unit/domain/schemas/analysis.test.ts`

- [ ] **Step 1: Write the failing schema test**

```ts
import { analysisResultSchema } from '../../../../src/domain/schemas/analysis';

test('accepts a valid local analysis result', () => {
  const result = analysisResultSchema.safeParse({
    action: 'watch',
    confidence: 62,
    signals: {
      trend: 'mixed',
      volume: 'neutral',
      risk: 'elevated',
      event: 'none',
    },
    reasons: ['Trend is not strong enough yet'],
    risks: ['Volatility is elevated'],
    waitCondition: 'Wait for stronger volume confirmation',
    disclaimer: 'For decision support only',
    sourceMode: 'local_template',
  });

  expect(result.success).toBe(true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/domain/schemas/analysis.test.ts`
Expected: FAIL because schema module does not exist

- [ ] **Step 3: Write minimal schema implementation**

```ts
import { z } from 'zod';

export const analysisResultSchema = z.object({
  action: z.enum(['buy', 'watch', 'avoid']),
  confidence: z.number().min(0).max(100),
  signals: z.object({
    trend: z.enum(['positive', 'mixed', 'negative']),
    volume: z.enum(['supportive', 'neutral', 'weak']),
    risk: z.enum(['low', 'elevated', 'high']),
    event: z.enum(['positive', 'none', 'negative']),
  }),
  reasons: z.array(z.string()).min(1).max(3),
  risks: z.array(z.string()).min(1).max(2),
  waitCondition: z.string().min(1),
  disclaimer: z.string().min(1),
  sourceMode: z.enum(['local_template', 'remote_enhanced']),
});
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/domain/schemas/analysis.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/domain/schemas tests/unit/domain/schemas
git commit -m "feat: add analysis result schema"
```

---

### Task 3: Build the Deterministic Decision Engine

**Files:**
- Create: `src/domain/decision-engine/types.ts`
- Create: `src/domain/decision-engine/evaluateStock.ts`
- Test: `tests/unit/domain/decision-engine/evaluateStock.test.ts`

- [ ] **Step 1: Write the failing decision-engine tests**

```ts
import { evaluateStock } from '../../../../src/domain/decision-engine/evaluateStock';

test('returns buy when trend and volume are supportive without major risk', () => {
  const result = evaluateStock({
    closes: [10, 10.3, 10.6, 10.9],
    volumes: [1000, 1100, 1300, 1500],
    eventRisk: 'none',
  });

  expect(result.action).toBe('buy');
  expect(result.signals.trend).toBe('positive');
  expect(result.signals.volume).toBe('supportive');
});

test('returns watch when signals are mixed', () => {
  const result = evaluateStock({
    closes: [10, 10.1, 9.9, 10],
    volumes: [1000, 980, 1020, 1005],
    eventRisk: 'none',
  });

  expect(result.action).toBe('watch');
});

test('returns avoid when risk is high', () => {
  const result = evaluateStock({
    closes: [10, 11.5, 9.4, 10.7],
    volumes: [1000, 2100, 2300, 2400],
    eventRisk: 'negative',
  });

  expect(result.action).toBe('avoid');
  expect(result.signals.risk).toBe('high');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/domain/decision-engine/evaluateStock.test.ts`
Expected: FAIL because engine module does not exist

- [ ] **Step 3: Write minimal implementation**

```ts
export function evaluateStock(input) {
  const trend = input.closes.at(-1)! > input.closes[0] ? 'positive' : 'mixed';
  const volume = input.volumes.at(-1)! > input.volumes[0] ? 'supportive' : 'neutral';
  const spread = Math.max(...input.closes) - Math.min(...input.closes);
  const risk = spread / input.closes[0] > 0.15 || input.eventRisk === 'negative' ? 'high' : 'low';

  if (risk === 'high') return { ...base, action: 'avoid' };
  if (trend === 'positive' && volume === 'supportive') return { ...base, action: 'buy' };
  return { ...base, action: 'watch' };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/domain/decision-engine/evaluateStock.test.ts`
Expected: PASS

- [ ] **Step 5: Refactor for clarity**

Refactor into small helpers:
- `evaluateTrend`
- `evaluateVolume`
- `evaluateRisk`
- `buildReasonsAndRisks`

Run: `npm test -- tests/unit/domain/decision-engine/evaluateStock.test.ts`
Expected: PASS after refactor

- [ ] **Step 6: Commit**

```bash
git add src/domain/decision-engine tests/unit/domain/decision-engine
git commit -m "feat: add local stock decision engine"
```

---

### Task 4: Add the Local Explanation Template

**Files:**
- Create: `src/domain/explanation-template/renderExplanation.ts`
- Test: `tests/unit/domain/explanation-template/renderExplanation.test.ts`

- [ ] **Step 1: Write the failing explanation test**

```ts
import { renderExplanation } from '../../../../src/domain/explanation-template/renderExplanation';

test('renders bounded explanation from a structured result', () => {
  const output = renderExplanation({
    action: 'watch',
    confidence: 62,
    reasons: ['Trend is mixed'],
    risks: ['Volatility is elevated'],
    waitCondition: 'Wait for stronger volume confirmation',
  });

  expect(output.summary).toMatch(/watch/i);
  expect(output.reasonLines).toEqual(['Trend is mixed']);
  expect(output.riskLines).toEqual(['Volatility is elevated']);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/domain/explanation-template/renderExplanation.test.ts`
Expected: FAIL because template renderer does not exist

- [ ] **Step 3: Write minimal implementation**

```ts
export function renderExplanation(result) {
  return {
    summary: `Current action: ${result.action}. Confidence: ${result.confidence}/100.`,
    reasonLines: result.reasons,
    riskLines: result.risks,
    waitLine: result.waitCondition,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/unit/domain/explanation-template/renderExplanation.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/domain/explanation-template tests/unit/domain/explanation-template
git commit -m "feat: add local explanation template renderer"
```

---

### Task 5: Build the Analysis Flow Hook

**Files:**
- Create: `src/infra/data-provider/loadLocalSnapshot.ts`
- Create: `src/infra/data-provider/fixtures.ts`
- Create: `src/features/analysis/useAnalyzeStock.ts`
- Test: `tests/integration/analysis-flow.test.tsx`

- [ ] **Step 1: Extend the failing integration test**

```tsx
test('analyzes a stock and renders a local result card', async () => {
  render(<App />);

  await userEvent.type(screen.getByLabelText(/stock code/i), '600519');
  await userEvent.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByText(/current action/i)).toBeInTheDocument();
  expect(screen.getByText(/confidence/i)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/integration/analysis-flow.test.tsx`
Expected: FAIL because analyze flow is missing

- [ ] **Step 3: Write minimal implementation**

Implementation pieces:
- fixture-backed `loadLocalSnapshot`
- `useAnalyzeStock` hook that:
  - validates input
  - loads snapshot
  - runs `evaluateStock`
  - runs `renderExplanation`
  - returns normalized UI result

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/integration/analysis-flow.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/infra/data-provider src/features/analysis tests/integration/analysis-flow.test.tsx
git commit -m "feat: add local analysis flow"
```

---

### Task 6: Build the Main UI

**Files:**
- Create: `src/features/stock-input/StockInputForm.tsx`
- Create: `src/features/analysis/AnalysisResultCard.tsx`
- Modify: `src/app/App.tsx`
- Test: `tests/integration/analysis-flow.test.tsx`

- [ ] **Step 1: Write the failing UI test**

```tsx
test('shows reasons, risks, wait condition, and disclaimer in the result card', async () => {
  render(<App />);

  await userEvent.type(screen.getByLabelText(/stock code/i), '600519');
  await userEvent.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByText(/reasons/i)).toBeInTheDocument();
  expect(screen.getByText(/risks/i)).toBeInTheDocument();
  expect(screen.getByText(/wait condition/i)).toBeInTheDocument();
  expect(screen.getByText(/decision support only/i)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/integration/analysis-flow.test.tsx`
Expected: FAIL because result card is incomplete

- [ ] **Step 3: Write minimal implementation**

Implement:
- labeled stock input form
- analyze button
- result card sections
- loading and error states

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/integration/analysis-flow.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/App.tsx src/features/stock-input src/features/analysis tests/integration/analysis-flow.test.tsx
git commit -m "feat: add stock input and result card ui"
```

---

### Task 7: Add Local History Persistence

**Files:**
- Create: `src/infra/storage/localStore.ts`
- Create: `src/features/history/historyStore.ts`
- Create: `src/features/history/HistoryPanel.tsx`
- Test: `tests/integration/history-store.test.ts`

- [ ] **Step 1: Write the failing history test**

```ts
import { createHistoryStore } from '../../src/features/history/historyStore';

test('persists recent analyses and restores them on reload', () => {
  const store = createHistoryStore(fakeStorage);
  store.addEntry({ ticker: '600519', action: 'watch', createdAt: '2026-03-31T00:00:00Z' });

  const reloaded = createHistoryStore(fakeStorage);
  expect(reloaded.entries[0].ticker).toBe('600519');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/integration/history-store.test.ts`
Expected: FAIL because history store does not exist

- [ ] **Step 3: Write minimal implementation**

Implement:
- JSON-backed local store wrapper
- history store with `addEntry`, `listEntries`, `hydrate`
- capped history list to keep scope tight

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/integration/history-store.test.ts`
Expected: PASS

- [ ] **Step 5: Wire history into App and render panel**

Run: `npm test -- tests/integration/analysis-flow.test.tsx tests/integration/history-store.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/infra/storage src/features/history tests/integration/history-store.test.ts tests/integration/analysis-flow.test.tsx
git commit -m "feat: add local analysis history"
```

---

### Task 8: Add Settings and Enhancement Toggle

**Files:**
- Create: `src/features/settings/settingsStore.ts`
- Create: `src/features/settings/SettingsPanel.tsx`
- Test: `tests/integration/settings-store.test.ts`

- [ ] **Step 1: Write the failing settings test**

```ts
import { createSettingsStore } from '../../src/features/settings/settingsStore';

test('persists enhancement mode and disclaimer acceptance', () => {
  const store = createSettingsStore(fakeStorage);
  store.setEnhancementMode(true);
  store.acceptDisclaimer('v1');

  const reloaded = createSettingsStore(fakeStorage);
  expect(reloaded.enhancementMode).toBe(true);
  expect(reloaded.acceptedDisclaimerVersion).toBe('v1');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/integration/settings-store.test.ts`
Expected: FAIL because settings store does not exist

- [ ] **Step 3: Write minimal implementation**

Implement:
- settings store
- enhancement toggle
- disclaimer acceptance versioning

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/integration/settings-store.test.ts`
Expected: PASS

- [ ] **Step 5: Wire settings panel into app**

Run: `npm test -- tests/integration/settings-store.test.ts tests/integration/analysis-flow.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/features/settings tests/integration/settings-store.test.ts src/app/App.tsx
git commit -m "feat: add settings and enhancement toggle"
```

---

### Task 9: Add the Remote Explanation Enhancer

**Files:**
- Create: `src/infra/remote-explainer/enhanceExplanation.ts`
- Modify: `src/features/analysis/useAnalyzeStock.ts`
- Test: `tests/unit/infra/remote-explainer/enhanceExplanation.test.ts`
- Test: `tests/integration/analysis-flow.test.tsx`

- [ ] **Step 1: Write the failing enhancer tests**

```ts
import { enhanceExplanation } from '../../../../src/infra/remote-explainer/enhanceExplanation';

test('rejects remote output that changes the local action', async () => {
  await expect(
    enhanceExplanation({
      localResult: { action: 'watch', confidence: 62, reasons: ['Trend is mixed'], risks: ['Volatility is elevated'], waitCondition: 'Wait' },
      fetcher: async () => ({
        summary: 'Buy now',
        action: 'buy',
        confidence: 95,
        reasons: ['Changed remotely'],
        risks: [],
        waitCondition: 'None',
      }),
    })
  ).rejects.toThrow(/action/i);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/unit/infra/remote-explainer/enhanceExplanation.test.ts`
Expected: FAIL because enhancer module does not exist

- [ ] **Step 3: Write minimal implementation**

Implement:
- remote request wrapper
- schema validation
- consistency guard:
  - action must match local
  - confidence must match local
  - listed reasons/risks cannot contradict local result
- graceful fallback to local template when guard fails

- [ ] **Step 4: Run unit test to verify it passes**

Run: `npm test -- tests/unit/infra/remote-explainer/enhanceExplanation.test.ts`
Expected: PASS

- [ ] **Step 5: Add integration test for enhancement mode**

Run: `npm test -- tests/integration/analysis-flow.test.tsx`
Expected: PASS with both local-only and enhanced paths

- [ ] **Step 6: Commit**

```bash
git add src/infra/remote-explainer src/features/analysis tests/unit/infra/remote-explainer tests/integration/analysis-flow.test.tsx
git commit -m "feat: add guarded remote explanation enhancement"
```

---

### Task 10: Package the Desktop App

**Files:**
- Modify: `src-tauri/tauri.conf.json`
- Modify: `package.json`
- Create: `README.md`

- [ ] **Step 1: Write a failing packaging checklist**

Document expected packaging commands and outputs in `README.md` before changing config.

```md
- `npm run tauri build` should produce a macOS bundle on macOS
- `npm run tauri build` should produce a Windows installer on Windows
```

- [ ] **Step 2: Run the build command to identify current failure**

Run: `npm run tauri build`
Expected: FAIL or incomplete because package metadata and icons are missing

- [ ] **Step 3: Add minimal build configuration**

Implement:
- app name and bundle identifiers
- desktop window title and dimensions
- production scripts in `package.json`
- concise setup instructions in `README.md`

- [ ] **Step 4: Run build to verify packaging works**

Run: `npm run tauri build`
Expected: PASS with local platform bundle output

- [ ] **Step 5: Commit**

```bash
git add src-tauri/tauri.conf.json package.json README.md
git commit -m "chore: configure desktop packaging"
```

---

## Final Verification

- [ ] Run all tests

Run: `npm test`
Expected: all unit and integration tests PASS

- [ ] Run desktop dev app

Run: `npm run tauri dev`
Expected: desktop window opens and local analysis flow works

- [ ] Run production build

Run: `npm run tauri build`
Expected: platform bundle produced successfully

---

## Out of Scope for This Plan

- Broker integration
- Automatic market data sync daemon
- Push notifications
- Watchlists
- Charts
- Backtesting
- Portfolio management
- Full local LLM support

## Handoff Notes

- The design doc constrains language: this is decision support, not a promise of returns.
- The remote explanation layer is strictly subordinate to the local structured result.
- If packaging or data sourcing becomes a blocker, keep the app local-fixture-driven and finish the full analysis path first.
