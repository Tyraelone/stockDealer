import type { WatchlistEntry } from './watchlistStore';

export interface WatchlistPanelProps {
  entries: WatchlistEntry[];
  onSelectEntry?: (ticker: string) => void;
  onRemoveEntry?: (ticker: string) => void;
  onTogglePinned?: (ticker: string) => void;
}

export function WatchlistPanel({
  entries,
  onSelectEntry,
  onRemoveEntry,
  onTogglePinned,
}: WatchlistPanelProps) {
  return (
    <section className="watchlist-panel" aria-label="自选列表">
      {entries.length === 0 ? (
        <p className="watchlist-empty">还没有加入自选，先分析一只票再收藏。</p>
      ) : (
        <ul className="watchlist-list">
          {entries.map((entry) => (
            <li className={`watchlist-item${entry.pinned ? ' watchlist-item-pinned' : ''}`} key={entry.ticker}>
              <button
                className="watchlist-select-button"
                type="button"
                onClick={() => onSelectEntry?.(entry.ticker)}
              >
                <span className="watchlist-line watchlist-line-primary">
                  <span className="watchlist-ticker">{entry.ticker}</span>
                  {entry.name ? <span className="watchlist-name">{entry.name}</span> : null}
                  <span className={`watchlist-action-pill watchlist-action-pill-${entry.lastAction ?? 'empty'}`}>
                    {entry.lastAction ? formatAction(entry.lastAction) : '暂无结论'}
                  </span>
                </span>
                <span className="watchlist-line watchlist-line-secondary">
                  {typeof entry.lastConfidence === 'number' ? (
                    <span className="watchlist-detail-chip">置信度 {entry.lastConfidence}%</span>
                  ) : null}
                  {entry.lastFreshness ? (
                    <span className="watchlist-detail-chip">{formatFreshness(entry.lastFreshness)}</span>
                  ) : null}
                  {entry.lastSourceName ? (
                    <span className="watchlist-detail-chip">
                      {formatSource(entry.lastSourceName, entry.lastUsedFallback)}
                    </span>
                  ) : null}
                </span>
                <span className="watchlist-line watchlist-line-tertiary">
                  {entry.pinned ? <span className="watchlist-pinned-flag">已置顶</span> : null}
                  <span className="watchlist-time-label">
                    最近分析
                    {entry.lastAnalyzedAt ? ` · ${formatTimestamp(entry.lastAnalyzedAt)}` : ' · 暂无记录'}
                  </span>
                </span>
              </button>
              <div className="watchlist-actions">
                <button
                  aria-label={`${entry.pinned ? '取消置顶' : '置顶'} ${entry.ticker}`}
                  className={`watchlist-pin-button${entry.pinned ? ' watchlist-pin-button-active' : ''}`}
                  type="button"
                  onClick={() => onTogglePinned?.(entry.ticker)}
                >
                  {entry.pinned ? '取消置顶' : '置顶'}
                </button>
                <button
                  aria-label={`移除 ${entry.ticker}`}
                  className="watchlist-remove-button"
                  type="button"
                  onClick={() => onRemoveEntry?.(entry.ticker)}
                >
                  移除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function formatAction(action: NonNullable<WatchlistEntry['lastAction']>) {
  if (action === 'buy') {
    return '偏买入';
  }

  if (action === 'avoid') {
    return '暂不参与';
  }

  return '继续观察';
}

function formatFreshness(freshness: NonNullable<WatchlistEntry['lastFreshness']>) {
  if (freshness === 'lunch_break') {
    return '午间休市';
  }

  if (freshness === 'market_closed') {
    return '收盘后';
  }

  return '盘中';
}

function formatSource(sourceName: string, usedFallback?: boolean) {
  const baseLabel = sourceName === 'eastmoney' ? '东方财富' : sourceName === 'tencent' ? '腾讯' : sourceName;
  return usedFallback ? `${baseLabel}备用` : baseLabel;
}

function formatTimestamp(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${month}-${day} ${hours}:${minutes}`;
}
