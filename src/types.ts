export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type PrimaryTab = 'home' | 'earn' | 'leaderboard' | 'menu';

export interface SlotSelection {
  teamNumber: number;
  positionSlot: 'A' | 'B' | 'C' | 'D';
}

export type ScreenRoute =
  | { name: 'home' }
  | { name: 'earn' }
  | { name: 'leaderboard' }
  | { name: 'menu' }
  | { name: 'wallet' }
  | { name: 'myMatches'; filter: 'ongoing' | 'upcoming' | 'resulted' }
  | { name: 'categoryContests'; categoryId: string; filter: 'ongoing' | 'upcoming' | 'resulted' }
  | { name: 'contestDetails'; contestId: string }
  | { name: 'joinSelectSlot'; contestId: string }
  | { name: 'joinConfirm'; contestId: string; slots: SlotSelection[] }
  | { name: 'profile' }
  | { name: 'stats' }
  | { name: 'notifications' }
  | { name: 'contact' }
  | { name: 'faq' }
  | { name: 'adminRooms'; initialTab?: 'rooms' | 'results' | 'payouts' | 'settings' }
  | { name: 'infoPage'; page: 'about' | 'privacy' | 'terms' | 'guide' };

export type LeaderboardPeriod = 'weekly' | 'monthly' | 'fulltime';

export interface GameCategory {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  entryDisplay: string;
  image?: string;
  accentGradient: string;
  emblemType: 'br' | 'cs' | 'survival' | 'lonewolf' | 'onetap' | 'reverse' | 'ump' | 'free' | 'headshot';
}

export interface ContestRuleGroup {
  title: string;
  items: string[];
}

export interface Contest {
  id: string;
  categoryId: string;
  categoryLabel: string;
  title: string;
  bannerTitle: string;
  bannerSubtitle: string;
  bannerImage?: string;
  accentColor: string;
  status: 'ongoing' | 'upcoming' | 'resulted';
  scheduleLabel: string;
  scheduledAtIso?: string;
  countdownSeconds: number;
  prizePool: number;
  perKill: number;
  entryFee: number;
  matchType: 'SOLO' | 'DUO' | 'SQUAD' | 'CLASH SQUAD' | 'LONE WOLF';
  teamSize: number; // 1 for solo, 2 for duo, 4 for squad
  totalTeams: number;
  totalSpots: number;
  filledSpots: number;
  mapName: string;
  paidType: 'Paid' | 'Free';
  prizeSummary: string;
  rules: string[];
  takenSlots: Array<{ teamNumber: number; positionSlot: 'A' | 'B' | 'C' | 'D'; inGameName: string }>;
  cycleId?: string;
  cycleRound?: number;
  roomId?: string;
  roomPass?: string;
  winnerSummary?: string;
}

export interface UserProfile {
  uid: string;
  username: string;
  inGameName: string;
  gameUid: string;
  email: string;
  phoneNumber: string;
  referralCode: string;
  depositBalance: number;
  winBalance: number;
  matchesPlayed: number;
  totalKills: number;
  totalEarning: number;
  importantNoticeEnabled: boolean;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: 'credit' | 'debit';
  walletSource: 'depositWallet' | 'winWallet';
  txNumber: string;
  amount: number;
  newBalance: number;
  description: string;
  contestId: string;
  timestampLabel: string;
}

export const WITHDRAWAL_SLABS = [100, 150, 200, 250, 300, 500, 700, 1000] as const;

export type WithdrawalSlabAmount = (typeof WITHDRAWAL_SLABS)[number];

export interface WithdrawalRequest {
  requestId: string;
  userId: string;
  username: string;
  inGameName: string;
  amount: number;
  upiId: string;
  withdrawalCode?: string;
  status: 'pending' | 'paid' | 'rejected';
  adminNote: string;
  timestampLabel: string;
}

export interface MatchEntry {
  id: string;
  userId: string;
  contestId: string;
  contestTitle: string;
  categoryId: string;
  categoryLabel: string;
  teamNumber: number;
  positionSlot: 'A' | 'B' | 'C' | 'D';
  inGameName: string;
  entryFee: number;
  status: 'upcoming' | 'ongoing' | 'resulted';
  scheduleLabel: string;
  mapName: string;
  matchType: string;
}

export interface LeaderboardPlayer {
  uid: string;
  username: string;
  weeklyPrize: number;
  monthlyPrize: number;
  fulltimePrize: number;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  timeLabel: string;
  unread: boolean;
  contestId?: string;
  roomId?: string;
  roomPass?: string;
  isPersistent?: boolean;
}

export interface ContestResultWinnerRow {
  rowId: string;
  contestId: string;
  rank: number;
  teamLabel: string;
  inGameName: string;
  kills: number;
  prizeCoins: number;
  credited: boolean;
}

export interface ContestResultSummary {
  contestId: string;
  displayContestId: string;
  contestTitle: string;
  scheduleLabel: string;
  winnerSummary: string;
  notes: string;
  updatedAtLabel?: string;
}

export interface ContestJoinedSlotWithUid {
  userId: string;
  teamNumber: number;
  positionSlot: 'A' | 'B' | 'C' | 'D';
  inGameName: string;
}

