import React, {useEffect, useState} from 'react';
import type {
  AlgoSignal,
  OrderSide,
  OrderType,
  SizeUnit,
} from '../types/trading';
import {estimateLiquidationPrice, fmtPrice, fmtUSD} from '../utils/emaEngine';

export interface OrderDraft {
  side: OrderSide;
  type: OrderType;
  leverage: number;
  size: number;
  unit: SizeUnit;
  entryPrice: number;
  stopPrice: number;
  sl: number | null;
  tp: number | null;
}

interface OrderViewProps {
  livePrice: number;
  availableBalance: number;
  activeSignal: AlgoSignal | null;
  prefillSignal: AlgoSignal | null;
  onClearPrefill: () => void;
  onPlaceOrder: (draft: OrderDraft) => void;
}

export const OrderView: React.FC<OrderViewProps> = ({
  livePrice,
  availableBalance,
  activeSignal,
  prefillSignal,
  onClearPrefill,
  onPlaceOrder,
}) => {
  const [side, setSide] = useState<OrderSide>('SHORT');
  const [orderType, setOrderType] = useState<OrderType>('MARKET');
  const [leverage, setLeverage] = useState(10);
  const [unit, setUnit] = useState<SizeUnit>('USD');
  const [sizeInput, setSizeInput] = useState('5000');
  const [entryInput, setEntryInput] = useState(livePrice.toFixed(2));
  const [stopInput, setStopInput] = useState(livePrice.toFixed(2));
  const [autoSlTp, setAutoSlTp] = useState(true);
  const [slInput, setSlInput] = useState('');
  const [tpInput, setTpInput] = useState('');

  // Keep market entry price synced
  useEffect(() => {
    if (orderType === 'MARKET' && livePrice > 0) {
      setEntryInput(livePrice.toFixed(2));
    }
  }, [livePrice, orderType]);

  // Apply explicit prefill signal sent from Chart or Algo tab
  useEffect(() => {
    if (!prefillSignal) return;
    setSide(prefillSignal.dir);
    setOrderType('LIMIT');
    setEntryInput(prefillSignal.entry.toFixed(2));
    setStopInput(prefillSignal.entry.toFixed(2));
    setSlInput(prefillSignal.sl.toFixed(2));
    setTpInput(prefillSignal.tp1.toFixed(2));
    setAutoSlTp(false);
    onClearPrefill();
  }, [prefillSignal, onClearPrefill]);

  // Auto compute SL/TP when enabled
  useEffect(() => {
    if (!autoSlTp) return;
    const baseEntry =
      orderType === 'MARKET' ? livePrice : parseFloat(entryInput) || livePrice;
    if (baseEntry <= 0) return;

    if (activeSignal && activeSignal.dir === side) {
      setSlInput(activeSignal.sl.toFixed(2));
      setTpInput(activeSignal.tp1.toFixed(2));
    } else {
      const risk = baseEntry * 0.006;
      const sl = side === 'LONG' ? baseEntry - risk : baseEntry + risk;
      const tp = side === 'LONG' ? baseEntry + risk * 2 : baseEntry - risk * 2;
      setSlInput(sl.toFixed(2));
      setTpInput(tp.toFixed(2));
    }
  }, [autoSlTp, side, orderType, livePrice, entryInput, activeSignal]);

  const effectiveEntry =
    orderType === 'MARKET' ? livePrice : Math.max(0, parseFloat(entryInput) || 0);
  const rawSize = Math.max(0, parseFloat(sizeInput) || 0);
  const margin = unit === 'USD' ? rawSize : (rawSize * effectiveEntry) / leverage;
  const notional = margin * leverage;
  const liqPrice = estimateLiquidationPrice(effectiveEntry, leverage, side);

  const slVal = parseFloat(slInput);
  const tpVal = parseFloat(tpInput);
  const riskDist = Number.isFinite(slVal) ? Math.abs(effectiveEntry - slVal) : 0;
  const rewardDist = Number.isFinite(tpVal) ? Math.abs(tpVal - effectiveEntry) : 0;
  const rrRatio = riskDist > 0 ? rewardDist / riskDist : 0;

  const applyAllocation = (pct: number) => {
    const targetMargin = availableBalance * pct;
    if (unit === 'USD') {
      setSizeInput(targetMargin.toFixed(2));
    } else if (effectiveEntry > 0) {
      setSizeInput(((targetMargin * leverage) / effectiveEntry).toFixed(4));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onPlaceOrder({
      side,
      type: orderType,
      leverage,
      size: margin,
      unit,
      entryPrice: effectiveEntry,
      stopPrice: parseFloat(stopInput) || effectiveEntry,
      sl: Number.isFinite(slVal) ? slVal : null,
      tp: Number.isFinite(tpVal) ? tpVal : null,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#1e2433] bg-[#131722] p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-100">Order Desk</h2>
        <span className="text-xs font-mono tabular-nums text-slate-400">
          Avail {fmtUSD(availableBalance)}
        </span>
      </div>

      {/* Side Selector */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSide('LONG')}
          className={`min-h-[44px] rounded-xl border text-xs font-bold transition ${
            side === 'LONG'
              ? 'border-emerald-500 bg-emerald-500 text-[#0b0e14]'
              : 'border-[#1e2433] bg-[#0b0e14] text-slate-400 hover:text-emerald-400'
          }`}
        >
          Buy / Long
        </button>
        <button
          type="button"
          onClick={() => setSide('SHORT')}
          className={`min-h-[44px] rounded-xl border text-xs font-bold transition ${
            side === 'SHORT'
              ? 'border-red-500 bg-red-500 text-white'
              : 'border-[#1e2433] bg-[#0b0e14] text-slate-400 hover:text-red-400'
          }`}
        >
          Sell / Short
        </button>
      </div>

      {/* Order Type */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#1e2433] bg-[#0b0e14] p-1">
        {(
          [
            {id: 'MARKET', label: 'Market'},
            {id: 'LIMIT', label: 'Limit'},
            {id: 'STOP_LIMIT', label: 'Stop-Limit'},
          ] as {id: OrderType; label: string}[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setOrderType(item.id)}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition ${
              orderType === item.id
                ? 'bg-[#131722] text-slate-100 border border-[#1e2433]'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Leverage */}
      <div className="space-y-2 rounded-xl border border-[#1e2433] bg-[#0b0e14] p-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Leverage</span>
          <span className="font-mono font-bold tabular-nums text-blue-400">
            {leverage}x
          </span>
        </div>
        <input
          type="range"
          min={1}
          max={100}
          value={leverage}
          onChange={(e) => setLeverage(Number(e.target.value))}
          aria-label="Leverage multiplier"
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#1e2433] accent-blue-500"
        />
        <div className="grid grid-cols-5 gap-1.5">
          {[5, 10, 25, 50, 100].map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => setLeverage(lv)}
              className={`min-h-[34px] rounded-lg border text-[11px] font-mono font-semibold transition ${
                leverage === lv
                  ? 'border-blue-500/60 bg-blue-600/20 text-blue-300'
                  : 'border-[#1e2433] bg-[#131722] text-slate-400 hover:text-slate-200'
              }`}
            >
              {lv}x
            </button>
          ))}
        </div>
      </div>

      {/* Stop Price */}
      {orderType === 'STOP_LIMIT' && (
        <div className="space-y-1">
          <label htmlFor="ord-stop-price" className="block text-xs text-slate-400">
            Stop Trigger Price (USD)
          </label>
          <input
            id="ord-stop-price"
            type="number"
            step="0.01"
            value={stopInput}
            onChange={(e) => setStopInput(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#1e2433] bg-[#0b0e14] px-3 font-mono text-sm tabular-nums text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        </div>
      )}

      {/* Entry Price */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="ord-entry-price" className="text-slate-400">
            Entry Price (USD)
          </label>
          <span className={orderType === 'MARKET' ? 'text-emerald-400' : 'text-slate-400'}>
            {orderType === 'MARKET' ? 'Live market' : 'Manual price'}
          </span>
        </div>
        <input
          id="ord-entry-price"
          type="number"
          step="0.01"
          disabled={orderType === 'MARKET'}
          value={entryInput}
          onChange={(e) => setEntryInput(e.target.value)}
          className="min-h-[44px] w-full rounded-xl border border-[#1e2433] bg-[#0b0e14] px-3 font-mono text-sm tabular-nums text-slate-100 disabled:opacity-70 focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Order Size */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="ord-size" className="text-xs text-slate-400">
            Order Size ({unit === 'USD' ? 'Margin USD' : 'Notional BTC'})
          </label>
          <div className="flex rounded-lg border border-[#1e2433] bg-[#0b0e14] p-0.5 text-[11px] font-semibold">
            {(['USD', 'BTC'] as SizeUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={`rounded px-2.5 py-1 transition ${
                  unit === u ? 'bg-[#131722] text-slate-100' : 'text-slate-400'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <input
          id="ord-size"
          type="number"
          step="any"
          value={sizeInput}
          onChange={(e) => setSizeInput(e.target.value)}
          className="min-h-[44px] w-full rounded-xl border border-[#1e2433] bg-[#0b0e14] px-3 font-mono text-sm tabular-nums text-slate-100 focus:border-blue-500 focus:outline-none"
        />

        <div className="grid grid-cols-4 gap-1.5">
          {[0.25, 0.5, 0.75, 1].map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => applyAllocation(pct)}
              className="min-h-[38px] rounded-lg border border-[#1e2433] bg-[#0b0e14] font-mono text-xs font-semibold text-slate-300 transition hover:border-blue-500 hover:text-white"
            >
              {Math.round(pct * 100)}%
            </button>
          ))}
        </div>
      </div>

      {/* SL / TP */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-300">Stop Loss &amp; Take Profit</span>
          <label className="flex cursor-pointer items-center gap-2 font-medium text-amber-400">
            <input
              type="checkbox"
              checked={autoSlTp}
              onChange={(e) => setAutoSlTp(e.target.checked)}
              className="h-4 w-4 rounded accent-amber-500"
            />
            <span>5 EMA Auto</span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="ord-sl" className="mb-1 block text-[11px] text-amber-400">
              Stop Loss
            </label>
            <input
              id="ord-sl"
              type="number"
              step="0.01"
              value={slInput}
              onChange={(e) => {
                setAutoSlTp(false);
                setSlInput(e.target.value);
              }}
              className="min-h-[42px] w-full rounded-xl border border-[#1e2433] bg-[#0b0e14] px-3 font-mono text-xs tabular-nums text-slate-100 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="ord-tp" className="mb-1 block text-[11px] text-emerald-400">
              Take Profit
            </label>
            <input
              id="ord-tp"
              type="number"
              step="0.01"
              value={tpInput}
              onChange={(e) => {
                setAutoSlTp(false);
                setTpInput(e.target.value);
              }}
              className="min-h-[42px] w-full rounded-xl border border-[#1e2433] bg-[#0b0e14] px-3 font-mono text-xs tabular-nums text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Live Preview */}
      <div className="space-y-1.5 rounded-xl border border-[#1e2433] bg-[#0b0e14] p-3 text-xs font-mono tabular-nums">
        <div className="flex justify-between">
          <span className="font-sans text-slate-400">Margin Required</span>
          <span className="font-semibold text-slate-100">{fmtUSD(margin)}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-slate-400">Notional Value</span>
          <span className="font-semibold text-slate-100">{fmtUSD(notional)}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-slate-400">Est. Liquidation</span>
          <span className="font-semibold text-amber-400">
            ${fmtPrice(liqPrice)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-slate-400">Risk : Reward</span>
          <span className="font-semibold text-emerald-400">
            {rrRatio > 0 ? `1 : ${rrRatio.toFixed(2)}` : '—'}
          </span>
        </div>
      </div>

      <button
        type="submit"
        className={`min-h-[48px] w-full rounded-xl text-sm font-bold transition active:scale-[0.99] ${
          side === 'LONG'
            ? 'bg-emerald-500 text-[#0b0e14] hover:bg-emerald-400'
            : 'bg-red-500 text-white hover:bg-red-400'
        }`}
      >
        {orderType === 'MARKET'
          ? `Open ${side} · ${leverage}x`
          : `Place ${orderType === 'LIMIT' ? 'Limit' : 'Stop-Limit'} ${side}`}
      </button>
    </form>
  );
};
