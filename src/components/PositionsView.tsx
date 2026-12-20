import React, {useState} from 'react';
import {RotateCcw} from 'lucide-react';
import type {WalletState} from '../types/trading';
import {fmtPrice, fmtUSD} from '../utils/emaEngine';

interface PositionsViewProps {
  wallet: WalletState;
  livePrice: number;
  onClosePosition: (id: number) => void;
  onCancelPending: (id: number) => void;
  onResetAccount: () => void;
}

type SubTab = 'open' | 'pending' | 'history';

export const PositionsView: React.FC<PositionsViewProps> = ({
  wallet,
  livePrice,
  onClosePosition,
  onCancelPending,
  onResetAccount,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('open');

  let unrealizedPnl = 0;
  let marginUsed = 0;
  for (const p of wallet.positions) {
    const pnl = p.side === 'LONG' ? (livePrice - p.entry) * p.qty : (p.entry - livePrice) * p.qty;
    unrealizedPnl += pnl;
    marginUsed += p.margin;
  }
  const equity = wallet.balance + marginUsed + unrealizedPnl;

  return (
    <section className="space-y-4">
      {/* Paper Wallet Card */}
      <div className="rounded-2xl border border-[#1e2433] bg-[#131722] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs text-slate-400">Paper Trading Equity</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-100">
              {fmtUSD(equity)}
            </p>
          </div>
          <button
            onClick={onResetAccount}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#1e2433] bg-[#0b0e14] px-3 text-xs font-semibold text-slate-300 transition hover:border-amber-500 hover:text-amber-400 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset $100K</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-[#1e2433] pt-3 font-mono tabular-nums">
          <div>
            <p className="font-sans text-xs text-slate-400">Available</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-100">
              {fmtUSD(wallet.balance)}
            </p>
          </div>
          <div>
            <p className="font-sans text-xs text-slate-400">Margin Used</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-100">
              {fmtUSD(marginUsed)}
            </p>
          </div>
          <div>
            <p className="font-sans text-xs text-slate-400">Unrealized PnL</p>
            <p
              className={`mt-0.5 text-sm font-semibold ${
                unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {fmtUSD(unrealizedPnl, true)}
            </p>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#1e2433] bg-[#131722] p-1">
        {(
          [
            {id: 'open', label: `Open (${wallet.positions.length})`},
            {id: 'pending', label: `Pending (${wallet.pending.length})`},
            {id: 'history', label: `History (${wallet.history.length})`},
          ] as {id: SubTab; label: string}[]
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-[#0b0e14] text-slate-100 border border-[#1e2433]'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {subTab === 'open' && (
        <div className="space-y-3">
          {!wallet.positions.length ? (
            <div className="rounded-2xl border border-[#1e2433] bg-[#131722] p-8 text-center text-xs text-slate-400">
              No open positions. Use the Order Desk to place a paper BTCUSD trade.
            </div>
          ) : (
            wallet.positions.map((pos) => {
              const pnl =
                pos.side === 'LONG'
                  ? (livePrice - pos.entry) * pos.qty
                  : (pos.entry - livePrice) * pos.qty;
              const roe = pos.margin > 0 ? (pnl / pos.margin) * 100 : 0;

              return (
                <div
                  key={pos.id}
                  className="rounded-2xl border border-[#1e2433] bg-[#131722] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                        <span className="font-mono">BTCUSD</span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span
                          className={
                            pos.side === 'LONG' ? 'text-emerald-400' : 'text-red-400'
                          }
                        >
                          {pos.side} {pos.lev}x
                        </span>
                      </div>
                      <p className="text-xs font-mono tabular-nums text-slate-400">
                        {pos.qty.toFixed(4)} BTC · Margin {fmtUSD(pos.margin)}
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <p
                        className={`text-sm font-bold ${
                          pnl >= 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {fmtUSD(pnl, true)}
                      </p>
                      <p
                        className={`text-xs ${
                          roe >= 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {roe >= 0 ? '+' : ''}
                        {roe.toFixed(1)}% ROE
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[#1e2433] pt-2.5 text-xs font-mono tabular-nums text-slate-400">
                    <span>Entry ${fmtPrice(pos.entry)}</span>
                    <span>Mark ${fmtPrice(livePrice)}</span>
                    <span>
                      SL/TP {pos.sl ? `$${pos.sl.toFixed(0)}` : '—'} /{' '}
                      {pos.tp ? `$${pos.tp.toFixed(0)}` : '—'}
                    </span>
                  </div>

                  <button
                    onClick={() => onClosePosition(pos.id)}
                    className="min-h-[42px] w-full rounded-xl bg-red-500/15 text-xs font-bold text-red-400 transition hover:bg-red-500 hover:text-white"
                  >
                    Close Position at Market
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {subTab === 'pending' && (
        <div className="space-y-2.5">
          {!wallet.pending.length ? (
            <div className="rounded-2xl border border-[#1e2433] bg-[#131722] p-8 text-center text-xs text-slate-400">
              No pending limit or stop-limit orders.
            </div>
          ) : (
            wallet.pending.map((ord) => (
              <div
                key={ord.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#1e2433] bg-[#131722] p-4"
              >
                <div className="space-y-0.5 text-xs font-mono tabular-nums">
                  <div className="font-semibold text-slate-100">
                    {ord.type === 'LIMIT' ? 'Limit' : 'Stop-Limit'}{' '}
                    <span
                      className={
                        ord.side === 'LONG' ? 'text-emerald-400' : 'text-red-400'
                      }
                    >
                      {ord.side} {ord.lev}x
                    </span>
                  </div>
                  <p className="text-slate-400">
                    Trigger ${fmtPrice(ord.price)} · Margin {fmtUSD(ord.margin)}
                  </p>
                </div>
                <button
                  onClick={() => onCancelPending(ord.id)}
                  className="min-h-[40px] rounded-xl border border-[#1e2433] bg-[#0b0e14] px-3.5 text-xs font-semibold text-slate-200 transition hover:border-red-500 hover:text-red-400"
                >
                  Cancel
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'history' && (
        <div className="space-y-2.5">
          {!wallet.history.length ? (
            <div className="rounded-2xl border border-[#1e2433] bg-[#131722] p-8 text-center text-xs text-slate-400">
              No closed trades yet.
            </div>
          ) : (
            wallet.history.map((trade) => (
              <div
                key={trade.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#1e2433] bg-[#131722] p-4 text-xs font-mono tabular-nums"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-100">
                    BTCUSD{' '}
                    <span
                      className={
                        trade.side === 'LONG' ? 'text-emerald-400' : 'text-red-400'
                      }
                    >
                      {trade.side} {trade.lev}x
                    </span>
                  </div>
                  <p className="text-slate-400">
                    {trade.time} · ${fmtPrice(trade.entry)} → ${fmtPrice(trade.exit)} ·{' '}
                    {trade.reason}
                  </p>
                </div>
                <span
                  className={`font-bold ${
                    trade.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {fmtUSD(trade.pnl, true)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
};
