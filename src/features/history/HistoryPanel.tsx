import type { HistoryEntry } from './historyStore';

export interface HistoryPanelProps {
  entries: HistoryEntry[];
  onSelectEntry?: (ticker: string) => void;
}

export function HistoryPanel({ entries, onSelectEntry }: HistoryPanelProps) {
  return (
    <section className="history-panel" aria-label="最近分析">
      {entries.length === 0 ? (
        <p className="history-empty">暂无分析记录。</p>
      ) : (
        <ul className="history-list">
          {entries.map((entry) => (
            <li className="history-item" key={`${entry.ticker}-${entry.createdAt}`}>
              <div className="history-summary">
                <div className="history-heading">
                  <span className="history-ticker">{entry.ticker}</span>
                  <span className={`history-action history-action-${entry.action}`}>
                    {formatAction(entry.action)}
                  </span>
                </div>
                {entry.name ? <p className="history-name">{entry.name}</p> : null}
              </div>
              <div className="history-meta">
                <time className="history-time" dateTime={entry.createdAt}>
                  {formatTimestamp(entry.createdAt)}
                </time>
                <button
                  className="history-replay-button"
                  type="button"
                  onClick={() => onSelectEntry?.(entry.ticker)}
                >
                  重新分析
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function formatAction(action: HistoryEntry['action']) {
  if (action === 'buy') {
    return '偏买入';
  }

  if (action === 'avoid') {
    return '暂回避';
  }

  return '继续观察';
}

function formatTimestamp(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${year}-${month}-${day} ${hours}:${minutes}`;
}
