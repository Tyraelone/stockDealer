import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, vi } from 'vitest';

import App from '../../src/app/App';
import {
  CURRENT_DISCLAIMER_VERSION,
  SETTINGS_STORAGE_KEY,
} from '../../src/features/settings/settingsStore';
import type { RealtimeSnapshot } from '../../src/infra/quote-provider/types';
import { resolveStorage } from '../../src/infra/storage/localStore';

const remoteModule = await vi.importActual<typeof import('../../src/infra/remote-explainer/enhanceExplanation')>(
  '../../src/infra/remote-explainer/enhanceExplanation',
);

let loadSnapshotImpl: (ticker: string) => Promise<RealtimeSnapshot>;
let enhanceExplanationImpl: typeof remoteModule.enhanceExplanation = remoteModule.enhanceExplanation;

vi.mock('../../src/infra/quote-provider/loadRealtimeSnapshot', () => ({
  loadRealtimeSnapshot: (ticker: string) => loadSnapshotImpl(ticker),
}));
vi.mock('../../src/infra/remote-explainer/enhanceExplanation', () => ({
  enhanceExplanation: (options: Parameters<typeof remoteModule.enhanceExplanation>[0]) =>
    enhanceExplanationImpl(options),
}));

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });

  return { promise, resolve };
}

beforeEach(() => {
  loadSnapshotImpl = vi.fn(async (ticker: string) =>
    createSnapshot({
      ticker,
      name: ticker === '000001' ? 'Ping An Bank' : 'Kweichow Moutai',
      market: ticker === '000001' ? 'SZSE' : 'SSE',
    }),
  );
  enhanceExplanationImpl = remoteModule.enhanceExplanation;
  resolveStorage(globalThis.localStorage).clear();
});

function createSnapshot(overrides: Partial<RealtimeSnapshot> = {}): RealtimeSnapshot {
  return {
    ticker: '600519',
    name: 'Kweichow Moutai',
    market: 'SSE',
    closes: [10, 10.2, 10.4, 10.7, 11],
    volumes: [1000, 1050, 1150, 1300, 1500],
    eventRisk: 'none',
    quoteTime: '2026-04-01T10:15:00+08:00',
    sourceName: 'eastmoney',
    usedFallback: false,
    freshness: 'active',
    ...overrides,
  };
}

test('renders the stock analysis shell', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: /stockdealer/i })).toBeInTheDocument();
  expect(screen.getByText(/analyze one a-share stock/i)).toBeInTheDocument();
});

test('analyzes a stock and renders a local result card', async () => {
  const user = userEvent.setup();

  render(<App />);

  await user.type(screen.getByLabelText(/stock code/i), '600519');
  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByRole('heading', { name: /analysis result/i })).toBeInTheDocument();
  expect(screen.getByText(/current action:/i)).toBeInTheDocument();
  expect(screen.getByText(/confidence:/i)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /reasons/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /risks/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /wait condition/i })).toBeInTheDocument();
  expect(screen.getByText(/explanation source: local template/i)).toBeInTheDocument();
  expect(screen.getByText(/data source: eastmoney/i)).toBeInTheDocument();
  expect(screen.getByText(/quote time: 2026-04-01T10:15:00\+08:00/i)).toBeInTheDocument();
  expect(screen.queryByText(/fallback provider used/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/market session:/i)).not.toBeInTheDocument();
  expect(screen.getByText(/for decision support only/i)).toBeInTheDocument();
});

test('shows a validation error for a blank ticker before snapshot loading', async () => {
  const user = userEvent.setup();

  render(<App />);

  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/enter a stock code/i);
});

test('persists enhancement mode and disclaimer acceptance through the settings panel', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<App />);

  const enhancementToggle = screen.getByRole('checkbox', { name: /enable enhanced explanations/i });
  const acceptDisclaimerButton = screen.getByRole('button', {
    name: /accept current disclaimer/i,
  });

  expect(enhancementToggle).not.toBeChecked();
  expect(screen.getByText(/disclaimer status: pending/i)).toBeInTheDocument();

  await user.click(enhancementToggle);
  await user.click(acceptDisclaimerButton);

  expect(enhancementToggle).toBeChecked();
  expect(screen.getByText(/disclaimer status: accepted \(v1\)/i)).toBeInTheDocument();

  unmount();
  render(<App />);

  expect(
    screen.getByRole('checkbox', { name: /enable enhanced explanations/i }),
  ).toBeChecked();
  expect(screen.getByText(/disclaimer status: accepted \(v1\)/i)).toBeInTheDocument();
});

test('shows disclaimer as pending when only an older version was accepted', () => {
  resolveStorage(globalThis.localStorage).setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({
      enhancementMode: true,
      acceptedDisclaimerVersion: 'v0',
    }),
  );

  render(<App />);

  expect(
    screen.getByRole('checkbox', { name: /enable enhanced explanations/i }),
  ).toBeChecked();
  expect(screen.getByText(/disclaimer status: pending/i)).toBeInTheDocument();
  expect(screen.queryByText(new RegExp(`accepted \\(${CURRENT_DISCLAIMER_VERSION}\\)`, 'i'))).not.toBeInTheDocument();
});

test('only uses remote explanation enhancement when enhancement mode is enabled', async () => {
  const user = userEvent.setup();
  const enhanceSpy = vi.fn(async ({ localAnalysis, localDisplay }) => ({
    sourceMode: 'remote_enhanced' as const,
    display: {
      ...localDisplay,
      reasonLines: ['Enhanced reason from remote explainer.'],
    },
    analysis: {
      ...localAnalysis,
      sourceMode: 'remote_enhanced' as const,
    },
  }));
  enhanceExplanationImpl = enhanceSpy;

  render(<App />);

  await user.type(screen.getByLabelText(/stock code/i), '600519');
  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByRole('heading', { name: /analysis result/i })).toBeInTheDocument();
  expect(screen.getByText(/price trend/i)).toBeInTheDocument();
  expect(screen.queryByText(/enhanced reason from remote explainer/i)).not.toBeInTheDocument();
  expect(enhanceSpy).not.toHaveBeenCalled();

  await user.click(screen.getByRole('checkbox', { name: /enable enhanced explanations/i }));
  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByText(/enhanced reason from remote explainer/i)).toBeInTheDocument();
  expect(screen.getByText(/explanation source: remote enhanced/i)).toBeInTheDocument();
  expect(enhanceSpy).toHaveBeenCalledTimes(1);
});

test('shows visible local fallback when enhancement mode is enabled but remote enhancement is rejected', async () => {
  const user = userEvent.setup();
  const enhanceSpy = vi.fn(async ({ localAnalysis, localDisplay }) => ({
    sourceMode: 'local_template' as const,
    display: localDisplay,
    analysis: localAnalysis,
  }));
  enhanceExplanationImpl = enhanceSpy;

  render(<App />);

  await user.click(screen.getByRole('checkbox', { name: /enable enhanced explanations/i }));
  await user.type(screen.getByLabelText(/stock code/i), '600519');
  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByRole('heading', { name: /analysis result/i })).toBeInTheDocument();
  expect(screen.getByText(/explanation source: local template/i)).toBeInTheDocument();
  expect(screen.queryByText(/explanation source: remote enhanced/i)).not.toBeInTheDocument();
  expect(enhanceSpy).toHaveBeenCalledTimes(1);
});

test('keeps history tied to the completed analysis instead of the current input field', async () => {
  const user = userEvent.setup();

  render(<App />);

  await user.type(screen.getByLabelText(/stock code/i), '600519');
  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByText('600519')).toBeInTheDocument();

  await user.clear(screen.getByLabelText(/stock code/i));
  await user.type(screen.getByLabelText(/stock code/i), '000001');

  const historyEntries = screen.getAllByText(/600519/i);
  expect(historyEntries).toHaveLength(1);
  expect(screen.queryByText('000001')).not.toBeInTheDocument();
});

test('disables submit and hides stale results while a new analysis is loading', async () => {
  const user = userEvent.setup();
  const deferred = createDeferred<RealtimeSnapshot>();

  loadSnapshotImpl = vi.fn(async (ticker: string) => {
    if (ticker === '000001') {
      return deferred.promise;
    }

    return createSnapshot({
      ticker,
      name: 'Kweichow Moutai',
      market: 'SSE',
    });
  });

  render(<App />);

  await user.type(screen.getByLabelText(/stock code/i), '600519');
  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByRole('heading', { name: /analysis result/i })).toBeInTheDocument();
  expect(screen.getByText(/current action:/i)).toBeInTheDocument();

  await user.clear(screen.getByLabelText(/stock code/i));
  await user.type(screen.getByLabelText(/stock code/i), '000001');
  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(screen.getByRole('button', { name: /analyzing/i })).toBeDisabled();
  expect(screen.queryByRole('heading', { name: /analysis result/i })).not.toBeInTheDocument();

  deferred.resolve({
    ...createSnapshot({
      ticker: '000001',
      name: 'Ping An Bank',
      market: 'SZSE',
    }),
  });

  expect(await screen.findByRole('heading', { name: /analysis result/i })).toBeInTheDocument();
  expect(screen.getByText(/current action:/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /analyze/i })).toBeEnabled();
});

test('uses the realtime loader module and clears stale success cards on loader failure', async () => {
  const user = userEvent.setup();
  const loadSpy = vi.fn(async (ticker: string) => {
    if (ticker === '000001') {
      throw new Error('Realtime quote unavailable from both providers.');
    }

    return createSnapshot({
      ticker,
      sourceName: 'tencent',
      usedFallback: true,
      quoteTime: '2026-04-01T11:29:00+08:00',
      freshness: 'lunch_break',
    });
  });
  loadSnapshotImpl = loadSpy;

  render(<App />);

  await user.type(screen.getByLabelText(/stock code/i), '600519');
  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByRole('heading', { name: /analysis result/i })).toBeInTheDocument();
  expect(loadSpy).toHaveBeenCalledWith('600519');

  await user.clear(screen.getByLabelText(/stock code/i));
  await user.type(screen.getByLabelText(/stock code/i), '000001');
  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/realtime quote unavailable/i);
  expect(screen.queryByRole('heading', { name: /analysis result/i })).not.toBeInTheDocument();
});

test('renders fallback and freshness metadata when the realtime quote uses a fallback provider', async () => {
  const user = userEvent.setup();
  loadSnapshotImpl = vi.fn(async (ticker: string) =>
    createSnapshot({
      ticker,
      sourceName: 'tencent',
      usedFallback: true,
      quoteTime: '2026-04-01T11:29:00+08:00',
      freshness: 'lunch_break',
    }),
  );

  render(<App />);

  await user.type(screen.getByLabelText(/stock code/i), '600519');
  await user.click(screen.getByRole('button', { name: /analyze/i }));

  expect(await screen.findByRole('heading', { name: /analysis result/i })).toBeInTheDocument();
  expect(screen.getByText(/data source: tencent/i)).toBeInTheDocument();
  expect(screen.getByText(/quote time: 2026-04-01T11:29:00\+08:00/i)).toBeInTheDocument();
  expect(screen.getByText(/fallback provider used/i)).toBeInTheDocument();
  expect(screen.getByText(/market session: lunch break/i)).toBeInTheDocument();
});
