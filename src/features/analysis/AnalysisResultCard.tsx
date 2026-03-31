export interface AnalysisResultCardProps {
  action: string;
  confidence: number;
  reasons: string[];
  risks: string[];
  waitCondition: string;
  disclaimer: string;
}

export function AnalysisResultCard({
  action,
  confidence,
  reasons,
  risks,
  waitCondition,
  disclaimer,
}: AnalysisResultCardProps) {
  return (
    <section aria-label="analysis result">
      <h2>Analysis result</h2>
      <p>Current action: {action}</p>
      <p>Confidence: {confidence}/100</p>

      <section>
        <h3>Reasons</h3>
        <ul>
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </section>

      <section>
        <h3>Risks</h3>
        <ul>
          {risks.map((risk) => (
            <li key={risk}>{risk}</li>
          ))}
        </ul>
      </section>

      <section>
        <h3>Wait condition</h3>
        <p>{waitCondition}</p>
      </section>

      <p>{disclaimer}</p>
    </section>
  );
}
