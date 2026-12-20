import React, {useEffect, useRef, useState} from 'react';
import type {Timeframe} from '../types/trading';

interface TradingViewChartProps {
  timeframe: Timeframe;
  onSwitchToCanvas: () => void;
}

declare global {
  interface Window {
    TradingView?: {
      widget: new (config: Record<string, unknown>) => unknown;
    };
  }
}

export const TradingViewChart: React.FC<TradingViewChartProps> = ({
  timeframe,
  onSwitchToCanvas,
}) => {
  const containerId = 'tradingview_soma_btc';
  const containerRef = useRef<HTMLDivElement>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let attempts = 0;
    let cancelled = false;

    const mountWidget = () => {
      if (cancelled) return;
      const el = containerRef.current;
      if (!el) return;

      if (window.TradingView?.widget) {
        setUnavailable(false);
        el.innerHTML = '';
        new window.TradingView.widget({
          autosize: true,
          symbol: 'BINANCE:BTCUSDT',
          interval: timeframe,
          timezone: 'Asia/Kolkata',
          theme: 'dark',
          style: '1',
          locale: 'en',
          toolbar_bg: '#131722',
          enable_publishing: false,
          hide_top_toolbar: false,
          hide_side_toolbar: true,
          allow_symbol_change: true,
          save_image: false,
          withdateranges: true,
          container_id: containerId,
          studies: ['MAExp@tv-basicstudies', 'RSI@tv-basicstudies', 'Volume@tv-basicstudies'],
          studies_overrides: {
            'moving average exponential.length': 5,
            'moving average exponential.color': '#f59e0b',
          },
        });
      } else if (attempts < 10) {
        attempts += 1;
        window.setTimeout(mountWidget, 350);
      } else {
        setUnavailable(true);
      }
    };

    mountWidget();

    return () => {
      cancelled = true;
    };
  }, [timeframe]);

  if (unavailable) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center rounded-xl bg-[#0b0e14] p-6 text-center">
        <p className="text-sm font-medium text-slate-200">TradingView widget unavailable offline</p>
        <p className="mt-1.5 max-w-xs text-xs text-slate-400">
          Switch to the built-in 5 EMA Canvas chart to continue viewing candles, signals, and replay levels.
        </p>
        <button
          onClick={onSwitchToCanvas}
          className="mt-4 min-h-[44px] rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 whitespace-nowrap shrink-0"
        >
          Open 5 EMA Canvas
        </button>
      </div>
    );
  }

  return <div id={containerId} ref={containerRef} className="h-full w-full overflow-hidden rounded-xl bg-[#0b0e14]" />;
};
