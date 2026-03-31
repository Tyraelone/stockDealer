import { z } from 'zod';

import { EventRiskSignal } from '../../domain/decision-engine/types';
import { stockSchema } from '../../domain/schemas/stock';
import { localSnapshotFixtures, type LocalSnapshot } from './fixtures';

const localSnapshotSchema = stockSchema.extend({
  closes: z.array(z.number().finite().positive()).min(1),
  volumes: z.array(z.number().finite().positive()).min(1),
  eventRisk: z.custom<EventRiskSignal>((value) =>
    value === 'positive' || value === 'none' || value === 'negative',
  ),
}).strict().refine((snapshot) => snapshot.closes.length === snapshot.volumes.length, {
  message: 'Snapshot closes and volumes must have the same length.',
});

export async function loadLocalSnapshot(ticker: string): Promise<LocalSnapshot> {
  const fixture = localSnapshotFixtures[ticker.trim()];

  if (!fixture) {
    throw new Error(`No local snapshot fixture found for ${ticker}.`);
  }

  return localSnapshotSchema.parse(fixture);
}
