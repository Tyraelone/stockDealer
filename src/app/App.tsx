import { useEffect, useMemo, useState } from 'react';

import { AnalysisResultCard } from '../features/analysis/AnalysisResultCard';
import { useAnalyzeStock } from '../features/analysis/useAnalyzeStock';
import { HistoryPanel } from '../features/history/HistoryPanel';
import { createHistoryStore, type HistoryEntry } from '../features/history/historyStore';
import { resolveStorage } from '../infra/storage/localStore';
import { StockInputForm } from '../features/stock-input/StockInputForm';

export default function App() {
  const [ticker, setTicker] = useState('');
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const { analyzeStock, error, isLoading, result } = useAnalyzeStock();
  const historyStore = useMemo(
    () => createHistoryStore(resolveStorage(globalThis.localStorage)),
    [],
  );

  useEffect(() => {
    setHistoryEntries(historyStore.listEntries());
  }, [historyStore]);

  useEffect(() => {
    if (!result) {
      return;
    }

    historyStore.addEntry({
      ticker: result.ticker,
      action: result.analysis.action,
      createdAt: new Date().toISOString(),
    });
    setHistoryEntries(historyStore.listEntries());
  }, [historyStore, result]);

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
      <HistoryPanel entries={historyEntries} />
    </main>
  );
}
