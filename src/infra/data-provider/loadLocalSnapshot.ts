import { stockSchema } from '../../domain/schemas/stock';
import { localSnapshotFixtures, type LocalSnapshot } from './fixtures';

export async function loadLocalSnapshot(ticker: string): Promise<LocalSnapshot> {
  const fixture = localSnapshotFixtures[ticker.trim()];

  if (!fixture) {
    throw new Error(`No local snapshot fixture found for ${ticker}.`);
  }

  stockSchema.parse({
    ticker: fixture.ticker,
    name: fixture.name,
    market: fixture.market,
  });
  return fixture;
}
