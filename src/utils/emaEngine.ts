import type {
  AlgoSignal,
  BacktestSummary,
  Candle,
  SignalDirection,
  SignalOutcome,
  Timeframe,
} from '../types/trading';

export const DEFAULT_PRICE = 96420.5;

export const TIMEFRAME_OPTIONS: {value: Timeframe; label: string; binance: string}[] = [
  {value: '1', label: '1m', binance: '1m'},
  {value: '5', label: '5m', binance: '5m'},
  {value: '15', label: '15m', binance: '15m'},
  {value: '60', label: '1H', binance: '1h'},
  {value: '240', label: '4H', binance: '4h'},
  {value: 'D', label: '1D', binance: '1d'},
];

export const BACKDATE_PRESETS: {id: string; label: string; hours: number}[] = [
  {id: '24h', label: 'Last 24H', hours: 24},
  {id: '3d', label: '3 Days', hours: 72},
  {id: '7d', label: '7 Days', hours: 168},
  {id: '30d', label: '30 Days', hours: 720},
];

export function tfToBinance(tf: Timeframe): string {
  const match = TIMEFRAME_OPTIONS.find((item) => item.value === tf);
  return match ? match.binance : '5m';
}

export function fmtPrice(val: number): string {
  if (!Number.isFinite(val)) return '0.00';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function fmtUSD(val: number, signed = false): string {
  if (!Number.isFinite(val)) return '$0.00';
  const sign = signed ? (val >= 0 ? '+' : '-') : val < 0 ? '-' : '';
  return `${sign}$${Math.abs(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function fmtTimestamp(ms: number): string {
  const d = new Date(ms);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function computeEMA5(candles: Candle[]): Candle[] {
  if (!candles.length) return [];
  const k = 2 / (5 + 1);
  let ema = candles[0].close;
  return candles.map((c, idx) => {
    ema = idx === 0 ? c.close : c.close * k + ema * (1 - k);
    return {
      ...c,
      ema5: ema,
      isAlert: false,
      sigDir: null,
    };
  });
}

export function scanSignals(rawCandles: Candle[]): {
  candles: Candle[];
  signals: AlgoSignal[];
} {
  const candles = computeEMA5(rawCandles);
  const signals: AlgoSignal[] = [];

  for (let i = 6; i < candles.length - 1; i++) {
    const alert = candles[i];
    const next = candles[i + 1];
    let dir: SignalDirection | null = null;

    // Core Soma 5 EMA Setup:
    // Short alert candle completely above EMA 5, triggered when next low breaks below alert low
    // Long alert candle completely below EMA 5, triggered when next high breaks above alert high
    if (alert.low > alert.ema5 && next.low < alert.low) {
      dir = 'SHORT';
    } else if (alert.high < alert.ema5 && next.high > alert.high) {
      dir = 'LONG';
    }

    if (!dir) continue;

    alert.isAlert = true;
    alert.sigDir = dir;

    const entry = dir === 'SHORT' ? alert.low : alert.high;
    const rawSl = dir === 'SHORT' ? alert.high : alert.low;
    const risk = Math.max(entry * 0.003, Math.abs(rawSl - entry));
    const sl = dir === 'SHORT' ? entry + risk : entry - risk;
    const tp1 = dir === 'SHORT' ? entry - risk * 2 : entry + risk * 2;
    const tp2 = dir === 'SHORT' ? entry - risk * 3 : entry + risk * 3;
    const distPct = ((alert.close - alert.ema5) / alert.ema5) * 100;

    let outcome: SignalOutcome = 'OPEN';
    for (let j = i + 1; j < candles.length; j++) {
      const bar = candles[j];
      if (dir === 'SHORT') {
        if (bar.high >= sl) {
          outcome = 'LOSS';
          break;
        }
        if (bar.low <= tp1) {
          outcome = 'WIN';
          break;
        }
      } else {
        if (bar.low <= sl) {
          outcome = 'LOSS';
          break;
        }
        if (bar.high >= tp1) {
          outcome = 'WIN';
          break;
        }
      }
    }

    signals.push({
      candleIndex: i,
      time: alert.time,
      dir,
      ema5: alert.ema5,
      alertHigh: alert.high,
      alertLow: alert.low,
      entry,
      sl,
      tp1,
      tp2,
      distPct,
      outcome,
    });
  }

  return {candles, signals};
}

export function buildActiveSignal(
  candles: Candle[],
  signals: AlgoSignal[],
  maxIdx: number
): AlgoSignal | null {
  if (!candles.length) return null;
  const clampedIdx = Math.max(0, Math.min(maxIdx, candles.length - 1));
  const priorSignals = signals.filter((s) => s.candleIndex <= clampedIdx);
  if (priorSignals.length > 0) {
    return priorSignals[priorSignals.length - 1];
  }

  const last = candles[clampedIdx];
  const dir: SignalDirection = last.close >= last.ema5 ? 'SHORT' : 'LONG';
  const entry = last.close;
  const risk = Math.max(entry * 0.004, Math.abs(last.high - last.low) * 1.15);
  return {
    candleIndex: clampedIdx,
    time: last.time,
    dir,
    ema5: last.ema5,
    alertHigh: last.high,
    alertLow: last.low,
    entry,
    sl: dir === 'SHORT' ? entry + risk : entry - risk,
    tp1: dir === 'SHORT' ? entry - risk * 2 : entry + risk * 2,
    tp2: dir === 'SHORT' ? entry - risk * 3 : entry + risk * 3,
    distPct: ((last.close - last.ema5) / last.ema5) * 100,
    outcome: 'OPEN',
  };
}

export function summarizeBacktest(
  signals: AlgoSignal[],
  rangeLabel: string
): BacktestSummary {
  const wins = signals.filter((s) => s.outcome === 'WIN').length;
  const losses = signals.filter((s) => s.outcome === 'LOSS').length;
  const open = signals.filter((s) => s.outcome === 'OPEN').length;
  const closed = wins + losses;
  const winRate = closed > 0 ? (wins / closed) * 100 : 0;
  const netR = wins * 2 - losses;
  return {
    total: signals.length,
    wins,
    losses,
    open,
    winRate,
    netR,
    rangeLabel,
  };
}

export function generateFallbackCandles(
  count: number,
  startMs: number,
  endMs: number,
  anchor: number
): Candle[] {
  const data: Candle[] = [];
  const step = Math.max(60000, Math.floor((endMs - startMs) / Math.max(1, count)));
  let p = anchor * 0.988;

  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i * 0.42) * 260 + Math.cos(i * 0.19) * 190;
    const impulse = ((i * 73) % 19 - 9) * 22;
    const open = p;
    const close = i === count - 1 ? anchor : Math.max(30000, open + wave * 0.25 + impulse);
    const wickBoost = i % 11 === 0 ? 290 : 120;
    const high = Math.max(open, close) + Math.abs(Math.sin(i * 1.13)) * wickBoost + 28;
    const low = Math.min(open, close) - Math.abs(Math.cos(i * 0.87)) * wickBoost - 28;
    data.push({
      time: startMs + i * step,
      open,
      high,
      low,
      close,
      ema5: close,
    });
    p = close;
  }

  return data;
}

export async function fetchBTCKlines(
  tf: Timeframe,
  limit = 120,
  startMs?: number,
  endMs?: number,
  fallbackAnchor = DEFAULT_PRICE
): Promise<{candles: Candle[]; source: 'live' | 'simulated'}> {
  const interval = tfToBinance(tf);
  let url = `https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=${interval}&limit=${limit}`;
  if (startMs) url += `&startTime=${Math.floor(startMs)}`;
  if (endMs) url += `&endTime=${Math.floor(endMs)}`;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {signal: controller.signal});
    window.clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = (await res.json()) as unknown[];
    if (!Array.isArray(raw) || raw.length < 15) throw new Error('Insufficient data');

    const parsed: Candle[] = raw.map((entry) => {
      const k = entry as [number, string, string, string, string];
      return {
        time: k[0],
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
        ema5: parseFloat(k[4]),
      };
    });

    return {candles: parsed, source: 'live'};
  } catch {
    const end = endMs ?? Date.now();
    const tfMinutes =
      tf === '1' ? 1 : tf === '5' ? 5 : tf === '15' ? 15 : tf === '60' ? 60 : tf === '240' ? 240 : 1440;
    const start = startMs ?? end - limit * tfMinutes * 60 * 1000;
    return {
      candles: generateFallbackCandles(limit, start, end, fallbackAnchor),
      source: 'simulated',
    };
  }
}

export async function fetchBTCTickerPrice(): Promise<number | null> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch('https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT', {
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as {price?: string};
    const p = data.price ? parseFloat(data.price) : NaN;
    return Number.isFinite(p) ? p : null;
  } catch {
    return null;
  }
}

export function estimateLiquidationPrice(
  entry: number,
  leverage: number,
  side: 'LONG' | 'SHORT'
): number {
  if (entry <= 0 || leverage <= 0) return 0;
  const maintenance = 0.004;
  if (side === 'LONG') {
    return Math.max(0, entry * (1 - 1 / leverage + maintenance));
  }
  return entry * (1 + 1 / leverage - maintenance);
}
