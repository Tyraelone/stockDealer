import type { LocalAnalysisResult } from './useAnalyzeStock';

export interface AnalysisResultCardProps {
  result: LocalAnalysisResult;
}

export function AnalysisResultCard({ result }: AnalysisResultCardProps) {
  return (
    <section aria-label="analysis result">
      <h2>Analysis result</h2>
      <p>{result.display.summary}</p>

      <section>
        <h3>Reasons</h3>
        <ul>
          {result.display.reasonLines.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </section>

      <section>
        <h3>Risks</h3>
        <ul>
          {result.display.riskLines.map((risk) => (
            <li key={risk}>{risk}</li>
          ))}
        </ul>
      </section>

      <section>
        <h3>Wait condition</h3>
        <p>{result.display.waitLine}</p>
      </section>

      <p>{result.analysis.disclaimer}</p>
    </section>
  );
}
