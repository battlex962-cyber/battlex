import { useEffect, useState } from 'react';
import { BattleXMark } from './CoinBadge';

export function SplashOverlay({ appName = 'BattleX' }: { appName?: string }) {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), 700);
    const hideTimer = window.setTimeout(() => setVisible(false), 1050);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      onClick={() => setVisible(false)}
      className={`fixed inset-0 z-50 bg-[#0B345B] flex flex-col items-center justify-center transition-opacity duration-300 cursor-pointer ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center gap-4">
        <BattleXMark className="w-24 h-24 rounded-3xl shadow-2xl border border-indigo-400/30" />
        <h1 className="font-display text-3xl font-bold tracking-wide text-white">
          {appName}
        </h1>
      </div>
    </div>
  );
}
