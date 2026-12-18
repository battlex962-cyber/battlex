import { useState } from 'react';
import { ArrowLeft, Check, Wallet, AlertCircle, Users } from 'lucide-react';
import type { Contest, SlotSelection } from '../types';
import { CoinIcon } from './CoinBadge';

interface JoinSelectSlotViewProps {
  contest: Contest;
  alreadyBookedByMeCount: number;
  onBack: () => void;
  onContinue: (slots: SlotSelection[]) => void;
}

export function JoinSelectSlotView({
  contest,
  alreadyBookedByMeCount,
  onBack,
  onContinue,
}: JoinSelectSlotViewProps) {
  const [selectedSlots, setSelectedSlots] = useState<SlotSelection[]>([]);
  const [limitHint, setLimitHint] = useState('');

  const slotLetters: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'].slice(
    0,
    contest.teamSize
  ) as Array<'A' | 'B' | 'C' | 'D'>;

  const takenMap = new Set(
    contest.takenSlots.map((s) => `${s.teamNumber}_${s.positionSlot}`)
  );

  const filledCount = contest.takenSlots.length;
  const spotsLeft = Math.max(0, contest.totalSpots - filledCount);
  const remainingForUser = Math.max(0, contest.teamSize - alreadyBookedByMeCount);
  const maxSelectable = Math.min(remainingForUser, spotsLeft);
  const isFull = spotsLeft === 0;

  const isSelected = (teamNumber: number, positionSlot: 'A' | 'B' | 'C' | 'D') =>
    selectedSlots.some(
      (s) => s.teamNumber === teamNumber && s.positionSlot === positionSlot
    );

  const toggleSlot = (teamNumber: number, positionSlot: 'A' | 'B' | 'C' | 'D') => {
    if (isFull || maxSelectable === 0) return;
    setLimitHint('');
    if (isSelected(teamNumber, positionSlot)) {
      setSelectedSlots((prev) =>
        prev.filter(
          (s) => !(s.teamNumber === teamNumber && s.positionSlot === positionSlot)
        )
      );
      return;
    }

    if (maxSelectable === 1) {
      setSelectedSlots([{ teamNumber, positionSlot }]);
      return;
    }

    if (selectedSlots.length >= maxSelectable) {
      setLimitHint(
        `You can select up to ${maxSelectable} slot(s). Tap a green slot to unselect it first.`
      );
      return;
    }

    setSelectedSlots((prev) => [...prev, { teamNumber, positionSlot }]);
  };

  const selectWholeTeam = (teamNum: number) => {
    if (isFull || maxSelectable <= 1) return;
    setLimitHint('');
    const openInTeam: SlotSelection[] = slotLetters
      .filter((letter) => !takenMap.has(`${teamNum}_${letter}`))
      .map((letter) => ({ teamNumber: teamNum, positionSlot: letter }));

    if (openInTeam.length === 0) return;
    if (openInTeam.length > maxSelectable) {
      setSelectedSlots(openInTeam.slice(0, maxSelectable));
      setLimitHint(`Selected ${maxSelectable} remaining allowed slot(s) on Team ${teamNum}.`);
      return;
    }
    setSelectedSlots(openInTeam);
  };

  return (
    <div className="space-y-4 pb-24">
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
            Joining Match
          </h2>
        </div>
        <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
          {filledCount}/{contest.totalSpots} Filled
        </span>
      </div>

      {/* Mode / Capacity Banner */}
      {isFull ? (
        <div className="bg-rose-500/15 border border-rose-500/40 rounded-2xl p-4 text-center text-sm font-bold text-rose-200">
          Match Full ({contest.totalSpots}/{contest.totalSpots} Spots Filled). No more players can join.
        </div>
      ) : maxSelectable === 0 ? (
        <div className="bg-amber-500/15 border border-amber-500/40 rounded-2xl p-4 text-center text-sm font-semibold text-amber-200">
          You have already booked all {contest.teamSize} allowed slot(s) in this match.
        </div>
      ) : (
        <div className="bg-[#131C2E] border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {contest.teamSize === 1
                ? 'Solo Mode: Select 1 open slot.'
                : contest.teamSize === 2
                ? `Duo Mode: Select 1 or both (2) slots (${maxSelectable} available for you).`
                : `Squad / CS Mode: Select 1 up to ${maxSelectable} slots (A, B, C, D).`}
            </span>
          </div>
          <span className="font-bold text-emerald-400 tabular-nums">
            Selected: {selectedSlots.length}/{maxSelectable}
          </span>
        </div>
      )}

      {limitHint && (
        <div className="bg-amber-500/10 border border-amber-400/40 rounded-xl px-4 py-2.5 text-xs font-semibold text-amber-200">
          {limitHint}
        </div>
      )}

      <div className="bg-[#131C2E] border border-slate-800 rounded-2xl overflow-hidden">
        <div className="bg-white text-[#0B345B] font-bold text-sm sm:text-base text-center py-3 px-4 border-b border-slate-200">
          Select Match Position · #{contest.id}
        </div>

        {/* Column Header */}
        <div className="px-4 py-2.5 flex items-center justify-between text-xs font-bold text-slate-300 border-b border-slate-800 bg-[#0E1625]">
          <span>Team</span>
          <div className="flex items-center gap-3 sm:gap-5">
            {slotLetters.map((letter) => (
              <span key={letter} className="w-9 text-center">
                {letter}
              </span>
            ))}
            {maxSelectable > 1 && <span className="w-16 text-center text-amber-300">Quick</span>}
          </div>
        </div>

        {/* Team Rows */}
        <div className="divide-y divide-slate-800/80 max-h-[55vh] overflow-y-auto">
          {Array.from({ length: contest.totalTeams }, (_, i) => i + 1).map((teamNum) => {
            const openCountInTeam = slotLetters.filter(
              (letter) => !takenMap.has(`${teamNum}_${letter}`)
            ).length;

            return (
              <div
                key={teamNum}
                className="px-4 py-2.5 flex items-center justify-between hover:bg-slate-800/30 transition-colors"
              >
                <span className="text-sm font-medium text-slate-200 tabular-nums">
                  Team {teamNum}
                </span>
                <div className="flex items-center gap-3 sm:gap-5">
                  {slotLetters.map((letter) => {
                    const key = `${teamNum}_${letter}`;
                    const isTaken = takenMap.has(key);
                    const isChosen = isSelected(teamNum, letter);

                    return (
                      <button
                        key={letter}
                        type="button"
                        disabled={isTaken || isFull || maxSelectable === 0}
                        onClick={() => toggleSlot(teamNum, letter)}
                        aria-label={`Team ${teamNum} Slot ${letter}${isTaken ? ' taken' : ''}`}
                        className={`w-9 h-9 min-w-[36px] min-h-[36px] rounded-md border flex items-center justify-center transition-colors ${
                          isTaken
                            ? 'bg-slate-600 border-slate-500 text-slate-300 cursor-not-allowed'
                            : isChosen
                            ? 'bg-emerald-500 border-emerald-400 text-slate-950 cursor-pointer'
                            : isFull || maxSelectable === 0
                            ? 'bg-slate-800 border-slate-700 cursor-not-allowed opacity-50'
                            : 'bg-slate-100 border-slate-300 hover:border-amber-400 cursor-pointer'
                        }`}
                      >
                        {(isTaken || isChosen) && <Check className="w-4 h-4 stroke-[3]" />}
                      </button>
                    );
                  })}

                  {maxSelectable > 1 && (
                    <button
                      type="button"
                      disabled={openCountInTeam === 0 || isFull}
                      onClick={() => selectWholeTeam(teamNum)}
                      className="w-16 min-h-[36px] rounded-md border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-bold disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {openCountInTeam > 1 ? 'All' : 'Pick'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-4 bg-[#0E1625] border-t border-slate-800">
          <button
            type="button"
            disabled={selectedSlots.length === 0 || isFull || maxSelectable === 0}
            onClick={() => selectedSlots.length > 0 && onContinue(selectedSlots)}
            className={`w-full min-h-[48px] rounded-xl font-bold text-sm sm:text-base transition-colors ${
              selectedSlots.length > 0 && !isFull
                ? 'bg-rose-500 hover:bg-rose-400 text-white cursor-pointer'
                : 'bg-slate-700 text-slate-400 cursor-not-allowed'
            }`}
          >
            {isFull
              ? 'Joining Full'
              : selectedSlots.length === 0
              ? 'Select a Slot to Join'
              : selectedSlots.length === 1
              ? `Join Now (Team ${selectedSlots[0].teamNumber} · Slot ${selectedSlots[0].positionSlot})`
              : `Join ${selectedSlots.length} Slots (${contest.entryFee * selectedSlots.length} Coins)`}
          </button>
        </div>
      </div>
    </div>
  );
}

interface JoinConfirmViewProps {
  contest: Contest;
  slots: SlotSelection[];
  currentBalance: number;
  isSubmitting: boolean;
  submitError?: string;
  onCancel: () => void;
  onOpenWallet: () => void;
  onConfirmJoin: (slotsWithIgn: Array<SlotSelection & { inGameName: string }>) => void;
}

export function JoinConfirmView({
  contest,
  slots,
  currentBalance,
  isSubmitting,
  submitError = '',
  onCancel,
  onOpenWallet,
  onConfirmJoin,
}: JoinConfirmViewProps) {
  const [igns, setIgns] = useState<string[]>(() => slots.map(() => ''));
  const [error, setError] = useState('');

  const totalPayable = contest.entryFee * slots.length;
  const insufficient = currentBalance < totalPayable;

  const updateIgn = (index: number, value: string) => {
    setIgns((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const applyLeaderIgnToAll = () => {
    const base = igns[0].trim();
    if (!base) return;
    setIgns(
      slots.map((_, idx) => (idx === 0 ? base : `${base.slice(0, 34)} (${idx + 1})`))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = igns.map((v) => v.trim());
    for (let i = 0; i < slots.length; i++) {
      if (!cleaned[i] || cleaned[i].length < 2) {
        setError(
          `Please enter a valid In-Game Name (at least 2 chars) for Team ${slots[i].teamNumber}-${slots[i].positionSlot}.`
        );
        return;
      }
    }
    if (insufficient) {
      setError('Insufficient coin balance. Please add coins to your wallet first.');
      return;
    }
    setError('');
    onConfirmJoin(
      slots.map((slot, idx) => ({
        ...slot,
        inGameName: cleaned[idx],
      }))
    );
  };

  const displayError = error || submitError;

  return (
    <div className="space-y-4 pb-10">
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center gap-3 border-b sm:border border-slate-700/60">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide">
          Joining Match ({slots.length} Slot{slots.length > 1 ? 's' : ''})
        </h2>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-[#131C2E] border border-slate-800 rounded-2xl p-5 space-y-5 max-w-xl mx-auto"
      >
        {/* Wallet Balance Row */}
        <div className="flex items-center gap-4 pb-4 border-b border-slate-800">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
            <Wallet className="w-7 h-7" />
          </div>
          <div className="flex-1 space-y-1 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Your Current Balance</span>
              <span className="inline-flex items-center gap-1 font-bold text-white tabular-nums">
                <CoinIcon size={14} />
                {currentBalance}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Entry Fee × {slots.length} Slot(s)</span>
              <span className="inline-flex items-center gap-1 font-bold text-white tabular-nums">
                <CoinIcon size={14} />
                {contest.entryFee} × {slots.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-300 font-semibold">Total Payable Amount</span>
              <span className="inline-flex items-center gap-1 font-bold text-amber-400 tabular-nums">
                <CoinIcon size={14} />
                {totalPayable}
              </span>
            </div>
          </div>
        </div>

        {/* Selected Positions Summary */}
        <div className="space-y-3">
          <div className="bg-slate-100 text-[#0B345B] font-bold text-sm text-center py-2.5 rounded-xl">
            Selected Position{slots.length > 1 ? 's' : ''} ({slots.length})
          </div>

          <div className="space-y-2">
            {slots.map((slot, idx) => (
              <div
                key={`${slot.teamNumber}_${slot.positionSlot}`}
                className="grid grid-cols-3 text-center items-center text-sm font-bold text-white bg-[#0D1523] border border-slate-800 rounded-xl py-2.5 px-2"
              >
                <span className="tabular-nums">Team {slot.teamNumber}</span>
                <span>Slot {slot.positionSlot}</span>
                <span className="truncate text-amber-300">{igns[idx] || '—'}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Per-Slot InGameName Inputs */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">
              In-Game Username{slots.length > 1 ? 's' : ''}
            </span>
            {slots.length > 1 && (
              <button
                type="button"
                onClick={applyLeaderIgnToAll}
                className="text-xs font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
              >
                Auto-fill from Leader IGN
              </button>
            )}
          </div>

          {slots.map((slot, idx) => (
            <div key={`input_${slot.teamNumber}_${slot.positionSlot}`} className="space-y-1">
              <label
                htmlFor={`ign-input-${idx}`}
                className="block text-xs text-slate-400"
              >
                {idx === 0 ? 'Your In-Game Name' : `Teammate ${idx + 1} IGN`} (Team {slot.teamNumber}-
                {slot.positionSlot})
              </label>
              <input
                id={`ign-input-${idx}`}
                type="text"
                maxLength={40}
                value={igns[idx] || ''}
                onChange={(e) => updateIgn(idx, e.target.value)}
                placeholder={`Enter IGN for Team ${slot.teamNumber}-${slot.positionSlot}`}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
              />
            </div>
          ))}

          <p className="text-xs text-slate-400">
            Note: Enter simple text characters matching each player&apos;s in-game profile.
          </p>
        </div>

        {insufficient && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex items-center justify-between gap-3 text-xs text-amber-200">
            <span>You need {totalPayable - currentBalance} more coins to join.</span>
            <button
              type="button"
              onClick={onOpenWallet}
              className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold whitespace-nowrap cursor-pointer"
            >
              Add Coins
            </button>
          </div>
        )}

        {displayError && (
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 flex items-center gap-2 text-xs text-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{displayError}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[48px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm transition-colors cursor-pointer"
          >
            CANCEL
          </button>
          <button
            type="submit"
            disabled={isSubmitting || insufficient}
            className={`min-h-[48px] rounded-xl font-bold text-sm transition-colors ${
              isSubmitting || insufficient
                ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
            }`}
          >
            {isSubmitting ? 'JOINING...' : `JOIN (${slots.length})`}
          </button>
        </div>
      </form>
    </div>
  );
}
