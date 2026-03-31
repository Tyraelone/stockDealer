import { render, screen } from '@testing-library/react';

import { HistoryPanel } from '../../../../src/features/history/HistoryPanel';

test('renders recent analysis entries', () => {
  render(
    <HistoryPanel
      entries={[
        {
          ticker: '600519',
          action: 'buy',
          createdAt: '2026-03-31T00:00:00Z',
        },
      ]}
    />,
  );

  expect(screen.getByRole('heading', { name: /recent analyses/i })).toBeInTheDocument();
  expect(screen.getByText(/600519/i)).toBeInTheDocument();
});
