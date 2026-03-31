import type {
  EventRiskSignal,
  StockDecisionInput,
  StockDecisionResult,
  TrendSignal,
  VolumeSignal,
  RiskSignal,
} from './types';

export function evaluateStock(input: StockDecisionInput): StockDecisionResult {
  const snapshot = buildSnapshot(input.closes, input.volumes);
  const trend = evaluateTrend(snapshot);
  const volume = evaluateVolume(snapshot);
  const risk = evaluateRisk(snapshot, input.eventRisk);

  const action = determineAction(trend, volume, risk);
  const confidence = determineConfidence(action, trend, volume, risk, input.eventRisk);
  const reasons = buildReasons(action, trend, volume, risk, input.eventRisk);
  const risks = buildRisks(risk, input.eventRisk);
  const waitCondition = buildWaitCondition(action, trend, volume, risk);

  return {
    action,
    confidence,
    signals: {
      trend,
      volume,
      risk,
      event: input.eventRisk,
    },
    reasons,
    risks,
    waitCondition,
  };
}

function evaluateTrend(snapshot: SanitizedSnapshot): TrendSignal {
  if (snapshot.invalidRowCount > 0 || snapshot.closes.length < 2) {
    return 'mixed';
  }

  const first = snapshot.closes[0];
  const last = snapshot.closes[snapshot.closes.length - 1];
  const change = (last - first) / first;

  if (change >= 0.05) {
    return 'positive';
  }

  if (change <= -0.05) {
    return 'negative';
  }

  return 'mixed';
}

function evaluateVolume(snapshot: SanitizedSnapshot): VolumeSignal {
  if (snapshot.invalidRowCount > 0 || snapshot.volumes.length < 2) {
    return 'neutral';
  }

  const first = snapshot.volumes[0];
  const last = snapshot.volumes[snapshot.volumes.length - 1];
  const change = (last - first) / first;

  if (change >= 0.1) {
    return 'supportive';
  }

  if (change <= -0.1) {
    return 'weak';
  }

  return 'neutral';
}

function evaluateRisk(snapshot: SanitizedSnapshot, eventRisk: EventRiskSignal): RiskSignal {
  if (eventRisk === 'negative') {
    return 'high';
  }

  if (snapshot.invalidRowCount > 0 || snapshot.closes.length < 2) {
    return 'elevated';
  }

  const max = Math.max(...snapshot.closes);
  const min = Math.min(...snapshot.closes);
  const spread = (max - min) / min;

  if (spread >= 0.2) {
    return 'high';
  }

  if (spread >= 0.12) {
    return 'elevated';
  }

  return 'low';
}

function determineAction(trend: TrendSignal, volume: VolumeSignal, risk: RiskSignal) {
  if (risk === 'high') {
    return 'avoid';
  }

  if (trend === 'positive' && volume === 'supportive' && risk === 'low') {
    return 'buy';
  }

  return 'watch';
}

function determineConfidence(
  action: StockDecisionResult['action'],
  trend: TrendSignal,
  volume: VolumeSignal,
  risk: RiskSignal,
  eventRisk: EventRiskSignal,
) {
  if (action === 'avoid') {
    return risk === 'high' ? 92 : 78;
  }

  if (action === 'buy') {
    return 84;
  }

  let confidence = 62;
  if (trend === 'positive') confidence += 6;
  if (volume === 'supportive') confidence += 4;
  if (risk === 'elevated') confidence -= 8;
  if (risk === 'high') confidence -= 20;
  if (eventRisk === 'positive') confidence += 2;
  if (eventRisk === 'negative') confidence -= 12;

  return clampConfidence(confidence);
}

function buildReasons(
  action: StockDecisionResult['action'],
  trend: TrendSignal,
  volume: VolumeSignal,
  risk: RiskSignal,
  eventRisk: EventRiskSignal,
) {
  const reasons: string[] = [];

  if (action === 'avoid') {
    if (risk === 'high') {
      reasons.push('Price swings are still too large.');
    } else if (risk === 'elevated') {
      reasons.push('Volatility is elevated.');
    } else {
      reasons.push('The setup is still too fragile to trust.');
    }

    if (eventRisk === 'negative') {
      reasons.push('Negative event risk can override the setup.');
    }

    if (trend === 'positive' || volume === 'supportive') {
      reasons.push('Momentum is not enough to offset the risk.');
    } else {
      reasons.push('The move lacks enough confirmation.');
    }

    return reasons.slice(0, 3);
  }

  if (trend === 'positive') {
    reasons.push('Price trend is still pointing up.');
  } else if (trend === 'mixed') {
    reasons.push('Price trend is not strong enough yet.');
  } else {
    reasons.push('Price trend is still weak.');
  }

  if (volume === 'supportive') {
    reasons.push('Volume is confirming the move.');
  } else if (volume === 'neutral') {
    reasons.push('Volume is not confirming the move yet.');
  } else {
    reasons.push('Volume is fading.');
  }

  if (eventRisk === 'positive') {
    reasons.push('Event risk is currently supportive.');
  }

  if (risk === 'elevated') {
    reasons.push('The setup is still too volatile to trust fully.');
  }

  return reasons.slice(0, 3);
}

function buildRisks(risk: RiskSignal, eventRisk: EventRiskSignal) {
  const risks: string[] = [];

  if (risk === 'high') {
    risks.push('Price swings are still too large.');
  } else if (risk === 'elevated') {
    risks.push('Volatility is elevated.');
  } else {
    risks.push('The move may stall without fresh confirmation.');
  }

  if (eventRisk === 'negative') {
    risks.push('Negative event risk can override the setup.');
  }

  return risks.slice(0, 2);
}

function buildWaitCondition(
  action: StockDecisionResult['action'],
  trend: TrendSignal,
  volume: VolumeSignal,
  risk: RiskSignal,
) {
  if (action === 'buy') {
    return 'Wait for a pullback that keeps trend and volume intact.';
  }

  if (risk === 'high') {
    return 'Wait for volatility to cool down and for risk to normalize.';
  }

  if (trend === 'mixed' || volume === 'neutral') {
    return 'Wait for stronger volume confirmation.';
  }

  return 'Wait for a cleaner setup before acting.';
}

function clampConfidence(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function buildSnapshot(closes: number[], volumes: number[]): SanitizedSnapshot {
  if (closes.length !== volumes.length) {
    return {
      closes: [],
      volumes: [],
      invalidRowCount: Math.max(closes.length, volumes.length) || 1,
    };
  }

  const length = closes.length;
  const usableCloses: number[] = [];
  const usableVolumes: number[] = [];
  let invalidRowCount = 0;

  for (let index = 0; index < length; index += 1) {
    const close = closes[index];
    const volume = volumes[index];

    if (isPositiveFiniteNumber(close) && isPositiveFiniteNumber(volume)) {
      usableCloses.push(close);
      usableVolumes.push(volume);
    } else {
      invalidRowCount += 1;
    }
  }

  return {
    closes: usableCloses,
    volumes: usableVolumes,
    invalidRowCount,
  };
}

function isPositiveFiniteNumber(value: number) {
  return Number.isFinite(value) && value > 0;
}

interface SanitizedSnapshot {
  closes: number[];
  volumes: number[];
  invalidRowCount: number;
}
