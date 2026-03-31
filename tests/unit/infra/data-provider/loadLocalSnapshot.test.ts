import { afterEach, test, expect } from 'vitest';

import { loadLocalSnapshot } from '../../../../src/infra/data-provider/loadLocalSnapshot';
import { localSnapshotFixtures } from '../../../../src/infra/data-provider/fixtures';

afterEach(() => {
  delete localSnapshotFixtures.BAD;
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
