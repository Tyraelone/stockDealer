export interface AnalysisResultCardProps {
  ticker: string;
  name?: string;
  action: string;
  confidence: number;
  sourceMode: 'local_template' | 'remote_enhanced';
  quote: {
    sourceName: string;
    quoteTime: string;
    usedFallback: boolean;
    freshness: 'active' | 'lunch_break' | 'market_closed';
  };
  reasons: string[];
  risks: string[];
  waitCondition: string;
  disclaimer: string;
  onAddToWatchlist?: () => void;
}

export function AnalysisResultCard({
  ticker,
  name,
  action,
  confidence,
  sourceMode,
  quote,
  reasons,
  risks,
  waitCondition,
  disclaimer,
  onAddToWatchlist,
}: AnalysisResultCardProps) {
  const displayReasons = reasons.map((line) => translateTemplateCopy(line));
  const displayRisks = risks.map((line) => translateTemplateCopy(line));
  const displayWaitCondition = translateTemplateCopy(waitCondition);
  const statusItems = buildStatusItems(quote);

  return (
    <section className="panel analysis-card" aria-label="分析结果">
      <div className="analysis-status-strip" aria-label="行情状态带">
        {statusItems.map((item) => (
          <div className={`analysis-status-chip analysis-status-chip-${item.tone}`} key={item.label}>
            <span className="analysis-status-label">{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        ))}
      </div>

      <div className="analysis-card-header">
        <div>
          <p className="panel-eyebrow">核心结论</p>
          <h2>分析结论</h2>
          <p className="analysis-security">
            {ticker}
            {name ? ` · ${name}` : ''}
          </p>
        </div>
        <div className={`action-chip action-chip-${action}`}>
          <span className="action-chip-label">当前建议</span>
          <strong>{formatAction(action)}</strong>
        </div>
      </div>

      <div className="analysis-toolbar">
        <button className="secondary-button" type="button" onClick={onAddToWatchlist}>
          加入自选
        </button>
      </div>

      <div className="analysis-metrics">
        <div className="metric-card">
          <span className="metric-label">当前建议</span>
          <strong>{formatAction(action)}</strong>
        </div>
        <div className="metric-card">
          <span className="metric-label">置信度</span>
          <strong>{confidence}/100</strong>
        </div>
        <div className="metric-card">
          <span className="metric-label">解释来源</span>
          <strong>{formatSourceMode(sourceMode)}</strong>
        </div>
      </div>

      <div className="quote-meta-grid">
        <p>行情来源：{formatQuoteSource(quote.sourceName)}</p>
        <p>行情时间：{formatQuoteTime(quote.quoteTime)}</p>
        {quote.usedFallback ? <p>已切换备用行情源</p> : <p>主行情源正常返回</p>}
        {quote.freshness !== 'active' ? <p>市场时段：{formatFreshness(quote.freshness)}</p> : null}
      </div>

      <section className="analysis-section">
        <h3>支持理由</h3>
        <ul className="analysis-list">
          {displayReasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </section>

      <section className="analysis-section">
        <h3>风险提示</h3>
        <ul className="analysis-list">
          {displayRisks.map((risk) => (
            <li key={risk}>{risk}</li>
          ))}
        </ul>
      </section>

      <section className="analysis-section">
        <h3>等待条件</h3>
        <p className="analysis-wait">{displayWaitCondition}</p>
      </section>

      <p className="analysis-disclaimer">{disclaimer}</p>
    </section>
  );
}

function formatSourceMode(sourceMode: AnalysisResultCardProps['sourceMode']) {
  return sourceMode === 'remote_enhanced' ? '远程增强' : '本地模板';
}

function formatFreshness(freshness: AnalysisResultCardProps['quote']['freshness']) {
  if (freshness === 'lunch_break') {
    return '午间休市';
  }

  if (freshness === 'market_closed') {
    return '收盘后';
  }

  return '盘中';
}

function formatAction(action: AnalysisResultCardProps['action']) {
  if (action === 'buy') {
    return '偏买入';
  }

  if (action === 'avoid') {
    return '暂不参与';
  }

  return '继续观察';
}

function formatQuoteSource(sourceName: string) {
  if (sourceName === 'eastmoney') {
    return '东方财富';
  }

  if (sourceName === 'tencent') {
    return '腾讯行情';
  }

  return sourceName;
}

function formatQuoteTime(value: string) {
  const match = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})/);

  if (match) {
    return `${match[1]} ${match[2]}`;
  }

  return value;
}

function buildStatusItems(quote: AnalysisResultCardProps['quote']) {
  return [
    {
      label: '行情来源',
      value: formatQuoteSource(quote.sourceName),
      tone: 'neutral',
    },
    {
      label: '市场时段',
      value: formatFreshness(quote.freshness),
      tone: quote.freshness === 'active' ? 'positive' : 'neutral',
    },
    {
      label: '数据通路',
      value: quote.usedFallback ? '备用源已接管' : '主源稳定',
      tone: quote.usedFallback ? 'warning' : 'positive',
    },
    {
      label: '行情时间',
      value: formatQuoteTime(quote.quoteTime),
      tone: 'neutral',
    },
  ] as const;
}

function translateTemplateCopy(value: string) {
  const translated = TEMPLATE_COPY_MAP.get(value);

  return translated ?? value;
}

const TEMPLATE_COPY_MAP = new Map<string, string>([
  ['Price trend is still pointing up.', '价格趋势仍然保持上行。'],
  ['Price trend is not strong enough yet.', '价格趋势还不够强。'],
  ['Price trend is still weak.', '价格趋势仍偏弱。'],
  ['Volume is confirming the move.', '成交量正在配合这轮走势。'],
  ['Volume is not confirming the move yet.', '成交量暂时还没有确认这轮走势。'],
  ['Volume is fading.', '成交量正在走弱。'],
  ['Event risk is currently supportive.', '事件面暂时偏正向。'],
  ['The setup is still too volatile to trust fully.', '当前波动仍然偏大，信号可信度有限。'],
  ['Price swings are still too large.', '价格波动仍然过大。'],
  ['Volatility is elevated.', '波动率仍然偏高。'],
  ['The move may stall without fresh confirmation.', '如果没有新的确认信号，这轮走势可能会停滞。'],
  ['Negative event risk can override the setup.', '负面事件风险可能直接破坏当前形态。'],
  ['The setup is still too fragile to trust.', '当前形态仍然偏脆弱。'],
  ['Momentum is not enough to offset the risk.', '动能不足以覆盖当前风险。'],
  ['The move lacks enough confirmation.', '这轮走势的确认信号仍不足。'],
  ['Wait for a pullback that keeps trend and volume intact.', '等待回踩后趋势和量能仍然保持完好。'],
  ['Wait for volatility to cool down and for risk to normalize.', '等待波动降温、风险恢复正常后再看。'],
  ['Wait for stronger volume confirmation.', '等待更明确的量能确认。'],
  ['Wait for a cleaner setup before acting.', '等待更干净的形态后再行动。'],
]);
