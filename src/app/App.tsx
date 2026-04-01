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
import { WatchlistPanel } from '../features/watchlist/WatchlistPanel';
import { createWatchlistStore, type WatchlistEntry } from '../features/watchlist/watchlistStore';

const QUICK_TICKERS = ['600519', '000001', '601318', '300750'];

export default function App() {
  const [ticker, setTicker] = useState('');
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [watchlistEntries, setWatchlistEntries] = useState<WatchlistEntry[]>([]);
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
  const watchlistStore = useMemo(() => createWatchlistStore(storage), [storage]);

  useEffect(() => {
    setHistoryEntries(historyStore.listEntries());
  }, [historyStore]);

  useEffect(() => {
    setSettings(settingsStore.hydrate());
  }, [settingsStore]);

  useEffect(() => {
    setWatchlistEntries(watchlistStore.hydrate());
  }, [watchlistStore]);

  useEffect(() => {
    if (!result) {
      return;
    }

    historyStore.addEntry({
      ticker: result.ticker,
      name: result.name,
      action: result.analysis.action,
      createdAt: new Date().toISOString(),
    });
    setHistoryEntries(historyStore.listEntries());
  }, [historyStore, result]);

  useEffect(() => {
    if (!result) {
      return;
    }

    setWatchlistEntries(
      watchlistStore.syncAnalysis({
        ticker: result.ticker,
        name: result.name,
        lastAction: result.analysis.action,
        lastConfidence: result.analysis.confidence,
        lastFreshness: result.quote.freshness,
        lastSourceName: result.quote.sourceName,
        lastUsedFallback: result.quote.usedFallback,
        lastAnalyzedAt: new Date().toISOString(),
      }),
    );
  }, [result, watchlistStore]);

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

  async function handleQuickAnalyze(nextTicker: string) {
    setTicker(nextTicker);
    await analyzeStock(nextTicker);
  }

  function handleAddToWatchlist() {
    if (!result) {
      return;
    }

    setWatchlistEntries(
      watchlistStore.addEntry({
        ticker: result.ticker,
        name: result.name,
        lastAction: result.analysis.action,
        lastConfidence: result.analysis.confidence,
        lastFreshness: result.quote.freshness,
        lastSourceName: result.quote.sourceName,
        lastUsedFallback: result.quote.usedFallback,
        lastAnalyzedAt: new Date().toISOString(),
      }),
    );
  }

  function handleRemoveWatchlistEntry(nextTicker: string) {
    setWatchlistEntries(watchlistStore.removeEntry(nextTicker));
  }

  function handleToggleWatchlistPinned(nextTicker: string) {
    setWatchlistEntries(watchlistStore.togglePinned(nextTicker));
  }

  return (
    <main className="app-shell">
      <header className="hero-panel">
        <div>
          <p className="hero-kicker">StockDealer Pro</p>
          <h1>股票决策终端</h1>
          <p className="hero-subtitle">面向 A 股的本地优先决策工作台</p>
        </div>
        <div className="hero-badges" aria-label="工作台状态">
          <span className="status-badge">实时行情</span>
          <span className="status-badge">深色研究台</span>
          <span className="status-badge">本地决策引擎</span>
        </div>
      </header>

      <section className="workspace-grid" aria-label="分析工作台">
        <div className="workspace-column workspace-column-left">
          <section className="panel">
            <div className="panel-header">
              <div>
                <p className="panel-eyebrow">输入区</p>
                <h2>单票分析</h2>
              </div>
              <p className="panel-caption">适合连续复盘与盘后研究</p>
            </div>
            <StockInputForm
              ticker={ticker}
              isLoading={isLoading}
              quickTickers={QUICK_TICKERS}
              onTickerChange={setTicker}
              onQuickSelect={handleQuickAnalyze}
              onSubmit={handleSubmit}
            />
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <p className="panel-eyebrow">偏好设置</p>
                <h2>工作台设置</h2>
              </div>
            </div>
            <SettingsPanel
              enhancementMode={settings.enhancementMode}
              acceptedDisclaimerVersion={settings.acceptedDisclaimerVersion}
              currentDisclaimerVersion={CURRENT_DISCLAIMER_VERSION}
              onEnhancementModeChange={handleEnhancementModeChange}
              onAcceptDisclaimer={handleAcceptDisclaimer}
            />
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <p className="panel-eyebrow">盯盘区</p>
                <h2>自选列表</h2>
              </div>
            </div>
            <WatchlistPanel
              entries={watchlistEntries}
              onRemoveEntry={handleRemoveWatchlistEntry}
              onSelectEntry={handleQuickAnalyze}
              onTogglePinned={handleToggleWatchlistPinned}
            />
          </section>
        </div>

        <div className="workspace-column workspace-column-main">
          {error ? (
            <section className="panel panel-alert" role="alert">
              <p className="panel-eyebrow">状态提醒</p>
              <h2>分析请求未完成</h2>
              <p>{error}</p>
            </section>
          ) : null}

          {result ? (
            <AnalysisResultCard
              ticker={result.ticker}
              name={result.name}
              action={result.analysis.action}
              confidence={result.analysis.confidence}
              sourceMode={result.analysis.sourceMode}
              quote={result.quote}
              reasons={result.display.reasonLines}
              risks={result.display.riskLines}
              waitCondition={result.display.waitLine}
              disclaimer={result.analysis.disclaimer}
              onAddToWatchlist={handleAddToWatchlist}
            />
          ) : (
            <section className="panel panel-empty" aria-label="空状态">
              <p className="panel-eyebrow">等待分析</p>
              <h2>输入 6 位 A 股代码后开始分析</h2>
              <p>终端会给出建议方向、置信度、风险提示、等待条件，以及当前行情来源与时段状态。</p>
            </section>
          )}
        </div>

        <aside className="workspace-column workspace-column-right">
          <section className="panel">
            <div className="panel-header">
              <div>
                <p className="panel-eyebrow">追踪区</p>
                <h2>最近分析</h2>
              </div>
            </div>
            <HistoryPanel entries={historyEntries} onSelectEntry={handleQuickAnalyze} />
          </section>
        </aside>
      </section>
    </main>
  );
}
