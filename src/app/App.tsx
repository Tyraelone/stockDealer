import { useState } from 'react';

import { useAnalyzeStock } from '../features/analysis/useAnalyzeStock';

export default function App() {
  const [ticker, setTicker] = useState('');
  const { analyzeStock, error, result } = useAnalyzeStock();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await analyzeStock(ticker);
  }

  return (
    <main>
      <h1>StockDealer</h1>
      <p>Analyze one A-share stock with a local-first desktop assistant.</p>
      <form onSubmit={handleSubmit}>
        <label htmlFor="stock-code">Stock code</label>
        <input
          id="stock-code"
          value={ticker}
          onChange={(event) => setTicker(event.target.value)}
        />
        <button type="submit">Analyze</button>
      </form>
      {error ? <p role="alert">{error}</p> : null}
      {result ? (
        <section aria-label="analysis result">
          <p>{result.display.summary}</p>
          <ul>
            {result.display.reasonLines.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          <p>{result.display.waitLine}</p>
        </section>
      ) : null}
    </main>
  );
}
