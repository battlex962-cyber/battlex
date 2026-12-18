import type { Contest, MatchEntry, SlotSelection } from '../types';

export const MATCH_DURATION_MINUTES = 30;
const MATCH_DURATION_MS = MATCH_DURATION_MINUTES * 60 * 1000;

export interface ScheduleOverrideLike {
  scheduleLabel: string;
  scheduledAtIso: string;
  cycleRound?: number;
}

export interface RoomCredentialLike {
  contestId: string;
  roomId: string;
  roomPass: string;
}

export function extractBaseContestId(contestOrCycleId: string): string {
  const idx = contestOrCycleId.indexOf('_');
  return idx === -1 ? contestOrCycleId : contestOrCycleId.slice(0, idx);
}

export function parseScheduleToLocalDate(
  scheduleLabel: string,
  scheduledAtIso?: string
): Date | null {
  if (scheduledAtIso) {
    const isoMatch = scheduledAtIso
      .trim()
      .match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (isoMatch) {
      const [, y, m, d, hh, mm] = isoMatch;
      const dt = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), 0, 0);
      if (!Number.isNaN(dt.getTime())) return dt;
    }
  }

  const labelMatch = scheduleLabel
    .trim()
    .match(/^(\d{2})\/(\d{2})\/(\d{4})\s+at\s+(\d{1,2}):(\d{2})\s+(AM|PM)$/i);
  if (labelMatch) {
    const [, dd, mm, yyyy, hhStr, minStr, ampm] = labelMatch;
    let h = Number(hhStr);
    if (ampm.toUpperCase() === 'PM' && h < 12) h += 12;
    if (ampm.toUpperCase() === 'AM' && h === 12) h = 0;
    const dt = new Date(
      Number(yyyy),
      Number(mm) - 1,
      Number(dd),
      h,
      Number(minStr),
      0,
      0
    );
    if (!Number.isNaN(dt.getTime())) return dt;
  }

  return null;
}

export function formatLocalScheduleLabel(dt: Date): string {
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  let hours = dt.getHours();
  const minutes = String(dt.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const hh = String(hours).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} at ${hh}:${minutes} ${ampm}`;
}

export function formatLocalDatetimeIso(dt: Date): string {
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

export function formatDateKey(dt: Date): string {
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

export function resolveContestCycle(params: {
  baseContest: Contest;
  scheduleOverride?: ScheduleOverrideLike;
  nowMs: number;
}): {
  status: 'upcoming' | 'ongoing';
  scheduleLabel: string;
  scheduledAtIso: string;
  countdownSeconds: number;
  cycleId: string;
  cycleRound: number;
  startMs: number;
} {
  const { baseContest, scheduleOverride, nowMs } = params;
  const rawLabel = scheduleOverride?.scheduleLabel || baseContest.scheduleLabel;
  const rawIso = scheduleOverride?.scheduledAtIso || baseContest.scheduledAtIso;
  const parsed = parseScheduleToLocalDate(rawLabel, rawIso);
  const cycleRound = Math.max(0, Math.round(scheduleOverride?.cycleRound ?? 0));

  const cycleDate = parsed ? new Date(parsed.getTime()) : new Date(nowMs);
  // Advance day-by-day whenever the match + play window has finished
  let safetyCounter = 0;
  while (cycleDate.getTime() + MATCH_DURATION_MS <= nowMs && safetyCounter < 3650) {
    cycleDate.setDate(cycleDate.getDate() + 1);
    safetyCounter++;
  }

  const startMs = cycleDate.getTime();
  const status: 'upcoming' | 'ongoing' = nowMs < startMs ? 'upcoming' : 'ongoing';
  const countdownSeconds =
    status === 'upcoming' ? Math.max(0, Math.floor((startMs - nowMs) / 1000)) : 0;

  const dateKey = formatDateKey(cycleDate);
  const cycleId =
    cycleRound > 0
      ? `${baseContest.id}_d${dateKey}_r${cycleRound}`
      : `${baseContest.id}_d${dateKey}`;

  return {
    status,
    scheduleLabel: formatLocalScheduleLabel(cycleDate),
    scheduledAtIso: formatLocalDatetimeIso(cycleDate),
    countdownSeconds,
    cycleId,
    cycleRound,
    startMs,
  };
}

export function computeNextDayResetSchedule(params: {
  scheduleLabel: string;
  scheduledAtIso?: string;
  currentRound?: number;
  nowMs: number;
}): {
  scheduleLabel: string;
  scheduledAtIso: string;
  cycleRound: number;
} {
  const parsed = parseScheduleToLocalDate(params.scheduleLabel, params.scheduledAtIso);
  const nextDate = parsed ? new Date(parsed.getTime()) : new Date(params.nowMs);
  nextDate.setDate(nextDate.getDate() + 1);

  let safetyCounter = 0;
  while (nextDate.getTime() + MATCH_DURATION_MS <= params.nowMs && safetyCounter < 3650) {
    nextDate.setDate(nextDate.getDate() + 1);
    safetyCounter++;
  }

  return {
    scheduleLabel: formatLocalScheduleLabel(nextDate),
    scheduledAtIso: formatLocalDatetimeIso(nextDate),
    cycleRound: Math.max(0, Math.round(params.currentRound ?? 0)) + 1,
  };
}

export function buildMyMatchContests(params: {
  activeContests: Contest[];
  myEntries: MatchEntry[];
  roomMap: Record<string, RoomCredentialLike>;
  slotsByContest: Record<string, Array<SlotSelection & { inGameName: string }>>;
  nowMs: number;
}): Contest[] {
  const { activeContests, myEntries, roomMap, slotsByContest, nowMs } = params;
  if (myEntries.length === 0) return [];

  const activeByCycleId = new Map<string, Contest>();
  const activeByBaseId = new Map<string, Contest>();
  for (const c of activeContests) {
    activeByBaseId.set(c.id, c);
    if (c.cycleId) activeByCycleId.set(c.cycleId, c);
  }

  const groupedByEntryContestId = new Map<string, MatchEntry[]>();
  for (const entry of myEntries) {
    const existing = groupedByEntryContestId.get(entry.contestId) ?? [];
    existing.push(entry);
    groupedByEntryContestId.set(entry.contestId, existing);
  }

  const result: Contest[] = [];

  for (const [entryContestId, entries] of groupedByEntryContestId.entries()) {
    const first = entries[0];
    const directActive = activeByCycleId.get(entryContestId);
    if (directActive) {
      result.push(directActive);
      continue;
    }

    const baseId = extractBaseContestId(entryContestId);
    const template = activeByBaseId.get(baseId);
    const parsedEntryDate = parseScheduleToLocalDate(first.scheduleLabel);
    const isLegacyOngoingOrUpcoming =
      entryContestId === baseId &&
      parsedEntryDate !== null &&
      parsedEntryDate.getTime() + MATCH_DURATION_MS > nowMs;

    if (isLegacyOngoingOrUpcoming && template) {
      const startMs = parsedEntryDate.getTime();
      const legacyStatus: 'upcoming' | 'ongoing' = nowMs < startMs ? 'upcoming' : 'ongoing';
      const legacySlots =
        slotsByContest[entryContestId] ??
        entries.map((e) => ({
          teamNumber: e.teamNumber,
          positionSlot: e.positionSlot,
          inGameName: e.inGameName,
        }));
      const legacyRoom = roomMap[entryContestId];
      result.push({
        ...template,
        cycleId: entryContestId,
        status: legacyStatus,
        scheduleLabel: first.scheduleLabel,
        countdownSeconds:
          legacyStatus === 'upcoming'
            ? Math.max(0, Math.floor((startMs - nowMs) / 1000))
            : 0,
        takenSlots: legacySlots,
        filledSpots: legacySlots.length,
        ...(legacyRoom ? { roomId: legacyRoom.roomId, roomPass: legacyRoom.roomPass } : {}),
      });
      continue;
    }

    // Historical / completed round
    const room = roomMap[entryContestId];
    const cloudSlots = slotsByContest[entryContestId];
    const historicalSlots =
      cloudSlots && cloudSlots.length > 0
        ? cloudSlots
        : entries.map((e) => ({
            teamNumber: e.teamNumber,
            positionSlot: e.positionSlot,
            inGameName: e.inGameName,
          }));

    const baseRules = template?.rules ?? [
      'Room ID and Password are shared before match start.',
      'Emulator players are strictly banned.',
      'Teaming or hacking results in permanent disqualification.',
    ];

    const matchType =
      (first.matchType as Contest['matchType']) || template?.matchType || 'SOLO';
    const teamSize = template?.teamSize ?? (matchType === 'DUO' ? 2 : matchType === 'SQUAD' || matchType === 'CLASH SQUAD' ? 4 : 1);
    const totalTeams = template?.totalTeams ?? 48;
    const totalSpots = template?.totalSpots ?? totalTeams * teamSize;

    result.push({
      id: template?.id ?? baseId,
      cycleId: entryContestId,
      categoryId: first.categoryId || template?.categoryId || 'br-full-map',
      categoryLabel: first.categoryLabel || template?.categoryLabel || 'TOURNAMENT',
      title: first.contestTitle || template?.title || `Match #${baseId}`,
      bannerTitle: template?.bannerTitle || first.categoryLabel || 'TOURNAMENT MATCH',
      bannerSubtitle: template?.bannerSubtitle || `${first.mapName} · ${first.matchType}`,
      bannerImage: template?.bannerImage,
      accentColor: template?.accentColor || 'from-amber-600 via-orange-700 to-slate-900',
      status: 'resulted',
      scheduleLabel: first.scheduleLabel,
      countdownSeconds: 0,
      prizePool: template?.prizePool ?? 0,
      perKill: template?.perKill ?? 0,
      entryFee: first.entryFee,
      matchType,
      teamSize,
      totalTeams,
      totalSpots,
      filledSpots: Math.min(totalSpots, historicalSlots.length),
      mapName: first.mapName || template?.mapName || 'Bermuda',
      paidType: first.entryFee === 0 ? 'Free' : 'Paid',
      prizeSummary:
        template?.prizeSummary || 'Completed Daily Match · New round live in Upcoming!',
      rules: baseRules,
      takenSlots: historicalSlots,
      ...(room ? { roomId: room.roomId, roomPass: room.roomPass } : {}),
      winnerSummary:
        'Match Completed · Today/Next day fresh match is automatically open in Upcoming!',
    });
  }

  return result;
}
