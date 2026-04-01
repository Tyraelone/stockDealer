import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { test, expect, vi } from 'vitest';

import { useAnalyzeStock } from '../../../../src/features/analysis/useAnalyzeStock';
import type { RealtimeSnapshot } from '../../../../src/infra/quote-provider/types';

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });

  return { promise, resolve };
}

function Harness({
  loadSnapshot,
}: {
  loadSnapshot: (ticker: string) => Promise<RealtimeSnapshot>;
}) {
  const { analyzeStock, result, error } = useAnalyzeStock({ loadSnapshot });

  return (
    <main>
      <button type="button" onClick={() => void analyzeStock('SLOW')}>
        Analyze slow
      </button>
      <button type="button" onClick={() => void analyzeStock('FAST')}>
        Analyze fast
      </button>
      <button type="button" onClick={() => void analyzeStock('BROKEN')}>
        Analyze broken
      </button>
      <p data-testid="action">{result?.analysis.action ?? ''}</p>
      <p data-testid="summary">{result?.display.summary ?? ''}</p>
      <p data-testid="sourceName">{result?.quote.sourceName ?? ''}</p>
      <p data-testid="quoteTime">{result?.quote.quoteTime ?? ''}</p>
      <p data-testid="freshness">{result?.quote.freshness ?? ''}</p>
      <p data-testid="usedFallback">{result ? String(result.quote.usedFallback) : ''}</p>
      <p data-testid="error">{error ?? ''}</p>
    </main>
  );
}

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

test('successful realtime analysis exposes quote metadata on the result', async () => {
  const user = userEvent.setup();
  const loadSnapshot = vi.fn(async () =>
    createSnapshot({
      sourceName: 'tencent',
      usedFallback: true,
      freshness: 'lunch_break',
      quoteTime: '2026-04-01T11:29:00+08:00',
    }),
  );

  render(<Harness loadSnapshot={loadSnapshot} />);

  await user.click(screen.getByRole('button', { name: /analyze fast/i }));

  expect(await screen.findByTestId('action')).toHaveTextContent('buy');
  expect(screen.getByTestId('sourceName')).toHaveTextContent('tencent');
  expect(screen.getByTestId('quoteTime')).toHaveTextContent('2026-04-01T11:29:00+08:00');
  expect(screen.getByTestId('freshness')).toHaveTextContent('lunch_break');
  expect(screen.getByTestId('usedFallback')).toHaveTextContent('true');
  expect(screen.getByTestId('error')).toHaveTextContent('');
});

test('failed realtime requests clear the visible result and show an error', async () => {
  const user = userEvent.setup();
  const loadSnapshot = vi.fn(async (ticker: string) => {
    if (ticker === 'BROKEN') {
      throw new Error('Realtime quote unavailable from both providers.');
    }

    return createSnapshot();
  });

  render(<Harness loadSnapshot={loadSnapshot} />);

  await user.click(screen.getByRole('button', { name: /analyze fast/i }));
  expect(await screen.findByTestId('action')).toHaveTextContent('buy');

  await user.click(screen.getByRole('button', { name: /analyze broken/i }));

  expect(screen.getByTestId('action')).toHaveTextContent('');
  expect(screen.getByTestId('summary')).toHaveTextContent('');
  expect(screen.getByTestId('sourceName')).toHaveTextContent('');
  expect(screen.getByTestId('usedFallback')).toHaveTextContent('');
  expect(screen.getByTestId('error')).toHaveTextContent(/realtime quote unavailable/i);
});

test('keeps the newer analysis result when overlapping requests finish out of order', async () => {
  const user = userEvent.setup();
  const slow = createDeferred<RealtimeSnapshot>();
  const loadSnapshot = vi.fn((ticker: string) => {
    if (ticker === 'SLOW') {
      return slow.promise;
    }

    return Promise.resolve(
      createSnapshot({
        ticker: 'FAST',
        name: 'Fast Snapshot',
        quoteTime: '2026-04-01T10:16:00+08:00',
        sourceName: 'tencent',
        usedFallback: true,
      }),
    );
  });

  render(<Harness loadSnapshot={loadSnapshot} />);

  await user.click(screen.getByRole('button', { name: /analyze slow/i }));
  await user.click(screen.getByRole('button', { name: /analyze fast/i }));

  expect(await screen.findByTestId('action')).toHaveTextContent('buy');
  expect(screen.getByTestId('summary')).toHaveTextContent(/current action: buy/i);
  expect(screen.getByTestId('sourceName')).toHaveTextContent('tencent');
  expect(screen.getByTestId('usedFallback')).toHaveTextContent('true');

  slow.resolve(
    createSnapshot({
      ticker: 'SLOW',
      name: 'Slow Snapshot',
      sourceName: 'eastmoney',
      usedFallback: false,
    }),
  );

  await Promise.resolve();

  expect(screen.getByTestId('action')).toHaveTextContent('buy');
  expect(screen.getByTestId('summary')).toHaveTextContent(/current action: buy/i);
  expect(screen.getByTestId('sourceName')).toHaveTextContent('tencent');
  expect(screen.getByTestId('usedFallback')).toHaveTextContent('true');
  expect(screen.getByTestId('error')).toHaveTextContent('');
});
