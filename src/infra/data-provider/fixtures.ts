import type { EventRiskSignal } from '../../domain/decision-engine/types';
import type { Stock } from '../../domain/schemas/stock';

export interface LocalSnapshot extends Stock {
  closes: number[];
  volumes: number[];
  eventRisk: EventRiskSignal;
}

export const localSnapshotFixtures: Record<string, LocalSnapshot> = {
  '600519': {
    ticker: '600519',
    name: 'Kweichow Moutai',
    market: 'SSE',
    closes: [10, 10.4, 10.8, 11.1],
    volumes: [1000, 1100, 1300, 1500],
    eventRisk: 'none',
  },
};
