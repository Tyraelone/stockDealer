import { afterEach, test, expect } from 'vitest';

import { loadLocalSnapshot } from '../../../../src/infra/data-provider/loadLocalSnapshot';
import { localSnapshotFixtures } from '../../../../src/infra/data-provider/fixtures';

afterEach(() => {
  delete localSnapshotFixtures.BAD;
  delete localSnapshotFixtures.MISMATCH;
});

test('rejects malformed provider snapshot data', async () => {
  localSnapshotFixtures.BAD = {
    ticker: 'BAD',
    name: 'Broken Snapshot',
    market: 'SSE',
    closes: [10, Number.NaN],
    volumes: [1000],
    eventRisk: 'none',
  };

  await expect(loadLocalSnapshot('BAD')).rejects.toThrow();
});

test('rejects provider snapshots with mismatched closes and volumes lengths', async () => {
  localSnapshotFixtures.MISMATCH = {
    ticker: 'MISMATCH',
    name: 'Mismatched Snapshot',
    market: 'SSE',
    closes: [10, 10.4, 10.8],
    volumes: [1000, 1100],
    eventRisk: 'none',
  };

  await expect(loadLocalSnapshot('MISMATCH')).rejects.toThrow();
});
