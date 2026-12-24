import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Home, Trophy, Gift, LayoutGrid, KeyRound, Wallet, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  testConnection,
  subscribeAuth,
  signInWithGoogle,
  signInWithEmail,
  signUpWithEmail,
  requestPasswordReset,
  verifyResetCode,
  completePasswordReset,
  authResetSenderEmail,
  changeAccountPassword,
  signOutUser,
  ensureUserProfile,
  subscribeUserProfile,
  subscribeUserTransactions,
  subscribeUserWithdrawalRequests,
  subscribeAllWithdrawalRequests,
  subscribeAllUsersForAdmin,
  fetchUserEntries,
  fetchContestSlots,
  subscribeAllContestSlots,
  fetchPublicLeaderboard,
  updateProfileSettings,
  executeWalletAction,
  executeWithdrawalRequest,
  adminCreditUserCoins,
  adminProcessWithdrawalRequest,
  commitContestJoin,
  submitFeedbackTicket,
  ADMIN_EMAIL,
  isAdminUser,
  resolveAdminStatus,
  getCachedAppBranding,
  subscribeAppBranding,
  publishAppBranding,
  publishAdminConfig,
  fetchContestRoomDetails,
  subscribeContestRoomDetails,
  fetchAllContestRooms,
  publishContestRoomDetails,
  subscribeUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  subscribeAllContestSchedules,
  publishContestSchedule,
  subscribeAllContestPricing,
  publishContestPricing,
  EMPTY_ARENA_CONTROLS,
  subscribeArenaControls,
  publishArenaControl,
  subscribeAllContestResults,
  subscribeContestResultWinners,
  publishContestResult,
  type ArenaControlsState,
  type RoomCredential,
  type ContestScheduleOverride,
  type ContestPricingOverride,
  type AppBrandingConfig,
  type AdminAccessConfig,
} from './lib/firebase';
import {
  resolveContestCycle,
  computeNextDayResetSchedule,
  buildMyMatchContests,
  extractBaseContestId,
} from './lib/contestCycle';
import {
  INITIAL_CONTESTS,
  INITIAL_NOTIFICATIONS,
  GAME_CATEGORIES,
} from './data/mockTournaments';
import type {
  AppNotification,
  Contest,
  ContestResultSummary,
  ContestResultWinnerRow,
  LeaderboardPlayer,
  MatchEntry,
  PrimaryTab,
  ScreenRoute,
  SlotSelection,
  UserProfile,
  WalletTransaction,
  WithdrawalRequest,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BattleXMark, CoinIcon } from './components/CoinBadge';
import { SplashOverlay } from './components/SplashOverlay';
import { LoginView } from './components/LoginView';
import { PWAInstallButton, OfflineIndicator } from './components/AppDownloadUI';
import { HomeView } from './components/HomeView';
import { ContestsListView } from './components/ContestsListView';
import { ContestDetailsView } from './components/ContestDetailsView';
import { type PublishResultPayload } from './components/AdminPublishResultCard';
import { JoinConfirmView, JoinSelectSlotView } from './components/JoinMatchViews';
import { EarnView } from './components/EarnView';
import { LeaderboardView } from './components/LeaderboardView';
import { WalletView } from './components/WalletView';
import {
  ContactSupportView,
  FaqView,
  FeedbackModal,
  InfoDocView,
  MenuView,
  NotificationsView,
  ProfileView,
  StatsView,
  AdminRoomsView,
} from './components/MenuAndSubPages';

const EMPTY_PROFILE: UserProfile = {
  uid: '',
  username: 'Guest',
  inGameName: '',
  gameUid: '',
  email: '',
  phoneNumber: '',
  referralCode: 'Sign in required',
  depositBalance: 0,
  winBalance: 0,
  matchesPlayed: 0,
  totalKills: 0,
  totalEarning: 0,
  importantNoticeEnabled: true,
};

function BattleXAppContent() {
  const [routeStack, setRouteStack] = useState<ScreenRoute[]>([{ name: 'home' }]);
  const currentRoute = routeStack[routeStack.length - 1];

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminPortalRequested, setAdminPortalRequested] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('admin') === '1' ||
      window.location.hash === '#admin' ||
      window.location.pathname === '/admin'
    );
  });
  const [browsingAsGuest, setBrowsingAsGuest] = useState(false);
  const [showLoginPage, setShowLoginPage] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [userWithdrawals, setUserWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [adminWithdrawals, setAdminWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [myEntries, setMyEntries] = useState<MatchEntry[]>([]);
  const [contests, setContests] = useState<Contest[]>(INITIAL_CONTESTS);
  const [leaderboard, setLeaderboard] = useState<LeaderboardPlayer[]>([]);
  const [localNotifications, setLocalNotifications] =
    useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [cloudNotifications, setCloudNotifications] = useState<AppNotification[]>([]);
  const [liveRoomAlert, setLiveRoomAlert] = useState<AppNotification | null>(null);
  const [browserNotifPerm, setBrowserNotifPerm] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const seenNotifIdsRef = useRef<Set<string>>(new Set());

  const notifications = useMemo(
    () => [...cloudNotifications, ...localNotifications],
    [cloudNotifications, localNotifications]
  );

  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [isJoiningSubmitting, setIsJoiningSubmitting] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [roomMap, setRoomMap] = useState<Record<string, RoomCredential>>({});
  const [schedulesMap, setSchedulesMap] = useState<Record<string, ContestScheduleOverride>>({});
  const [pricingMap, setPricingMap] = useState<Record<string, ContestPricingOverride>>({});
  const [slotsByContest, setSlotsByContest] = useState<
    Record<string, Array<SlotSelection & { inGameName: string }>>
  >({});
  const [justJoinedContestId, setJustJoinedContestId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [branding, setBranding] = useState<AppBrandingConfig>(() => getCachedAppBranding());
  const [adminAccessConfig, setAdminAccessConfig] = useState<AdminAccessConfig>({
    adminEmail: ADMIN_EMAIL,
    allowBootstrapAdmin: true,
  });
  const [resolvedIsAdmin, setResolvedIsAdmin] = useState(false);
  const [adminCheckedUid, setAdminCheckedUid] = useState<string | null>(null);
  const [arenaControls, setArenaControls] = useState<ArenaControlsState>(EMPTY_ARENA_CONTROLS);
  const [resultsMap, setResultsMap] = useState<Record<string, ContestResultSummary>>({});
  const [activeContestWinners, setActiveContestWinners] = useState<ContestResultWinnerRow[]>([]);
  const [pendingResetOobCode, setPendingResetOobCode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'resetPassword') {
      return params.get('oobCode') || '';
    }
    return '';
  });

  const clearPendingResetLink = () => {
    setPendingResetOobCode('');
    if (typeof window !== 'undefined' && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      params.delete('mode');
      params.delete('oobCode');
      params.delete('apiKey');
      params.delete('lang');
      params.delete('continueUrl');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  };

  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    const interval = window.setInterval(tick, 10000);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, []);

  const isAdmin = useMemo(() => {
    if (!authUser) return false;
    if (adminCheckedUid === authUser.uid) return resolvedIsAdmin;
    return isAdminUser(authUser);
  }, [authUser, adminCheckedUid, resolvedIsAdmin]);

  // Verify user both joined a contest AND paid its entry fee (or it is a free match)
  const paidContestIds = useMemo(() => {
    const debitByContest = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type === 'debit' && tx.contestId) {
        debitByContest.set(
          tx.contestId,
          (debitByContest.get(tx.contestId) || 0) + Number(tx.amount || 0)
        );
      }
    }
    const allowed = new Set<string>();
    for (const entry of myEntries) {
      const fee = Number(entry.entryFee || 0);
      const paid = debitByContest.get(entry.contestId) || 0;
      if (fee === 0 || paid >= fee) {
        allowed.add(entry.contestId);
      }
    }
    return allowed;
  }, [myEntries, transactions]);

  const authorizedRoomMap = useMemo(() => {
    if (isAdmin) return roomMap;
    const filtered: Record<string, RoomCredential> = {};
    for (const [contestId, room] of Object.entries(roomMap)) {
      if (paidContestIds.has(contestId)) {
        filtered[contestId] = room;
      }
    }
    return filtered;
  }, [isAdmin, roomMap, paidContestIds]);

  const mergedContests = useMemo(
    () =>
      contests.map((c) => {
        const sched = schedulesMap[c.id];
        const cycle = resolveContestCycle({
          baseContest: c,
          scheduleOverride: sched,
          nowMs,
        });
        const room = authorizedRoomMap[cycle.cycleId];
        const liveSlots = slotsByContest[cycle.cycleId] ?? [];
        const filledSpots = Math.min(c.totalSpots, liveSlots.length);
        const pricing = pricingMap[c.id];

        const nextPrizePool = pricing ? pricing.prizePool : c.prizePool;
        const nextPerKill = pricing ? pricing.perKill : c.perKill;
        const nextEntryFee = pricing ? pricing.entryFee : c.entryFee;
        const nextPaidType: 'Paid' | 'Free' = pricing
          ? pricing.entryFee === 0
            ? 'Free'
            : 'Paid'
          : c.paidType;
        const nextPrizeSummary = pricing
          ? `Prize Pool: ${pricing.prizePool} Coins | Per Kill: ${pricing.perKill} Coins`
          : c.prizeSummary;

        const publishedResult = resultsMap[cycle.cycleId];
        return {
          ...c,
          cycleId: cycle.cycleId,
          cycleRound: cycle.cycleRound,
          status: publishedResult ? ('resulted' as const) : cycle.status,
          scheduleLabel: cycle.scheduleLabel,
          scheduledAtIso: cycle.scheduledAtIso,
          countdownSeconds: publishedResult ? 0 : cycle.countdownSeconds,
          prizePool: nextPrizePool,
          perKill: nextPerKill,
          entryFee: nextEntryFee,
          paidType: nextPaidType,
          prizeSummary: nextPrizeSummary,
          takenSlots: liveSlots,
          filledSpots,
          ...(room ? { roomId: room.roomId, roomPass: room.roomPass } : {}),
          ...(publishedResult ? { winnerSummary: publishedResult.winnerSummary } : {}),
        };
      }),
    [contests, authorizedRoomMap, schedulesMap, pricingMap, slotsByContest, resultsMap, nowMs]
  );

  const historicalResultContests = useMemo<Contest[]>(() => {
    const activeCycleIds = new Set(mergedContests.map((c) => c.cycleId || c.id));
    return Object.values(resultsMap)
      .filter((res) => !activeCycleIds.has(res.contestId))
      .map((res) => {
        const baseId = extractBaseContestId(res.contestId || res.displayContestId);
        const template =
          mergedContests.find((c) => c.id === baseId) ||
          contests.find((c) => c.id === baseId);
        const histSlots = slotsByContest[res.contestId] ?? [];
        const histRoom = authorizedRoomMap[res.contestId];
        return {
          id: template?.id ?? (res.displayContestId || baseId),
          cycleId: res.contestId,
          categoryId: template?.categoryId ?? 'br-full-map',
          categoryLabel: template?.categoryLabel ?? 'TOURNAMENT',
          title: res.contestTitle || template?.title || `Match #${res.displayContestId || baseId}`,
          bannerTitle: template?.bannerTitle || 'TOURNAMENT MATCH',
          bannerSubtitle:
            template?.bannerSubtitle || `${template?.mapName || 'Bermuda'} · ${template?.matchType || 'SOLO'}`,
          bannerImage: template?.bannerImage,
          accentColor: template?.accentColor || 'from-amber-600 via-orange-700 to-slate-900',
          status: 'resulted' as const,
          scheduleLabel: res.scheduleLabel || template?.scheduleLabel || 'Completed',
          countdownSeconds: 0,
          prizePool: template?.prizePool ?? 0,
          perKill: template?.perKill ?? 0,
          entryFee: template?.entryFee ?? 0,
          matchType: template?.matchType ?? 'SOLO',
          teamSize: template?.teamSize ?? 1,
          totalTeams: template?.totalTeams ?? 48,
          totalSpots: template?.totalSpots ?? 48,
          filledSpots: Math.min(template?.totalSpots ?? 48, histSlots.length),
          mapName: template?.mapName ?? 'Bermuda',
          paidType: template?.paidType ?? 'Paid',
          prizeSummary: template?.prizeSummary ?? 'Official Match Result Published',
          rules: template?.rules ?? [
            'Room ID and Password are shared before match start.',
            'Emulator players are strictly banned.',
            'Teaming or hacking results in permanent disqualification.',
          ],
          takenSlots: histSlots,
          ...(histRoom ? { roomId: histRoom.roomId, roomPass: histRoom.roomPass } : {}),
          winnerSummary: res.winnerSummary,
        };
      });
  }, [resultsMap, mergedContests, contests, slotsByContest, authorizedRoomMap]);

  const myMatchContests = useMemo(
    () =>
      buildMyMatchContests({
        activeContests: mergedContests,
        myEntries,
        roomMap: authorizedRoomMap,
        slotsByContest,
        nowMs,
      }).map((c) => {
        const published = resultsMap[c.cycleId || c.id];
        return published
          ? {
              ...c,
              status: 'resulted' as const,
              countdownSeconds: 0,
              winnerSummary: published.winnerSummary,
            }
          : c;
      }),
    [mergedContests, myEntries, authorizedRoomMap, slotsByContest, resultsMap, nowMs]
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3200);
  };

  useEffect(() => {
    testConnection();
    const unsub = subscribeAuth((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        setShowLoginPage(false);
        setBrowsingAsGuest(false);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = `${branding.appName} — Esports Tournament Arena`;
    }
  }, [branding.appName]);

  useEffect(() => {
    if (!authReady || !adminPortalRequested) return;
    if (!authUser) {
      setShowLoginPage(true);
      setBrowsingAsGuest(false);
      return;
    }
    if (adminCheckedUid !== authUser.uid) return;
    if (resolvedIsAdmin) {
      setRouteStack([{ name: 'home' }, { name: 'menu' }, { name: 'adminRooms' }]);
      setAdminPortalRequested(false);
    } else {
      setAdminPortalRequested(false);
      showToast('Admin access requires an authorized Admin Google login.');
    }
  }, [authReady, authUser, adminPortalRequested, adminCheckedUid, resolvedIsAdmin]);

  // Load authenticated user's Firestore state when signed in
  useEffect(() => {
    if (!authReady) return;
    if (!authUser) {
      setProfile(EMPTY_PROFILE);
      setTransactions([]);
      setUserWithdrawals([]);
      setAdminWithdrawals([]);
      setAdminUsers([]);
      setMyEntries([]);
      setContests(INITIAL_CONTESTS);
      setLeaderboard([]);
      setRoomMap({});
      setSchedulesMap({});
      setPricingMap({});
      setSlotsByContest({});
      setCloudNotifications([]);
      setLiveRoomAlert(null);
      seenNotifIdsRef.current.clear();
      setJustJoinedContestId(null);
      setResolvedIsAdmin(false);
      setAdminCheckedUid(null);
      setAdminAccessConfig({ adminEmail: ADMIN_EMAIL, allowBootstrapAdmin: true });
      setArenaControls(EMPTY_ARENA_CONTROLS);
      setResultsMap({});
      setActiveContestWinners([]);
      return;
    }

    let unsubProfile: (() => void) | undefined;
    let unsubTransactions: (() => void) | undefined;
    let unsubWithdrawals: (() => void) | undefined;
    let unsubNotifications: (() => void) | undefined;
    let unsubSlots: (() => void) | undefined;
    let unsubSchedules: (() => void) | undefined;
    let unsubPricing: (() => void) | undefined;
    let unsubBranding: (() => void) | undefined;
    let unsubControls: (() => void) | undefined;
    let unsubResults: (() => void) | undefined;
    let active = true;

    (async () => {
      try {
        const [ensured, adminResolution] = await Promise.all([
          ensureUserProfile(authUser),
          resolveAdminStatus(authUser),
        ]);
        if (!active) return;
        setProfile(ensured);
        setResolvedIsAdmin(adminResolution.isAdmin);
        setAdminCheckedUid(authUser.uid);
        if (adminResolution.config) {
          setAdminAccessConfig(adminResolution.config);
        }

        unsubProfile = subscribeUserProfile(authUser.uid, (nextProfile) => {
          setProfile(nextProfile);
        });

        unsubTransactions = subscribeUserTransactions(authUser.uid, (txs) => {
          setTransactions(txs);
        });

        unsubWithdrawals = subscribeUserWithdrawalRequests(authUser.uid, (reqs) => {
          setUserWithdrawals(reqs);
        });

        unsubBranding = subscribeAppBranding((nextBranding) => {
          setBranding(nextBranding);
        });

        unsubSlots = subscribeAllContestSlots((grouped) => {
          setSlotsByContest(grouped);
        });

        unsubSchedules = subscribeAllContestSchedules((map) => {
          setSchedulesMap(map);
        });

        unsubPricing = subscribeAllContestPricing((map) => {
          setPricingMap(map);
        });

        unsubControls = subscribeArenaControls((controls) => {
          setArenaControls(controls);
        });

        unsubResults = subscribeAllContestResults((map) => {
          setResultsMap(map);
        });

        unsubNotifications = subscribeUserNotifications(authUser.uid, (items) => {
          setCloudNotifications(items);

          // Sync any room credentials carried in notifications into roomMap
          setRoomMap((prev) => {
            const next = { ...prev };
            let changed = false;
            for (const item of items) {
              if (item.contestId && item.roomId && item.roomPass) {
                const existing = next[item.contestId];
                if (
                  !existing ||
                  existing.roomId !== item.roomId ||
                  existing.roomPass !== item.roomPass
                ) {
                  next[item.contestId] = {
                    contestId: item.contestId,
                    roomId: item.roomId,
                    roomPass: item.roomPass,
                  };
                  changed = true;
                }
              }
            }
            return changed ? next : prev;
          });

          // Trigger live in-app + browser alert for any newly seen unread room notification
          const newestUnread = items.find(
            (item) => item.unread && !seenNotifIdsRef.current.has(item.id)
          );
          for (const item of items) {
            seenNotifIdsRef.current.add(item.id);
          }
          if (newestUnread) {
            setLiveRoomAlert(newestUnread);
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              try {
                new Notification(newestUnread.title, {
                  body: newestUnread.body,
                });
              } catch {
                // Ignore browser Notification restrictions in embedded iframes
              }
            }
          }
        });

        const [entries, publicLb, adminRooms] = await Promise.all([
          fetchUserEntries(authUser.uid),
          fetchPublicLeaderboard(),
          adminResolution.isAdmin
            ? fetchAllContestRooms().catch(() => ({} as Record<string, RoomCredential>))
            : Promise.resolve({} as Record<string, RoomCredential>),
        ]);
        if (!active) return;
        setMyEntries(entries);
        setLeaderboard(publicLb);

        const nextRooms: Record<string, RoomCredential> = { ...adminRooms };
        const joinedIds = Array.from(new Set(entries.map((e) => e.contestId))).filter(
          (id) => !nextRooms[id]
        );
        if (joinedIds.length > 0) {
          const joinedRoomResults = await Promise.all(
            joinedIds.map((id) => fetchContestRoomDetails(id).catch(() => null))
          );
          for (const room of joinedRoomResults) {
            if (room) nextRooms[room.contestId] = room;
          }
        }
        if (active) {
          setRoomMap((prev) => ({ ...nextRooms, ...prev }));
        }
      } catch (err) {
        console.error(err);
      }
    })();

    return () => {
      active = false;
      if (unsubProfile) unsubProfile();
      if (unsubTransactions) unsubTransactions();
      if (unsubWithdrawals) unsubWithdrawals();
      if (unsubNotifications) unsubNotifications();
      if (unsubSlots) unsubSlots();
      if (unsubSchedules) unsubSchedules();
      if (unsubPricing) unsubPricing();
      if (unsubBranding) unsubBranding();
      if (unsubControls) unsubControls();
      if (unsubResults) unsubResults();
    };
  }, [authReady, authUser]);

  // Admin-only live subscriptions for registered players and withdrawal queue
  useEffect(() => {
    if (!authReady || !authUser || adminCheckedUid !== authUser.uid || !resolvedIsAdmin) {
      setAdminUsers([]);
      setAdminWithdrawals([]);
      return;
    }
    const unsubUsers = subscribeAllUsersForAdmin((users) => {
      setAdminUsers(users);
    });
    const unsubReqs = subscribeAllWithdrawalRequests((reqs) => {
      setAdminWithdrawals(reqs);
    });
    return () => {
      unsubUsers();
      unsubReqs();
    };
  }, [authReady, authUser, adminCheckedUid, resolvedIsAdmin]);

  // Sync live Firestore contest slots whenever user opens a specific contest details or slot view
  useEffect(() => {
    if (!authUser) return;
    if (
      currentRoute.name !== 'contestDetails' &&
      currentRoute.name !== 'joinSelectSlot'
    ) {
      return;
    }
    const routeContestId = currentRoute.contestId;
    const matched =
      mergedContests.find((c) => c.cycleId === routeContestId || c.id === routeContestId) ||
      myMatchContests.find((c) => c.cycleId === routeContestId || c.id === routeContestId);
    const targetCycleId = matched?.cycleId || routeContestId;
    let active = true;
    fetchContestSlots(targetCycleId)
      .then((cloudSlots) => {
        if (!active) return;
        setSlotsByContest((prev) => ({
          ...prev,
          [targetCycleId]: cloudSlots,
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authUser, currentRoute, mergedContests, myMatchContests]);

  // Subscribe in real time to Room Details for joined users or admin when viewing contestDetails
  useEffect(() => {
    if (!authUser || currentRoute.name !== 'contestDetails') return;
    const routeContestId = currentRoute.contestId;
    const matched =
      mergedContests.find((c) => c.cycleId === routeContestId || c.id === routeContestId) ||
      myMatchContests.find((c) => c.cycleId === routeContestId || c.id === routeContestId);
    const targetCycleId = matched?.cycleId || routeContestId;
    const hasPaidJoin = paidContestIds.has(targetCycleId);
    if (!hasPaidJoin && !isAdmin) return;

    const unsub = subscribeContestRoomDetails(targetCycleId, (room) => {
      setRoomMap((prev) => {
        if (!room) {
          if (!prev[targetCycleId]) return prev;
          const copy = { ...prev };
          delete copy[targetCycleId];
          return copy;
        }
        return { ...prev, [targetCycleId]: room };
      });
    });

    return () => unsub();
  }, [authUser, currentRoute, paidContestIds, isAdmin, mergedContests, myMatchContests]);

  // Subscribe in real time to Official Result Winners when viewing contestDetails
  useEffect(() => {
    if (!authUser || currentRoute.name !== 'contestDetails') {
      setActiveContestWinners([]);
      return;
    }
    const routeContestId = currentRoute.contestId;
    const matched =
      mergedContests.find((c) => c.cycleId === routeContestId || c.id === routeContestId) ||
      myMatchContests.find((c) => c.cycleId === routeContestId || c.id === routeContestId);
    const targetCycleId = matched?.cycleId || routeContestId;
    const unsub = subscribeContestResultWinners(targetCycleId, (rows) => {
      setActiveContestWinners(rows);
    });
    return () => unsub();
  }, [authUser, currentRoute, mergedContests, myMatchContests]);

  const navigate = (next: ScreenRoute) => {
    setJoinError('');
    if (next.name !== 'contestDetails' || next.contestId !== justJoinedContestId) {
      setJustJoinedContestId(null);
    }
    setRouteStack((prev) => [...prev, next]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const replaceTopTab = (tab: PrimaryTab) => {
    setJoinError('');
    setJustJoinedContestId(null);
    setRouteStack([{ name: tab }]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    setJoinError('');
    setJustJoinedContestId(null);
    setRouteStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : [{ name: 'home' }]));
  };

  const activePrimaryTab: PrimaryTab | null = useMemo(() => {
    if (
      currentRoute.name === 'home' ||
      currentRoute.name === 'earn' ||
      currentRoute.name === 'leaderboard' ||
      currentRoute.name === 'menu'
    ) {
      return currentRoute.name;
    }
    return null;
  }, [currentRoute]);

  const joinedCounts = useMemo(() => {
    let ongoing = 0;
    let upcoming = 0;
    let resulted = 0;
    for (const c of myMatchContests) {
      if (c.status === 'ongoing') ongoing++;
      else if (c.status === 'upcoming') upcoming++;
      else resulted++;
    }
    return { ongoing, upcoming, resulted };
  }, [myMatchContests]);

  const unreadNotifications = notifications.filter((n) => n.unread).length;
  const totalBalance = profile.depositBalance + profile.winBalance;

  const handleGoogleSignIn = async () => {
    await signInWithGoogle();
    showToast(`Signed in to ${branding.appName}!`);
  };

  const handleLogin = async (params: { email: string; password: string }) => {
    await signInWithEmail(params);
    showToast(`Logged in to ${branding.appName}!`);
  };

  const handleEmailSignUp = async (params: {
    name?: string;
    username: string;
    phoneNumber?: string;
    email: string;
    password: string;
  }) => {
    await signUpWithEmail(params);
    showToast(`${branding.appName} account created!`);
  };

  const handleResetPassword = async (email: string) => {
    await requestPasswordReset(email);
    showToast('Check your email inbox for the password reset link.');
  };

  const handleSignOut = async () => {
    await signOutUser();
    setBrowsingAsGuest(false);
    setShowLoginPage(true);
    setRouteStack([{ name: 'home' }]);
    showToast(`Signed out of ${branding.appName}.`);
  };

  const requireSignedIn = (): boolean => {
    if (authUser) return true;
    setShowLoginPage(true);
    showToast('Please login or create an account to continue.');
    return false;
  };

  const handleDeposit = async (amount: number, methodLabel: string) => {
    if (!requireSignedIn() || !authUser) return;
    await executeWalletAction(profile, 'deposit', amount, methodLabel);
    showToast(`Added ${amount} coins to Deposit Balance`);
  };

  const handleWithdraw = async (
    amount: number,
    upiId: string
  ): Promise<WithdrawalRequest | undefined> => {
    if (!requireSignedIn() || !authUser) return undefined;
    const req = await executeWithdrawalRequest({ profile, amount, upiId });
    showToast(
      `Withdrawal submitted! Code: ${req.withdrawalCode || req.requestId}`
    );
    return req;
  };

  const handleAdminCreditUserCoins = async (params: {
    targetUid: string;
    amount: number;
    walletTarget: 'winWallet' | 'depositWallet';
    reason?: string;
  }) => {
    if (!isAdmin) {
      throw new Error('Admin access required.');
    }
    const res = await adminCreditUserCoins(params);
    showToast(`Sent ${params.amount} coins to @${res.targetUsername}!`);
    return res;
  };

  const handleAdminProcessWithdrawal = async (params: {
    requestId: string;
    decision: 'paid' | 'rejected';
    adminNote?: string;
  }) => {
    if (!isAdmin) return;
    await adminProcessWithdrawalRequest(params);
    showToast(
      params.decision === 'paid'
        ? 'Withdrawal marked Paid & player notified!'
        : 'Withdrawal rejected & coins refunded to player!'
    );
  };

  const isContestDisabledForPlayer = (contest: Contest): boolean => {
    const baseId = extractBaseContestId(contest.id);
    return (
      arenaControls.modes[contest.categoryId] === false ||
      arenaControls.matches[baseId] === false ||
      arenaControls.matches[contest.id] === false
    );
  };

  const handleConfirmJoin = async (
    contest: Contest,
    slotsWithIgn: Array<SlotSelection & { inGameName: string }>
  ) => {
    if (!requireSignedIn() || !authUser) return;
    if (isContestDisabledForPlayer(contest)) {
      setJoinError('This match or mode is currently turned OFF by Admin.');
      showToast('This match or mode is currently turned OFF by Admin.');
      return;
    }
    const targetCycleId = contest.cycleId || contest.id;
    setIsJoiningSubmitting(true);
    setJoinError('');
    try {
      await commitContestJoin({
        profile,
        contestId: targetCycleId,
        displayContestId: contest.id,
        contestTitle: contest.title,
        categoryId: contest.categoryId,
        categoryLabel: contest.categoryLabel,
        entryFee: contest.entryFee,
        totalSpots: contest.totalSpots,
        maxSlotsPerUser: contest.teamSize,
        slots: slotsWithIgn,
        scheduleLabel: contest.scheduleLabel,
        mapName: contest.mapName,
        matchType: contest.matchType,
      });
      const [entries, existingRoom, liveContestSlots] = await Promise.all([
        fetchUserEntries(authUser.uid),
        fetchContestRoomDetails(targetCycleId).catch(() => null),
        fetchContestSlots(targetCycleId).catch(() => null),
      ]);
      setMyEntries(entries);
      if (existingRoom) {
        setRoomMap((prev) => ({ ...prev, [targetCycleId]: existingRoom }));
      }
      if (liveContestSlots) {
        setSlotsByContest((prev) => ({ ...prev, [targetCycleId]: liveContestSlots }));
      }

      setJustJoinedContestId(targetCycleId);
      setRouteStack([
        { name: 'home' },
        { name: 'myMatches', filter: 'upcoming' },
        { name: 'contestDetails', contestId: targetCycleId },
      ]);
      const slotLabel =
        slotsWithIgn.length === 1
          ? `Team ${slotsWithIgn[0].teamNumber}-${slotsWithIgn[0].positionSlot}`
          : `${slotsWithIgn.length} slots`;
      showToast(`Joined #${contest.id} (${slotLabel})`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not join match. Please try again.';
      setJoinError(message);
      fetchContestSlots(targetCycleId)
        .then((live) => setSlotsByContest((prev) => ({ ...prev, [targetCycleId]: live })))
        .catch(() => {});
    } finally {
      setIsJoiningSubmitting(false);
    }
  };

  const handlePublishRoom = async (contestKey: string, roomId: string, roomPass: string) => {
    if (!isAdmin) return { notifiedCount: 0 };
    const matched = mergedContests.find(
      (c) => c.cycleId === contestKey || c.id === contestKey
    );
    const targetCycleId = matched?.cycleId || contestKey;
    const displayId = matched?.id || extractBaseContestId(contestKey);
    const contestTitle = matched?.title;
    const result = await publishContestRoomDetails({
      contestId: targetCycleId,
      displayContestId: displayId,
      contestTitle,
      roomId,
      roomPass,
    });
    setRoomMap((prev) => ({
      ...prev,
      [targetCycleId]: { contestId: targetCycleId, roomId, roomPass },
    }));
    showToast(
      result.notifiedCount > 0
        ? `Room Details published & notified ${result.notifiedCount} joined player(s)!`
        : `Room Details published for #${displayId}`
    );
    return result;
  };

  const handleUpdateSchedule = async (
    contestId: string,
    scheduleLabel: string,
    scheduledAtIso: string
  ) => {
    if (!isAdmin) return;
    const baseId = extractBaseContestId(contestId);
    const existingRound = schedulesMap[baseId]?.cycleRound ?? 0;
    await publishContestSchedule({
      contestId: baseId,
      scheduleLabel,
      scheduledAtIso,
      cycleRound: existingRound,
    });
    setSchedulesMap((prev) => ({
      ...prev,
      [baseId]: { contestId: baseId, scheduleLabel, scheduledAtIso, cycleRound: existingRound },
    }));
    showToast(`Match date & time updated for #${baseId}`);
  };

  const handleResetNextDay = async (contest: Contest) => {
    if (!isAdmin) return;
    const baseId = extractBaseContestId(contest.id);
    const currentRound = contest.cycleRound ?? schedulesMap[baseId]?.cycleRound ?? 0;
    const nextSched = computeNextDayResetSchedule({
      scheduleLabel: contest.scheduleLabel,
      scheduledAtIso: contest.scheduledAtIso,
      currentRound,
      nowMs: Date.now(),
    });
    await publishContestSchedule({
      contestId: baseId,
      scheduleLabel: nextSched.scheduleLabel,
      scheduledAtIso: nextSched.scheduledAtIso,
      cycleRound: nextSched.cycleRound,
    });
    setSchedulesMap((prev) => ({
      ...prev,
      [baseId]: {
        contestId: baseId,
        scheduleLabel: nextSched.scheduleLabel,
        scheduledAtIso: nextSched.scheduledAtIso,
        cycleRound: nextSched.cycleRound,
      },
    }));
    showToast(`#${baseId} reset for tomorrow (${nextSched.scheduleLabel}) with 0/${contest.totalSpots} spots!`);
  };

  const handleUpdatePricing = async (
    contestId: string,
    prizePool: number,
    perKill: number,
    entryFee: number
  ) => {
    if (!isAdmin) return;
    const baseId = extractBaseContestId(contestId);
    await publishContestPricing({
      contestId: baseId,
      prizePool,
      perKill,
      entryFee,
    });
    setPricingMap((prev) => ({
      ...prev,
      [baseId]: { contestId: baseId, prizePool, perKill, entryFee },
    }));
    showToast(`Coins updated for #${baseId}`);
  };

  const handleToggleArenaControl = async (params: {
    targetType: 'mode' | 'match';
    targetId: string;
    enabled: boolean;
  }) => {
    if (!isAdmin) return;
    const normalizedId =
      params.targetType === 'match' ? extractBaseContestId(params.targetId) : params.targetId;
    await publishArenaControl({
      targetType: params.targetType,
      targetId: normalizedId,
      enabled: params.enabled,
    });
    setArenaControls((prev) => ({
      modes:
        params.targetType === 'mode'
          ? { ...prev.modes, [normalizedId]: params.enabled }
          : prev.modes,
      matches:
        params.targetType === 'match'
          ? { ...prev.matches, [normalizedId]: params.enabled }
          : prev.matches,
    }));
    const label =
      params.targetType === 'mode'
        ? GAME_CATEGORIES.find((c) => c.id === normalizedId)?.title || normalizedId
        : `Match #${normalizedId}`;
    showToast(`${label} turned ${params.enabled ? 'ON' : 'OFF'}`);
  };

  const handlePublishResult = async (params: PublishResultPayload) => {
    if (!isAdmin) {
      throw new Error('Admin access required.');
    }
    const res = await publishContestResult(params);
    if (res.creditedPlayers > 0) {
      fetchPublicLeaderboard().then(setLeaderboard).catch(() => {});
    }

    // Automatically reset the match for the next day so a fresh Upcoming round opens right away
    const baseId = extractBaseContestId(params.displayContestId || params.contestId);
    const currentContest = mergedContests.find(
      (c) => (c.cycleId || c.id) === params.contestId || c.id === baseId
    );
    const activeCycleKey = currentContest ? currentContest.cycleId || currentContest.id : '';
    let nextLabel = '';

    if (currentContest && activeCycleKey === params.contestId) {
      const currentRound = currentContest.cycleRound ?? schedulesMap[baseId]?.cycleRound ?? 0;
      const nextSched = computeNextDayResetSchedule({
        scheduleLabel: currentContest.scheduleLabel,
        scheduledAtIso: currentContest.scheduledAtIso,
        currentRound,
        nowMs: Date.now(),
      });
      await publishContestSchedule({
        contestId: baseId,
        scheduleLabel: nextSched.scheduleLabel,
        scheduledAtIso: nextSched.scheduledAtIso,
        cycleRound: nextSched.cycleRound,
      });
      setSchedulesMap((prev) => ({
        ...prev,
        [baseId]: {
          contestId: baseId,
          scheduleLabel: nextSched.scheduleLabel,
          scheduledAtIso: nextSched.scheduledAtIso,
          cycleRound: nextSched.cycleRound,
        },
      }));
      nextLabel = nextSched.scheduleLabel;
    }

    showToast(
      nextLabel
        ? `Result published for #${params.displayContestId} & auto-reset for next day (${nextLabel})!`
        : res.creditedPlayers > 0
        ? `Result published for #${params.displayContestId} (+${res.totalCoinsCredited} Win Coins credited)`
        : `Official result published for #${params.displayContestId}`
    );
    return res;
  };

  const handleSaveBranding = async (params: {
    appName: string;
    adminName: string;
    apkDownloadUrl?: string;
  }) => {
    if (!isAdmin) return;
    const saved = await publishAppBranding(params);
    setBranding(saved);
    showToast(`App settings updated for ${saved.appName}!`);
  };

  const handleSaveAdminConfig = async (params: {
    adminEmail: string;
    allowBootstrapAdmin: boolean;
  }) => {
    if (!isAdmin) return;
    const saved = await publishAdminConfig(params);
    setAdminAccessConfig(saved);
    const resolution = await resolveAdminStatus(authUser);
    setResolvedIsAdmin(resolution.isAdmin);
    if (resolution.config) {
      setAdminAccessConfig(resolution.config);
    }
    if (!resolution.isAdmin) {
      setRouteStack([{ name: 'home' }, { name: 'menu' }]);
      showToast(`Admin access transferred to ${saved.adminEmail}.`);
      return;
    }
    showToast(`Admin email updated to ${saved.adminEmail}!`);
  };

  // Dedicated Login Page when unauthenticated (unless browsing guest or loading) or handling password reset link
  if (pendingResetOobCode || (authReady && !authUser && (showLoginPage || !browsingAsGuest))) {
    return (
      <>
        <SplashOverlay appName={branding.appName} />
        <LoginView
          isAdminPortal={adminPortalRequested}
          appName={branding.appName}
          apkDownloadUrl={branding.apkDownloadUrl}
          resetSenderEmail={authResetSenderEmail}
          initialResetOobCode={pendingResetOobCode}
          onLogin={handleLogin}
          onEmailSignUp={handleEmailSignUp}
          onResetPassword={handleResetPassword}
          onVerifyResetCode={verifyResetCode}
          onConfirmResetPassword={async (code, nextPw) => {
            await completePasswordReset(code, nextPw);
            showToast('Password updated! Please log in with your new password.');
          }}
          onClearResetLink={clearPendingResetLink}
          onGoogleSignIn={handleGoogleSignIn}
          onContinueAsGuest={
            pendingResetOobCode
              ? undefined
              : () => {
                  setAdminPortalRequested(false);
                  setBrowsingAsGuest(true);
                  setShowLoginPage(false);
                }
          }
        />
      </>
    );
  }

  const renderRoute = () => {
    switch (currentRoute.name) {
      case 'home':
        return (
          <HomeView
            appName={branding.appName}
            apkDownloadUrl={branding.apkDownloadUrl}
            modeControls={arenaControls.modes}
            isAdmin={isAdmin}
            onOpenMyMatches={(filter) => navigate({ name: 'myMatches', filter })}
            onOpenCategory={(categoryId) => {
              if (!isAdmin && arenaControls.modes[categoryId] === false) {
                showToast('This game mode is currently turned OFF by Admin.');
                return;
              }
              navigate({ name: 'categoryContests', categoryId, filter: 'upcoming' });
            }}
            onOpenGuide={() => navigate({ name: 'infoPage', page: 'guide' })}
            onOpenFeedback={() => setShowFeedbackModal(true)}
            onShowToast={showToast}
            joinedCounts={joinedCounts}
          />
        );

      case 'categoryContests': {
        const category = GAME_CATEGORIES.find((c) => c.id === currentRoute.categoryId);
        const categoryContests = [
          ...mergedContests.filter((c) => c.categoryId === currentRoute.categoryId),
          ...historicalResultContests.filter((c) => c.categoryId === currentRoute.categoryId),
        ];
        return (
          <ContestsListView
            title={`${category?.title ?? branding.appName} Contests`}
            mode="category"
            activeTab={currentRoute.filter}
            onTabChange={(tab) =>
              setRouteStack((prev) => [
                ...prev.slice(0, -1),
                { name: 'categoryContests', categoryId: currentRoute.categoryId, filter: tab },
              ])
            }
            contests={categoryContests}
            myEntries={myEntries}
            matchControls={arenaControls.matches}
            isModeDisabled={arenaControls.modes[currentRoute.categoryId] === false}
            isAdmin={isAdmin}
            onBack={goBack}
            onOpenDetails={(contestId) => navigate({ name: 'contestDetails', contestId })}
            onJoinContest={(contestId) => {
              if (!requireSignedIn()) return;
              const target = mergedContests.find(
                (c) => c.cycleId === contestId || c.id === contestId
              );
              if (target && isContestDisabledForPlayer(target)) {
                showToast('This match or mode is currently turned OFF by Admin.');
                return;
              }
              navigate({ name: 'joinSelectSlot', contestId });
            }}
          />
        );
      }

      case 'myMatches':
        return (
          <ContestsListView
            title="My Matches"
            mode="myMatches"
            activeTab={currentRoute.filter}
            onTabChange={(tab) =>
              setRouteStack((prev) => [...prev.slice(0, -1), { name: 'myMatches', filter: tab }])
            }
            contests={myMatchContests}
            myEntries={myEntries}
            matchControls={arenaControls.matches}
            isAdmin={isAdmin}
            onBack={goBack}
            onOpenDetails={(contestId) => navigate({ name: 'contestDetails', contestId })}
            onJoinContest={(contestId) => {
              if (!requireSignedIn()) return;
              const target =
                mergedContests.find((c) => c.cycleId === contestId || c.id === contestId) ||
                myMatchContests.find((c) => c.cycleId === contestId || c.id === contestId);
              if (target && isContestDisabledForPlayer(target)) {
                showToast('This match or mode is currently turned OFF by Admin.');
                return;
              }
              navigate({ name: 'joinSelectSlot', contestId });
            }}
          />
        );

      case 'contestDetails': {
        const contest =
          mergedContests.find(
            (c) => c.cycleId === currentRoute.contestId || c.id === currentRoute.contestId
          ) ||
          myMatchContests.find(
            (c) => c.cycleId === currentRoute.contestId || c.id === currentRoute.contestId
          ) ||
          historicalResultContests.find(
            (c) => c.cycleId === currentRoute.contestId || c.id === currentRoute.contestId
          );
        if (!contest) return null;
        const cKey = contest.cycleId || contest.id;
        const baseId = extractBaseContestId(contest.id);
        const isMatchEnabled = arenaControls.matches[baseId] !== false;
        const isModeEnabled = arenaControls.modes[contest.categoryId] !== false;
        const myContestEntries = myEntries.filter(
          (e) =>
            e.contestId === cKey ||
            (e.contestId === contest.id && e.scheduleLabel === contest.scheduleLabel)
        );
        const myEntry = myContestEntries[0];
        return (
          <ContestDetailsView
            contest={contest}
            myEntry={myEntry}
            myContestEntries={myContestEntries}
            roomCredentials={authorizedRoomMap[cKey] || null}
            contestResult={resultsMap[cKey] || null}
            resultWinners={activeContestWinners}
            usersList={adminUsers}
            justJoined={justJoinedContestId === cKey}
            isAdmin={isAdmin}
            isMatchEnabled={isMatchEnabled}
            isModeEnabled={isModeEnabled}
            onToggleMatch={(targetId, nextEnabled) =>
              handleToggleArenaControl({ targetType: 'match', targetId, enabled: nextEnabled })
            }
            onPublishResult={handlePublishResult}
            onPublishRoom={handlePublishRoom}
            onUpdateSchedule={handleUpdateSchedule}
            onUpdatePricing={handleUpdatePricing}
            onResetNextDay={handleResetNextDay}
            onBack={goBack}
            onStartJoin={() => {
              if (!requireSignedIn()) return;
              if (isContestDisabledForPlayer(contest)) {
                showToast('This match or mode is currently turned OFF by Admin.');
                return;
              }
              navigate({ name: 'joinSelectSlot', contestId: cKey });
            }}
          />
        );
      }

      case 'joinSelectSlot': {
        const contest = mergedContests.find(
          (c) => c.cycleId === currentRoute.contestId || c.id === currentRoute.contestId
        );
        if (!contest) return null;
        if (isContestDisabledForPlayer(contest)) {
          return (
            <div className="bg-[#131C2E] border border-rose-500/40 rounded-2xl p-6 text-center space-y-3 my-4">
              <p className="text-sm font-bold text-rose-300">
                This match or mode is currently turned OFF by Admin.
              </p>
              <button
                type="button"
                onClick={goBack}
                className="px-4 min-h-[42px] rounded-xl bg-[#0B345B] text-white text-xs font-bold cursor-pointer"
              >
                Go Back
              </button>
            </div>
          );
        }
        const cKey = contest.cycleId || contest.id;
        const alreadyBookedByMeCount = myEntries.filter(
          (e) =>
            e.contestId === cKey ||
            (e.contestId === contest.id && e.scheduleLabel === contest.scheduleLabel)
        ).length;
        return (
          <JoinSelectSlotView
            contest={contest}
            alreadyBookedByMeCount={alreadyBookedByMeCount}
            onBack={goBack}
            onContinue={(slots) =>
              navigate({
                name: 'joinConfirm',
                contestId: cKey,
                slots,
              })
            }
          />
        );
      }

      case 'joinConfirm': {
        const contest = mergedContests.find(
          (c) => c.cycleId === currentRoute.contestId || c.id === currentRoute.contestId
        );
        if (!contest) return null;
        if (isContestDisabledForPlayer(contest)) {
          return (
            <div className="bg-[#131C2E] border border-rose-500/40 rounded-2xl p-6 text-center space-y-3 my-4">
              <p className="text-sm font-bold text-rose-300">
                This match or mode is currently turned OFF by Admin.
              </p>
              <button
                type="button"
                onClick={goBack}
                className="px-4 min-h-[42px] rounded-xl bg-[#0B345B] text-white text-xs font-bold cursor-pointer"
              >
                Go Back
              </button>
            </div>
          );
        }
        return (
          <JoinConfirmView
            contest={contest}
            slots={currentRoute.slots}
            currentBalance={totalBalance}
            isSubmitting={isJoiningSubmitting}
            submitError={joinError}
            onCancel={goBack}
            onOpenWallet={() => navigate({ name: 'wallet' })}
            onConfirmJoin={(slotsWithIgn) => handleConfirmJoin(contest, slotsWithIgn)}
          />
        );
      }

      case 'earn':
        return <EarnView referralCode={profile.referralCode} onBack={() => replaceTopTab('home')} />;

      case 'leaderboard':
        return (
          <LeaderboardView
            players={leaderboard}
            currentUsername={profile.username}
            onBack={() => replaceTopTab('home')}
          />
        );

      case 'wallet':
        return (
          <WalletView
            depositBalance={profile.depositBalance}
            winBalance={profile.winBalance}
            transactions={transactions}
            withdrawalRequests={userWithdrawals}
            isSignedIn={Boolean(authUser)}
            onBack={goBack}
            onDeposit={handleDeposit}
            onWithdraw={handleWithdraw}
            onRequestSignIn={() => setShowLoginPage(true)}
          />
        );

      case 'menu':
        return (
          <MenuView
            profile={profile}
            isSignedIn={Boolean(authUser)}
            isAdmin={isAdmin}
            appName={branding.appName}
            adminName={branding.adminName}
            adminEmail={adminAccessConfig.adminEmail}
            apkDownloadUrl={branding.apkDownloadUrl}
            onNavigate={navigate}
            onToggleImportantNotice={async (enabled) => {
              setProfile((p) => ({ ...p, importantNoticeEnabled: enabled }));
              if (authUser) {
                await updateProfileSettings(authUser.uid, { importantNoticeEnabled: enabled });
              }
            }}
            onSignIn={() => setShowLoginPage(true)}
            onSignOut={handleSignOut}
          />
        );

      case 'adminRooms':
        if (!isAdmin) return null;
        return (
          <AdminRoomsView
            key={`admin_${currentRoute.initialTab || 'rooms'}`}
            contests={mergedContests}
            roomsMap={roomMap}
            branding={branding}
            adminConfig={adminAccessConfig}
            currentUserEmail={authUser?.email || ''}
            usersList={adminUsers}
            withdrawalRequests={adminWithdrawals}
            arenaControls={arenaControls}
            resultsMap={resultsMap}
            initialTab={currentRoute.initialTab}
            onBack={goBack}
            onPublishRoom={handlePublishRoom}
            onUpdateSchedule={handleUpdateSchedule}
            onUpdatePricing={handleUpdatePricing}
            onResetNextDay={handleResetNextDay}
            onToggleArenaControl={handleToggleArenaControl}
            onPublishResult={handlePublishResult}
            onCreditUserCoins={handleAdminCreditUserCoins}
            onProcessWithdrawal={handleAdminProcessWithdrawal}
            onSaveBranding={handleSaveBranding}
            onSaveAdminConfig={handleSaveAdminConfig}
          />
        );

      case 'profile':
        return (
          <ProfileView
            key={`${profile.uid}_${profile.username}_${profile.email}`}
            profile={profile}
            isSignedIn={Boolean(authUser)}
            isAdmin={isAdmin}
            hasPasswordProvider={Boolean(
              authUser?.providerData?.some((p) => p.providerId === 'password')
            )}
            onOpenAdminSettings={() => navigate({ name: 'adminRooms', initialTab: 'settings' })}
            onBack={goBack}
            onSave={async (updates) => {
              if (!requireSignedIn() || !authUser) return;
              await updateProfileSettings(authUser.uid, updates);
              setProfile((p) => ({
                ...p,
                username: updates.username.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32),
                inGameName: updates.inGameName.trim().slice(0, 40),
                gameUid: updates.gameUid.trim().slice(0, 24),
                email: updates.email.trim().toLowerCase().slice(0, 120),
                phoneNumber: updates.phoneNumber.replace(/\D/g, '').slice(0, 20),
              }));
              showToast('Profile saved!');
            }}
            onChangePassword={async (params) => {
              if (!requireSignedIn() || !authUser) return;
              const status = await changeAccountPassword(params);
              showToast(
                status === 'linked'
                  ? 'Password created for your account!'
                  : 'Password updated successfully!'
              );
            }}
            onResetPassword={
              authUser?.email
                ? async () => {
                    await handleResetPassword(authUser.email!);
                  }
                : undefined
            }
          />
        );

      case 'stats':
        return <StatsView profile={profile} onBack={goBack} />;

      case 'notifications':
        return (
          <NotificationsView
            notifications={notifications}
            onMarkAllRead={async () => {
              setLocalNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
              if (authUser) {
                const unreadIds = cloudNotifications.filter((n) => n.unread).map((n) => n.id);
                if (unreadIds.length > 0) {
                  await markAllNotificationsRead(authUser.uid, unreadIds);
                }
              }
            }}
            onMarkOneRead={async (n) => {
              if (n.isPersistent && authUser) {
                await markNotificationRead(authUser.uid, n.id);
              } else {
                setLocalNotifications((prev) =>
                  prev.map((item) => (item.id === n.id ? { ...item, unread: false } : item))
                );
              }
            }}
            onOpenContest={(contestId) => navigate({ name: 'contestDetails', contestId })}
            canEnableAlerts={browserNotifPerm === 'default'}
            onEnableAlerts={async () => {
              if (typeof Notification === 'undefined') return;
              const perm = await Notification.requestPermission();
              setBrowserNotifPerm(perm);
              if (perm === 'granted') {
                showToast('Room alerts enabled!');
              }
            }}
            onBack={goBack}
          />
        );

      case 'contact':
        return (
          <ContactSupportView
            onBack={goBack}
            onSubmitTicket={async (subject, message) => {
              if (!requireSignedIn() || !authUser) return;
              await submitFeedbackTicket({
                uid: authUser.uid,
                category: 'support',
                subject,
                message,
                rating: 5,
              });
              showToast('Support ticket sent!');
            }}
          />
        );

      case 'faq':
        return <FaqView onBack={goBack} />;

      case 'infoPage':
        return <InfoDocView page={currentRoute.page} onBack={goBack} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#0C131F] text-slate-100 flex flex-col">
      <SplashOverlay appName={branding.appName} />

      {/* Top Header Bar: 3-zone desktop + compact mobile header */}
      <header className="sticky top-0 z-40 h-14 bg-[#0B345B]/95 backdrop-blur-md border-b border-slate-700/60">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => replaceTopTab('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BattleXMark className="w-8 h-8 rounded-lg border border-indigo-400/30" />
            <span className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white whitespace-nowrap shrink-0">
              {branding.appName}
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-200">
            <button
              type="button"
              onClick={() => replaceTopTab('home')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentRoute.name === 'home'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'myMatches', filter: 'upcoming' })}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentRoute.name === 'myMatches'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              My Matches
            </button>
            <button
              type="button"
              onClick={() => replaceTopTab('earn')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentRoute.name === 'earn'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Refer & Earn
            </button>
            <button
              type="button"
              onClick={() => replaceTopTab('leaderboard')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentRoute.name === 'leaderboard'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Leaderboard
            </button>
            <button
              type="button"
              onClick={() => replaceTopTab('menu')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentRoute.name === 'menu'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Menu
            </button>
          </nav>

          {/* Zone 3: Primary Action (Install App + Wallet + Notification + Auth) */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton
              appName={branding.appName}
              apkDownloadUrl={branding.apkDownloadUrl}
              variant="header"
            />
            <button
              type="button"
              onClick={() => navigate({ name: 'notifications' })}
              aria-label="Notifications"
              className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1.5 right-1.5 text-[10px] font-bold bg-amber-400 text-slate-950 rounded-full w-4 h-4 flex items-center justify-center tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate({ name: 'wallet' })}
              className="min-h-[40px] px-3 rounded-xl bg-slate-900/70 hover:bg-slate-900 border border-slate-600/70 inline-flex items-center gap-1.5 text-sm font-bold text-white tabular-nums whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CoinIcon size={16} />
              <span>{totalBalance}</span>
            </button>

            {!authUser && (
              <button
                type="button"
                onClick={() => setShowLoginPage(true)}
                className="min-h-[40px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Login
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 pb-20 md:pb-10">
        {liveRoomAlert && (
          <div className="mb-4 bg-gradient-to-r from-emerald-950 to-[#0B345B] border border-emerald-400/60 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                {liveRoomAlert.contestId ? (
                  <KeyRound className="w-5 h-5" />
                ) : (
                  <Wallet className="w-5 h-5" />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-white truncate">
                  {liveRoomAlert.title}
                </div>
                <p className="text-xs text-emerald-100 mt-0.5 break-words">
                  {liveRoomAlert.body}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={async () => {
                  const targetId = liveRoomAlert.contestId;
                  if (liveRoomAlert.isPersistent && authUser && liveRoomAlert.unread) {
                    markNotificationRead(authUser.uid, liveRoomAlert.id).catch(() => {});
                  }
                  setLiveRoomAlert(null);
                  if (targetId) {
                    navigate({ name: 'contestDetails', contestId: targetId });
                  } else {
                    navigate({ name: 'wallet' });
                  }
                }}
                className="px-3.5 min-h-[38px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                {liveRoomAlert.contestId ? 'Open Room Details' : 'Open Wallet'}
              </button>
              <button
                type="button"
                onClick={() => setLiveRoomAlert(null)}
                aria-label="Dismiss alert"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        {renderRoute()}
      </main>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Primary Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-15 bg-[#0A101B]/95 backdrop-blur-md border-t border-slate-800 grid grid-cols-4 items-center"
      >
        {(
          [
            { id: 'earn', label: 'Earn', icon: Gift },
            { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
            { id: 'home', label: 'Home', icon: Home },
            { id: 'menu', label: 'Menu', icon: LayoutGrid },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activePrimaryTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => replaceTopTab(tab.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon
                className={`w-5 h-5 ${isActive ? 'text-amber-400' : ''}`}
                strokeWidth={isActive ? 2.4 : 1.8}
              />
              <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Feedback Modal */}
      {showFeedbackModal && (
        <FeedbackModal
          onClose={() => setShowFeedbackModal(false)}
          onSubmit={async (rating, message) => {
            if (!requireSignedIn() || !authUser) return;
            await submitFeedbackTicket({
              uid: authUser.uid,
              category: 'feedback',
              subject: 'BattleX Banner Feedback',
              message,
              rating,
            });
            showToast('Feedback saved! Thanks for helping BattleX grow.');
          }}
        />
      )}

      {/* Offline Mode Status */}
      <OfflineIndicator />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 border border-amber-400/50 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xl whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BattleXAppContent />
    </ErrorBoundary>
  );
}
