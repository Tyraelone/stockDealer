import { afterEach, describe, expect, test, vi } from 'vitest';

import { fetchFallbackQuote } from '../../../../src/infra/quote-provider/fetchFallbackQuote';

type MockResponse = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

function createJsonResponse(body: unknown, status = 200): MockResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('fetchFallbackQuote', () => {
  test('parses the current tencent payload shape', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            data: {
              date: '20260401',
              data: ['0930 1464.49 463 67805886.80', '0931 1460.00 1042 152401679.76'],
            },
            qt: {
              sh600519: [
                '1',
                '贵州茅台',
                '600519',
                '1459.44',
                '1450.00',
                '1464.49',
                '29125',
                '15304',
                '13821',
                '1459.44',
                '1',
                '1459.38',
                '2',
                '1459.37',
                '6',
                '1459.36',
                '4',
                '1459.29',
                '1',
                '1459.80',
                '3',
                '1459.82',
                '4',
                '1459.98',
                '1',
                '1459.99',
                '3',
                '1460.00',
                '2',
                '',
                '20260401161412',
              ],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).resolves.toEqual({
      provider: 'fallback',
      sourceName: 'tencent',
      ticker: '600519',
      name: '贵州茅台',
      market: 'SSE',
      providerSymbol: 'sh600519',
      quoteTime: '2026-04-01T16:14:12+08:00',
      bars: [
        {
          time: '2026-04-01T09:30:00+08:00',
          close: 1464.49,
          volume: 463,
        },
        {
          time: '2026-04-01T09:31:00+08:00',
          close: 1460,
          volume: 1042,
        },
      ],
    });
  });

  test('parses a valid fallback payload', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SSE',
            quoteTime: '2026-04-01T10:15:00+08:00',
            data: {
              date: '2026-04-01',
              data: ['0930 2070.00 2513', '0931 2075.00 3012'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).resolves.toEqual({
      provider: 'fallback',
      sourceName: 'tencent',
      ticker: '600519',
      name: 'Kweichow Moutai',
      market: 'SSE',
      providerSymbol: 'sh600519',
      quoteTime: '2026-04-01T10:15:00+08:00',
      bars: [
        {
          time: '2026-04-01T09:30:00+08:00',
          close: 2070,
          volume: 2513,
        },
        {
          time: '2026-04-01T09:31:00+08:00',
          close: 2075,
          volume: 3012,
        },
      ],
    });
  });

  test('allows quoteTime to be absent when bar timestamps are usable', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SSE',
            data: {
              date: '2026-04-01',
              data: ['0931 2075.00 3012'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).resolves.toMatchObject({
      provider: 'fallback',
      sourceName: 'tencent',
      ticker: '600519',
      providerSymbol: 'sh600519',
      bars: [
        {
          time: '2026-04-01T09:31:00+08:00',
          close: 2075,
          volume: 3012,
        },
      ],
    });
  });

  test('rejects malformed bars', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SSE',
            data: {
              date: '2026-04-01',
              data: ['0931 not-a-number 3012'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).rejects.toThrow(/bar|malformed|number/i);
  });

  test('rejects payloads whose ticker does not match the request', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SSE',
            ticker: '000001',
            data: {
              date: '2026-04-01',
              data: ['0931 2075.00 3012'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).rejects.toThrow(/ticker/i);
  });

  test('rejects contradictory provider metadata under the looked-up key', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SZSE',
            symbol: 'sz000001',
            ticker: '000001',
            data: {
              date: '2026-04-01',
              data: ['0931 2075.00 3012'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).rejects.toThrow(/ticker|market|exchange/i);
  });

  test('rejects malformed fallback timestamps with invalid seconds token', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SSE',
            data: {
              date: '2026-04-01',
              data: ['09:30:xx 2075.00 3012'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).rejects.toThrow(/timestamp|malformed/i);
  });

  test('rejects impossible fallback clock values', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SSE',
            data: {
              date: '2026-04-01',
              data: ['99:99 2075.00 3012', '25:61:61 2080.00 3020'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).rejects.toThrow(/timestamp|malformed/i);
  });

  test('rejects impossible fallback calendar dates in data.date', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SSE',
            data: {
              date: '2026-02-31',
              data: ['0931 2075.00 3012'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).rejects.toThrow(/timestamp|malformed/i);
  });

  test('rejects malformed quoteTime metadata', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SSE',
            qt: '2026-04-01T10:15:xx+08:00',
            data: {
              date: '2026-04-01',
              data: ['0931 2075.00 3012'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).rejects.toThrow(/quoteTime|timestamp|malformed/i);
  });

  test('rejects non-string quoteTime metadata', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SSE',
            qt: 1711953300000,
            data: {
              date: '2026-04-01',
              data: ['0931 2075.00 3012'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).rejects.toThrow(/quoteTime|metadata|malformed/i);
  });

  test('rejects impossible quoteTime calendar dates', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SSE',
            qt: '2026-02-31T10:15:00+08:00',
            data: {
              date: '2026-04-01',
              data: ['0931 2075.00 3012'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).rejects.toThrow(/quoteTime|timestamp|malformed/i);
  });

  test('rejects qt metadata with impossible timezone hour offset', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SSE',
            qt: '2026-04-01T10:15:00+25:00',
            data: {
              date: '2026-04-01',
              data: ['0931 2075.00 3012'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).rejects.toThrow(/quoteTime|timestamp|malformed/i);
  });

  test('rejects qt metadata with impossible timezone minute offset', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse({
        data: {
          sh600519: {
            name: 'Kweichow Moutai',
            market: 'SSE',
            qt: '2026-04-01T10:15:00+08:99',
            data: {
              date: '2026-04-01',
              data: ['0931 2075.00 3012'],
            },
          },
        },
      }),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).rejects.toThrow(/quoteTime|timestamp|malformed/i);
  });

  test('rejects non-200 responses', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      createJsonResponse(
        {
          data: {
            sh600519: {
              name: 'Kweichow Moutai',
              market: 'SSE',
              data: {
                date: '2026-04-01',
                data: ['0931 2075.00 3012'],
              },
            },
          },
        },
        502,
      ),
    );

    await expect(fetchFallbackQuote('600519', fetchImpl)).rejects.toThrow(/502|status/i);
  });

  test('rejects timeout failures from fetch', async () => {
    vi.useFakeTimers();

    const fetchImpl = vi.fn((_, init) =>
      new Promise<never>((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      }),
    );

    const promise = fetchFallbackQuote('600519', fetchImpl);
    const assertion = expect(promise).rejects.toThrow(/timeout/i);
    await vi.advanceTimersByTimeAsync(2001);

    await assertion;
  });
});
