import { useEffect, useState } from 'react';
import {
  ArrowUpDown,
  Award,
  CheckCircle2,
  Coins,
  Minus,
  Plus,
  Trash2,
  Trophy,
  UserCheck,
} from 'lucide-react';
import type {
  Contest,
  ContestResultSummary,
  ContestResultWinnerRow,
  UserProfile,
} from '../types';
import {
  fetchContestSlotsWithUsers,
  subscribeContestResultWinners,
} from '../lib/firebase';

export interface EditableWinnerDraft {
  localId: string;
  rowId?: string;
  userId?: string;
  isJoinedPlayer?: boolean;
  rank: number;
  teamLabel: string;
  inGameName: string;
  kills: number;
  prizeCoins: number;
  creditNow: boolean;
  alreadyCredited: boolean;
}

export interface PublishResultPayload {
  contestId: string;
  displayContestId: string;
  contestTitle: string;
  scheduleLabel: string;
  notes?: string;
  winners: Array<{
    rowId?: string;
    userId?: string;
    rank: number;
    teamLabel: string;
    inGameName: string;
    kills: number;
    prizeCoins: number;
    creditNow: boolean;
    alreadyCredited?: boolean;
  }>;
}

interface AdminPublishResultCardProps {
  contest: Contest;
  usersList?: UserProfile[];
  existingResult?: ContestResultSummary | null;
  variant?: 'dark' | 'light';
  onPublishResult: (
    params: PublishResultPayload
  ) => Promise<{ creditedPlayers: number; totalCoinsCredited: number }>;
}

/**
 * Automatically assigns Rank #1, #2, #3... based on highest Kills first.
 * Preserves row positions in-place so stepper taps stay under the admin's cursor,
 * and uses previous rank / original order to break kill ties deterministically.
 */
function recomputeRanksByKills(list: EditableWinnerDraft[]): EditableWinnerDraft[] {
  if (list.length === 0) return list;
  const indexed = list.map((item, idx) => ({ item, idx }));
  indexed.sort((a, b) => {
    if (b.item.kills !== a.item.kills) return b.item.kills - a.item.kills;
    if (a.item.rank !== b.item.rank) return a.item.rank - b.item.rank;
    return a.idx - b.idx;
  });
  const rankByLocalId = new Map<string, number>();
  indexed.forEach((entry, sortedIdx) => {
    rankByLocalId.set(entry.item.localId, sortedIdx + 1);
  });
  return list.map((r) => ({
    ...r,
    rank: rankByLocalId.get(r.localId) ?? r.rank,
  }));
}

export function AdminPublishResultCard({
  contest,
  usersList = [],
  existingResult = null,
  variant = 'dark',
  onPublishResult,
}: AdminPublishResultCardProps) {
  const cycleId = contest.cycleId || contest.id;
  const isLight = variant === 'light';

  const [rows, setRows] = useState<EditableWinnerDraft[]>([]);
  const [autoRankByKills, setAutoRankByKills] = useState(true);
  const [notes, setNotes] = useState(existingResult?.notes || '');
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [joinedCount, setJoinedCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setNotes(existingResult?.notes || '');
  }, [existingResult?.notes, cycleId]);

  useEffect(() => {
    let active = true;
    let latestPublished: ContestResultWinnerRow[] = [];
    let latestJoined: Array<{
      userId: string;
      teamNumber: number;
      positionSlot: 'A' | 'B' | 'C' | 'D';
      inGameName: string;
    }> = [];
    let fetchedJoined = false;
    let gotPublishedSnapshot = false;

    setLoadingSlots(true);

    const buildInitialRows = () => {
      if (!active || !fetchedJoined || !gotPublishedSnapshot) return;
      setJoinedCount(latestJoined.length);

      if (latestPublished.length > 0) {
        const publishedDrafts: EditableWinnerDraft[] = latestPublished.map((w, idx) => {
          const matchedJoined = latestJoined.find(
            (j) =>
              j.inGameName.trim().toLowerCase() === w.inGameName.trim().toLowerCase() ||
              `Team ${j.teamNumber}-${j.positionSlot}` === w.teamLabel
          );
          return {
            localId: `pub_${w.rowId}_${idx}`,
            rowId: w.rowId,
            userId: matchedJoined?.userId || '',
            isJoinedPlayer: Boolean(matchedJoined),
            rank: w.rank,
            teamLabel: w.teamLabel,
            inGameName: w.inGameName,
            kills: w.kills,
            prizeCoins: w.prizeCoins,
            creditNow: !w.credited && Boolean(matchedJoined?.userId),
            alreadyCredited: w.credited,
          };
        });

        // Also automatically include any newly joined players not yet in latestPublished
        const existingNames = new Set(
          publishedDrafts.map((d) => `${d.teamLabel}::${d.inGameName.trim().toLowerCase()}`)
        );
        const extraJoined: EditableWinnerDraft[] = latestJoined
          .filter(
            (slot) =>
              !existingNames.has(
                `Team ${slot.teamNumber}-${slot.positionSlot}::${slot.inGameName.trim().toLowerCase()}`
              )
          )
          .map((slot, idx) => ({
            localId: `slot_${slot.teamNumber}_${slot.positionSlot}_${idx}`,
            rowId: `slot_${slot.teamNumber}_${slot.positionSlot}`,
            userId: slot.userId,
            isJoinedPlayer: true,
            rank: publishedDrafts.length + idx + 1,
            teamLabel: `Team ${slot.teamNumber}-${slot.positionSlot}`,
            inGameName: slot.inGameName,
            kills: 0,
            prizeCoins: 0,
            creditNow: Boolean(slot.userId),
            alreadyCredited: false,
          }));

        setRows([...publishedDrafts, ...extraJoined]);
      } else if (latestJoined.length > 0) {
        setRows(
          latestJoined.map((slot, idx) => ({
            localId: `slot_${slot.teamNumber}_${slot.positionSlot}_${idx}`,
            rowId: `slot_${slot.teamNumber}_${slot.positionSlot}`,
            userId: slot.userId,
            isJoinedPlayer: true,
            rank: idx + 1,
            teamLabel: `Team ${slot.teamNumber}-${slot.positionSlot}`,
            inGameName: slot.inGameName,
            kills: 0,
            prizeCoins: 0,
            creditNow: Boolean(slot.userId),
            alreadyCredited: false,
          }))
        );
      } else {
        setRows([]);
      }
      setLoadingSlots(false);
    };

    fetchContestSlotsWithUsers(cycleId)
      .then((slots) => {
        latestJoined = slots;
        fetchedJoined = true;
        buildInitialRows();
      })
      .catch(() => {
        fetchedJoined = true;
        buildInitialRows();
      });

    const unsubWinners = subscribeContestResultWinners(cycleId, (winners) => {
      latestPublished = winners;
      gotPublishedSnapshot = true;
      buildInitialRows();
    });

    return () => {
      active = false;
      unsubWinners();
    };
  }, [cycleId, contest.takenSlots.length]);

  const handleAddRow = () => {
    setRows((prev) => {
      const next = [
        ...prev,
        {
          localId: `manual_${prev.length + 1}_${Date.now()}`,
          userId: '',
          isJoinedPlayer: false,
          rank: prev.length + 1,
          teamLabel: `Slot #${prev.length + 1}`,
          inGameName: '',
          kills: 0,
          prizeCoins: 0,
          creditNow: true,
          alreadyCredited: false,
        },
      ];
      return autoRankByKills ? recomputeRanksByKills(next) : next;
    });
  };

  const handleRemoveRow = (localId: string) => {
    setRows((prev) => {
      const filtered = prev.filter((r) => r.localId !== localId);
      return autoRankByKills ? recomputeRanksByKills(filtered) : filtered;
    });
  };

  const handleKillsChange = (localId: string, nextKillsRaw: number) => {
    const cleanKills = Math.max(0, Math.min(500, Math.round(nextKillsRaw || 0)));
    setRows((prev) => {
      const updated = prev.map((r) =>
        r.localId === localId ? { ...r, kills: cleanKills } : r
      );
      return autoRankByKills ? recomputeRanksByKills(updated) : updated;
    });
  };

  const handleUpdateRow = (localId: string, patch: Partial<EditableWinnerDraft>) => {
    setRows((prev) => prev.map((r) => (r.localId === localId ? { ...r, ...patch } : r)));
  };

  const handleLinkUser = (localId: string, userId: string) => {
    const selected = usersList.find((u) => u.uid === userId);
    setRows((prev) =>
      prev.map((r) => {
        if (r.localId !== localId) return r;
        const fallbackIgn =
          selected?.inGameName?.trim() || selected?.username?.trim() || r.inGameName;
        return {
          ...r,
          userId,
          inGameName: r.inGameName.trim() ? r.inGameName : fallbackIgn,
          creditNow: Boolean(userId) && !r.alreadyCredited,
        };
      })
    );
  };

  const handleSortByRank = () => {
    setRows((prev) => {
      const ranked = autoRankByKills ? recomputeRanksByKills(prev) : prev;
      return [...ranked].sort((a, b) => a.rank - b.rank || b.kills - a.kills);
    });
  };

  const handleToggleAutoRank = (enabled: boolean) => {
    setAutoRankByKills(enabled);
    if (enabled) {
      setRows((prev) => recomputeRanksByKills(prev));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');

    const finalRanked = autoRankByKills ? recomputeRanksByKills(rows) : rows;
    const filled = finalRanked
      .filter((r) => r.inGameName.trim().length > 0)
      .sort((a, b) => a.rank - b.rank || b.kills - a.kills);

    if (filled.length === 0) {
      setErrorMsg('No joined or added players found. Join a player or click Add Player Row.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onPublishResult({
        contestId: cycleId,
        displayContestId: contest.id,
        contestTitle: contest.title,
        scheduleLabel: contest.scheduleLabel,
        notes: notes.trim(),
        winners: filled.map((r, idx) => ({
          rowId: r.rowId || `rank_${r.rank}_${idx + 1}`,
          userId: r.userId || undefined,
          rank: r.rank,
          teamLabel: r.teamLabel,
          inGameName: r.inGameName.trim(),
          kills: r.kills,
          prizeCoins: r.prizeCoins,
          creditNow: r.creditNow,
          alreadyCredited: r.alreadyCredited,
        })),
      });
      setStatusMsg(
        res.creditedPlayers > 0
          ? `Result published! ${res.creditedPlayers} player(s) credited (${res.totalCoinsCredited} Win Coins + Kills updated).`
          : 'Official match result published on Match Details & Resulted tab!'
      );
      window.setTimeout(() => setStatusMsg(''), 5000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish match result.');
    } finally {
      setSubmitting(false);
    }
  };

  const wrapperCls = isLight
    ? 'bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3.5 text-slate-900'
    : 'bg-[#131C2E] border border-amber-500/35 rounded-2xl p-4 sm:p-5 space-y-4 text-white';
  const rowBoxCls = isLight
    ? 'bg-white border border-amber-200/80 rounded-xl p-3 space-y-2.5'
    : 'bg-[#0D1523] border border-slate-700/80 rounded-xl p-3 space-y-2.5';
  const inputCls = isLight
    ? 'w-full min-h-[38px] px-2.5 rounded-lg bg-slate-50 border border-slate-300 text-xs sm:text-sm text-slate-900'
    : 'w-full min-h-[38px] px-2.5 rounded-lg bg-[#131C2E] border border-slate-700 text-xs sm:text-sm text-white';
  const labelCls = isLight
    ? 'block text-[10px] font-bold text-slate-600 uppercase'
    : 'block text-[10px] font-bold text-slate-400 uppercase';

  return (
    <form onSubmit={handleSubmit} className={wrapperCls}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isLight
                ? 'bg-amber-500 text-slate-950'
                : 'bg-amber-500/15 border border-amber-400/30 text-amber-400'
            }`}
          >
            <Trophy className="w-4 h-4" />
          </span>
          <div>
            <h4 className={`text-sm sm:text-base font-bold ${isLight ? 'text-amber-950' : 'text-white'}`}>
              {existingResult ? 'Edit / Update Match Result' : 'Publish Match Result & Credit Winners'}
            </h4>
            <p className={`text-[11px] mt-0.5 ${isLight ? 'text-amber-900/80' : 'text-slate-400'}`}>
              Joined players load automatically. Increase Kills to auto-decide Rank, set Coin Amount, and publish — match apne aap agle din ke liye reset ho kar naya open ho jayega.
            </p>
          </div>
        </div>
        {existingResult && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-500 text-[11px] font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Published
          </span>
        )}
      </div>

      {loadingSlots ? (
        <div className={`text-xs py-4 text-center ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
          Loading joined players &amp; result scoreboard...
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-xs font-semibold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                Joined Players ({joinedCount}) · Rows ({rows.length})
              </span>
              <label
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  autoRankByKills
                    ? isLight
                      ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                      : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : isLight
                    ? 'bg-slate-100 border-slate-300 text-slate-700'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={autoRankByKills}
                  onChange={(e) => handleToggleAutoRank(e.target.checked)}
                  className="w-3.5 h-3.5 accent-emerald-500"
                />
                Auto-Rank by Kills
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {rows.length > 1 && (
                <button
                  type="button"
                  onClick={handleSortByRank}
                  className={`px-2.5 min-h-[34px] rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                      : 'bg-[#0D1523] border-slate-700 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  Sort #1 → Last
                </button>
              )}
              <button
                type="button"
                onClick={handleAddRow}
                className="px-2.5 min-h-[34px] rounded-lg bg-[#0B345B] hover:bg-[#10477B] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Player
              </button>
            </div>
          </div>

          {rows.length === 0 ? (
            <div
              className={`rounded-xl border p-5 text-center space-y-2 ${
                isLight
                  ? 'bg-white border-amber-200 text-slate-600'
                  : 'bg-[#0D1523] border-slate-800 text-slate-400'
              }`}
            >
              <p className="text-xs sm:text-sm font-medium">
                Abhi is match mein kisi player ne join nahi kiya hai. Jaise hi player join karega uska naam yahan automatic aa jayega.
              </p>
              <button
                type="button"
                onClick={handleAddRow}
                className="px-3 min-h-[36px] rounded-lg bg-[#0B345B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Manual Player
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-0.5">
              {rows.map((row) => {
                const linkedUser = row.userId
                  ? usersList.find((u) => u.uid === row.userId)
                  : undefined;
                const isFirst = row.rank === 1;
                return (
                  <div
                    key={row.localId}
                    className={`${rowBoxCls} ${
                      isFirst
                        ? isLight
                          ? 'ring-2 ring-amber-400'
                          : 'border-amber-400/70'
                        : ''
                    }`}
                  >
                    <div className="grid grid-cols-12 gap-2 items-end">
                      {/* Auto-Decided Rank */}
                      <div className="col-span-3 sm:col-span-2 space-y-1">
                        <label className={labelCls}>
                          {autoRankByKills ? 'Rank (Auto)' : 'Rank #'}
                        </label>
                        {autoRankByKills ? (
                          <div
                            className={`min-h-[38px] px-2 rounded-lg border flex items-center justify-center font-mono text-xs sm:text-sm font-extrabold tabular-nums ${
                              isFirst
                                ? 'bg-amber-500 border-amber-400 text-slate-950'
                                : isLight
                                ? 'bg-slate-100 border-slate-300 text-slate-900'
                                : 'bg-[#131C2E] border-slate-700 text-amber-300'
                            }`}
                          >
                            #{row.rank}
                          </div>
                        ) : (
                          <input
                            type="number"
                            min={1}
                            max={100}
                            required
                            value={row.rank}
                            onChange={(e) =>
                              handleUpdateRow(row.localId, {
                                rank: Math.max(
                                  1,
                                  Math.min(100, Math.round(Number(e.target.value) || 1))
                                ),
                              })
                            }
                            className={`${inputCls} font-mono font-bold`}
                          />
                        )}
                      </div>

                      {/* Joined Player Name (automatic when joined) + Slot */}
                      <div className="col-span-9 sm:col-span-4 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <label className={labelCls}>Player Name</label>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              row.isJoinedPlayer
                                ? isLight
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-emerald-500/20 text-emerald-300'
                                : isLight
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {row.teamLabel}
                          </span>
                        </div>
                        {row.isJoinedPlayer ? (
                          <div
                            className={`min-h-[38px] px-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                              isLight
                                ? 'bg-slate-100 border-slate-300 text-slate-900'
                                : 'bg-[#131C2E] border-slate-700 text-white'
                            }`}
                          >
                            <span className="text-xs sm:text-sm font-bold truncate">
                              {row.inGameName}
                            </span>
                            <span className="text-[10px] font-semibold text-emerald-500 shrink-0">
                              Joined
                            </span>
                          </div>
                        ) : (
                          <input
                            type="text"
                            maxLength={40}
                            required
                            value={row.inGameName}
                            onChange={(e) =>
                              handleUpdateRow(row.localId, { inGameName: e.target.value })
                            }
                            placeholder="Enter Player IGN"
                            className={`${inputCls} font-semibold`}
                          />
                        )}
                      </div>

                      {/* Kills with - / + Stepper (auto updates Rank!) */}
                      <div className="col-span-6 sm:col-span-3 space-y-1">
                        <label className={labelCls}>Kills</label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleKillsChange(row.localId, row.kills - 1)}
                            aria-label="Decrease kills"
                            className={`min-w-[34px] min-h-[38px] rounded-lg border flex items-center justify-center cursor-pointer ${
                              isLight
                                ? 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
                                : 'bg-[#131C2E] border-slate-700 text-white hover:bg-slate-800'
                            }`}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={500}
                            required
                            value={row.kills}
                            onChange={(e) =>
                              handleKillsChange(row.localId, Number(e.target.value))
                            }
                            className={`${inputCls} text-center font-mono font-bold`}
                          />
                          <button
                            type="button"
                            onClick={() => handleKillsChange(row.localId, row.kills + 1)}
                            aria-label="Increase kills"
                            className="min-w-[34px] min-h-[38px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Custom Admin Amount (Coins) */}
                      <div className="col-span-6 sm:col-span-3 space-y-1">
                        <label className={labelCls}>Amount (Coins)</label>
                        <input
                          type="number"
                          min={0}
                          max={1000000}
                          required
                          disabled={row.alreadyCredited}
                          value={row.prizeCoins}
                          onChange={(e) =>
                            handleUpdateRow(row.localId, {
                              prizeCoins: Math.max(0, Math.round(Number(e.target.value) || 0)),
                            })
                          }
                          placeholder="0"
                          className={`${inputCls} font-mono font-bold disabled:opacity-60`}
                        />
                      </div>
                    </div>

                    {/* Quick Amount Stepper + Wallet Link */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!row.alreadyCredited && (
                          <>
                            {[10, 50, 100].map((inc) => (
                              <button
                                key={inc}
                                type="button"
                                onClick={() =>
                                  handleUpdateRow(row.localId, {
                                    prizeCoins: Math.min(1000000, row.prizeCoins + inc),
                                  })
                                }
                                className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer tabular-nums ${
                                  isLight
                                    ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                                    : 'bg-[#131C2E] border-slate-700 text-amber-300 hover:border-amber-400/60'
                                }`}
                              >
                                +{inc}
                              </button>
                            ))}
                            {row.prizeCoins > 0 && (
                              <button
                                type="button"
                                onClick={() => handleUpdateRow(row.localId, { prizeCoins: 0 })}
                                className={`px-2 py-1 rounded-md text-[10px] font-semibold border cursor-pointer ${
                                  isLight
                                    ? 'bg-slate-100 border-slate-300 text-slate-600'
                                    : 'bg-[#131C2E] border-slate-700 text-slate-400'
                                }`}
                              >
                                Reset
                              </button>
                            )}
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!row.isJoinedPlayer && usersList.length > 0 && (
                          <select
                            aria-label="Link registered player account"
                            value={row.userId || ''}
                            onChange={(e) => handleLinkUser(row.localId, e.target.value)}
                            disabled={row.alreadyCredited}
                            className={`min-h-[32px] max-w-[210px] px-2 rounded-lg text-[11px] font-medium border ${
                              isLight
                                ? 'bg-slate-50 border-slate-300 text-slate-800'
                                : 'bg-[#131C2E] border-slate-700 text-slate-200'
                            }`}
                          >
                            <option value="">
                              {row.userId ? 'Linked Account' : '-- Link User Account --'}
                            </option>
                            {usersList.map((u) => (
                              <option key={u.uid} value={u.uid}>
                                {u.inGameName || u.username} (@{u.username})
                              </option>
                            ))}
                          </select>
                        )}

                        {row.alreadyCredited ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-500">
                            <UserCheck className="w-3.5 h-3.5" />
                            Credited
                          </span>
                        ) : row.userId ? (
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={row.creditNow}
                              onChange={(e) =>
                                handleUpdateRow(row.localId, { creditNow: e.target.checked })
                              }
                              className="w-3.5 h-3.5 accent-emerald-500 rounded"
                            />
                            <span className={isLight ? 'text-emerald-800' : 'text-emerald-300'}>
                              Credit Coins + Kills
                              {linkedUser ? ` (@${linkedUser.username})` : ''}
                            </span>
                          </label>
                        ) : null}

                        {!row.isJoinedPlayer && rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.localId)}
                            aria-label="Remove winner row"
                            className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-1">
            <label className={labelCls}>Result Note / MVP Highlight (Optional)</label>
            <input
              type="text"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Booyah verified! Fair play clean lobby."
              className={inputCls}
            />
          </div>
        </div>
      )}

      {errorMsg && <p className="text-xs font-semibold text-rose-500">{errorMsg}</p>}
      {statusMsg && <p className="text-xs font-semibold text-emerald-500">{statusMsg}</p>}

      <button
        type="submit"
        disabled={submitting || loadingSlots || rows.length === 0}
        className="w-full min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
      >
        {submitting ? (
          'Publishing Result & Resetting Next Day...'
        ) : (
          <>
            <Award className="w-4 h-4" />
            <Coins className="w-4 h-4" />
            {existingResult ? 'Update Match Result' : 'Publish Result & Reset Next Day'}
          </>
        )}
      </button>
    </form>
  );
}
