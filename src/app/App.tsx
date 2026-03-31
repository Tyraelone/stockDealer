import { useState } from 'react';

import { AnalysisResultCard } from '../features/analysis/AnalysisResultCard';
import { useAnalyzeStock } from '../features/analysis/useAnalyzeStock';
import { StockInputForm } from '../features/stock-input/StockInputForm';

export default function App() {
  const [ticker, setTicker] = useState('');
  const { analyzeStock, error, isLoading, result } = useAnalyzeStock();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await analyzeStock(ticker);
  }

  return (
    <main>
      <h1>StockDealer</h1>
      <p>Analyze one A-share stock with a local-first desktop assistant.</p>
      <StockInputForm
        ticker={ticker}
        isLoading={isLoading}
        onTickerChange={setTicker}
        onSubmit={handleSubmit}
      />
      {error ? <p role="alert">{error}</p> : null}
      {result ? (
        <AnalysisResultCard
          action={result.analysis.action}
          confidence={result.analysis.confidence}
          reasons={result.display.reasonLines}
          risks={result.display.riskLines}
          waitCondition={result.display.waitLine}
          disclaimer={result.analysis.disclaimer}
        />
      ) : null}
    </main>
  );
}
