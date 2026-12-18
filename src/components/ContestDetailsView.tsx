import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Users,
  X,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  KeyRound,
  Shield,
  CalendarClock,
  Coins,
  RotateCcw,
  Power,
  Trophy,
} from 'lucide-react';
import type {
  Contest,
  ContestResultSummary,
  ContestResultWinnerRow,
  MatchEntry,
  UserProfile,
} from '../types';
import { formatScheduleLabelFromIso, parseScheduleToDatetimeLocal } from '../lib/firebase';
import { CoinIcon } from './CoinBadge';
import { AdminPublishResultCard, type PublishResultPayload } from './AdminPublishResultCard';

interface ContestDetailsViewProps {
  contest: Contest;
  myEntry?: MatchEntry;
  myContestEntries?: MatchEntry[];
  roomCredentials?: { roomId: string; roomPass: string } | null;
  contestResult?: ContestResultSummary | null;
  resultWinners?: ContestResultWinnerRow[];
  usersList?: UserProfile[];
  justJoined?: boolean;
  isAdmin?: boolean;
  isMatchEnabled?: boolean;
  isModeEnabled?: boolean;
  onToggleMatch?: (contestId: string, nextEnabled: boolean) => Promise<void>;
  onPublishResult?: (
    params: PublishResultPayload
  ) => Promise<{ creditedPlayers: number; totalCoinsCredited: number }>;
  onPublishRoom?: (
    contestId: string,
    roomId: string,
    roomPass: string
  ) => Promise<{ notifiedCount: number } | void>;
  onUpdateSchedule?: (
    contestId: string,
    scheduleLabel: string,
    scheduledAtIso: string
  ) => Promise<void>;
  onUpdatePricing?: (
    contestId: string,
    prizePool: number,
    perKill: number,
    entryFee: number
  ) => Promise<void>;
  onResetNextDay?: (contest: Contest) => Promise<void>;
  onBack: () => void;
  onStartJoin: () => void;
}

function formatCountdown(totalSec: number): string {
  if (totalSec <= 0) return '0d 0h 0m 0s';
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${d}d ${h}h ${m}m ${s}s`;
}

export function ContestDetailsView({
  contest,
  myEntry,
  myContestEntries = [],
  roomCredentials,
  contestResult = null,
  resultWinners = [],
  usersList = [],
  justJoined = false,
  isAdmin = false,
  isMatchEnabled = true,
  isModeEnabled = true,
  onToggleMatch,
  onPublishResult,
  onPublishRoom,
  onUpdateSchedule,
  onUpdatePricing,
  onResetNextDay,
  onBack,
  onStartJoin,
}: ContestDetailsViewProps) {
  const [secondsLeft, setSecondsLeft] = useState(contest.countdownSeconds);
  const [showJoinings, setShowJoinings] = useState(false);
  const [copiedField, setCopiedField] = useState<'id' | 'pass' | null>(null);

  // Admin editor state
  const [adminRoomId, setAdminRoomId] = useState(roomCredentials?.roomId || contest.roomId || '');
  const [adminRoomPass, setAdminRoomPass] = useState(
    roomCredentials?.roomPass || contest.roomPass || ''
  );
  const [savingRoom, setSavingRoom] = useState(false);
  const [roomSavedMsg, setRoomSavedMsg] = useState('');

  const [adminDatetimeLocal, setAdminDatetimeLocal] = useState(() =>
    parseScheduleToDatetimeLocal(contest.scheduleLabel, contest.scheduledAtIso)
  );
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleSavedMsg, setScheduleSavedMsg] = useState('');

  const [adminPrizePool, setAdminPrizePool] = useState(String(contest.prizePool));
  const [adminPerKill, setAdminPerKill] = useState(String(contest.perKill));
  const [adminEntryFee, setAdminEntryFee] = useState(String(contest.entryFee));
  const [savingPricing, setSavingPricing] = useState(false);
  const [pricingSavedMsg, setPricingSavedMsg] = useState('');
  const [resettingNextDay, setResettingNextDay] = useState(false);
  const [resetSavedMsg, setResetSavedMsg] = useState('');
  const [togglingMatch, setTogglingMatch] = useState(false);

  useEffect(() => {
    setSecondsLeft(contest.countdownSeconds);
  }, [contest.id, contest.countdownSeconds]);

  useEffect(() => {
    setAdminRoomId(roomCredentials?.roomId || contest.roomId || '');
    setAdminRoomPass(roomCredentials?.roomPass || contest.roomPass || '');
  }, [roomCredentials?.roomId, roomCredentials?.roomPass, contest.roomId, contest.roomPass]);

  useEffect(() => {
    setAdminDatetimeLocal(
      parseScheduleToDatetimeLocal(contest.scheduleLabel, contest.scheduledAtIso)
    );
  }, [contest.id, contest.scheduleLabel, contest.scheduledAtIso]);

  useEffect(() => {
    setAdminPrizePool(String(contest.prizePool));
    setAdminPerKill(String(contest.perKill));
    setAdminEntryFee(String(contest.entryFee));
  }, [contest.id, contest.prizePool, contest.perKill, contest.entryFee]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft > 0]);

  const spotsLeft = Math.max(0, contest.totalSpots - contest.filledSpots);
  const isFull = spotsLeft === 0;
  const isBlockedByAdmin = !isMatchEnabled || !isModeEnabled;

  const displayRoomId = roomCredentials?.roomId || contest.roomId || '';
  const displayRoomPass = roomCredentials?.roomPass || contest.roomPass || '';
  const bookedEntries = myContestEntries.length > 0 ? myContestEntries : myEntry ? [myEntry] : [];
  const showRoomSection = bookedEntries.length > 0 || isAdmin;
  const canBookMore =
    contest.status === 'upcoming' &&
    !isFull &&
    !isBlockedByAdmin &&
    bookedEntries.length < contest.teamSize;

  const handleCopy = async (field: 'id' | 'pass', value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    }
  };

  const handleAdminPublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onPublishRoom || !adminRoomId.trim() || !adminRoomPass.trim()) return;
    setSavingRoom(true);
    setRoomSavedMsg('');
    try {
      const targetCycleId = contest.cycleId || contest.id;
      const result = await onPublishRoom(targetCycleId, adminRoomId.trim(), adminRoomPass.trim());
      const count = result && typeof result === 'object' ? result.notifiedCount : 0;
      setRoomSavedMsg(
        count > 0
          ? `Room ID & Password published! Notification sent to ${count} joined player(s).`
          : 'Room ID & Password published! (Players who join can see them immediately.)'
      );
    } finally {
      setSavingRoom(false);
    }
  };

  const handleAdminSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateSchedule || !adminDatetimeLocal) return;
    const formattedLabel = formatScheduleLabelFromIso(adminDatetimeLocal);
    if (!formattedLabel) return;
    setSavingSchedule(true);
    setScheduleSavedMsg('');
    try {
      await onUpdateSchedule(contest.id, formattedLabel, adminDatetimeLocal);
      setScheduleSavedMsg(`Match date & time updated to ${formattedLabel}.`);
      window.setTimeout(() => setScheduleSavedMsg(''), 3500);
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleAdminSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdatePricing) return;
    const nextPrize = Math.max(0, Math.round(Number(adminPrizePool) || 0));
    const nextKill = Math.max(0, Math.round(Number(adminPerKill) || 0));
    const nextEntry = Math.max(0, Math.round(Number(adminEntryFee) || 0));
    setSavingPricing(true);
    setPricingSavedMsg('');
    try {
      await onUpdatePricing(contest.id, nextPrize, nextKill, nextEntry);
      setPricingSavedMsg(
        `Coins updated! Prize Pool: ${nextPrize}, Per Kill: ${nextKill}, Entry Fee: ${nextEntry}.`
      );
      window.setTimeout(() => setPricingSavedMsg(''), 3500);
    } finally {
      setSavingPricing(false);
    }
  };

  const handleAdminResetNextDay = async () => {
    if (!onResetNextDay) return;
    setResettingNextDay(true);
    setResetSavedMsg('');
    try {
      await onResetNextDay(contest);
      setResetMsgSafely();
    } finally {
      setResettingNextDay(false);
    }
  };

  const setResetMsgSafely = () => {
    setResetSavedMsg('Reset done! Match moved to next day with 0 filled slots & fresh Room ID.');
    window.setTimeout(() => setResetSavedMsg(''), 4000);
  };

  const handleAdminToggleMatch = async () => {
    if (!onToggleMatch) return;
    setTogglingMatch(true);
    try {
      await onToggleMatch(contest.id, !isMatchEnabled);
    } finally {
      setTogglingMatch(false);
    }
  };

  return (
    <div className="space-y-4 pb-24 sm:pb-10">
      {/* Top Bar */}
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center gap-3 border-b sm:border border-slate-700/60">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to contests"
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide truncate">
          Contest Details #{contest.id}
        </h2>
      </div>

      {justJoined && (
        <div className="bg-white text-emerald-700 border border-emerald-200 rounded-2xl px-4 py-3 flex items-center justify-center gap-2.5 shadow-sm">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span className="text-sm sm:text-base font-bold">Joined Successfully</span>
        </div>
      )}

      {/* Main Layout */}
      <div className="bg-white text-slate-900 rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
        {/* Banner */}
        <div className={`relative h-44 sm:h-56 w-full bg-gradient-to-br ${contest.accentColor}`}>
          {contest.bannerImage && (
            <img
              src={contest.bannerImage}
              alt={contest.bannerTitle}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-80"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
          <div className="absolute bottom-4 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-xs font-bold tracking-wider text-amber-400">
                {contest.categoryLabel} · #{contest.id}
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                {contest.bannerTitle}
              </h3>
            </div>
            {contest.status === 'upcoming' && (
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-amber-300 bg-black/50 px-3 py-1.5 rounded-lg tabular-nums self-start sm:self-auto">
                <Clock className="w-3.5 h-3.5" />
                Time Left: {formatCountdown(secondsLeft)}
              </div>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-6">
          {/* Official Match Result & Winners Board (visible to all signed-in players when published) */}
          {(contestResult || resultWinners.length > 0) && (
            <div className="bg-gradient-to-br from-amber-50 via-white to-emerald-50 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                    <Trophy className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 leading-tight">
                      Official Match Result
                    </h4>
                    {contestResult?.updatedAtLabel && (
                      <p className="text-[11px] text-slate-500">
                        Published: {contestResult.updatedAtLabel}
                      </p>
                    )}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">
                  RESULT DECLARED
                </span>
              </div>

              {contestResult?.winnerSummary && (
                <div className="bg-white border border-amber-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-bold text-amber-950">
                  {contestResult.winnerSummary}
                </div>
              )}

              {resultWinners.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                  <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-slate-100 text-[11px] font-bold text-slate-600 uppercase">
                    <span className="col-span-2">Rank</span>
                    <span className="col-span-5">Player / Slot</span>
                    <span className="col-span-2 text-center">Kills</span>
                    <span className="col-span-3 text-right">Prize</span>
                  </div>
                  {resultWinners.map((w) => (
                    <div
                      key={w.rowId}
                      className={`grid grid-cols-12 gap-2 px-3 py-2.5 items-center text-xs sm:text-sm ${
                        w.rank === 1 ? 'bg-amber-50/70' : ''
                      }`}
                    >
                      <span className="col-span-2 font-mono font-extrabold text-slate-900">
                        #{w.rank}
                      </span>
                      <div className="col-span-5 min-w-0">
                        <div className="font-bold text-slate-900 truncate">{w.inGameName}</div>
                        <div className="text-[11px] text-slate-500 truncate">{w.teamLabel}</div>
                      </div>
                      <span className="col-span-2 text-center font-mono font-semibold text-slate-800">
                        {w.kills}
                      </span>
                      <span className="col-span-3 text-right font-mono font-bold text-emerald-700 inline-flex items-center justify-end gap-1 tabular-nums">
                        <CoinIcon size={13} />
                        {w.prizeCoins}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {contestResult?.notes && (
                <p className="text-xs text-slate-600 italic">Note: {contestResult.notes}</p>
              )}
            </div>
          )}

          {/* Room Details Card (visible after joining or for Admin) */}
          {showRoomSection && (
            <div className="space-y-3 pb-4 border-b border-slate-200">
              <div className="text-center space-y-0.5">
                <h4 className="font-display text-xl sm:text-2xl font-bold text-sky-600">
                  Room Details
                </h4>
                {bookedEntries.length > 0 && (
                  <p className="text-xs text-slate-500">
                    Your Slot{bookedEntries.length > 1 ? 's' : ''}:{' '}
                    {bookedEntries
                      .map((e) => `Team ${e.teamNumber}·${e.positionSlot} (${e.inGameName})`)
                      .join(', ')}
                  </p>
                )}
              </div>

              <div className="max-w-lg mx-auto space-y-2.5">
                <div className="flex items-center justify-between gap-3 border-2 border-slate-700 rounded-xl px-4 py-2.5 bg-slate-50">
                  <span className="text-xs sm:text-sm font-extrabold text-slate-900 w-24 shrink-0">
                    ID:
                  </span>
                  <span
                    className={`flex-1 font-mono text-sm font-semibold truncate ${
                      displayRoomId ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {displayRoomId || 'Coming Soon'}
                  </span>
                  <button
                    type="button"
                    disabled={!displayRoomId}
                    onClick={() => handleCopy('id', displayRoomId)}
                    aria-label="Copy Room ID"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {copiedField === 'id' ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 border-2 border-slate-700 rounded-xl px-4 py-2.5 bg-slate-50">
                  <span className="text-xs sm:text-sm font-extrabold text-slate-900 w-24 shrink-0">
                    PASSWORD:
                  </span>
                  <span
                    className={`flex-1 font-mono text-sm font-semibold truncate ${
                      displayRoomPass ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {displayRoomPass || 'Coming Soon'}
                  </span>
                  <button
                    type="button"
                    disabled={!displayRoomPass}
                    onClick={() => handleCopy('pass', displayRoomPass)}
                    aria-label="Copy Room Password"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {copiedField === 'pass' ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {isAdmin && onToggleMatch && (
                <div className="max-w-lg mx-auto mt-3 bg-slate-100 border border-slate-300 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Power className="w-4 h-4 text-[#0B345B]" />
                      <span>Admin: Match Visibility Control</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {!isModeEnabled
                        ? 'Parent mode is currently OFF in Admin Panel.'
                        : isMatchEnabled
                        ? 'Match is ON — players can view and join this match.'
                        : 'Match is OFF — hidden from players and joining is locked.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={togglingMatch}
                    onClick={handleAdminToggleMatch}
                    className={`px-4 min-h-[40px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                      isMatchEnabled
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-rose-600 hover:bg-rose-500 text-white'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    {togglingMatch
                      ? 'Saving...'
                      : isMatchEnabled
                      ? 'Match: ON'
                      : 'Match: OFF'}
                  </button>
                </div>
              )}

              {isAdmin && onPublishRoom && (
                <form
                  onSubmit={handleAdminPublish}
                  className="max-w-lg mx-auto mt-4 bg-[#0B345B]/5 border border-[#0B345B]/20 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0B345B]">
                    <Shield className="w-4 h-4" />
                    <span>Admin: Set Room ID & Password for Joined Players</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={adminRoomId}
                      onChange={(e) => setAdminRoomId(e.target.value)}
                      placeholder="Enter Custom Room ID"
                      className="min-h-[42px] px-3 rounded-lg bg-white border border-slate-300 text-sm font-mono text-slate-900"
                    />
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={adminRoomPass}
                      onChange={(e) => setAdminRoomPass(e.target.value)}
                      placeholder="Enter Room Password"
                      className="min-h-[42px] px-3 rounded-lg bg-white border border-slate-300 text-sm font-mono text-slate-900"
                    />
                  </div>
                  {roomSavedMsg && (
                    <p className="text-xs font-semibold text-emerald-700">{roomSavedMsg}</p>
                  )}
                  <button
                    type="submit"
                    disabled={savingRoom}
                    className="w-full min-h-[44px] rounded-xl bg-[#0B345B] hover:bg-[#0f4578] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" />
                    {savingRoom ? 'Publishing...' : 'Publish Room ID & Password'}
                  </button>
                </form>
              )}

              {isAdmin && onUpdateSchedule && (
                <form
                  onSubmit={handleAdminSaveSchedule}
                  className="max-w-lg mx-auto mt-3 bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                    <CalendarClock className="w-4 h-4 text-amber-700" />
                    <span>Admin: Change Match Date & Time</span>
                  </div>
                  <div className="space-y-1.5">
                    <input
                      type="datetime-local"
                      required
                      value={adminDatetimeLocal}
                      onChange={(e) => setAdminDatetimeLocal(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-lg bg-white border border-amber-300 text-sm font-mono text-slate-900"
                    />
                    {adminDatetimeLocal && (
                      <p className="text-[11px] font-medium text-amber-900">
                        Display: {formatScheduleLabelFromIso(adminDatetimeLocal)}
                      </p>
                    )}
                  </div>
                  {scheduleSavedMsg && (
                    <p className="text-xs font-semibold text-emerald-700">{scheduleSavedMsg}</p>
                  )}
                  <button
                    type="submit"
                    disabled={savingSchedule || !adminDatetimeLocal}
                    className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <CalendarClock className="w-4 h-4" />
                    {savingSchedule ? 'Updating...' : 'Save Date & Time'}
                  </button>
                </form>
              )}

              {isAdmin && onUpdatePricing && (
                <form
                  onSubmit={handleAdminSavePricing}
                  className="max-w-lg mx-auto mt-3 bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                    <Coins className="w-4 h-4 text-emerald-700" />
                    <span>Admin: Change Coins (Prize Pool, Per Kill & Entry Fee)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-emerald-900">
                        PRIZE POOL
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={10000000}
                        required
                        value={adminPrizePool}
                        onChange={(e) => setAdminPrizePool(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-white border border-emerald-300 text-sm font-mono text-slate-900"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-emerald-900">
                        PER KILL
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000000}
                        required
                        value={adminPerKill}
                        onChange={(e) => setAdminPerKill(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-white border border-emerald-300 text-sm font-mono text-slate-900"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-emerald-900">
                        ENTRY FEE
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        required
                        value={adminEntryFee}
                        onChange={(e) => setAdminEntryFee(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-white border border-emerald-300 text-sm font-mono text-slate-900"
                      />
                    </div>
                  </div>
                  {pricingSavedMsg && (
                    <p className="text-xs font-semibold text-emerald-700">{pricingSavedMsg}</p>
                  )}
                  <button
                    type="submit"
                    disabled={savingPricing}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Coins className="w-4 h-4" />
                    {savingPricing ? 'Saving Coins...' : 'Save Coins'}
                  </button>
                </form>
              )}

              {isAdmin && onResetNextDay && contest.status !== 'resulted' && (
                <div className="max-w-lg mx-auto mt-3 bg-violet-50 border border-violet-200 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-violet-900">
                    <RotateCcw className="w-4 h-4 text-violet-700" />
                    <span>Admin: Daily Auto-Cycle & Next-Day Reset</span>
                  </div>
                  <p className="text-[11px] text-violet-800 leading-relaxed">
                    Match automatically reopens next day after completion. Or click below to reset
                    this match for tomorrow immediately (clears slots to 0/{contest.totalSpots} and
                    resets Room ID/Pass).
                  </p>
                  {resetSavedMsg && (
                    <p className="text-xs font-semibold text-emerald-700">{resetSavedMsg}</p>
                  )}
                  <button
                    type="button"
                    disabled={resettingNextDay}
                    onClick={handleAdminResetNextDay}
                    className="w-full min-h-[44px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {resettingNextDay ? 'Resetting for Next Day...' : 'Reset Match for Next Day'}
                  </button>
                </div>
              )}

              {isAdmin && onPublishResult && (
                <div className="max-w-lg mx-auto mt-3">
                  <AdminPublishResultCard
                    contest={contest}
                    usersList={usersList}
                    existingResult={contestResult}
                    variant="light"
                    onPublishResult={onPublishResult}
                  />
                </div>
              )}
            </div>
          )}

          <div className="space-y-1">
            <h4 className="text-base sm:text-lg font-bold text-slate-900">{contest.title}</h4>
            <p className="text-xs sm:text-sm text-slate-600">
              Match Schedule:{' '}
              <span className="font-semibold text-slate-800">{contest.scheduleLabel}</span>
            </p>
          </div>

          {/* Specs Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-xs text-slate-500">Team Format</div>
              <div className="font-bold text-slate-900 mt-0.5">{contest.matchType}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-xs text-slate-500">Map</div>
              <div className="font-bold text-slate-900 mt-0.5">{contest.mapName}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-xs text-slate-500">Match Type</div>
              <div className="font-bold text-slate-900 mt-0.5">{contest.paidType}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-xs text-slate-500">Entry Fee</div>
              <div className="font-bold text-slate-900 mt-0.5 inline-flex items-center gap-1 tabular-nums">
                <CoinIcon size={14} />
                {contest.entryFee}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-xs text-slate-500">Prize Pool</div>
              <div className="font-bold text-slate-900 mt-0.5 inline-flex items-center gap-1 tabular-nums">
                <CoinIcon size={14} />
                {contest.prizePool}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-xs text-slate-500">Spots Filled</div>
              <div className="font-bold text-slate-900 mt-0.5 tabular-nums">
                {contest.filledSpots} / {contest.totalSpots}
              </div>
            </div>
          </div>

          {/* Prize Details */}
          <div className="space-y-2">
            <h5 className="text-sm font-bold text-slate-900">Prize Details</h5>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm font-semibold text-amber-950">
              {contest.prizeSummary}
            </div>
          </div>

          {/* Rules and Regulations */}
          <div className="space-y-2">
            <h5 className="text-sm font-bold text-slate-900">Rules and Regulations</h5>
            <ul className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs sm:text-sm text-slate-700">
              {contest.rules.map((rule, idx) => (
                <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                  <span className="font-mono text-xs font-bold text-[#0B345B] mt-0.5 shrink-0 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          {isBlockedByAdmin && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 text-xs sm:text-sm font-semibold text-rose-800">
              {!isModeEnabled
                ? 'This game mode is currently turned OFF by Admin. New registrations are closed.'
                : 'This match is currently turned OFF by Admin. New registrations are closed.'}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowJoinings(true)}
              className="flex-1 min-h-[48px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              VIEW ALL JOININGS ({contest.takenSlots.length})
            </button>

            {contest.status === 'upcoming' && (canBookMore || bookedEntries.length === 0) && (
              <button
                type="button"
                disabled={isFull || isBlockedByAdmin}
                onClick={onStartJoin}
                className={`flex-1 min-h-[48px] rounded-xl font-bold text-sm text-white transition-colors ${
                  isFull || isBlockedByAdmin
                    ? 'bg-slate-400 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-500 cursor-pointer'
                }`}
              >
                {isBlockedByAdmin
                  ? 'Turned Off by Admin'
                  : isFull
                  ? 'Joining Full'
                  : bookedEntries.length > 0
                  ? `Book More Slots (${bookedEntries.length}/${contest.teamSize})`
                  : 'Join Match'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* View All Joinings Modal */}
      {showJoinings && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-[#131C2E] border border-slate-700 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-white">
                Joined Players ({contest.takenSlots.length}/{contest.totalSpots})
              </h3>
              <button
                type="button"
                onClick={() => setShowJoinings(false)}
                aria-label="Close modal"
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2">
              {contest.takenSlots.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-8">
                  No players have joined this contest yet. Be the first to pick Team 1!
                </p>
              ) : (
                contest.takenSlots.map((slot, i) => (
                  <div
                    key={`${slot.teamNumber}_${slot.positionSlot}_${i}`}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0D1523] border border-slate-800 text-sm"
                  >
                    <span className="font-mono text-xs text-amber-400 tabular-nums">
                      Team {slot.teamNumber} · {slot.positionSlot}
                    </span>
                    <span className="font-semibold text-white">{slot.inGameName}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
