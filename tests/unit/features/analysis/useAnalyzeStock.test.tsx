import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { test, expect, vi } from 'vitest';

import { useAnalyzeStock } from '../../../../src/features/analysis/useAnalyzeStock';
import type { LocalSnapshot } from '../../../../src/infra/data-provider/fixtures';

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
  loadSnapshot: (ticker: string) => Promise<LocalSnapshot>;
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
      <p data-testid="action">{result?.analysis.action ?? ''}</p>
      <p data-testid="summary">{result?.display.summary ?? ''}</p>
      <p data-testid="error">{error ?? ''}</p>
    </main>
  );
}

test('keeps the newer analysis result when overlapping requests finish out of order', async () => {
  const user = userEvent.setup();
  const slow = createDeferred<LocalSnapshot>();
  const loadSnapshot = vi.fn((ticker: string) => {
    if (ticker === 'SLOW') {
      return slow.promise;
    }

    return Promise.resolve({
      ticker: 'FAST',
      name: 'Fast Snapshot',
      market: 'SSE',
      closes: [10, 10.4, 10.8, 11.1],
      volumes: [1000, 1100, 1300, 1500],
      eventRisk: 'none',
    } satisfies LocalSnapshot);
  });

  render(<Harness loadSnapshot={loadSnapshot} />);

  await user.click(screen.getByRole('button', { name: /analyze slow/i }));
  await user.click(screen.getByRole('button', { name: /analyze fast/i }));

  expect(await screen.findByTestId('action')).toHaveTextContent('buy');
  expect(screen.getByTestId('summary')).toHaveTextContent(/current action: buy/i);

  slow.resolve({
    ticker: 'SLOW',
    name: 'Slow Snapshot',
    market: 'SSE',
    closes: [10],
    volumes: [1000],
    eventRisk: 'none',
  });

  await Promise.resolve();

  expect(screen.getByTestId('action')).toHaveTextContent('buy');
  expect(screen.getByTestId('summary')).toHaveTextContent(/current action: buy/i);
  expect(screen.getByTestId('error')).toHaveTextContent('');
});
