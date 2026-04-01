import { useEffect, useMemo, useState } from 'react';

import { AnalysisResultCard } from '../features/analysis/AnalysisResultCard';
import { useAnalyzeStock } from '../features/analysis/useAnalyzeStock';
import { HistoryPanel } from '../features/history/HistoryPanel';
import { createHistoryStore, type HistoryEntry } from '../features/history/historyStore';
import {
  createSettingsStore,
  CURRENT_DISCLAIMER_VERSION,
  type SettingsState,
} from '../features/settings/settingsStore';
import { SettingsPanel } from '../features/settings/SettingsPanel';
import { resolveStorage } from '../infra/storage/localStore';
import { StockInputForm } from '../features/stock-input/StockInputForm';

export default function App() {
  const [ticker, setTicker] = useState('');
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [settings, setSettings] = useState<SettingsState>({
    enhancementMode: false,
    acceptedDisclaimerVersion: null,
  });
  const { analyzeStock, error, isLoading, result } = useAnalyzeStock({
    enhancementMode: settings.enhancementMode,
  });
  const storage = useMemo(() => resolveStorage(globalThis.localStorage), []);
  const historyStore = useMemo(
    () => createHistoryStore(storage),
    [storage],
  );
  const settingsStore = useMemo(() => createSettingsStore(storage), [storage]);

  useEffect(() => {
    setHistoryEntries(historyStore.listEntries());
  }, [historyStore]);

  useEffect(() => {
    setSettings(settingsStore.hydrate());
  }, [settingsStore]);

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

  function handleEnhancementModeChange(value: boolean) {
    setSettings(settingsStore.setEnhancementMode(value));
  }

  function handleAcceptDisclaimer() {
    setSettings(settingsStore.acceptDisclaimer(CURRENT_DISCLAIMER_VERSION));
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
          sourceMode={result.analysis.sourceMode}
          quote={result.quote}
          reasons={result.display.reasonLines}
          risks={result.display.riskLines}
          waitCondition={result.display.waitLine}
          disclaimer={result.analysis.disclaimer}
        />
      ) : null}
      <HistoryPanel entries={historyEntries} />
      <SettingsPanel
        enhancementMode={settings.enhancementMode}
        acceptedDisclaimerVersion={settings.acceptedDisclaimerVersion}
        currentDisclaimerVersion={CURRENT_DISCLAIMER_VERSION}
        onEnhancementModeChange={handleEnhancementModeChange}
        onAcceptDisclaimer={handleAcceptDisclaimer}
      />
    </main>
  );
}
