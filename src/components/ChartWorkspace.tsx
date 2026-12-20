import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import type {AlgoSignal, Candle, ChartMode, Timeframe} from '../types/trading';
import {TIMEFRAME_OPTIONS, fmtPrice, fmtTimestamp} from '../utils/emaEngine';
import {EmaCanvasChart} from './EmaCanvasChart';
import {TradingViewChart} from './TradingViewChart';

interface ChartWorkspaceProps {
  candles: Candle[];
  timeframe: Timeframe;
  onTimeframeChange: (tf: Timeframe) => void;
  chartMode: ChartMode;
  onChartModeChange: (mode: ChartMode) => void;
  activeSignal: AlgoSignal | null;
  livePrice: number;
  dataSource: 'live' | 'simulated';
  replayIdx: number;
  onReplayIdxChange: (idx: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onResetReplay: () => void;
  replaySpeed: number;
  onReplaySpeedChange: (speed: number) => void;
  onRefresh: () => void;
  isLoading: boolean;
  onSendSignalToOrder: (signal: AlgoSignal) => void;
}

export const ChartWorkspace: React.FC<ChartWorkspaceProps> = ({
  candles,
  timeframe,
  onTimeframeChange,
  chartMode,
  onChartModeChange,
  activeSignal,
  livePrice,
  dataSource,
  replayIdx,
  onReplayIdxChange,
  isPlaying,
  onTogglePlay,
  onResetReplay,
  replaySpeed,
  onReplaySpeedChange,
  onRefresh,
  isLoading,
  onSendSignalToOrder,
}) => {
  const maxIdx = Math.max(0, candles.length - 1);
  const currentBar = candles[Math.min(replayIdx, maxIdx)];

  return (
    <section className="flex flex-col gap-3">
      {/* Mode selector & refresh */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Chart mode"
          className="grid grid-cols-3 rounded-xl bg-[#131722] p-1 border border-[#1e2433] w-full sm:w-auto sm:min-w-[300px]"
        >
          {(
            [
              {id: 'live_canvas', label: '5 EMA Live'},
              {id: 'tv', label: 'TradingView'},
              {id: 'replay', label: 'Replay'},
            ] as {id: ChartMode; label: string}[]
          ).map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={chartMode === item.id}
              onClick={() => onChartModeChange(item.id)}
              className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                chartMode === item.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          onClick={onRefresh}
          disabled={isLoading}
          aria-label="Refresh candle data"
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#1e2433] bg-[#131722] px-3.5 text-xs font-semibold text-slate-200 transition hover:border-slate-600 hover:text-white disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Sync Data</span>
        </button>
      </div>

      {/* Timeframes */}
      <div className="grid grid-cols-6 gap-1.5">
        {TIMEFRAME_OPTIONS.map((tf) => {
          const active = timeframe === tf.value;
          return (
            <button
              key={tf.value}
              onClick={() => onTimeframeChange(tf.value)}
              className={`min-h-[40px] rounded-lg border text-xs font-mono font-semibold transition whitespace-nowrap ${
                active
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-400'
                  : 'border-[#1e2433] bg-[#131722] text-slate-400 hover:text-slate-100'
              }`}
            >
              {tf.label}
            </button>
          );
        })}
      </div>

      {/* Main Chart Viewport */}
      <div className="h-[390px] sm:h-[440px] lg:h-[500px] w-full rounded-2xl border border-[#1e2433] bg-[#131722] p-1.5">
        {chartMode === 'tv' ? (
          <TradingViewChart
            timeframe={timeframe}
            onSwitchToCanvas={() => onChartModeChange('live_canvas')}
          />
        ) : (
          <EmaCanvasChart
            candles={candles}
            visibleEndIdx={chartMode === 'replay' ? replayIdx : maxIdx}
            activeSignal={activeSignal}
            livePrice={livePrice}
            chartMode={chartMode}
            dataSource={dataSource}
          />
        )}
      </div>

      {/* Bar-by-Bar Replay Toolbar */}
      {chartMode === 'replay' && (
        <div className="rounded-2xl border border-[#1e2433] bg-[#131722] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-100">Bar-by-Bar Replay</span>
            <span className="font-mono tabular-nums text-slate-400">
              Bar {Math.min(replayIdx + 1, candles.length)} / {candles.length}
              {currentBar ? ` · ${fmtTimestamp(currentBar.time)}` : ''}
            </span>
          </div>

          <input
            type="range"
            min={Math.min(10, maxIdx)}
            max={maxIdx}
            value={Math.min(Math.max(replayIdx, Math.min(10, maxIdx)), maxIdx)}
            onChange={(e) => onReplayIdxChange(Number(e.target.value))}
            aria-label="Replay bar position"
            className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#1e2433] accent-blue-500"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onReplayIdxChange(Math.max(10, replayIdx - 1))}
                aria-label="Previous candle"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#1e2433] bg-[#0b0e14] text-slate-200 transition hover:border-slate-500"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={onTogglePlay}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition hover:bg-blue-500 whitespace-nowrap"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                onClick={() => onReplayIdxChange(Math.min(maxIdx, replayIdx + 1))}
                aria-label="Next candle"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#1e2433] bg-[#0b0e14] text-slate-200 transition hover:border-slate-500"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                onClick={onResetReplay}
                aria-label="Reset replay"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#1e2433] bg-[#0b0e14] text-slate-300 transition hover:border-slate-500"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-[#1e2433] bg-[#0b0e14] p-1">
              {[1, 2, 4, 8].map((spd) => (
                <button
                  key={spd}
                  onClick={() => onReplaySpeedChange(spd)}
                  className={`min-h-[34px] rounded-lg px-2.5 text-xs font-mono font-semibold transition ${
                    replaySpeed === spd
                      ? 'bg-[#1e2433] text-amber-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Active Signal Summary Strip */}
      {activeSignal && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-[#1e2433] bg-[#131722] p-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span
                className={`font-bold ${
                  activeSignal.dir === 'SHORT' ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {activeSignal.dir === 'SHORT' ? 'SELL / SHORT' : 'BUY / LONG'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeSignal.dir === 'SHORT' ? 'Low > EMA 5' : 'High < EMA 5'}</span>
              <span aria-hidden="true">·</span>
              <span>{fmtTimestamp(activeSignal.time)}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums">
              <span className="text-slate-200">Entry ${fmtPrice(activeSignal.entry)}</span>
              <span className="text-amber-400">SL ${fmtPrice(activeSignal.sl)}</span>
              <span className="text-emerald-400">TP1 ${fmtPrice(activeSignal.tp1)}</span>
              <span className="text-emerald-300">TP2 ${fmtPrice(activeSignal.tp2)}</span>
            </div>
          </div>

          <button
            onClick={() => onSendSignalToOrder(activeSignal)}
            className="min-h-[44px] rounded-xl bg-amber-500 px-4 text-xs font-bold text-[#0b0e14] transition hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            Trade Setup
          </button>
        </div>
      )}
    </section>
  );
};
