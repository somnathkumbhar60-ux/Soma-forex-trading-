import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  BarChart3,
  Briefcase,
  CandlestickChart,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import type {
  AlgoMode,
  AlgoSignal,
  AppTab,
  Candle,
  ChartMode,
  Timeframe,
  ToastMessage,
  WalletState,
} from './types/trading';
import {
  BACKDATE_PRESETS,
  DEFAULT_PRICE,
  buildActiveSignal,
  fetchBTCKlines,
  fetchBTCTickerPrice,
  fmtPrice,
  fmtUSD,
  scanSignals,
  summarizeBacktest,
} from './utils/emaEngine';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {ChartWorkspace} from './components/ChartWorkspace';
import {AlgoView} from './components/AlgoView';
import {OrderView, type OrderDraft} from './components/OrderView';
import {PositionsView} from './components/PositionsView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {ApkExportModal} from './components/ApkExportModal';

const WALLET_KEY = 'soma_5ema_wallet_v1';

const DEFAULT_WALLET: WalletState = {
  balance: 100000,
  positions: [],
  pending: [],
  history: [],
};

function loadWallet(): WalletState {
  try {
    const raw = localStorage.getItem(WALLET_KEY);
    if (!raw) return DEFAULT_WALLET;
    const parsed = JSON.parse(raw) as Partial<WalletState>;
    return {
      balance: typeof parsed.balance === 'number' ? parsed.balance : 100000,
      positions: Array.isArray(parsed.positions) ? parsed.positions : [],
      pending: Array.isArray(parsed.pending) ? parsed.pending : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return DEFAULT_WALLET;
  }
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<AppTab>('chart');
  const [timeframe, setTimeframe] = useState<Timeframe>('5');
  const [chartMode, setChartMode] = useState<ChartMode>('live_canvas');
  const [algoMode, setAlgoMode] = useState<AlgoMode>('live');
  const [activePreset, setActivePreset] = useState<string>('24h');
  const [rangeLabel, setRangeLabel] = useState<string>('Live 120 bars');

  const [candles, setCandles] = useState<Candle[]>([]);
  const [signals, setSignals] = useState<AlgoSignal[]>([]);
  const [dataSource, setDataSource] = useState<'live' | 'simulated'>('live');
  const [livePrice, setLivePrice] = useState<number>(DEFAULT_PRICE);
  const [prevPrice, setPrevPrice] = useState<number>(DEFAULT_PRICE);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [replayIdx, setReplayIdx] = useState<number>(119);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [replaySpeed, setReplaySpeed] = useState<number>(2);

  const [wallet, setWallet] = useState<WalletState>(loadWallet);
  const [prefillSignal, setPrefillSignal] = useState<AlgoSignal | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [apkModalOpen, setApkModalOpen] = useState<boolean>(false);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, kind: ToastMessage['kind'] = 'info') => {
    setToast({id: Date.now(), text, kind});
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Persist wallet
  useEffect(() => {
    try {
      localStorage.setItem(WALLET_KEY, JSON.stringify(wallet));
    } catch {
      // Storage full or unavailable
    }
  }, [wallet]);

  // Load candles for current timeframe / backdate preset
  const loadMarketData = useCallback(
    async (tf: Timeframe, mode: AlgoMode, presetId: string) => {
      setIsLoading(true);
      setIsPlaying(false);

      let startMs: number | undefined;
      let endMs: number | undefined;
      let label = `Live 120 bars (${tf === 'D' ? '1D' : tf === '60' ? '1H' : tf === '240' ? '4H' : `${tf}m`})`;
      let limit = 120;

      if (mode === 'backdate') {
        const preset =
          BACKDATE_PRESETS.find((p) => p.id === presetId) ?? BACKDATE_PRESETS[0];
        endMs = Date.now();
        startMs = endMs - preset.hours * 3600 * 1000;
        limit = 180;
        label = preset.label;
      }

      const result = await fetchBTCKlines(tf, limit, startMs, endMs, livePrice);
      const scanned = scanSignals(result.candles);

      setCandles(scanned.candles);
      setSignals(scanned.signals);
      setDataSource(result.source);
      setRangeLabel(label);

      const lastIdx = Math.max(0, scanned.candles.length - 1);
      setReplayIdx(lastIdx);

      if (scanned.candles.length > 0 && mode === 'live') {
        const latestClose = scanned.candles[lastIdx].close;
        setLivePrice((prev) => {
          setPrevPrice(prev);
          return latestClose;
        });
      }

      setIsLoading(false);
    },
    [livePrice]
  );

  // Initial load on mount + timeframe change
  useEffect(() => {
    void loadMarketData(timeframe, algoMode, activePreset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeframe, algoMode, activePreset]);

  // Live price ticker polling (every 5s when online)
  useEffect(() => {
    if (!isOnline) return;
    const poll = async () => {
      const price = await fetchBTCTickerPrice();
      if (price && price > 0) {
        setLivePrice((prev) => {
          setPrevPrice(prev);
          return price;
        });
      }
    };
    const interval = window.setInterval(() => {
      void poll();
    }, 5000);
    return () => window.clearInterval(interval);
  }, [isOnline]);

  // Auto-evaluate pending orders and SL/TP hits whenever livePrice updates
  useEffect(() => {
    setWallet((current) => {
      let changed = false;
      let nextBalance = current.balance;
      const nextPositions = [...current.positions];
      const nextHistory = [...current.history];
      const remainingPending = [];

      // Trigger pending orders
      for (const ord of current.pending) {
        const triggered =
          ord.side === 'LONG' ? livePrice <= ord.price : livePrice >= ord.price;
        if (triggered) {
          changed = true;
          nextPositions.unshift({
            id: ord.id,
            side: ord.side,
            entry: ord.price,
            margin: ord.margin,
            lev: ord.lev,
            qty: ord.qty,
            sl: ord.sl,
            tp: ord.tp,
            openedAt: Date.now(),
          });
        } else {
          remainingPending.push(ord);
        }
      }

      // Check SL/TP on open positions
      const survivingPositions = [];
      for (const pos of nextPositions) {
        let hitReason: string | null = null;
        if (pos.sl !== null) {
          if (pos.side === 'LONG' && livePrice <= pos.sl) hitReason = 'Stop Loss';
          if (pos.side === 'SHORT' && livePrice >= pos.sl) hitReason = 'Stop Loss';
        }
        if (!hitReason && pos.tp !== null) {
          if (pos.side === 'LONG' && livePrice >= pos.tp) hitReason = 'Take Profit';
          if (pos.side === 'SHORT' && livePrice <= pos.tp) hitReason = 'Take Profit';
        }

        if (hitReason) {
          changed = true;
          const pnl =
            pos.side === 'LONG'
              ? (livePrice - pos.entry) * pos.qty
              : (pos.entry - livePrice) * pos.qty;
          nextBalance += Math.max(0, pos.margin + pnl);
          nextHistory.unshift({
            id: Date.now() + pos.id,
            time: new Date().toLocaleTimeString(),
            side: pos.side,
            entry: pos.entry,
            exit: livePrice,
            lev: pos.lev,
            qty: pos.qty,
            pnl,
            reason: hitReason,
          });
        } else {
          survivingPositions.push(pos);
        }
      }

      if (!changed) return current;
      return {
        balance: nextBalance,
        positions: survivingPositions,
        pending: remainingPending,
        history: nextHistory.slice(0, 50),
      };
    });
  }, [livePrice]);

  // Replay playback timer
  useEffect(() => {
    if (!isPlaying || chartMode !== 'replay') return;
    const ms = Math.max(120, Math.round(900 / replaySpeed));
    const timer = window.setInterval(() => {
      setReplayIdx((prev) => {
        if (prev >= candles.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, ms);
    return () => window.clearInterval(timer);
  }, [isPlaying, chartMode, replaySpeed, candles.length]);

  const activeSignal = useMemo(() => {
    const idx =
      chartMode === 'replay' ? replayIdx : Math.max(0, candles.length - 1);
    return buildActiveSignal(candles, signals, idx);
  }, [candles, signals, chartMode, replayIdx]);

  const backtest = useMemo(
    () => summarizeBacktest(signals, rangeLabel),
    [signals, rangeLabel]
  );

  const priceDelta = livePrice - prevPrice;
  const priceUp = priceDelta >= 0;

  let unrealizedPnl = 0;
  let marginUsed = 0;
  for (const p of wallet.positions) {
    unrealizedPnl +=
      p.side === 'LONG' ? (livePrice - p.entry) * p.qty : (p.entry - livePrice) * p.qty;
    marginUsed += p.margin;
  }
  const equity = wallet.balance + marginUsed + unrealizedPnl;

  const handlePlaceOrder = (draft: OrderDraft) => {
    const margin = draft.size;
    if (!Number.isFinite(margin) || margin <= 0) {
      showToast('Enter a valid order size', 'err');
      return;
    }
    if (margin > wallet.balance) {
      showToast('Insufficient paper balance', 'err');
      return;
    }
    if (draft.entryPrice <= 0) {
      showToast('Enter a valid entry price', 'err');
      return;
    }

    const qty = (margin * draft.leverage) / draft.entryPrice;

    setWallet((current) => {
      const nextBalance = current.balance - margin;
      if (draft.type === 'MARKET') {
        return {
          ...current,
          balance: nextBalance,
          positions: [
            {
              id: Date.now(),
              side: draft.side,
              entry: draft.entryPrice,
              margin,
              lev: draft.leverage,
              qty,
              sl: draft.sl,
              tp: draft.tp,
              openedAt: Date.now(),
            },
            ...current.positions,
          ],
        };
      }
      return {
        ...current,
        balance: nextBalance,
        pending: [
          {
            id: Date.now(),
            type: draft.type,
            side: draft.side,
            price: draft.entryPrice,
            stopPrice: draft.type === 'STOP_LIMIT' ? draft.stopPrice : null,
            margin,
            lev: draft.leverage,
            qty,
            sl: draft.sl,
            tp: draft.tp,
            createdAt: Date.now(),
          },
          ...current.pending,
        ],
      };
    });

    showToast(
      draft.type === 'MARKET'
        ? `Opened ${draft.side} ${draft.leverage}x @ $${fmtPrice(draft.entryPrice)}`
        : `Placed ${draft.type === 'LIMIT' ? 'Limit' : 'Stop-Limit'} ${draft.side} @ $${fmtPrice(draft.entryPrice)}`,
      draft.side === 'LONG' ? 'buy' : 'sell'
    );
    setActiveTab('positions');
  };

  const handleClosePosition = (id: number) => {
    setWallet((current) => {
      const idx = current.positions.findIndex((p) => p.id === id);
      if (idx === -1) return current;
      const pos = current.positions[idx];
      const pnl =
        pos.side === 'LONG'
          ? (livePrice - pos.entry) * pos.qty
          : (pos.entry - livePrice) * pos.qty;
      const nextPositions = [...current.positions];
      nextPositions.splice(idx, 1);

      return {
        ...current,
        balance: current.balance + Math.max(0, pos.margin + pnl),
        positions: nextPositions,
        history: [
          {
            id: Date.now(),
            time: new Date().toLocaleTimeString(),
            side: pos.side,
            entry: pos.entry,
            exit: livePrice,
            lev: pos.lev,
            qty: pos.qty,
            pnl,
            reason: 'Manual',
          },
          ...current.history,
        ].slice(0, 50),
      };
    });
    showToast('Position closed at market price', 'info');
  };

  const handleCancelPending = (id: number) => {
    setWallet((current) => {
      const target = current.pending.find((o) => o.id === id);
      if (!target) return current;
      return {
        ...current,
        balance: current.balance + target.margin,
        pending: current.pending.filter((o) => o.id !== id),
      };
    });
    showToast('Pending order cancelled', 'info');
  };

  const handleResetAccount = () => {
    setWallet(DEFAULT_WALLET);
    showToast('Paper account reset to $100,000.00', 'info');
  };

  const handleSendSignalToOrder = (sig: AlgoSignal) => {
    setPrefillSignal(sig);
    setActiveTab('order');
    showToast(`Loaded ${sig.dir} 5 EMA setup into Order Desk`, 'info');
  };

  const handleWatchSignal = (sig: AlgoSignal) => {
    setChartMode('replay');
    setReplayIdx(Math.min(candles.length - 1, sig.candleIndex + 2));
    setIsPlaying(false);
    setActiveTab('chart');
  };

  const handleChartModeChange = (mode: ChartMode) => {
    setChartMode(mode);
    if (mode !== 'replay') {
      setIsPlaying(false);
      setReplayIdx(Math.max(0, candles.length - 1));
    } else if (replayIdx >= candles.length - 1) {
      setReplayIdx(Math.max(10, Math.floor(candles.length * 0.55)));
    }
  };

  const navItems: {id: AppTab; label: string; icon: typeof CandlestickChart}[] = [
    {id: 'chart', label: 'Chart', icon: CandlestickChart},
    {id: 'algo', label: '5 EMA Algo', icon: Activity},
    {id: 'order', label: 'Order', icon: BarChart3},
    {id: 'positions', label: 'Positions', icon: Briefcase},
  ];

  return (
    <div className="min-h-screen bg-[#05070a] text-slate-100 flex flex-col">
      {/* 3-zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1e2433] bg-[#0b0e14]/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            onClick={() => setActiveTab('chart')}
            className="text-base sm:text-lg font-extrabold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          >
            Soma 5 EMA
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === item.id
                    ? 'border-amber-500 text-slate-100'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {item.id === 'positions' && wallet.positions.length > 0
                  ? ` (${wallet.positions.length})`
                  : ''}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton onOpenApkGuide={() => setApkModalOpen(true)} />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 pt-4 pb-24 md:pb-8 space-y-5">
        {/* Market Header Strip */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#1e2433] pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>BTCUSD Perpetual</span>
              <span aria-hidden="true">·</span>
              <span>{dataSource === 'live' ? 'Binance Spot Feed' : 'Simulated Offline Feed'}</span>
              <span aria-hidden="true">·</span>
              <button
                onClick={() => setApkModalOpen(true)}
                className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 underline-offset-2 hover:underline"
              >
                <Smartphone className="h-3 w-3" />
                <span>Android APK &amp; GitHub</span>
              </button>
            </div>
            <div className="flex items-baseline gap-3">
              <h1 className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-slate-100">
                ${fmtPrice(livePrice)}
              </h1>
              <span
                className={`font-mono text-xs font-semibold tabular-nums ${
                  priceUp ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {priceUp ? '▲' : '▼'} {priceDelta >= 0 ? '+' : ''}
                {priceDelta.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-5 font-mono tabular-nums text-xs">
            <div>
              <p className="font-sans text-slate-400">Win Rate</p>
              <p className="mt-0.5 text-sm font-bold text-slate-100">
                {backtest.winRate.toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="font-sans text-slate-400">Net Return</p>
              <p
                className={`mt-0.5 text-sm font-bold ${
                  backtest.netR >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {backtest.netR >= 0 ? '+' : ''}
                {backtest.netR.toFixed(1)}R
              </p>
            </div>
            <div>
              <p className="font-sans text-slate-400">Equity</p>
              <p className="mt-0.5 text-sm font-bold text-slate-100">{fmtUSD(equity)}</p>
            </div>
          </div>
        </div>

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              toast.kind === 'buy'
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : toast.kind === 'sell' || toast.kind === 'err'
                  ? 'border-red-500/40 bg-red-500/15 text-red-300'
                  : 'border-blue-500/40 bg-blue-500/15 text-blue-300'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Responsive Workspace: Desktop 2-column split, Mobile single-tab thumb navigation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Primary Column */}
          <div
            className={
              activeTab === 'chart' || activeTab === 'algo'
                ? 'lg:col-span-8 space-y-5'
                : 'hidden lg:block lg:col-span-8 space-y-5'
            }
          >
            <div className={activeTab === 'algo' ? 'hidden lg:block' : 'block'}>
              <ChartWorkspace
                candles={candles}
                timeframe={timeframe}
                onTimeframeChange={setTimeframe}
                chartMode={chartMode}
                onChartModeChange={handleChartModeChange}
                activeSignal={activeSignal}
                livePrice={livePrice}
                dataSource={dataSource}
                replayIdx={replayIdx}
                onReplayIdxChange={(idx) => {
                  setIsPlaying(false);
                  setReplayIdx(idx);
                }}
                isPlaying={isPlaying}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                onResetReplay={() => {
                  setIsPlaying(false);
                  setReplayIdx(Math.min(10, Math.max(0, candles.length - 1)));
                }}
                replaySpeed={replaySpeed}
                onReplaySpeedChange={setReplaySpeed}
                onRefresh={() => void loadMarketData(timeframe, algoMode, activePreset)}
                isLoading={isLoading}
                onSendSignalToOrder={handleSendSignalToOrder}
              />
            </div>

            <div className={activeTab === 'chart' ? 'hidden lg:block' : 'block'}>
              <AlgoView
                algoMode={algoMode}
                onAlgoModeChange={setAlgoMode}
                activePreset={activePreset}
                onSelectPreset={setActivePreset}
                onRefresh={() => void loadMarketData(timeframe, algoMode, activePreset)}
                isLoading={isLoading}
                backtest={backtest}
                activeSignal={activeSignal}
                signals={signals}
                onWatchSignal={handleWatchSignal}
                onTradeSignal={handleSendSignalToOrder}
              />
            </div>
          </div>

          {/* Secondary Column: Order Desk & Positions */}
          <div
            className={
              activeTab === 'order' || activeTab === 'positions'
                ? 'lg:col-span-4 space-y-5'
                : 'hidden lg:block lg:col-span-4 space-y-5'
            }
          >
            <div className={activeTab === 'positions' ? 'hidden lg:block' : 'block'}>
              <OrderView
                livePrice={livePrice}
                availableBalance={wallet.balance}
                activeSignal={activeSignal}
                prefillSignal={prefillSignal}
                onClearPrefill={() => setPrefillSignal(null)}
                onPlaceOrder={handlePlaceOrder}
              />
            </div>

            <div className={activeTab === 'order' ? 'hidden lg:block' : 'block'}>
              <PositionsView
                wallet={wallet}
                livePrice={livePrice}
                onClosePosition={handleClosePosition}
                onCancelPending={handleCancelPending}
                onResetAccount={handleResetAccount}
              />
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-[#1e2433] bg-[#0b0e14]/95 backdrop-blur-md pb-safe md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 transition ${
                active ? 'text-amber-400' : 'text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[11px] font-medium tracking-tight">{item.label}</span>
              {item.id === 'positions' && wallet.positions.length > 0 && (
                <span className="absolute top-2 right-5 font-mono text-[10px] font-bold text-amber-400">
                  {wallet.positions.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-[#0b0e14] shadow-lg">
          <WifiOff className="h-4 w-4" />
          <span>Offline Mode — Using cached app &amp; simulated feed</span>
        </div>
      )}

      {/* APK & GitHub Build Modal */}
      <ApkExportModal open={apkModalOpen} onClose={() => setApkModalOpen(false)} />
    </div>
  );
}
