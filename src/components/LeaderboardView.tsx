import { useState } from 'react';
import { ArrowLeft, Trophy } from 'lucide-react';
import type { LeaderboardPeriod, LeaderboardPlayer } from '../types';
import { CoinIcon } from './CoinBadge';

interface LeaderboardViewProps {
  players: LeaderboardPlayer[];
  currentUsername: string;
  onBack: () => void;
}

export function LeaderboardView({
  players,
  currentUsername,
  onBack,
}: LeaderboardViewProps) {
  const [period, setPeriod] = useState<LeaderboardPeriod>('weekly');

  const getPrize = (p: LeaderboardPlayer) => {
    if (period === 'weekly') return p.weeklyPrize;
    if (period === 'monthly') return p.monthlyPrize;
    return p.fulltimePrize;
  };

  const sorted = [...players].sort((a, b) => getPrize(b) - getPrize(a));

  const periods: Array<{ id: LeaderboardPeriod; label: string }> = [
    { id: 'weekly', label: 'Weekly' },
    { id: 'monthly', label: 'Monthly' },
    { id: 'fulltime', label: 'Fulltime' },
  ];

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center justify-between gap-3 border-b sm:border border-slate-700/60">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide">
            Leaderboard
          </h2>
        </div>
        <Trophy className="w-5 h-5 text-amber-400" />
      </div>

      {/* Period Filter */}
      <div className="max-w-md mx-auto grid grid-cols-3 gap-2">
        {periods.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setPeriod(item.id)}
            className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
              period === item.id
                ? 'bg-white text-[#0B345B] border-white shadow-sm'
                : 'bg-[#131C2E] text-slate-300 border-slate-700 hover:border-slate-500'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Leaderboard Table or Empty State */}
      {sorted.length === 0 ? (
        <div className="max-w-3xl mx-auto bg-[#131C2E] border border-slate-800 rounded-2xl py-14 px-6 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto">
            <Trophy className="w-7 h-7" />
          </div>
          <h3 className="font-display text-xl font-bold text-white">No Players Ranked Yet</h3>
          <p className="text-sm text-slate-400 max-w-sm mx-auto">
            Sign in and compete in BattleX tournaments to appear on the live leaderboard.
          </p>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto bg-[#131C2E] border border-slate-800 rounded-2xl overflow-hidden">
          <div className="grid grid-cols-12 px-4 sm:px-6 py-3.5 bg-[#0E1625] border-b border-slate-800 text-xs font-semibold text-slate-300">
            <div className="col-span-3">Position</div>
            <div className="col-span-6">Player Name</div>
            <div className="col-span-3 text-right">Prize</div>
          </div>

          <div className="divide-y divide-slate-800/70">
            {sorted.map((player, index) => {
              const rank = index + 1;
              const isSelf = player.username === currentUsername;
              const prize = getPrize(player);

              return (
                <div
                  key={player.uid}
                  className={`grid grid-cols-12 items-center px-4 sm:px-6 py-3.5 text-sm transition-colors ${
                    isSelf ? 'bg-[#0B345B]/50' : 'hover:bg-slate-800/30'
                  }`}
                >
                  <div className="col-span-3 font-mono font-bold tabular-nums text-slate-200">
                    {rank <= 3 ? (
                      <span className="text-amber-400">#{rank}</span>
                    ) : (
                      <span>{rank}</span>
                    )}
                  </div>
                  <div className="col-span-6 font-medium text-white truncate pr-2">
                    {player.username}
                    {isSelf && <span className="ml-2 text-xs text-amber-400">(You)</span>}
                  </div>
                  <div className="col-span-3 flex items-center justify-end gap-1.5 font-mono font-bold text-white tabular-nums">
                    <CoinIcon size={15} />
                    <span>{prize}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
