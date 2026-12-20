export type Timeframe = '1' | '5' | '15' | '60' | '240' | 'D';

export type ChartMode = 'live_canvas' | 'tv' | 'replay';

export type AlgoMode = 'live' | 'backdate';

export type AppTab = 'chart' | 'algo' | 'order' | 'positions';

export type OrderSide = 'LONG' | 'SHORT';

export type OrderType = 'MARKET' | 'LIMIT' | 'STOP_LIMIT';

export type SizeUnit = 'USD' | 'BTC';

export type SignalDirection = 'LONG' | 'SHORT';

export type SignalOutcome = 'WIN' | 'LOSS' | 'OPEN';

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  ema5: number;
  isAlert?: boolean;
  sigDir?: SignalDirection | null;
}

export interface AlgoSignal {
  candleIndex: number;
  time: number;
  dir: SignalDirection;
  ema5: number;
  alertHigh: number;
  alertLow: number;
  entry: number;
  sl: number;
  tp1: number;
  tp2: number;
  distPct: number;
  outcome: SignalOutcome;
}

export interface BacktestSummary {
  total: number;
  wins: number;
  losses: number;
  open: number;
  winRate: number;
  netR: number;
  rangeLabel: string;
}

export interface Position {
  id: number;
  side: OrderSide;
  entry: number;
  margin: number;
  lev: number;
  qty: number;
  sl: number | null;
  tp: number | null;
  openedAt: number;
}

export interface PendingOrder {
  id: number;
  type: Exclude<OrderType, 'MARKET'>;
  side: OrderSide;
  price: number;
  stopPrice?: number | null;
  margin: number;
  lev: number;
  qty: number;
  sl: number | null;
  tp: number | null;
  createdAt: number;
}

export interface ClosedTrade {
  id: number;
  time: string;
  side: OrderSide;
  entry: number;
  exit: number;
  lev: number;
  qty: number;
  pnl: number;
  reason: string;
}

export interface WalletState {
  balance: number;
  positions: Position[];
  pending: PendingOrder[];
  history: ClosedTrade[];
}

export interface TraderProfile {
  name: string;
  email: string;
  mode: 'demo' | 'local';
}

export interface ToastMessage {
  id: number;
  text: string;
  kind: 'buy' | 'sell' | 'info' | 'err';
}
