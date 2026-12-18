import { ArrowLeft, Search, Lock, CheckCircle2, KeyRound } from 'lucide-react';
import type { Contest, MatchEntry } from '../types';
import { CoinIcon } from './CoinBadge';

interface ContestsListViewProps {
  title: string;
  mode: 'category' | 'myMatches';
  activeTab: 'ongoing' | 'upcoming' | 'resulted';
  onTabChange: (tab: 'ongoing' | 'upcoming' | 'resulted') => void;
  contests: Contest[];
  myEntries: MatchEntry[];
  matchControls?: Record<string, boolean>;
  isModeDisabled?: boolean;
  isAdmin?: boolean;
  onBack: () => void;
  onOpenDetails: (contestId: string) => void;
  onJoinContest: (contestId: string) => void;
}

function entryMatchesContest(entry: MatchEntry, contest: Contest): boolean {
  const cKey = contest.cycleId || contest.id;
  if (entry.contestId === cKey) return true;
  if (entry.contestId === contest.id && entry.scheduleLabel === contest.scheduleLabel) {
    return true;
  }
  return false;
}

export function ContestsListView({
  title,
  mode,
  activeTab,
  onTabChange,
  contests,
  myEntries,
  matchControls = {},
  isModeDisabled = false,
  isAdmin = false,
  onBack,
  onOpenDetails,
  onJoinContest,
}: ContestsListViewProps) {
  const visibleContests = contests.filter((c) => {
    if (mode === 'myMatches') {
      const hasEntry = myEntries.some((e) => entryMatchesContest(e, c));
      return hasEntry && c.status === activeTab;
    }
    if (!isAdmin && (isModeDisabled || matchControls[c.id] === false)) {
      return false;
    }
    return c.status === activeTab;
  });

  const tabs: Array<{ id: 'ongoing' | 'upcoming' | 'resulted'; label: string }> = [
    { id: 'ongoing', label: 'Ongoing' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'resulted', label: 'Resulted' },
  ];

  return (
    <div className="space-y-4 pb-8">
      {/* Sub-header */}
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center gap-3 border-b sm:border border-slate-700/60">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide truncate">
          {title}
        </h2>
      </div>

      {/* Segmented Tabs */}
      <div className="grid grid-cols-3 bg-[#131C2E] border border-slate-800 rounded-xl p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={`min-h-[44px] rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#0B345B] text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Empty State */}
      {visibleContests.length === 0 ? (
        <div className="bg-[#131C2E] border border-slate-800 rounded-2xl py-16 px-6 text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-slate-800/80 text-sky-400 flex items-center justify-center mx-auto">
            <Search className="w-8 h-8" />
          </div>
          <h3 className="font-display text-xl font-bold text-white">
            {mode === 'category' && isModeDisabled && !isAdmin
              ? 'Mode Turned OFF by Admin'
              : 'Matches Not Found!'}
          </h3>
          <p className="text-sm text-slate-400 max-w-sm mx-auto">
            {mode === 'myMatches'
              ? `You have no ${activeTab} matches right now. Join a tournament from Home to see it here.`
              : mode === 'category' && isModeDisabled && !isAdmin
              ? 'Admin has temporarily turned off this game mode. Please check other active modes from Home.'
              : activeTab === 'resulted'
              ? 'Finished matches move automatically to the next day in Upcoming, and your joined history stays in My Matches → Completed.'
              : `No ${activeTab} contests available in this mode right now. Check Upcoming for open rooms.`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleContests.map((contest) => {
            const contestKey = contest.cycleId || contest.id;
            const spotsLeft = Math.max(0, contest.totalSpots - contest.filledSpots);
            const isFull = spotsLeft === 0;
            const contestEntries = myEntries.filter((e) => entryMatchesContest(e, contest));
            const isJoined = contestEntries.length > 0;
            const canBookMore =
              contest.status === 'upcoming' &&
              !isFull &&
              contestEntries.length > 0 &&
              contestEntries.length < contest.teamSize;
            const progressPct = Math.min(
              100,
              Math.round((contest.filledSpots / Math.max(1, contest.totalSpots)) * 100)
            );

            const isMatchOff = isModeDisabled || matchControls[contest.id] === false;

            return (
              <div
                key={contestKey}
                className={`bg-white text-slate-900 rounded-2xl overflow-hidden border shadow-sm flex flex-col ${
                  isMatchOff ? 'border-rose-400 opacity-80' : 'border-slate-200'
                }`}
              >
                {/* Contest Banner */}
                <button
                  type="button"
                  onClick={() => onOpenDetails(contestKey)}
                  className={`relative h-36 sm:h-40 w-full text-left bg-gradient-to-br ${contest.accentColor} overflow-hidden cursor-pointer`}
                >
                  {contest.bannerImage && (
                    <img
                      src={contest.bannerImage}
                      alt={contest.bannerTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-75"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/50 to-transparent" />
                  <div className="relative z-10 h-full p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold tracking-wider text-amber-400">
                        BATTLEX TOURNAMENT · #{contest.id}
                      </span>
                      <span
                        className={`text-[10px] font-extrabold tracking-wider uppercase ${
                          isMatchOff
                            ? 'text-rose-300'
                            : contest.status === 'ongoing'
                            ? 'text-emerald-300'
                            : contest.status === 'resulted'
                            ? 'text-slate-300'
                            : 'text-sky-200'
                        }`}
                      >
                        {isMatchOff
                          ? 'OFF BY ADMIN'
                          : contest.status === 'ongoing'
                          ? 'LIVE NOW'
                          : contest.status === 'resulted'
                          ? 'COMPLETED'
                          : 'DAILY AUTO'}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-tight">
                        {contest.bannerTitle}
                      </h3>
                      <p className="text-[11px] text-slate-200 line-clamp-2 mt-0.5">
                        {contest.bannerSubtitle}
                      </p>
                    </div>
                  </div>
                </button>

                {/* Contest Body */}
                <div className="p-4 space-y-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(contestKey)}
                      className="text-left w-full cursor-pointer group"
                    >
                      <h4 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-[#0B345B] transition-colors leading-snug">
                        {contest.title}
                      </h4>
                      <p className="text-xs text-slate-500 mt-1">
                        Time: <span className="font-medium text-slate-700">{contest.scheduleLabel}</span>
                      </p>
                    </button>

                    {/* Room Credentials status if user joined */}
                    {isJoined && (
                      <div
                        className={`rounded-xl p-3 flex items-center justify-between gap-2 text-xs border ${
                          contest.roomId
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : 'bg-sky-50 border-sky-200 text-sky-900'
                        }`}
                      >
                        <div className="flex items-center gap-2 font-semibold">
                          <KeyRound className="w-4 h-4 shrink-0" />
                          {contest.roomId ? (
                            <span>
                              Room ID: <strong className="font-mono">{contest.roomId}</strong> ·
                              Pass: <strong className="font-mono">{contest.roomPass}</strong>
                            </span>
                          ) : (
                            <span>Room Details: Coming Soon (ID & Password unlock before match)</span>
                          )}
                        </div>
                        {contestEntries.length > 0 && (
                          <span className="font-bold whitespace-nowrap">
                            {contestEntries.length === 1
                              ? `Team ${contestEntries[0].teamNumber}-${contestEntries[0].positionSlot}`
                              : `${contestEntries.length} Slots`}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Winner Summary for Resulted */}
                    {contest.status === 'resulted' && contest.winnerSummary && (
                      <div className="bg-slate-100 rounded-xl p-3 text-xs text-slate-700 font-medium">
                        {contest.winnerSummary}
                      </div>
                    )}

                    {/* 3-Column Metrics */}
                    <div className="grid grid-cols-3 gap-2 pt-1 text-center border-t border-slate-100">
                      <div className="py-1.5">
                        <div className="text-[11px] font-semibold text-slate-500">PRIZE POOL</div>
                        <div className="mt-1 inline-flex items-center justify-center gap-1 font-bold text-slate-900 tabular-nums text-sm">
                          <CoinIcon size={14} />
                          {contest.prizePool}
                        </div>
                      </div>
                      <div className="py-1.5">
                        <div className="text-[11px] font-semibold text-slate-500">PER KILL</div>
                        <div className="mt-1 inline-flex items-center justify-center gap-1 font-bold text-slate-900 tabular-nums text-sm">
                          <CoinIcon size={14} />
                          {contest.perKill}
                        </div>
                      </div>
                      <div className="py-1.5">
                        <div className="text-[11px] font-semibold text-slate-500">ENTRY FEE</div>
                        <div className="mt-1 inline-flex items-center justify-center gap-1 font-bold text-slate-900 tabular-nums text-sm">
                          {contest.entryFee === 0 ? (
                            <span className="text-emerald-700">FREE</span>
                          ) : (
                            <>
                              <CoinIcon size={14} />
                              {contest.entryFee}
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center border-t border-slate-100 pt-2">
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">TYPE</div>
                        <div className="text-xs font-bold text-slate-800 mt-0.5">
                          {contest.matchType}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">PER PLAYER</div>
                        <div className="text-xs font-bold text-slate-800 mt-0.5 tabular-nums">
                          {contest.entryFee}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">MAP</div>
                        <div className="text-xs font-bold text-slate-800 mt-0.5">
                          {contest.mapName}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Progress & Join CTA */}
                  <div className="pt-2 space-y-2 border-t border-slate-100">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1 space-y-1.5">
                        <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isFull ? 'bg-slate-400' : 'bg-[#0B345B]'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                          <span>
                            {isFull ? 'Only 0 Spot Left' : `Only ${spotsLeft} Spot Left`}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {contest.filledSpots}/{contest.totalSpots}
                          </span>
                        </div>
                      </div>

                      {contest.status === 'upcoming' ? (
                        isJoined ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {canBookMore && (
                              <button
                                type="button"
                                onClick={() => onJoinContest(contestKey)}
                                className="px-3 min-h-[44px] rounded-xl bg-[#0B345B] hover:bg-[#0f4578] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                              >
                                +Slot
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenDetails(contestKey)}
                              className="px-4 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              Room Details
                            </button>
                          </div>
                        ) : isFull ? (
                          <button
                            type="button"
                            disabled
                            className="px-4 min-h-[44px] rounded-xl bg-slate-400 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-not-allowed"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            Joining Full
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onJoinContest(contestKey)}
                            className="px-6 min-h-[44px] rounded-xl bg-[#0B345B] hover:bg-[#0f4578] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                          >
                            Join
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenDetails(contestKey)}
                          className="px-4 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Details
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
