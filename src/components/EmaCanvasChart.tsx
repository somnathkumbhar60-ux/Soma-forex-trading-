import React, {useEffect, useRef, useState} from 'react';
import type {AlgoSignal, Candle, ChartMode} from '../types/trading';
import {fmtPrice, fmtTimestamp} from '../utils/emaEngine';

interface EmaCanvasChartProps {
  candles: Candle[];
  visibleEndIdx: number;
  activeSignal: AlgoSignal | null;
  livePrice: number;
  chartMode: ChartMode;
  dataSource: 'live' | 'simulated';
}

export const EmaCanvasChart: React.FC<EmaCanvasChartProps> = ({
  candles,
  visibleEndIdx,
  activeSignal,
  livePrice,
  chartMode,
  dataSource,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [size, setSize] = useState({width: 600, height: 380});

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setSize({
        width: Math.max(280, Math.floor(entry.contentRect.width)),
        height: Math.max(280, Math.floor(entry.contentRect.height)),
      });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const end = Math.max(10, Math.min(candles.length, visibleEndIdx + 1));
  const start = Math.max(0, end - 64);
  const visible = candles.slice(start, end);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !visible.length) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size.width * dpr;
    canvas.height = size.height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const W = size.width;
    const H = size.height;
    const padLeft = 10;
    const padRight = 72;
    const padTop = 36;
    const padBottom = 26;
    const cW = W - padLeft - padRight;
    const cH = H - padTop - padBottom;

    // Background
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, W, H);

    // Compute bounds
    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of visible) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
      if (c.ema5 < minP) minP = c.ema5;
      if (c.ema5 > maxP) maxP = c.ema5;
    }
    if (activeSignal) {
      minP = Math.min(minP, activeSignal.sl, activeSignal.tp1, activeSignal.tp2);
      maxP = Math.max(maxP, activeSignal.sl, activeSignal.tp1, activeSignal.tp2);
    }
    if (chartMode === 'live_canvas' && livePrice > 0) {
      minP = Math.min(minP, livePrice);
      maxP = Math.max(maxP, livePrice);
    }
    const rawRange = Math.max(10, maxP - minP);
    minP -= rawRange * 0.08;
    maxP += rawRange * 0.08;
    const yOf = (p: number) => padTop + (1 - (p - minP) / (maxP - minP)) * cH;

    // Horizontal grid
    ctx.strokeStyle = 'rgba(30, 36, 51, 0.72)';
    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'left';

    for (let i = 0; i <= 5; i++) {
      const p = minP + (i / 5) * (maxP - minP);
      const y = yOf(p);
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(W - padRight, y);
      ctx.stroke();
      ctx.fillText(`$${p.toFixed(0)}`, W - padRight + 6, y + 3.5);
    }

    // Time axis labels
    const stepX = cW / visible.length;
    ctx.textAlign = 'center';
    const labelEvery = Math.max(8, Math.floor(visible.length / 5));
    visible.forEach((c, i) => {
      if (i % labelEvery === 0 || i === visible.length - 1) {
        const x = padLeft + i * stepX + stepX / 2;
        const d = new Date(c.time);
        const lbl = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        ctx.fillStyle = '#475569';
        ctx.fillText(lbl, x, H - 8);
      }
    });

    // Candles
    const bodyW = Math.max(3, Math.min(12, stepX * 0.58));
    visible.forEach((c, i) => {
      const x = padLeft + i * stepX + stepX / 2;
      const bullish = c.close >= c.open;
      const color = bullish ? '#22c55e' : '#ef4444';

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(x, yOf(c.high));
      ctx.lineTo(x, yOf(c.low));
      ctx.stroke();

      const yO = yOf(c.open);
      const yC = yOf(c.close);
      ctx.fillStyle = color;
      ctx.fillRect(x - bodyW / 2, Math.min(yO, yC), bodyW, Math.max(2, Math.abs(yC - yO)));

      if (c.isAlert && c.sigDir) {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 2]);
        ctx.strokeRect(
          x - bodyW / 2 - 3,
          yOf(c.high) - 3,
          bodyW + 6,
          Math.max(8, Math.abs(yOf(c.low) - yOf(c.high)) + 6)
        );
        ctx.setLineDash([]);

        ctx.fillStyle = c.sigDir === 'SHORT' ? '#ef4444' : '#22c55e';
        ctx.font = 'bold 9px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          c.sigDir === 'SHORT' ? 'SELL ▼' : 'BUY ▲',
          x,
          c.sigDir === 'SHORT' ? yOf(c.high) - 8 : yOf(c.low) + 14
        );
      }
    });

    // EMA 5 line
    ctx.beginPath();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    visible.forEach((c, i) => {
      const x = padLeft + i * stepX + stepX / 2;
      const y = yOf(c.ema5);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Signal lines
    const drawLevel = (price: number, color: string, label: string, dashed = true) => {
      const y = yOf(price);
      if (y < padTop - 4 || y > H - padBottom + 4) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.1;
      ctx.setLineDash(dashed ? [4, 3] : []);
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(W - padRight, y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(W - padRight + 2, y - 8, 66, 16, 4);
      ctx.fill();

      ctx.fillStyle = '#0b0e14';
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, W - padRight + 35, y + 3);
      ctx.restore();
    };

    if (activeSignal) {
      drawLevel(activeSignal.sl, '#f59e0b', `SL ${activeSignal.sl.toFixed(0)}`);
      drawLevel(activeSignal.entry, '#e2e8f0', `EN ${activeSignal.entry.toFixed(0)}`);
      drawLevel(activeSignal.tp1, '#22c55e', `TP1 ${activeSignal.tp1.toFixed(0)}`);
      drawLevel(activeSignal.tp2, '#16a34a', `TP2 ${activeSignal.tp2.toFixed(0)}`);
    }

    if (chartMode === 'live_canvas' && livePrice > 0) {
      drawLevel(livePrice, '#3b82f6', `LIVE ${livePrice.toFixed(0)}`, false);
    }

    // Hover crosshair
    if (hoverIdx !== null && hoverIdx >= 0 && hoverIdx < visible.length) {
      const x = padLeft + hoverIdx * stepX + stepX / 2;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, H - padBottom);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [visible, activeSignal, livePrice, chartMode, size, hoverIdx]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!visible.length || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const padLeft = 10;
    const cW = size.width - padLeft - 72;
    const idx = Math.floor(((x - padLeft) / cW) * visible.length);
    if (idx >= 0 && idx < visible.length) {
      setHoverIdx(idx);
    } else {
      setHoverIdx(null);
    }
  };

  const inspected =
    hoverIdx !== null && visible[hoverIdx] ? visible[hoverIdx] : visible[visible.length - 1];

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden rounded-xl bg-[#0b0e14]">
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoverIdx(null)}
        className="block h-full w-full touch-none"
      />

      {/* Quiet unboxed OHLC + EMA5 readout bar */}
      {inspected && (
        <div className="pointer-events-none absolute top-2 left-3 right-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-slate-400">
          <div className="flex flex-wrap items-center gap-x-2.5">
            <span className={chartMode === 'replay' ? 'font-semibold text-blue-400' : 'font-semibold text-emerald-400'}>
              {chartMode === 'replay' ? 'Replay' : 'Live'}
            </span>
            <span aria-hidden="true">·</span>
            <span>O {fmtPrice(inspected.open)}</span>
            <span>H {fmtPrice(inspected.high)}</span>
            <span>L {fmtPrice(inspected.low)}</span>
            <span className={inspected.close >= inspected.open ? 'text-emerald-400' : 'text-red-400'}>
              C {fmtPrice(inspected.close)}
            </span>
            <span className="text-amber-400">EMA5 {fmtPrice(inspected.ema5)}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-500">
            <span>{fmtTimestamp(inspected.time)}</span>
            {dataSource === 'simulated' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400/90">Offline feed</span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
