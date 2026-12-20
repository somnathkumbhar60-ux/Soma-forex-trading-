import React from 'react';
import {ArrowUpRight, Play, RefreshCw} from 'lucide-react';
import type {AlgoMode, AlgoSignal, BacktestSummary} from '../types/trading';
import {BACKDATE_PRESETS, fmtPrice, fmtTimestamp} from '../utils/emaEngine';

interface AlgoViewProps {
  algoMode: AlgoMode;
  onAlgoModeChange: (mode: AlgoMode) => void;
  activePreset: string;
  onSelectPreset: (presetId: string) => void;
  onRefresh: () => void;
  isLoading: boolean;
  backtest: BacktestSummary;
  activeSignal: AlgoSignal | null;
  signals: AlgoSignal[];
  onWatchSignal: (signal: AlgoSignal) => void;
  onTradeSignal: (signal: AlgoSignal) => void;
}

export const AlgoView: React.FC<AlgoViewProps> = ({
  algoMode,
  onAlgoModeChange,
  activePreset,
  onSelectPreset,
  onRefresh,
  isLoading,
  backtest,
  activeSignal,
  signals,
  onWatchSignal,
  onTradeSignal,
}) => {
  const reversed = [...signals].reverse();

  return (
    <section className="space-y-4">
      {/* Mode switch & refresh */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-2 rounded-xl border border-[#1e2433] bg-[#131722] p-1 w-full sm:w-auto sm:min-w-[240px]">
          <button
            onClick={() => onAlgoModeChange('live')}
            className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition whitespace-nowrap ${
              algoMode === 'live'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Live Scanner
          </button>
          <button
            onClick={() => onAlgoModeChange('backdate')}
            className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition whitespace-nowrap ${
              algoMode === 'backdate'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Backdate Test
          </button>
        </div>

        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#1e2433] bg-[#131722] px-3.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 disabled:opacity-60 whitespace-nowrap"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Rescan</span>
        </button>
      </div>

      {/* Backdate presets */}
      {algoMode === 'backdate' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {BACKDATE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => onSelectPreset(preset.id)}
              className={`min-h-[42px] rounded-xl border text-xs font-semibold transition whitespace-nowrap ${
                activePreset === preset.id
                  ? 'border-blue-500/70 bg-blue-600/15 text-blue-300'
                  : 'border-[#1e2433] bg-[#131722] text-slate-400 hover:text-slate-100'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {/* Backtest metrics strip */}
      <div className="rounded-2xl border border-[#1e2433] bg-[#131722] p-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1e2433]">
          <h2 className="text-sm font-semibold text-slate-100">5 EMA Strategy Summary</h2>
          <span className="text-xs text-slate-400">{backtest.rangeLabel}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-4 font-mono tabular-nums">
          <div>
            <p className="font-sans text-xs text-slate-400">Signals</p>
            <p className="mt-1 text-lg font-bold text-slate-100">{backtest.total}</p>
          </div>
          <div>
            <p className="font-sans text-xs text-slate-400">Wins (1:2)</p>
            <p className="mt-1 text-lg font-bold text-emerald-400">{backtest.wins}</p>
          </div>
          <div>
            <p className="font-sans text-xs text-slate-400">Losses</p>
            <p className="mt-1 text-lg font-bold text-red-400">{backtest.losses}</p>
          </div>
          <div>
            <p className="font-sans text-xs text-slate-400">Win Rate</p>
            <p className="mt-1 text-lg font-bold text-slate-100">
              {backtest.winRate.toFixed(1)}%
            </p>
          </div>
          <div>
            <p className="font-sans text-xs text-slate-400">Net R</p>
            <p
              className={`mt-1 text-lg font-bold ${
                backtest.netR >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {backtest.netR >= 0 ? '+' : ''}
              {backtest.netR.toFixed(1)}R
            </p>
          </div>
        </div>
      </div>

      {/* Active Signal Breakdown */}
      {activeSignal && (
        <div className="rounded-2xl border border-[#1e2433] bg-[#131722] p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-400">
                {algoMode === 'live' ? 'Latest detected setup' : 'Selected backdate setup'} ·{' '}
                {fmtTimestamp(activeSignal.time)}
              </p>
              <h3
                className={`mt-1 text-2xl font-bold tracking-tight ${
                  activeSignal.dir === 'SHORT' ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {activeSignal.dir === 'SHORT' ? 'SELL / SHORT' : 'BUY / LONG'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Rule: {activeSignal.dir === 'SHORT' ? 'Alert candle low above EMA 5' : 'Alert candle high below EMA 5'}
              </p>
            </div>

            <button
              onClick={() => onTradeSignal(activeSignal)}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold transition whitespace-nowrap ${
                activeSignal.dir === 'SHORT'
                  ? 'bg-red-500 text-white hover:bg-red-400'
                  : 'bg-emerald-500 text-[#0b0e14] hover:bg-emerald-400'
              }`}
            >
              <span>Send to Order</span>
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#1e2433] font-mono tabular-nums">
            <div>
              <p className="font-sans text-xs text-slate-400">EMA 5</p>
              <p className="mt-1 text-sm font-semibold text-amber-400">
                ${fmtPrice(activeSignal.ema5)}
              </p>
            </div>
            <div>
              <p className="font-sans text-xs text-slate-400">Entry Trigger</p>
              <p className="mt-1 text-sm font-semibold text-slate-100">
                ${fmtPrice(activeSignal.entry)}
              </p>
            </div>
            <div>
              <p className="font-sans text-xs text-slate-400">Stop Loss</p>
              <p className="mt-1 text-sm font-semibold text-amber-400">
                ${fmtPrice(activeSignal.sl)}
              </p>
            </div>
            <div>
              <p className="font-sans text-xs text-slate-400">TP1 / TP2</p>
              <p className="mt-1 text-sm font-semibold text-emerald-400">
                ${activeSignal.tp1.toFixed(0)} / ${activeSignal.tp2.toFixed(0)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Signal History Log */}
      <div className="rounded-2xl border border-[#1e2433] bg-[#131722] overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#1e2433]">
          <h3 className="text-sm font-semibold text-slate-100">Detected Signals</h3>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {reversed.length} total
          </span>
        </div>

        {!reversed.length ? (
          <div className="px-4 py-8 text-center text-xs text-slate-400">
            No 5 EMA crossover setups detected in this window. Try a longer range or different timeframe.
          </div>
        ) : (
          <div className="divide-y divide-[#1e2433] max-h-[380px] overflow-y-auto">
            {reversed.map((sig) => (
              <div
                key={`${sig.time}-${sig.dir}`}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#0b0e14]/60 transition"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-bold ${
                        sig.dir === 'SHORT' ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {sig.dir}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      ${fmtPrice(sig.entry)}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span
                      className={`font-semibold ${
                        sig.outcome === 'WIN'
                          ? 'text-emerald-400'
                          : sig.outcome === 'LOSS'
                            ? 'text-red-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {sig.outcome}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono tabular-nums text-slate-400 truncate">
                    {fmtTimestamp(sig.time)} · SL ${sig.sl.toFixed(0)} · TP1 ${sig.tp1.toFixed(0)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => onWatchSignal(sig)}
                    aria-label="Replay signal on chart"
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#1e2433] bg-[#0b0e14] text-slate-300 transition hover:border-blue-500 hover:text-blue-400"
                  >
                    <Play className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => onTradeSignal(sig)}
                    className="min-h-[40px] rounded-lg border border-[#1e2433] bg-[#0b0e14] px-3 text-xs font-semibold text-slate-200 transition hover:border-amber-500 hover:text-amber-400 whitespace-nowrap"
                  >
                    Trade
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
