import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, vi } from 'vitest';

import App from '../../src/app/App';
import {
  CURRENT_DISCLAIMER_VERSION,
  SETTINGS_STORAGE_KEY,
} from '../../src/features/settings/settingsStore';
import type { RealtimeSnapshot } from '../../src/infra/quote-provider/types';
import { resolveStorage } from '../../src/infra/storage/localStore';

const remoteModule = await vi.importActual<typeof import('../../src/infra/remote-explainer/enhanceExplanation')>(
  '../../src/infra/remote-explainer/enhanceExplanation',
);

let loadSnapshotImpl: (ticker: string) => Promise<RealtimeSnapshot>;
let enhanceExplanationImpl: typeof remoteModule.enhanceExplanation = remoteModule.enhanceExplanation;

vi.mock('../../src/infra/quote-provider/loadRealtimeSnapshot', () => ({
  loadRealtimeSnapshot: (ticker: string) => loadSnapshotImpl(ticker),
}));
vi.mock('../../src/infra/remote-explainer/enhanceExplanation', () => ({
  enhanceExplanation: (options: Parameters<typeof remoteModule.enhanceExplanation>[0]) =>
    enhanceExplanationImpl(options),
}));

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });

  return { promise, resolve };
}

beforeEach(() => {
  loadSnapshotImpl = vi.fn(async (ticker: string) =>
    createSnapshot({
      ticker,
      name: ticker === '000001' ? 'Ping An Bank' : 'Kweichow Moutai',
      market: ticker === '000001' ? 'SZSE' : 'SSE',
    }),
  );
  enhanceExplanationImpl = remoteModule.enhanceExplanation;
  resolveStorage(globalThis.localStorage).clear();
});

function createSnapshot(overrides: Partial<RealtimeSnapshot> = {}): RealtimeSnapshot {
  return {
    ticker: '600519',
    name: 'Kweichow Moutai',
    market: 'SSE',
    closes: [10, 10.2, 10.4, 10.7, 11],
    volumes: [1000, 1050, 1150, 1300, 1500],
    eventRisk: 'none',
    quoteTime: '2026-04-01T10:15:00+08:00',
    sourceName: 'eastmoney',
    usedFallback: false,
    freshness: 'active',
    ...overrides,
  };
}

test('renders the stock analysis shell', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: /股票决策终端/i })).toBeInTheDocument();
  expect(screen.getByText(/面向 a 股的本地优先决策工作台/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '600519' })).toBeInTheDocument();
  expect(screen.getByLabelText(/自选列表/i)).toBeInTheDocument();
});

test('analyzes a stock and renders a local result card', async () => {
  const user = userEvent.setup();

  render(<App />);

  await user.type(screen.getByLabelText(/股票代码/i), '600519');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  expect(screen.getAllByText(/当前建议/i).length).toBeGreaterThan(0);
  expect(screen.getByText(/置信度/i)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /支持理由/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /风险提示/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /等待条件/i })).toBeInTheDocument();
  expect(screen.getByText(/解释来源/i)).toBeInTheDocument();
  expect(screen.getByText(/^本地模板$/i)).toBeInTheDocument();
  expect(screen.getByText(/600519 · Kweichow Moutai/i)).toBeInTheDocument();
  const statusStrip = screen.getByLabelText(/行情状态带/i);
  expect(within(statusStrip).getByText(/行情来源/i)).toBeInTheDocument();
  expect(within(statusStrip).getByText(/东方财富/i)).toBeInTheDocument();
  expect(within(statusStrip).getByText(/市场时段/i)).toBeInTheDocument();
  expect(within(statusStrip).getByText(/^盘中$/i)).toBeInTheDocument();
  expect(within(statusStrip).getByText(/数据通路/i)).toBeInTheDocument();
  expect(within(statusStrip).getByText(/主源稳定/i)).toBeInTheDocument();
  expect(within(statusStrip).getByText(/行情时间/i)).toBeInTheDocument();
  expect(within(statusStrip).getByText(/2026-04-01 10:15:00/i)).toBeInTheDocument();
  expect(screen.getByText(/行情来源：东方财富/i)).toBeInTheDocument();
  expect(screen.getByText(/行情时间：2026-04-01 10:15:00/i)).toBeInTheDocument();
  expect(screen.queryByText(/已切换备用行情源/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/市场时段：/i)).not.toBeInTheDocument();
  expect(screen.getByText(/仅供决策辅助，不构成投资建议/i)).toBeInTheDocument();
});

test('shows a validation error for a blank ticker before snapshot loading', async () => {
  const user = userEvent.setup();

  render(<App />);

  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/请输入股票代码/i);
});

test('persists enhancement mode and disclaimer acceptance through the settings panel', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<App />);

  const enhancementToggle = screen.getByRole('checkbox', { name: /启用增强解释/i });
  const acceptDisclaimerButton = screen.getByRole('button', {
    name: /确认当前风险提示/i,
  });
  const settingsPanel = screen.getByLabelText(/工作台设置/i);

  expect(enhancementToggle).not.toBeChecked();
  expect(within(settingsPanel).getByText(/风险提示确认状态/i)).toHaveTextContent('风险提示确认状态： 待确认');

  await user.click(enhancementToggle);
  await user.click(acceptDisclaimerButton);

  expect(enhancementToggle).toBeChecked();
  expect(within(settingsPanel).getByText(/风险提示确认状态/i)).toHaveTextContent('风险提示确认状态： 已确认 (v1)');

  unmount();
  render(<App />);

  expect(
    screen.getByRole('checkbox', { name: /启用增强解释/i }),
  ).toBeChecked();
  expect(within(screen.getByLabelText(/工作台设置/i)).getByText(/风险提示确认状态/i)).toHaveTextContent(
    '风险提示确认状态： 已确认 (v1)',
  );
});

test('shows disclaimer as pending when only an older version was accepted', () => {
  resolveStorage(globalThis.localStorage).setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({
      enhancementMode: true,
      acceptedDisclaimerVersion: 'v0',
    }),
  );

  render(<App />);

  expect(
    screen.getByRole('checkbox', { name: /启用增强解释/i }),
  ).toBeChecked();
  expect(within(screen.getByLabelText(/工作台设置/i)).getByText(/风险提示确认状态/i)).toHaveTextContent(
    '风险提示确认状态： 待确认',
  );
  expect(screen.queryByText(new RegExp(`accepted \\(${CURRENT_DISCLAIMER_VERSION}\\)`, 'i'))).not.toBeInTheDocument();
});

test('only uses remote explanation enhancement when enhancement mode is enabled', async () => {
  const user = userEvent.setup();
  const enhanceSpy = vi.fn(async ({ localAnalysis, localDisplay }) => ({
    sourceMode: 'remote_enhanced' as const,
    display: {
      ...localDisplay,
      reasonLines: ['Enhanced reason from remote explainer.'],
    },
    analysis: {
      ...localAnalysis,
      sourceMode: 'remote_enhanced' as const,
    },
  }));
  enhanceExplanationImpl = enhanceSpy;

  render(<App />);

  await user.type(screen.getByLabelText(/股票代码/i), '600519');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  expect(screen.getByText(/价格趋势/i)).toBeInTheDocument();
  expect(screen.queryByText(/enhanced reason from remote explainer/i)).not.toBeInTheDocument();
  expect(enhanceSpy).not.toHaveBeenCalled();

  await user.click(screen.getByRole('checkbox', { name: /启用增强解释/i }));
  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(await screen.findByText(/enhanced reason from remote explainer/i)).toBeInTheDocument();
  expect(screen.getByText(/解释来源/i)).toBeInTheDocument();
  expect(screen.getByText(/^远程增强$/i)).toBeInTheDocument();
  expect(enhanceSpy).toHaveBeenCalledTimes(1);
});

test('shows visible local fallback when enhancement mode is enabled but remote enhancement is rejected', async () => {
  const user = userEvent.setup();
  const enhanceSpy = vi.fn(async ({ localAnalysis, localDisplay }) => ({
    sourceMode: 'local_template' as const,
    display: localDisplay,
    analysis: localAnalysis,
  }));
  enhanceExplanationImpl = enhanceSpy;

  render(<App />);

  await user.click(screen.getByRole('checkbox', { name: /启用增强解释/i }));
  await user.type(screen.getByLabelText(/股票代码/i), '600519');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  expect(screen.getByText(/解释来源/i)).toBeInTheDocument();
  expect(screen.getByText(/^本地模板$/i)).toBeInTheDocument();
  expect(screen.queryByText(/^远程增强$/i)).not.toBeInTheDocument();
  expect(enhanceSpy).toHaveBeenCalledTimes(1);
});

test('keeps history tied to the completed analysis instead of the current input field', async () => {
  const user = userEvent.setup();

  render(<App />);
  const historyPanel = screen.getByLabelText(/最近分析/i);

  await user.type(screen.getByLabelText(/股票代码/i), '600519');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(await within(historyPanel).findByText('600519')).toBeInTheDocument();

  await user.clear(screen.getByLabelText(/股票代码/i));
  await user.type(screen.getByLabelText(/股票代码/i), '000001');

  const historyEntries = within(historyPanel).getAllByText(/600519/i);
  expect(historyEntries).toHaveLength(1);
  expect(within(historyPanel).queryByText('000001')).not.toBeInTheDocument();
});

test('supports quick analyze from preset tickers and replaying a history entry', async () => {
  const user = userEvent.setup();

  render(<App />);
  const historyPanel = screen.getByLabelText(/最近分析/i);

  await user.click(screen.getByRole('button', { name: '000001' }));

  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
  expect(within(historyPanel).getByText('Ping An Bank')).toBeInTheDocument();

  await user.click(within(historyPanel).getByRole('button', { name: /重新分析/i }));

  expect(await screen.findByDisplayValue('000001')).toBeInTheDocument();
});

test('adds the current result to watchlist and allows re-analyzing from it', async () => {
  const user = userEvent.setup();

  render(<App />);
  const watchlistPanel = screen.getByLabelText(/自选列表/i);

  await user.type(screen.getByLabelText(/股票代码/i), '600519');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /加入自选/i }));

  expect(within(watchlistPanel).getByText('600519')).toBeInTheDocument();
  expect(within(watchlistPanel).getByText('Kweichow Moutai')).toBeInTheDocument();
  expect(within(watchlistPanel).getByText(/偏买入/i)).toBeInTheDocument();

  await user.clear(screen.getByLabelText(/股票代码/i));
  await user.type(screen.getByLabelText(/股票代码/i), '000001');
  await user.click(
    within(watchlistPanel).getByRole('button', { name: /600519\s+Kweichow Moutai/i }),
  );

  expect(await screen.findByDisplayValue('600519')).toBeInTheDocument();
});

test('refreshes watchlist analysis metadata after re-analyzing a tracked ticker', async () => {
  const user = userEvent.setup();

  render(<App />);
  const watchlistPanel = screen.getByLabelText(/自选列表/i);
  loadSnapshotImpl = vi
    .fn()
    .mockResolvedValueOnce(
      createSnapshot({
        ticker: '600519',
        name: 'Kweichow Moutai',
        closes: [10, 10.2, 10.4, 10.7, 11],
        volumes: [1000, 1050, 1150, 1300, 1500],
      }),
    )
    .mockResolvedValueOnce(
      createSnapshot({
        ticker: '600519',
        name: 'Kweichow Moutai',
        closes: [10, 9.9, 9.8, 9.7, 9.6],
        volumes: [1200, 1100, 1050, 980, 900],
        eventRisk: 'negative',
      }),
    );

  await user.type(screen.getByLabelText(/股票代码/i), '600519');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));
  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /加入自选/i }));
  expect(within(watchlistPanel).getByText(/偏买入/i)).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  expect(within(watchlistPanel).getByText(/暂不参与/i)).toBeInTheDocument();
});

test('removes a watchlist entry', async () => {
  const user = userEvent.setup();

  render(<App />);
  const watchlistPanel = screen.getByLabelText(/自选列表/i);

  await user.type(screen.getByLabelText(/股票代码/i), '600519');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));
  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /加入自选/i }));

  expect(within(watchlistPanel).getByText('600519')).toBeInTheDocument();
  await user.click(within(watchlistPanel).getByRole('button', { name: /移除 600519/i }));
  expect(within(watchlistPanel).queryByText('600519')).not.toBeInTheDocument();
});

test('pins watchlist entries so starred tickers stay above newer entries', async () => {
  const user = userEvent.setup();

  render(<App />);
  const watchlistPanel = screen.getByLabelText(/自选列表/i);

  await user.type(screen.getByLabelText(/股票代码/i), '600519');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));
  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /加入自选/i }));
  await user.click(within(watchlistPanel).getByRole('button', { name: /置顶 600519/i }));

  await user.clear(screen.getByLabelText(/股票代码/i));
  await user.type(screen.getByLabelText(/股票代码/i), '000001');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));
  expect(await screen.findByDisplayValue('000001')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /加入自选/i }));

  const watchlistItems = within(watchlistPanel).getAllByRole('listitem');

  expect(watchlistItems[0]).toHaveTextContent('600519');
  expect(watchlistItems[1]).toHaveTextContent('000001');
  expect(within(watchlistPanel).getByText(/已置顶/i)).toBeInTheDocument();
});

test('shows a three-line watchlist summary with confidence and quote state', async () => {
  const user = userEvent.setup();

  loadSnapshotImpl = vi.fn(async () =>
    createSnapshot({
      ticker: '600519',
      name: 'Kweichow Moutai',
      sourceName: 'tencent',
      usedFallback: true,
      freshness: 'lunch_break',
    }),
  );

  render(<App />);
  const watchlistPanel = screen.getByLabelText(/自选列表/i);

  await user.type(screen.getByLabelText(/股票代码/i), '600519');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));
  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /加入自选/i }));

  const watchlistItem = within(watchlistPanel).getByRole('listitem');
  expect(within(watchlistItem).getByText(/偏买入/i)).toBeInTheDocument();
  expect(within(watchlistItem).getByText((_, element) => element?.textContent === '置信度 84%')).toBeInTheDocument();
  expect(within(watchlistItem).getByText(/午间休市/i)).toBeInTheDocument();
  expect(within(watchlistItem).getByText(/腾讯备用/i)).toBeInTheDocument();
  expect(within(watchlistItem).getByText(/最近分析/i)).toBeInTheDocument();
});

test('disables submit and hides stale results while a new analysis is loading', async () => {
  const user = userEvent.setup();
  const deferred = createDeferred<RealtimeSnapshot>();

  loadSnapshotImpl = vi.fn(async (ticker: string) => {
    if (ticker === '000001') {
      return deferred.promise;
    }

    return createSnapshot({
      ticker,
      name: 'Kweichow Moutai',
      market: 'SSE',
    });
  });

  render(<App />);

  await user.type(screen.getByLabelText(/股票代码/i), '600519');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  expect(screen.getAllByText(/当前建议/i).length).toBeGreaterThan(0);

  await user.clear(screen.getByLabelText(/股票代码/i));
  await user.type(screen.getByLabelText(/股票代码/i), '000001');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(screen.getByRole('button', { name: /分析中/i })).toBeDisabled();
  expect(screen.queryByRole('heading', { name: /分析结论/i })).not.toBeInTheDocument();

  deferred.resolve({
    ...createSnapshot({
      ticker: '000001',
      name: 'Ping An Bank',
      market: 'SZSE',
    }),
  });

  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  expect(screen.getAllByText(/当前建议/i).length).toBeGreaterThan(0);
  expect(screen.getByRole('button', { name: /开始分析/i })).toBeEnabled();
});

test('uses the realtime loader module and clears stale success cards on loader failure', async () => {
  const user = userEvent.setup();
  const loadSpy = vi.fn(async (ticker: string) => {
    if (ticker === '000001') {
      throw new Error('Realtime quote unavailable from both providers.');
    }

    return createSnapshot({
      ticker,
      sourceName: 'tencent',
      usedFallback: true,
      quoteTime: '2026-04-01T11:29:00+08:00',
      freshness: 'lunch_break',
    });
  });
  loadSnapshotImpl = loadSpy;

  render(<App />);

  await user.type(screen.getByLabelText(/股票代码/i), '600519');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  expect(loadSpy).toHaveBeenCalledWith('600519');

  await user.clear(screen.getByLabelText(/股票代码/i));
  await user.type(screen.getByLabelText(/股票代码/i), '000001');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/实时行情暂时不可用/i);
  expect(screen.queryByRole('heading', { name: /分析结论/i })).not.toBeInTheDocument();
});

test('renders fallback and freshness metadata when the realtime quote uses a fallback provider', async () => {
  const user = userEvent.setup();
  loadSnapshotImpl = vi.fn(async (ticker: string) =>
    createSnapshot({
      ticker,
      sourceName: 'tencent',
      usedFallback: true,
      quoteTime: '2026-04-01T11:29:00+08:00',
      freshness: 'lunch_break',
    }),
  );

  render(<App />);

  await user.type(screen.getByLabelText(/股票代码/i), '600519');
  await user.click(screen.getByRole('button', { name: /开始分析/i }));

  expect(await screen.findByRole('heading', { name: /分析结论/i })).toBeInTheDocument();
  const statusStrip = screen.getByLabelText(/行情状态带/i);
  expect(within(statusStrip).getByText(/腾讯行情/i)).toBeInTheDocument();
  expect(within(statusStrip).getByText(/午间休市/i)).toBeInTheDocument();
  expect(within(statusStrip).getByText(/备用源已接管/i)).toBeInTheDocument();
  expect(screen.getByText(/行情来源：腾讯行情/i)).toBeInTheDocument();
  expect(screen.getByText(/行情时间：2026-04-01 11:29:00/i)).toBeInTheDocument();
  expect(screen.getByText(/已切换备用行情源/i)).toBeInTheDocument();
  expect(screen.getByText(/市场时段：午间休市/i)).toBeInTheDocument();
});
