import type { FormEventHandler } from 'react';

export interface StockInputFormProps {
  ticker: string;
  isLoading: boolean;
  onTickerChange: (value: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
}

export function StockInputForm({
  ticker,
  isLoading,
  onTickerChange,
  onSubmit,
}: StockInputFormProps) {
  return (
    <form onSubmit={onSubmit}>
      <label htmlFor="stock-code">Stock code</label>
      <input
        id="stock-code"
        value={ticker}
        onChange={(event) => onTickerChange(event.target.value)}
      />
      <button type="submit" disabled={isLoading}>
        {isLoading ? 'Analyzing...' : 'Analyze'}
      </button>
    </form>
  );
}
