import type { FormEventHandler } from 'react';

export interface StockInputFormProps {
  ticker: string;
  isLoading: boolean;
  quickTickers?: string[];
  onTickerChange: (value: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onQuickSelect?: (ticker: string) => void;
}

export function StockInputForm({
  ticker,
  isLoading,
  quickTickers = [],
  onTickerChange,
  onSubmit,
  onQuickSelect,
}: StockInputFormProps) {
  return (
    <form className="stock-form" onSubmit={onSubmit}>
      <label className="field-label" htmlFor="stock-code">
        股票代码
      </label>
      <input
        className="stock-input"
        id="stock-code"
        inputMode="numeric"
        maxLength={6}
        placeholder="例如 600519"
        value={ticker}
        onChange={(event) => onTickerChange(event.target.value)}
      />
      <p className="field-hint">仅支持 6 位 A 股代码，优先适用于盘中或盘后单票判断。</p>
      {quickTickers.length > 0 ? (
        <div className="quick-ticker-group" aria-label="常用示例股票">
          <span className="quick-ticker-label">常用示例</span>
          <div className="quick-ticker-list">
            {quickTickers.map((item) => (
              <button
                key={item}
                className="quick-ticker-button"
                type="button"
                onClick={() => onQuickSelect?.(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <button className="primary-button" type="submit" disabled={isLoading}>
        {isLoading ? '分析中...' : '开始分析'}
      </button>
    </form>
  );
}
