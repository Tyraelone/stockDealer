import type { HistoryEntry } from './historyStore';

export interface HistoryPanelProps {
  entries: HistoryEntry[];
}

export function HistoryPanel({ entries }: HistoryPanelProps) {
  return (
    <section aria-label="recent analyses">
      <h2>Recent analyses</h2>
      {entries.length === 0 ? (
        <p>No saved analyses yet.</p>
      ) : (
        <ul>
          {entries.map((entry) => (
            <li key={`${entry.ticker}-${entry.createdAt}`}>
              <span>{entry.ticker}</span>
              <span>{entry.action}</span>
              <time dateTime={entry.createdAt}>{entry.createdAt}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
