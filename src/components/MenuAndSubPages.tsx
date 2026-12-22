import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  User,
  Wallet,
  BarChart3,
  Trophy,
  Bell,
  Mail,
  Info,
  HelpCircle,
  FileText,
  ShieldCheck,
  LogOut,
  LogIn,
  ChevronDown,
  X,
  Star,
  KeyRound,
  Shield,
  CheckCircle2,
  CalendarClock,
  Coins,
  AtSign,
  Sparkles,
  Download,
  RotateCcw,
  Send,
  Search,
  Copy,
  Check,
  XCircle,
  Clock,
  Lock,
  Power,
  Users,
} from 'lucide-react';
import type {
  Contest,
  ContestJoinedSlotWithUid,
  ContestResultSummary,
  UserProfile,
  AppNotification,
  ScreenRoute,
  WithdrawalRequest,
} from '../types';
import {
  ADMIN_EMAIL,
  EMPTY_ARENA_CONTROLS,
  fetchUserProfileByUid,
  formatScheduleLabelFromIso,
  parseScheduleToDatetimeLocal,
  subscribeContestSlotsWithUsers,
  type AdminAccessConfig,
  type AppBrandingConfig,
  type ArenaControlsState,
} from '../lib/firebase';
import { FAQ_ITEMS, GAME_CATEGORIES } from '../data/mockTournaments';
import { BattleXMark, CoinIcon } from './CoinBadge';
import { AdminPublishResultCard, type PublishResultPayload } from './AdminPublishResultCard';
import { DownloadAppModal } from './AppDownloadUI';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface MenuViewProps {
  profile: UserProfile;
  isSignedIn: boolean;
  isAdmin?: boolean;
  appName?: string;
  adminName?: string;
  adminEmail?: string;
  apkDownloadUrl?: string;
  onNavigate: (route: ScreenRoute) => void;
  onToggleImportantNotice: (enabled: boolean) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

function isNumericOrSyntheticHandle(val: string | undefined | null): boolean {
  const v = (val || '').trim();
  return !v || /^p?\d{7,15}$/i.test(v);
}

function formatPlayerName(
  inGameName?: string,
  username?: string,
  fallback = 'Player'
): string {
  const ign = (inGameName || '').trim();
  if (ign && !isNumericOrSyntheticHandle(ign)) return ign;
  const uname = (username || '').trim();
  if (uname && !isNumericOrSyntheticHandle(uname)) return uname;
  return fallback;
}

export function MenuView({
  profile,
  isSignedIn,
  isAdmin = false,
  appName = 'BattleX',
  adminName,
  adminEmail,
  apkDownloadUrl = '',
  onNavigate,
  onToggleImportantNotice,
  onSignIn,
  onSignOut,
}: MenuViewProps) {
  const { isInstallable, isIOS, devicePlatform, install } = usePWAInstall();
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const menuRows: Array<{
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
    trailing?: React.ReactNode;
  }> = [
    ...(isAdmin
      ? [
          {
            label: 'Admin: Room, Time & Coins',
            icon: <KeyRound className="w-5 h-5 text-amber-600" />,
            onClick: () => onNavigate({ name: 'adminRooms', initialTab: 'rooms' }),
          },
          {
            label: 'Admin: Publish Match Results',
            icon: <Trophy className="w-5 h-5 text-amber-500" />,
            onClick: () => onNavigate({ name: 'adminRooms', initialTab: 'results' }),
          },
          {
            label: 'Admin: Send Coins & Withdrawals',
            icon: <Send className="w-5 h-5 text-emerald-600" />,
            onClick: () => onNavigate({ name: 'adminRooms', initialTab: 'payouts' }),
          },
          {
            label: 'Admin: Change Email & Name',
            icon: <AtSign className="w-5 h-5 text-sky-600" />,
            onClick: () => onNavigate({ name: 'adminRooms', initialTab: 'settings' }),
          },
        ]
      : []),
    {
      label: 'My Profile',
      icon: <User className="w-5 h-5 text-[#0B345B]" />,
      onClick: () => onNavigate({ name: 'profile' }),
    },
    {
      label: 'My Wallet',
      icon: <Wallet className="w-5 h-5 text-[#0B345B]" />,
      onClick: () => onNavigate({ name: 'wallet' }),
    },
    {
      label: 'My Statistics',
      icon: <BarChart3 className="w-5 h-5 text-[#0B345B]" />,
      onClick: () => onNavigate({ name: 'stats' }),
    },
    {
      label: 'Top Players',
      icon: <Trophy className="w-5 h-5 text-[#0B345B]" />,
      onClick: () => onNavigate({ name: 'leaderboard' }),
    },
    {
      label: apkDownloadUrl ? 'Download App / APK' : 'Install App (Mobile / PC / Tablet)',
      icon: <Download className="w-5 h-5 text-emerald-600" />,
      onClick: () => setShowDownloadModal(true),
    },
    {
      label: 'Notifications',
      icon: <Bell className="w-5 h-5 text-[#0B345B]" />,
      onClick: () => onNavigate({ name: 'notifications' }),
    },
    {
      label: 'Contact Us',
      icon: <Mail className="w-5 h-5 text-[#0B345B]" />,
      onClick: () => onNavigate({ name: 'contact' }),
    },
    {
      label: 'Importance Notice',
      icon: <Info className="w-5 h-5 text-[#0B345B]" />,
      onClick: () => onToggleImportantNotice(!profile.importantNoticeEnabled),
      trailing: (
        <span
          className={`w-11 h-6 rounded-full p-0.5 transition-colors inline-flex items-center ${
            profile.importantNoticeEnabled ? 'bg-emerald-600 justify-end' : 'bg-slate-300 justify-start'
          }`}
        >
          <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
        </span>
      ),
    },
    {
      label: 'FAQ',
      icon: <HelpCircle className="w-5 h-5 text-[#0B345B]" />,
      onClick: () => onNavigate({ name: 'faq' }),
    },
    {
      label: 'About Us',
      icon: <Info className="w-5 h-5 text-[#0B345B]" />,
      onClick: () => onNavigate({ name: 'infoPage', page: 'about' }),
    },
    {
      label: 'Privacy Policy',
      icon: <ShieldCheck className="w-5 h-5 text-[#0B345B]" />,
      onClick: () => onNavigate({ name: 'infoPage', page: 'privacy' }),
    },
    {
      label: 'Terms & Conditions',
      icon: <FileText className="w-5 h-5 text-[#0B345B]" />,
      onClick: () => onNavigate({ name: 'infoPage', page: 'terms' }),
    },
  ];

  return (
    <div className="space-y-5 pb-10">
      {/* Header Profile Card */}
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-5 pt-4 pb-6 text-white border-b sm:border border-slate-700/60">
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'home' })}
            aria-label="Back to home"
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="font-display text-xl font-bold tracking-wide">Menu</h2>
          <div className="w-9" />
        </div>

        <div className="flex flex-col items-center text-center space-y-2">
          <BattleXMark className="w-16 h-16 rounded-full border-2 border-amber-400 shadow-lg" />
          <div className="text-lg font-bold text-white">
            {isAdmin && adminName
              ? adminName
              : isSignedIn
              ? formatPlayerName(profile.inGameName, profile.username, 'Player')
              : 'Guest'}
          </div>
          <div className="text-xs text-slate-300">
            {isSignedIn
              ? isAdmin && adminEmail
                ? adminEmail
                : profile.email ||
                  (!isNumericOrSyntheticHandle(profile.username)
                    ? `@${profile.username}`
                    : 'Verified Player')
              : 'Guest Preview Mode'}
          </div>
          {isAdmin && (
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
              <Shield className="w-3.5 h-3.5" />
              <span>Admin Account</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 mt-5 max-w-md mx-auto text-center">
          <div>
            <div className="font-display text-2xl font-bold tabular-nums">{profile.matchesPlayed}</div>
            <div className="text-xs text-slate-300">Matches Played</div>
          </div>
          <div>
            <div className="font-display text-2xl font-bold tabular-nums">{profile.totalKills}</div>
            <div className="text-xs text-slate-300">Total Kills</div>
          </div>
          <div>
            <div className="font-display text-2xl font-bold tabular-nums inline-flex items-center gap-1 justify-center">
              <CoinIcon size={16} />
              {profile.totalEarning}
            </div>
            <div className="text-xs text-slate-300">Total Earning</div>
          </div>
        </div>
      </div>

      {/* White Navigation List */}
      <div className="max-w-3xl mx-auto bg-white text-slate-900 rounded-2xl overflow-hidden border border-slate-200 divide-y divide-slate-200">
        {menuRows.map((row) => (
          <button
            key={row.label}
            type="button"
            onClick={row.onClick}
            className="w-full min-h-[58px] px-4 sm:px-5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <span className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                {row.icon}
              </span>
              <span className="text-sm sm:text-base font-medium text-slate-800">{row.label}</span>
            </div>
            {row.trailing ?? <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />}
          </button>
        ))}

        {isSignedIn ? (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[58px] px-4 sm:px-5 flex items-center justify-between gap-3 hover:bg-rose-50 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <span className="w-9 h-9 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5 text-rose-600" />
              </span>
              <span className="text-sm sm:text-base font-semibold text-rose-700">Logout</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="w-full min-h-[58px] px-4 sm:px-5 flex items-center justify-between gap-3 hover:bg-emerald-50 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <span className="w-9 h-9 rounded-full bg-emerald-50 flex items-center justify-center shrink-0">
                <LogIn className="w-5 h-5 text-emerald-700" />
              </span>
              <span className="text-sm sm:text-base font-semibold text-emerald-700">
                Sign In with Google
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        )}
      </div>

      {showDownloadModal && (
        <DownloadAppModal
          appName={appName}
          apkDownloadUrl={apkDownloadUrl}
          isInstallable={isInstallable}
          isIOS={isIOS}
          defaultDevice={devicePlatform}
          onTriggerInstall={install}
          onClose={() => setShowDownloadModal(false)}
        />
      )}
    </div>
  );
}

export function ProfileView({
  profile,
  isSignedIn,
  isAdmin = false,
  hasPasswordProvider = false,
  onOpenAdminSettings,
  onBack,
  onSave,
  onChangePassword,
}: {
  profile: UserProfile;
  isSignedIn: boolean;
  isAdmin?: boolean;
  hasPasswordProvider?: boolean;
  onOpenAdminSettings?: () => void;
  onBack: () => void;
  onSave: (updates: {
    username: string;
    inGameName: string;
    gameUid: string;
    email: string;
    phoneNumber: string;
  }) => Promise<void>;
  onChangePassword?: (params: {
    currentPassword?: string;
    newPassword: string;
  }) => Promise<void>;
}) {
  const [username, setUsername] = useState(profile.username);
  const [inGameName, setInGameName] = useState(profile.inGameName);
  const [gameUid, setGameUid] = useState(profile.gameUid);
  const [email, setEmail] = useState(profile.email);
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setErrorMsg('');
    try {
      await onSave({ username, inGameName, gameUid, email, phoneNumber });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onChangePassword) return;
    setPwErr('');
    setPwMsg('');
    if (newPassword.length < 6) {
      setPwErr('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwErr('New password and Confirm password do not match.');
      return;
    }
    setPwBusy(true);
    try {
      await onChangePassword({
        currentPassword: hasPasswordProvider ? currentPassword : '',
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg(
        hasPasswordProvider
          ? 'Password updated! Use your new password on next login.'
          : 'Password created! You can now also login with your Email & Password.'
      );
      window.setTimeout(() => setPwMsg(''), 4000);
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white">My Profile</h2>
      </div>

      {isAdmin && onOpenAdminSettings && (
        <div className="max-w-xl mx-auto bg-[#131C2E] border border-sky-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            Admin login email ya App Name badalna hai? Admin Settings kholein.
          </div>
          <button
            type="button"
            onClick={onOpenAdminSettings}
            className="px-4 min-h-[40px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            Admin Email & Name
          </button>
        </div>
      )}

      <div className="max-w-xl mx-auto bg-gradient-to-r from-[#0B345B] to-[#131C2E] border border-slate-700/70 rounded-2xl p-4 sm:p-5 flex items-center gap-4">
        <BattleXMark className="w-14 h-14 rounded-full border-2 border-amber-400 shrink-0" />
        <div className="min-w-0">
          <div className="text-base sm:text-lg font-bold text-white truncate">
            {isSignedIn ? formatPlayerName(inGameName, username, 'Player') : 'Guest'}
          </div>
          <div className="text-xs text-slate-300 truncate mt-0.5">
            {isSignedIn
              ? !isNumericOrSyntheticHandle(username)
                ? `@${username}`
                : email || 'Signed-in Player'
              : 'Login required to save profile'}
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="max-w-xl mx-auto bg-[#131C2E] border border-slate-800 rounded-2xl p-5 space-y-4"
      >
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-300">
            Your Name
          </label>
          <input
            type="text"
            minLength={1}
            maxLength={40}
            value={isNumericOrSyntheticHandle(inGameName) ? '' : inGameName}
            onChange={(e) => setInGameName(e.target.value)}
            placeholder="Enter your name"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-300">Account Username</label>
          <input
            type="text"
            minLength={2}
            maxLength={32}
            value={isNumericOrSyntheticHandle(username) ? '' : username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. rahul_gaming"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-300">Game UID</label>
          <input
            type="text"
            maxLength={24}
            value={gameUid}
            onChange={(e) => setGameUid(e.target.value)}
            placeholder="e.g. 2145980312"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white font-mono"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-300">Profile Email</label>
          <input
            type="email"
            disabled={!isSignedIn}
            maxLength={120}
            value={isSignedIn ? email : ''}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={isSignedIn ? 'Enter your email address' : 'Sign in to bind account'}
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white disabled:bg-slate-900 disabled:border-slate-800 disabled:text-slate-400"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-300">Phone Number</label>
          <input
            type="tel"
            maxLength={20}
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="10-digit mobile number"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white font-mono"
          />
        </div>
        {errorMsg && <p className="text-xs text-rose-400 font-semibold">{errorMsg}</p>}
        {saved && <p className="text-xs text-emerald-400 font-semibold">Profile updated successfully.</p>}
        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>

      {isSignedIn && onChangePassword && (
        <form
          onSubmit={handlePasswordSubmit}
          className="max-w-xl mx-auto bg-[#131C2E] border border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">
                {hasPasswordProvider ? 'Change Account Password' : 'Create Account Password'}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {hasPasswordProvider
                  ? 'Naya password set karne ke liye current aur new password enter karein.'
                  : 'Apne Google account ke liye password banayein taaki Email/Password login bhi kar sakein.'}
              </p>
            </div>
          </div>

          {hasPasswordProvider && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                Current Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white"
              />
            </div>
          </div>

          {pwErr && <p className="text-xs text-rose-400 font-semibold">{pwErr}</p>}
          {pwMsg && <p className="text-xs text-emerald-400 font-semibold">{pwMsg}</p>}

          <button
            type="submit"
            disabled={pwBusy}
            className="w-full min-h-[46px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm cursor-pointer disabled:opacity-60"
          >
            {pwBusy
              ? 'Updating Password...'
              : hasPasswordProvider
              ? 'Update Password'
              : 'Create Password'}
          </button>
        </form>
      )}
    </div>
  );
}

export function StatsView({ profile, onBack }: { profile: UserProfile; onBack: () => void }) {
  const avgKills =
    profile.matchesPlayed > 0 ? (profile.totalKills / profile.matchesPlayed).toFixed(1) : '0.0';

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white">My Statistics</h2>
      </div>

      <div className="max-w-2xl mx-auto grid grid-cols-2 gap-4">
        <div className="bg-[#131C2E] border border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-400">Matches Played</div>
          <div className="font-display text-3xl font-bold text-white mt-1 tabular-nums">
            {profile.matchesPlayed}
          </div>
        </div>
        <div className="bg-[#131C2E] border border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-400">Total Kills</div>
          <div className="font-display text-3xl font-bold text-white mt-1 tabular-nums">
            {profile.totalKills}
          </div>
        </div>
        <div className="bg-[#131C2E] border border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-400">Total Earnings</div>
          <div className="font-display text-3xl font-bold text-amber-400 mt-1 tabular-nums inline-flex items-center gap-1.5">
            <CoinIcon size={20} />
            {profile.totalEarning}
          </div>
        </div>
        <div className="bg-[#131C2E] border border-slate-800 rounded-2xl p-5">
          <div className="text-xs text-slate-400">Kills / Match</div>
          <div className="font-display text-3xl font-bold text-emerald-400 mt-1 tabular-nums">
            {avgKills}
          </div>
        </div>
      </div>
    </div>
  );
}

export function NotificationsView({
  notifications,
  onMarkAllRead,
  onMarkOneRead,
  onOpenContest,
  canEnableAlerts = false,
  onEnableAlerts,
  onBack,
}: {
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onMarkOneRead?: (notification: AppNotification) => void;
  onOpenContest?: (contestId: string) => void;
  canEnableAlerts?: boolean;
  onEnableAlerts?: () => void;
  onBack: () => void;
}) {
  return (
    <div className="space-y-5 pb-10">
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white">Notifications</h2>
        </div>
        <button
          type="button"
          onClick={onMarkAllRead}
          className="text-xs font-semibold text-amber-300 hover:text-amber-200 min-h-[36px] px-2 cursor-pointer"
        >
          Mark all read
        </button>
      </div>

      <div className="max-w-2xl mx-auto space-y-3">
        {canEnableAlerts && onEnableAlerts && (
          <div className="bg-[#131C2E] border border-sky-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-slate-200">
              Turn on browser alerts to get notified instantly when Room ID & Password drop.
            </div>
            <button
              type="button"
              onClick={onEnableAlerts}
              className="px-4 min-h-[40px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Enable Room Alerts
            </button>
          </div>
        )}

        {notifications.map((n) => (
          <div
            key={n.id}
            onClick={() => n.unread && onMarkOneRead?.(n)}
            className={`rounded-2xl p-4 border transition-colors ${
              n.unread
                ? 'bg-[#152238] border-amber-400/50'
                : 'bg-[#131C2E] border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {n.unread && <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />}
                <h3 className="text-sm font-bold text-white truncate">{n.title}</h3>
              </div>
              <span className="text-[11px] text-slate-400 shrink-0">{n.timeLabel}</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">{n.body}</p>

            {n.contestId && n.roomId && (
              <div className="mt-3 pt-3 border-t border-slate-700/70 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs font-mono text-emerald-300">
                  <span>
                    ID: <strong className="text-white">{n.roomId}</strong>
                  </span>
                  <span>
                    PASS: <strong className="text-white">{n.roomPass}</strong>
                  </span>
                </div>
                {onOpenContest && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (n.unread) onMarkOneRead?.(n);
                      onOpenContest(n.contestId!);
                    }}
                    className="px-3.5 min-h-[38px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Open Room Details
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ContactSupportView({
  onBack,
  onSubmitTicket,
}: {
  onBack: () => void;
  onSubmitTicket: (subject: string, message: string) => Promise<void>;
}) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    await onSubmitTicket(subject, message);
    setSubject('');
    setMessage('');
    setSent(true);
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white">Contact Us</h2>
      </div>

      <form
        onSubmit={handleSubmit}
        className="max-w-xl mx-auto bg-[#131C2E] border border-slate-800 rounded-2xl p-5 space-y-4"
      >
        <p className="text-xs sm:text-sm text-slate-300">
          Need help with a room dispute, POV submission, or coin deposit? Send a direct ticket to
          BattleX Support.
        </p>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-300">Subject / Match ID</label>
          <input
            type="text"
            required
            maxLength={100}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Match #398341 POV Dispute"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-300">Message</label>
          <textarea
            rows={4}
            required
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe your issue clearly..."
            className="w-full p-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white"
          />
        </div>
        {sent && (
          <p className="text-xs text-emerald-400 font-semibold">
            Support ticket submitted! Our tournament moderators will respond shortly.
          </p>
        )}
        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl bg-[#0B345B] hover:bg-[#0f4578] text-white font-bold text-sm cursor-pointer"
        >
          Send Support Ticket
        </button>
      </form>
    </div>
  );
}

export function FaqView({ onBack }: { onBack: () => void }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white">FAQ</h2>
      </div>

      <div className="max-w-2xl mx-auto space-y-5">
        <section
          aria-labelledby="otp-help-heading"
          className="bg-[#131C2E] border border-slate-800 rounded-2xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-800 flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#0B345B] text-amber-400 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <h3
                id="otp-help-heading"
                className="font-display text-xl font-bold text-white leading-tight text-balance"
              >
                Gmail OTP Delayed or Not Received?
              </h3>
              <p className="text-xs text-slate-400">
                Inbox · Spam / Junk · Promotions · Resend OTP
              </p>
            </div>
          </div>

          <ol className="px-5 py-4 space-y-3 text-xs sm:text-sm text-slate-200 leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className="font-mono text-xs font-bold text-amber-400 mt-0.5 tabular-nums shrink-0">
                1.
              </span>
              <span>
                Open Gmail and check your{' '}
                <strong className="text-white font-semibold">Spam / Junk</strong>,{' '}
                <strong className="text-white font-semibold">Promotions</strong>, and{' '}
                <strong className="text-white font-semibold">All Mail</strong> folders. Search for{' '}
                <strong className="text-white font-semibold">BattleX</strong> to locate the 6-digit
                verification code quickly.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono text-xs font-bold text-amber-400 mt-0.5 tabular-nums shrink-0">
                2.
              </span>
              <span>
                Double-check the spelling of your Gmail address on the Sign Up form and make sure
                your Gmail storage is not full.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono text-xs font-bold text-amber-400 mt-0.5 tabular-nums shrink-0">
                3.
              </span>
              <span>
                If the code is still delayed after 60 seconds, tap{' '}
                <strong className="text-white font-semibold">Resend OTP</strong> beside the Gmail
                field to request a fresh 6-digit code, or switch to the{' '}
                <strong className="text-white font-semibold">Email Link</strong> tab to verify your
                account directly.
              </span>
            </li>
          </ol>
        </section>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={item.q}
              className="bg-[#131C2E] border border-slate-800 rounded-2xl overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left text-sm font-bold text-white cursor-pointer"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-4 pb-4 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-slate-800 pt-3">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
        </div>
      </div>
    </div>
  );
}

export function InfoDocView({
  page,
  onBack,
}: {
  page: 'about' | 'privacy' | 'terms' | 'guide';
  onBack: () => void;
}) {
  const docs = {
    guide: {
      title: 'BattleX App Full Guide',
      sections: [
        '1. Pick a Game Mode: Choose BR Full Map, Clash Squad, Lone Wolf, Survival, or Free Match from the Home screen.',
        '2. Join a Contest: Check entry fee, per-kill reward, and banned items, then select your Team & Position slot.',
        '3. Room Credentials: Visit My Matches 15 minutes before start time to copy the Custom Room ID and Password.',
        '4. Fair Play & POV: Record your gameplay screen so any dispute can be verified cleanly.',
        '5. Wallet & Withdrawals: Top up Deposit Balance to enter paid matches and withdraw winnings anytime via UPI.',
      ],
    },
    about: {
      title: 'About BattleX',
      sections: [
        'BattleX is a competitive mobile esports tournament platform built for daily Battle Royale, Clash Squad, and Lone Wolf rooms.',
        'Our focus is zero-hacker fair play, transparent slot tracking, and rapid coin payouts.',
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      sections: [
        'BattleX only stores your chosen username, In-Game Name, Game UID, and match/wallet records needed to run tournaments.',
        'Your email and wallet ledger are strictly isolated to your authenticated account.',
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      sections: [
        'Participants must play on mobile devices only; emulators, GFX tools, and teaming are banned.',
        'Entry fees are non-refundable once a match begins unless cancelled by BattleX administrators.',
      ],
    },
  };

  const docData = docs[page];

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white">{docData.title}</h2>
      </div>

      <div className="max-w-2xl mx-auto bg-[#131C2E] border border-slate-800 rounded-2xl p-5 space-y-3 text-sm text-slate-200 leading-relaxed">
        {docData.sections.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
    </div>
  );
}

export function FeedbackModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (rating: number, message: string) => Promise<void>;
}) {
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    await onSubmit(rating, message);
    setSubmitted(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-[#131C2E] border border-slate-700 w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-bold text-white">BattleX Feedback Form</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback form"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="py-4 text-center space-y-3">
            <p className="text-sm font-semibold text-emerald-400">
              Thank you! Your feedback has been recorded for the 100-Coin community draw.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 min-h-[44px] rounded-xl bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
                >
                  <Star
                    className={`w-6 h-6 ${
                      star <= rating ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={4}
              required
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us what lobbies, maps, or prizes you want next on BattleX..."
              className="w-full p-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white"
            />
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm cursor-pointer"
            >
              Submit Feedback
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function AdminContestRoomRow({
  contest,
  initialRoomId,
  initialRoomPass,
  isMatchEnabled,
  isModeEnabled,
  onToggleMatch,
  onPublishRoom,
  onUpdateSchedule,
  onUpdatePricing,
  onResetNextDay,
  onOpenMatchPayouts,
}: {
  contest: Contest;
  initialRoomId: string;
  initialRoomPass: string;
  isMatchEnabled: boolean;
  isModeEnabled: boolean;
  onToggleMatch: (contestId: string, enabled: boolean) => Promise<void>;
  onPublishRoom: (
    contestId: string,
    roomId: string,
    roomPass: string
  ) => Promise<{ notifiedCount: number } | void>;
  onUpdateSchedule: (
    contestId: string,
    scheduleLabel: string,
    scheduledAtIso: string
  ) => Promise<void>;
  onUpdatePricing: (
    contestId: string,
    prizePool: number,
    perKill: number,
    entryFee: number
  ) => Promise<void>;
  onResetNextDay: (contest: Contest) => Promise<void>;
  onOpenMatchPayouts?: (contestKey: string) => void;
}) {
  const [roomId, setRoomId] = useState(initialRoomId);
  const [roomPass, setRoomPass] = useState(initialRoomPass);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState('');
  const [resetErr, setResetErr] = useState('');
  const [togglingMatch, setTogglingMatch] = useState(false);
  const [toggleErr, setToggleErr] = useState('');

  const [datetimeLocal, setDatetimeLocal] = useState(() =>
    parseScheduleToDatetimeLocal(contest.scheduleLabel, contest.scheduledAtIso)
  );
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleMsg, setScheduleMsg] = useState('');
  const [scheduleErr, setScheduleErr] = useState('');

  const [prizePool, setPrizePool] = useState(String(contest.prizePool));
  const [perKill, setPerKill] = useState(String(contest.perKill));
  const [entryFee, setEntryFee] = useState(String(contest.entryFee));
  const [savingCoins, setSavingCoins] = useState(false);
  const [coinsMsg, setCoinsMsg] = useState('');
  const [coinsErr, setCoinsErr] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId.trim() || !roomPass.trim()) return;
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');
    try {
      const targetCycleId = contest.cycleId || contest.id;
      const result = await onPublishRoom(targetCycleId, roomId.trim(), roomPass.trim());
      const count = result && typeof result === 'object' ? result.notifiedCount : 0;
      setSavedMsg(
        count > 0
          ? `Room ID & Password saved! Notification sent to ${count} joined player(s).`
          : 'Room ID & Password saved! (No joined players to notify yet.)'
      );
      window.setTimeout(() => setSavedMsg(''), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish Room Details.');
    } finally {
      setSaving(false);
    }
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!datetimeLocal) return;
    const formatted = formatScheduleLabelFromIso(datetimeLocal);
    if (!formatted) return;
    setSavingSchedule(true);
    setScheduleMsg('');
    setScheduleErr('');
    try {
      await onUpdateSchedule(contest.id, formatted, datetimeLocal);
      setScheduleMsg(`Date & Time updated to ${formatted}`);
      window.setTimeout(() => setScheduleMsg(''), 3500);
    } catch (err) {
      setScheduleErr(err instanceof Error ? err.message : 'Failed to update schedule.');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleCoinsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextPrize = Math.max(0, Math.round(Number(prizePool) || 0));
    const nextKill = Math.max(0, Math.round(Number(perKill) || 0));
    const nextEntry = Math.max(0, Math.round(Number(entryFee) || 0));
    setSavingCoins(true);
    setCoinsMsg('');
    setCoinsErr('');
    try {
      await onUpdatePricing(contest.id, nextPrize, nextKill, nextEntry);
      setCoinsMsg(
        `Coins updated! Prize Pool: ${nextPrize} | Per Kill: ${nextKill} | Entry Fee: ${nextEntry}`
      );
      window.setTimeout(() => setCoinsMsg(''), 3500);
    } catch (err) {
      setCoinsErr(err instanceof Error ? err.message : 'Failed to update coins.');
    } finally {
      setSavingCoins(false);
    }
  };

  const handleResetNextDay = async () => {
    setResetting(true);
    setResetMsg('');
    setResetErr('');
    try {
      await onResetNextDay(contest);
      setResetMsg('Match reset for tomorrow! Slots cleared to 0 and Room ID reset.');
      window.setTimeout(() => setResetMsg(''), 3500);
    } catch (err) {
      setResetErr(err instanceof Error ? err.message : 'Failed to reset match for next day.');
    } finally {
      setResetting(false);
    }
  };

  const handleToggleMatchStatus = async () => {
    setTogglingMatch(true);
    setToggleErr('');
    try {
      await onToggleMatch(contest.id, !isMatchEnabled);
    } catch (err) {
      setToggleErr(err instanceof Error ? err.message : 'Failed to toggle match status.');
    } finally {
      setTogglingMatch(false);
    }
  };

  const effectivelyLive = isMatchEnabled && isModeEnabled;

  return (
    <div
      className={`bg-[#131C2E] border rounded-2xl p-4 sm:p-5 space-y-4 transition-colors ${
        effectivelyLive ? 'border-slate-800' : 'border-rose-500/40 bg-rose-950/10'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-amber-400">
            <span>
              #{contest.id} · {contest.categoryLabel} · {contest.status.toUpperCase()}
            </span>
            {!isMatchEnabled && (
              <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold">
                MATCH OFF
              </span>
            )}
            {!isModeEnabled && (
              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold">
                MODE OFF
              </span>
            )}
          </div>
          <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">{contest.title}</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Schedule: <span className="text-slate-200 font-semibold">{contest.scheduleLabel}</span> ·
            Joined: {contest.filledSpots}/{contest.totalSpots}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {initialRoomId && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              Published
            </span>
          )}
          {onOpenMatchPayouts && (
            <button
              type="button"
              onClick={() => onOpenMatchPayouts(contest.cycleId || contest.id)}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border bg-sky-500/15 border-sky-400/35 text-sky-300 hover:bg-sky-500/25 transition-colors cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Send Coins ({contest.filledSpots})</span>
            </button>
          )}
          <button
            type="button"
            disabled={togglingMatch}
            onClick={handleToggleMatchStatus}
            aria-pressed={isMatchEnabled}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-60 ${
              isMatchEnabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-rose-500/20 border-rose-500/50 text-rose-200 hover:bg-rose-500/30'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {togglingMatch ? 'Saving...' : isMatchEnabled ? 'Match: ON' : 'Match: OFF'}
          </button>
        </div>
      </div>
      {toggleErr && <p className="text-xs text-rose-400 font-semibold">{toggleErr}</p>}

      {/* Match Coins Editor */}
      <form
        onSubmit={handleCoinsSubmit}
        className="bg-[#0D1523] border border-slate-700/80 rounded-xl p-3.5 space-y-2.5"
      >
        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
          <Coins className="w-4 h-4" />
          <span>Coins Settings (Prize Pool, Per Kill & Entry Fee)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-slate-300">PRIZE POOL</label>
            <input
              type="number"
              min={0}
              max={10000000}
              required
              value={prizePool}
              onChange={(e) => setPrizePool(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#131C2E] border border-slate-700 text-sm font-mono text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-slate-300">PER KILL</label>
            <input
              type="number"
              min={0}
              max={1000000}
              required
              value={perKill}
              onChange={(e) => setPerKill(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#131C2E] border border-slate-700 text-sm font-mono text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-slate-300">ENTRY FEE</label>
            <input
              type="number"
              min={0}
              max={100000}
              required
              value={entryFee}
              onChange={(e) => setEntryFee(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#131C2E] border border-slate-700 text-sm font-mono text-white"
            />
          </div>
          <button
            type="submit"
            disabled={savingCoins}
            className="px-4 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <Coins className="w-4 h-4" />
            {savingCoins ? 'Saving...' : 'Save Coins'}
          </button>
        </div>
        {coinsErr && <p className="text-xs text-rose-400 font-semibold">{coinsErr}</p>}
        {coinsMsg && <p className="text-xs text-emerald-400 font-semibold">{coinsMsg}</p>}
      </form>

      {/* Match Date & Time Editor */}
      <form
        onSubmit={handleScheduleSubmit}
        className="bg-[#0D1523] border border-slate-700/80 rounded-xl p-3.5 space-y-2.5"
      >
        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
          <CalendarClock className="w-4 h-4" />
          <span>Match Date & Time</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <input
            type="datetime-local"
            required
            value={datetimeLocal}
            onChange={(e) => setDatetimeLocal(e.target.value)}
            className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#131C2E] border border-slate-700 text-sm font-mono text-white"
          />
          <button
            type="submit"
            disabled={savingSchedule || !datetimeLocal}
            className="px-4 min-h-[42px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <CalendarClock className="w-4 h-4" />
            {savingSchedule ? 'Saving...' : 'Save Date & Time'}
          </button>
        </div>
        {datetimeLocal && (
          <p className="text-[11px] text-slate-400">
            Preview: <span className="text-slate-200">{formatScheduleLabelFromIso(datetimeLocal)}</span>
          </p>
        )}
        {scheduleErr && <p className="text-xs text-rose-400 font-semibold">{scheduleErr}</p>}
        {scheduleMsg && <p className="text-xs text-emerald-400 font-semibold">{scheduleMsg}</p>}
        <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-[11px] text-slate-400">
            Auto-renews next day after completion, or reset immediately:
          </span>
          <button
            type="button"
            disabled={resetting}
            onClick={handleResetNextDay}
            className="px-3.5 min-h-[38px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {resetting ? 'Resetting...' : 'Reset Match for Next Day'}
          </button>
        </div>
        {resetErr && <p className="text-xs text-rose-400 font-semibold">{resetErr}</p>}
        {resetMsg && <p className="text-xs text-emerald-400 font-semibold">{resetMsg}</p>}
      </form>

      {/* Room ID & Password Editor */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-300">Room ID</label>
            <input
              type="text"
              required
              maxLength={40}
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="e.g. 4829103"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1523] border border-slate-700 text-sm font-mono text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-300">Room Password</label>
            <input
              type="text"
              required
              maxLength={40}
              value={roomPass}
              onChange={(e) => setRoomPass(e.target.value)}
              placeholder="e.g. bx99"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1523] border border-slate-700 text-sm font-mono text-white"
            />
          </div>
        </div>

        {errorMsg && <p className="text-xs text-rose-400 font-semibold">{errorMsg}</p>}
        {savedMsg && <p className="text-xs text-emerald-400 font-semibold">{savedMsg}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto px-5 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <KeyRound className="w-4 h-4" />
          {saving ? 'Saving...' : initialRoomId ? 'Update & Notify Players' : 'Publish & Notify Players'}
        </button>
      </form>
    </div>
  );
}

function AdminSettingsTab({
  branding,
  adminConfig,
  currentUserEmail,
  onSaveBranding,
  onSaveAdminConfig,
}: {
  branding: AppBrandingConfig;
  adminConfig: AdminAccessConfig;
  currentUserEmail: string;
  onSaveBranding: (params: {
    appName: string;
    adminName: string;
    apkDownloadUrl?: string;
  }) => Promise<void>;
  onSaveAdminConfig: (params: {
    adminEmail: string;
    allowBootstrapAdmin: boolean;
  }) => Promise<void>;
}) {
  const [appName, setAppName] = useState(branding.appName);
  const [adminName, setAdminName] = useState(branding.adminName);
  const [apkDownloadUrl, setApkDownloadUrl] = useState(branding.apkDownloadUrl);
  const [savingBranding, setSavingBranding] = useState(false);
  const [brandingMsg, setBrandingMsg] = useState('');
  const [brandingErr, setBrandingErr] = useState('');

  const [adminEmail, setAdminEmail] = useState(adminConfig.adminEmail);
  const [allowBootstrapAdmin, setAllowBootstrapAdmin] = useState(adminConfig.allowBootstrapAdmin);
  const [savingAccess, setSavingAccess] = useState(false);
  const [accessMsg, setAccessMsg] = useState('');
  const [accessErr, setAccessErr] = useState('');

  const handleBrandingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBranding(true);
    setBrandingMsg('');
    setBrandingErr('');
    try {
      await onSaveBranding({ appName, adminName, apkDownloadUrl });
      setBrandingMsg('App settings & APK link updated live!');
      window.setTimeout(() => setBrandingMsg(''), 3500);
    } catch (err) {
      setBrandingErr(err instanceof Error ? err.message : 'Failed to update name settings.');
    } finally {
      setSavingBranding(false);
    }
  };

  const handleAccessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccess(true);
    setAccessMsg('');
    setAccessErr('');
    try {
      await onSaveAdminConfig({ adminEmail, allowBootstrapAdmin });
      setAccessMsg(`Admin email updated to ${adminEmail.trim().toLowerCase()}!`);
      window.setTimeout(() => setAccessMsg(''), 4000);
    } catch (err) {
      setAccessErr(err instanceof Error ? err.message : 'Failed to update admin email.');
    } finally {
      setSavingAccess(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* App Name & Admin Display Name */}
      <form
        onSubmit={handleBrandingSubmit}
        className="bg-[#131C2E] border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-white">App & Admin Name</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Change the platform name shown in the header, login & home screens, and your Admin
              display name.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="admin-app-name" className="block text-xs font-semibold text-slate-300">
              App / Arena Name
            </label>
            <input
              id="admin-app-name"
              type="text"
              required
              minLength={2}
              maxLength={40}
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="e.g. BattleX"
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="admin-display-name"
              className="block text-xs font-semibold text-slate-300"
            >
              Admin Display Name
            </label>
            <input
              id="admin-display-name"
              type="text"
              required
              minLength={2}
              maxLength={40}
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder="e.g. Navneet Admin"
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="admin-apk-url" className="block text-xs font-semibold text-slate-300">
            Android APK Download Link (Optional — https://...)
          </label>
          <input
            id="admin-apk-url"
            type="url"
            maxLength={500}
            value={apkDownloadUrl}
            onChange={(e) => setApkDownloadUrl(e.target.value)}
            placeholder="https://github.com/.../battlex.apk (optional)"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-xs sm:text-sm font-mono text-white"
          />
          <p className="text-[11px] text-slate-400">
            Paste your hosted .apk link (from PWABuilder, GitHub Releases, or Firebase Storage) to
            enable direct &quot;Download Android APK&quot; on the website alongside 1-tap Mobile/PC/Tablet
            app install.
          </p>
        </div>

        {brandingErr && <p className="text-xs text-rose-400 font-semibold">{brandingErr}</p>}
        {brandingMsg && <p className="text-xs text-emerald-400 font-semibold">{brandingMsg}</p>}

        <button
          type="submit"
          disabled={savingBranding}
          className="px-5 min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <CheckCircle2 className="w-4 h-4" />
          {savingBranding ? 'Saving...' : 'Save App & APK Settings'}
        </button>
      </form>

      {/* Primary Admin Google Email */}
      <form
        onSubmit={handleAccessSubmit}
        className="bg-[#131C2E] border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-400 flex items-center justify-center shrink-0">
            <AtSign className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-white">Change Admin Email</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Naya Google email enter karein jisse aap Admin Panel login karna chahte hain. Signed
              in as:{' '}
              <span className="font-mono text-slate-200">{currentUserEmail || ADMIN_EMAIL}</span>
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="admin-primary-email" className="block text-xs font-semibold text-slate-300">
            Primary Admin Google Email
          </label>
          <input
            id="admin-primary-email"
            type="email"
            required
            maxLength={120}
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            placeholder="newadmin@gmail.com"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm font-mono text-white"
          />
        </div>

        <label className="flex items-start gap-3 p-3 rounded-xl bg-[#0D1523] border border-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={allowBootstrapAdmin}
            onChange={(e) => setAllowBootstrapAdmin(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-amber-500"
          />
          <span className="text-xs text-slate-300 leading-relaxed">
            Keep backup owner access for <span className="font-mono text-white">{ADMIN_EMAIL}</span>{' '}
            (recommended so you never get locked out if there is a typo in the new email).
          </span>
        </label>

        {accessErr && <p className="text-xs text-rose-400 font-semibold">{accessErr}</p>}
        {accessMsg && <p className="text-xs text-emerald-400 font-semibold">{accessMsg}</p>}

        <button
          type="submit"
          disabled={savingAccess}
          className="px-5 min-h-[46px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Shield className="w-4 h-4" />
          {savingAccess ? 'Updating...' : 'Save Admin Email'}
        </button>
      </form>
    </div>
  );
}

function AdminPayoutsTab({
  contests,
  usersList,
  withdrawalRequests,
  initialMatchKey = '',
  initialMatchSeq = 0,
  onCreditUserCoins,
  onProcessWithdrawal,
}: {
  contests: Contest[];
  usersList: UserProfile[];
  withdrawalRequests: WithdrawalRequest[];
  initialMatchKey?: string;
  initialMatchSeq?: number;
  onCreditUserCoins: (params: {
    targetUid: string;
    amount: number;
    walletTarget: 'winWallet' | 'depositWallet';
    reason?: string;
  }) => Promise<{ targetUsername: string; newWinBalance: number; newDepositBalance: number }>;
  onProcessWithdrawal: (params: {
    requestId: string;
    decision: 'paid' | 'rejected';
    adminNote?: string;
  }) => Promise<void>;
}) {
  const sortedContests = [...contests].sort((a, b) => b.filledSpots - a.filledSpots);
  const firstJoinedMatch = sortedContests.find((c) => c.filledSpots > 0);
  const defaultMatchKey =
    initialMatchKey ||
    (firstJoinedMatch ? firstJoinedMatch.cycleId || firstJoinedMatch.id : '') ||
    (sortedContests[0] ? sortedContests[0].cycleId || sortedContests[0].id : 'all');
  const [selectedContestKey, setSelectedContestKey] = useState<string>(defaultMatchKey);
  const [hasManualMatchChoice, setHasManualMatchChoice] = useState<boolean>(Boolean(initialMatchKey));
  const [joinedSlots, setJoinedSlots] = useState<ContestJoinedSlotWithUid[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState('');
  const [extraProfilesByUid, setExtraProfilesByUid] = useState<Record<string, UserProfile>>({});

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUid, setSelectedUid] = useState<string>('');
  const [selectedSlotTag, setSelectedSlotTag] = useState<string>('');
  const [coinAmount, setCoinAmount] = useState('100');
  const [walletTarget, setWalletTarget] = useState<'winWallet' | 'depositWallet'>('winWallet');
  const defaultMatchObj =
    contests.find((c) => (c.cycleId || c.id) === defaultMatchKey) || firstJoinedMatch || null;
  const [reason, setReason] = useState(
    defaultMatchObj ? `Match #${defaultMatchObj.id} Prize` : 'Match Winner Prize'
  );
  const [reasonEditedManually, setReasonEditedManually] = useState(false);
  const [sendingCoins, setSendingCoins] = useState(false);
  const [sendMsg, setSendMsg] = useState('');
  const [sendErr, setSendErr] = useState('');

  const [reqFilter, setReqFilter] = useState<'all' | 'pending' | 'paid' | 'rejected'>('pending');
  const [notesByReq, setNotesByReq] = useState<Record<string, string>>({});
  const [busyReqId, setBusyReqId] = useState<string | null>(null);
  const [copiedReqId, setCopiedReqId] = useState<string | null>(null);

  // Sync when Admin clicks "Send Coins" on a specific match row
  useEffect(() => {
    if (!initialMatchKey || initialMatchSeq === 0) return;
    setSelectedContestKey(initialMatchKey);
    setHasManualMatchChoice(true);
    setSelectedUid('');
    setSelectedSlotTag('');
    setSearchQuery('');
    setSendMsg('');
    setSendErr('');
    if (!reasonEditedManually) {
      const target = contests.find((c) => (c.cycleId || c.id) === initialMatchKey);
      setReason(target ? `Match #${target.id} Prize` : 'Match Winner Prize');
    }
  }, [initialMatchKey, initialMatchSeq, contests, reasonEditedManually]);

  // Auto-pick the match with joined players as soon as live contest data arrives
  useEffect(() => {
    if (hasManualMatchChoice) return;
    const joinedMatch = [...contests]
      .sort((a, b) => b.filledSpots - a.filledSpots)
      .find((c) => c.filledSpots > 0);
    if (!joinedMatch) return;
    const joinedKey = joinedMatch.cycleId || joinedMatch.id;
    const currentMatch = contests.find((c) => (c.cycleId || c.id) === selectedContestKey);
    if (!currentMatch || currentMatch.filledSpots === 0) {
      setSelectedContestKey(joinedKey);
      if (!reasonEditedManually) {
        setReason(`Match #${joinedMatch.id} Prize`);
      }
    }
  }, [contests, hasManualMatchChoice, selectedContestKey, reasonEditedManually]);

  const activeMatch =
    selectedContestKey === 'all'
      ? null
      : contests.find((c) => (c.cycleId || c.id) === selectedContestKey) || null;
  const activeMatchCycleId = activeMatch ? activeMatch.cycleId || activeMatch.id : '';

  // Real-time listener for ONLY the players joined in the selected match
  useEffect(() => {
    if (!activeMatchCycleId) {
      setJoinedSlots([]);
      setLoadingSlots(false);
      setSlotsError('');
      return;
    }
    setLoadingSlots(true);
    setSlotsError('');
    const unsub = subscribeContestSlotsWithUsers(
      activeMatchCycleId,
      (rows) => {
        setJoinedSlots(rows);
        setLoadingSlots(false);
        setSlotsError('');
      },
      (err) => {
        setJoinedSlots([]);
        setLoadingSlots(false);
        setSlotsError(err instanceof Error ? err.message : 'Failed to load joined players.');
      }
    );
    return () => {
      unsub();
    };
  }, [activeMatchCycleId]);

  // Auto-fetch profile details for any joined player not yet in usersList
  useEffect(() => {
    if (joinedSlots.length === 0) return;
    const knownUids = new Set(usersList.map((u) => u.uid));
    const missingUids = Array.from(
      new Set(
        joinedSlots
          .map((s) => s.userId)
          .filter((uid) => Boolean(uid) && !knownUids.has(uid) && !extraProfilesByUid[uid])
      )
    );
    if (missingUids.length === 0) return;
    let cancelled = false;
    Promise.all(missingUids.map((uid) => fetchUserProfileByUid(uid)))
      .then((profiles) => {
        if (cancelled) return;
        const additions: Record<string, UserProfile> = {};
        for (const prof of profiles) {
          if (prof) additions[prof.uid] = prof;
        }
        if (Object.keys(additions).length > 0) {
          setExtraProfilesByUid((prev) => ({ ...prev, ...additions }));
        }
      })
      .catch(() => {
        // Best-effort profile hydration for overflow users
      });
    return () => {
      cancelled = true;
    };
  }, [joinedSlots, usersList, extraProfilesByUid]);

  const userByUid = new Map(usersList.map((u) => [u.uid, u]));

  const joinedEntries = joinedSlots.map((slot) => ({
    slot,
    slotLabel: `Team ${slot.teamNumber}-${slot.positionSlot}`,
    profile: userByUid.get(slot.userId) || extraProfilesByUid[slot.userId] || null,
  }));

  const filteredJoinedEntries = joinedEntries.filter(({ slot, slotLabel, profile }) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      slot.inGameName.toLowerCase().includes(q) ||
      slotLabel.toLowerCase().includes(q) ||
      (profile?.username || '').toLowerCase().includes(q) ||
      (profile?.inGameName || '').toLowerCase().includes(q) ||
      (profile?.gameUid || '').toLowerCase().includes(q) ||
      (profile?.phoneNumber || '').toLowerCase().includes(q) ||
      (profile?.email || '').toLowerCase().includes(q)
    );
  });

  const filteredUsers = usersList.filter((u) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.username.toLowerCase().includes(q) ||
      u.inGameName.toLowerCase().includes(q) ||
      u.gameUid.toLowerCase().includes(q) ||
      u.phoneNumber.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  const activeJoinedEntry = activeMatch
    ? filteredJoinedEntries.find(
        (entry) =>
          entry.slot.userId === selectedUid &&
          (!selectedSlotTag || entry.slotLabel === selectedSlotTag)
      ) ||
      filteredJoinedEntries.find((entry) => entry.slot.userId === selectedUid) ||
      filteredJoinedEntries.find((entry) => Boolean(entry.profile)) ||
      null
    : null;

  const activeUser = activeMatch
    ? activeJoinedEntry?.profile || null
    : usersList.find((u) => u.uid === selectedUid) || filteredUsers[0] || null;

  const pendingCount = withdrawalRequests.filter((r) => r.status === 'pending').length;
  const visibleRequests = withdrawalRequests.filter((r) =>
    reqFilter === 'all' ? true : r.status === reqFilter
  );

  const handleSelectContest = (nextKey: string) => {
    setHasManualMatchChoice(true);
    setSelectedContestKey(nextKey);
    setSelectedUid('');
    setSelectedSlotTag('');
    setSearchQuery('');
    setSendMsg('');
    setSendErr('');
    if (!reasonEditedManually) {
      if (nextKey === 'all') {
        setReason('Match Winner Prize');
      } else {
        const nextMatch = contests.find((c) => (c.cycleId || c.id) === nextKey);
        setReason(nextMatch ? `Match #${nextMatch.id} Prize` : 'Match Winner Prize');
      }
    }
  };

  const handleSelectJoinedEntry = (slot: ContestJoinedSlotWithUid, slotLabel: string) => {
    setSelectedUid(slot.userId);
    setSelectedSlotTag(slotLabel);
    if (!reasonEditedManually && activeMatch) {
      setReason(`Match #${activeMatch.id} Prize (${slotLabel})`);
    }
  };

  const handleSendCoins = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUser) return;
    const amt = Math.round(Number(coinAmount) || 0);
    if (amt < 1 || amt > 100000) {
      setSendErr('Enter coin amount between 1 and 100,000.');
      return;
    }
    setSendingCoins(true);
    setSendMsg('');
    setSendErr('');
    try {
      const res = await onCreditUserCoins({
        targetUid: activeUser.uid,
        amount: amt,
        walletTarget,
        reason,
      });
      setSendMsg(
        `Sent +${amt} coins to @${res.targetUsername}'s ${
          walletTarget === 'winWallet' ? 'Win Balance (Withdrawable)' : 'Deposit Balance'
        }! New Win: ${res.newWinBalance}, Deposit: ${res.newDepositBalance}.`
      );
      window.setTimeout(() => setSendMsg(''), 4500);
    } catch (err) {
      setSendErr(err instanceof Error ? err.message : 'Failed to send coins.');
    } finally {
      setSendingCoins(false);
    }
  };

  const handleCopyUpi = async (reqId: string, upiId: string) => {
    try {
      await navigator.clipboard.writeText(upiId);
    } catch {
      // Ignore clipboard restrictions
    }
    setCopiedReqId(reqId);
    window.setTimeout(() => setCopiedReqId(null), 1600);
  };

  const handleDecision = async (requestId: string, decision: 'paid' | 'rejected') => {
    setBusyReqId(requestId);
    try {
      await onProcessWithdrawal({
        requestId,
        decision,
        adminNote: notesByReq[requestId] || '',
      });
    } finally {
      setBusyReqId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Section 1: Send Coins to Player */}
      <form
        onSubmit={handleSendCoins}
        className="bg-[#131C2E] border border-emerald-500/30 rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 flex items-center justify-center shrink-0">
            <Send className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-white">Send Coins to User Wallet</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Match chunein, join hue players ki details dekhein, aur apni marzi ke hisab se seedha
              player ke Wallet mein coins bhejein.
            </p>
          </div>
        </div>

        {/* Match Filter Selector */}
        <div className="space-y-2.5">
          <label
            htmlFor="admin-payout-match-select"
            className="block text-xs font-bold text-amber-300"
          >
            Select Match (View Match Details &amp; Joined Players)
          </label>
          <select
            id="admin-payout-match-select"
            value={selectedContestKey}
            onChange={(e) => handleSelectContest(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1523] border border-slate-700 text-xs sm:text-sm font-semibold text-white"
          >
            <option value="all">All Registered Players ({usersList.length} users)</option>
            {sortedContests.map((c) => {
              const key = c.cycleId || c.id;
              return (
                <option key={key} value={key}>
                  #{c.id} · {c.title} ({c.filledSpots}/{c.totalSpots} joined)
                </option>
              );
            })}
          </select>

          {activeMatch && (
            <div className="bg-[#0D1523] border border-amber-400/30 rounded-xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-300">
                      #{activeMatch.id}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-white truncate">
                      {activeMatch.title}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5 text-sky-400" />
                      {activeMatch.scheduleLabel}
                    </span>
                    <span>
                      {activeMatch.mapName} · {activeMatch.matchType}
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 shrink-0 tabular-nums">
                  <Users className="w-3.5 h-3.5" />
                  {activeMatch.filledSpots}/{activeMatch.totalSpots} Joined
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#131C2E] border border-slate-800 rounded-lg px-2 py-1.5">
                  <div className="text-[10px] text-slate-400">Prize Pool</div>
                  <div className="text-xs font-bold text-amber-300 font-mono tabular-nums">
                    {activeMatch.prizePool} Coins
                  </div>
                </div>
                <div className="bg-[#131C2E] border border-slate-800 rounded-lg px-2 py-1.5">
                  <div className="text-[10px] text-slate-400">Per Kill</div>
                  <div className="text-xs font-bold text-emerald-300 font-mono tabular-nums">
                    {activeMatch.perKill} Coins
                  </div>
                </div>
                <div className="bg-[#131C2E] border border-slate-800 rounded-lg px-2 py-1.5">
                  <div className="text-[10px] text-slate-400">Entry Fee</div>
                  <div className="text-xs font-bold text-sky-300 font-mono tabular-nums">
                    {activeMatch.entryFee} Coins
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Search Player */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">
              {activeMatch
                ? `Joined Players in #${activeMatch.id} (${joinedEntries.length})`
                : `Registered Players (${filteredUsers.length})`}
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeMatch
                  ? 'Search joined player by IGN, Team/Slot, Game UID, Phone, or Email...'
                  : 'Search player by Username, IGN, Game UID, Phone, or Email...'
              }
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 text-sm text-white"
            />
          </div>

          <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-800 bg-[#0D1523] divide-y divide-slate-800/70">
            {activeMatch ? (
              loadingSlots ? (
                <div className="p-4 text-xs text-slate-400 text-center">
                  Loading joined players for #{activeMatch.id}...
                </div>
              ) : slotsError ? (
                <div className="p-4 text-xs text-rose-400 text-center">{slotsError}</div>
              ) : filteredJoinedEntries.length === 0 ? (
                <div className="p-4 text-xs text-slate-400 text-center">
                  {joinedEntries.length === 0
                    ? 'Is match mein abhi kisi player ne join nahi kiya hai. Upar se doosra match chunein ya "All Registered Players" select karein.'
                    : 'No joined player matched your search.'}
                </div>
              ) : (
                filteredJoinedEntries.map(({ slot, slotLabel, profile }, idx) => {
                  const isSelected =
                    Boolean(activeUser) &&
                    activeUser?.uid === slot.userId &&
                    (!activeJoinedEntry || activeJoinedEntry.slotLabel === slotLabel);
                  const displayIgn = formatPlayerName(
                    slot.inGameName,
                    profile?.inGameName || profile?.username
                  );
                  return (
                    <button
                      key={`${slot.userId}_${slotLabel}_${idx}`}
                      type="button"
                      disabled={!profile}
                      onClick={() => handleSelectJoinedEntry(slot, slotLabel)}
                      className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                        isSelected ? 'bg-[#0B345B]' : 'hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/30 text-amber-300 shrink-0">
                            {slotLabel}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-white truncate">
                            {displayIgn}
                          </span>
                          {profile && !isNumericOrSyntheticHandle(profile.username) && (
                            <span className="text-[11px] text-amber-300 font-mono">
                              @{profile.username}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {profile?.gameUid ? `UID: ${profile.gameUid} · ` : ''}
                          {profile?.phoneNumber || profile?.email || slot.userId.slice(0, 10)}
                        </div>
                      </div>
                      {profile ? (
                        <div className="text-right shrink-0 tabular-nums">
                          <div className="text-xs font-bold text-emerald-400">
                            Win: {profile.winBalance}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Dep: {profile.depositBalance}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500 shrink-0">No Profile</span>
                      )}
                    </button>
                  );
                })
              )
            ) : filteredUsers.length === 0 ? (
              <div className="p-4 text-xs text-slate-400 text-center">
                No matching registered player found.
              </div>
            ) : (
              filteredUsers.map((u) => {
                const isSelected = activeUser?.uid === u.uid;
                return (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => {
                      setSelectedUid(u.uid);
                      setSelectedSlotTag('');
                    }}
                    className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#0B345B]' : 'hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-white truncate">
                        {formatPlayerName(u.inGameName, u.username)}{' '}
                        {!isNumericOrSyntheticHandle(u.username) && (
                          <span className="text-amber-300 font-mono">@{u.username}</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {u.gameUid ? `UID: ${u.gameUid} · ` : ''}
                        {u.phoneNumber || u.email || u.uid.slice(0, 10)}
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-xs font-bold text-emerald-400">
                        Win: {u.winBalance}
                      </div>
                      <div className="text-[11px] text-slate-400">Dep: {u.depositBalance}</div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {activeUser && (
          <div className="bg-[#0D1523] border border-slate-700/80 rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-300">
                Selected Player:{' '}
                <strong className="text-white">
                  {activeJoinedEntry
                    ? `${formatPlayerName(
                        activeJoinedEntry.slot.inGameName,
                        activeUser.inGameName || activeUser.username
                      )} (${activeJoinedEntry.slotLabel})`
                    : formatPlayerName(activeUser.inGameName, activeUser.username)}
                  {!isNumericOrSyntheticHandle(activeUser.username)
                    ? ` (@${activeUser.username})`
                    : ''}
                </strong>
              </span>
              <span className="font-mono text-emerald-400 font-bold tabular-nums">
                Current Balance: {activeUser.depositBalance + activeUser.winBalance} Coins (Win:{' '}
                {activeUser.winBalance})
              </span>
            </div>

            {activeMatch && activeJoinedEntry && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#131C2E] border border-slate-800 rounded-xl p-2.5 text-[11px]">
                <div className="min-w-0">
                  <div className="text-slate-400">Match &amp; Slot</div>
                  <div className="font-bold text-amber-300 truncate">
                    #{activeMatch.id} · {activeJoinedEntry.slotLabel}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-slate-400">Joined IGN &amp; UID</div>
                  <div className="font-bold text-white truncate">
                    {activeJoinedEntry.slot.inGameName}
                    {activeUser.gameUid ? ` (${activeUser.gameUid})` : ''}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-slate-400">Phone / Email</div>
                  <div className="font-semibold text-slate-200 truncate">
                    {activeUser.phoneNumber || activeUser.email || 'Linked Account'}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-slate-400">Career &amp; Wallet</div>
                  <div className="font-semibold text-emerald-300 truncate tabular-nums">
                    {activeUser.matchesPlayed}M · {activeUser.totalKills}K · Win {activeUser.winBalance}
                  </div>
                </div>
              </div>
            )}

            {/* Quick presets + Amount */}
            <div className="space-y-2">
              <label htmlFor="admin-send-coins" className="block text-xs font-semibold text-slate-300">
                Coins to Send (1 Coin = ₹1)
              </label>
              <div className="flex flex-wrap gap-2">
                {[20, 50, 100, 250, 500].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCoinAmount(String(preset))}
                    className={`px-3 min-h-[36px] rounded-lg text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                      coinAmount === String(preset)
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'bg-[#131C2E] border-slate-700 text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    +{preset}
                  </button>
                ))}
              </div>
              <input
                id="admin-send-coins"
                type="number"
                min={1}
                max={100000}
                required
                value={coinAmount}
                onChange={(e) => setCoinAmount(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#131C2E] border border-slate-700 text-base font-bold font-mono text-white tabular-nums"
              />
            </div>

            {/* Wallet target */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setWalletTarget('winWallet')}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  walletTarget === 'winWallet'
                    ? 'bg-emerald-500/15 border-emerald-400 text-white'
                    : 'bg-[#131C2E] border-slate-800 text-slate-300'
                }`}
              >
                <div className="text-xs font-bold">Win Balance (Recommended)</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Player can withdraw to UPI OR join matches
                </div>
              </button>
              <button
                type="button"
                onClick={() => setWalletTarget('depositWallet')}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  walletTarget === 'depositWallet'
                    ? 'bg-sky-500/15 border-sky-400 text-white'
                    : 'bg-[#131C2E] border-slate-800 text-slate-300'
                }`}
              >
                <div className="text-xs font-bold">Deposit Balance</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Only usable for joining tournaments
                </div>
              </button>
            </div>

            {/* Reason */}
            <div className="space-y-1.5">
              <label htmlFor="admin-send-reason" className="block text-xs font-semibold text-slate-300">
                Payout Reason / Note
              </label>
              <input
                id="admin-send-reason"
                type="text"
                maxLength={140}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setReasonEditedManually(true);
                }}
                placeholder="e.g. Match #398341 Winner Prize"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#131C2E] border border-slate-700 text-sm text-white"
              />
            </div>

            {sendErr && <p className="text-xs text-rose-400 font-semibold">{sendErr}</p>}
            {sendMsg && <p className="text-xs text-emerald-400 font-semibold">{sendMsg}</p>}

            <button
              type="submit"
              disabled={sendingCoins || !activeUser}
              className="w-full min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {sendingCoins
                ? 'Sending Coins...'
                : `Send ${Math.max(0, Math.round(Number(coinAmount) || 0))} Coins to ${formatPlayerName(
                    activeUser.inGameName,
                    activeUser.username
                  )}`}
            </button>
          </div>
        )}
      </form>

      {/* Section 2: Player Withdrawal Requests */}
      <div className="bg-[#131C2E] border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white">
              Player Withdrawal Requests ({pendingCount} Pending)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              UPI par payment bhejne ke baad Mark Paid dabayein, ya Reject karne par coins user ke
              Win Balance mein refund ho jayenge.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#0D1523] border border-slate-800 rounded-xl">
            {(
              [
                { id: 'pending', label: `Pending (${pendingCount})` },
                { id: 'paid', label: 'Paid' },
                { id: 'rejected', label: 'Rejected' },
                { id: 'all', label: 'All' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setReqFilter(t.id)}
                className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  reqFilter === t.id
                    ? 'bg-[#0B345B] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {visibleRequests.length === 0 ? (
          <div className="bg-[#0D1523] border border-slate-800 rounded-xl p-6 text-center text-xs sm:text-sm text-slate-400">
            No {reqFilter === 'all' ? '' : reqFilter} withdrawal requests right now.
          </div>
        ) : (
          <div className="space-y-3">
            {visibleRequests.map((req) => (
              <div
                key={req.requestId}
                className="bg-[#0D1523] border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-sm font-bold text-white">
                      {formatPlayerName(req.inGameName, req.username)}{' '}
                      {!isNumericOrSyntheticHandle(req.username) && (
                        <span className="text-amber-300 font-mono">@{req.username}</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                      <span>
                        UPI / Email: <strong className="font-mono text-sky-300">{req.upiId}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyUpi(req.requestId, req.upiId)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
                      >
                        {copiedReqId === req.requestId ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    {req.withdrawalCode && (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 font-mono font-bold text-amber-300">
                          Code: {req.withdrawalCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyUpi(`${req.requestId}_code`, req.withdrawalCode!)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
                        >
                          {copiedReqId === `${req.requestId}_code` ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy Code
                            </>
                          )}
                        </button>
                      </div>
                    )}
                    <div className="text-[11px] text-slate-400">{req.timestampLabel}</div>
                  </div>

                  <div className="text-right tabular-nums shrink-0">
                    <div className="text-base font-extrabold text-amber-400 inline-flex items-center gap-1">
                      <CoinIcon size={15} />
                      <span>{req.amount}</span>
                      <span className="text-xs text-slate-300 font-semibold">(₹{req.amount})</span>
                    </div>
                    <div
                      className={`text-xs font-bold uppercase mt-0.5 inline-flex items-center gap-1 justify-end w-full ${
                        req.status === 'paid'
                          ? 'text-emerald-400'
                          : req.status === 'rejected'
                          ? 'text-rose-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {req.status === 'paid' ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Paid
                        </>
                      ) : req.status === 'rejected' ? (
                        <>
                          <XCircle className="w-3.5 h-3.5" />
                          Rejected &amp; Refunded
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          Pending
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {req.adminNote && req.status !== 'pending' && (
                  <p className="text-xs text-slate-300">Note / UTR / Redeem: {req.adminNote}</p>
                )}

                {req.status === 'pending' && (
                  <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      maxLength={200}
                      value={notesByReq[req.requestId] || ''}
                      onChange={(e) =>
                        setNotesByReq((prev) => ({ ...prev, [req.requestId]: e.target.value }))
                      }
                      placeholder="Optional UTR / Redeem Code or decline reason..."
                      className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#131C2E] border border-slate-700 text-xs text-white"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyReqId === req.requestId}
                        onClick={() => handleDecision(req.requestId, 'paid')}
                        className="px-3.5 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark Paid
                      </button>
                      <button
                        type="button"
                        disabled={busyReqId === req.requestId}
                        onClick={() => handleDecision(req.requestId, 'rejected')}
                        className="px-3.5 min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject &amp; Refund
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminRoomsView({
  contests,
  roomsMap,
  branding,
  adminConfig,
  currentUserEmail,
  usersList = [],
  withdrawalRequests = [],
  arenaControls = EMPTY_ARENA_CONTROLS,
  resultsMap = {},
  initialTab = 'rooms',
  onBack,
  onPublishRoom,
  onUpdateSchedule,
  onUpdatePricing,
  onResetNextDay,
  onToggleArenaControl,
  onPublishResult,
  onCreditUserCoins,
  onProcessWithdrawal,
  onSaveBranding,
  onSaveAdminConfig,
}: {
  contests: Contest[];
  roomsMap: Record<string, { roomId: string; roomPass: string }>;
  branding: AppBrandingConfig;
  adminConfig: AdminAccessConfig;
  currentUserEmail: string;
  usersList?: UserProfile[];
  withdrawalRequests?: WithdrawalRequest[];
  arenaControls?: ArenaControlsState;
  resultsMap?: Record<string, ContestResultSummary>;
  initialTab?: 'rooms' | 'results' | 'payouts' | 'settings';
  onBack: () => void;
  onPublishRoom: (
    contestId: string,
    roomId: string,
    roomPass: string
  ) => Promise<{ notifiedCount: number } | void>;
  onUpdateSchedule: (
    contestId: string,
    scheduleLabel: string,
    scheduledAtIso: string
  ) => Promise<void>;
  onUpdatePricing: (
    contestId: string,
    prizePool: number,
    perKill: number,
    entryFee: number
  ) => Promise<void>;
  onResetNextDay: (contest: Contest) => Promise<void>;
  onToggleArenaControl?: (params: {
    targetType: 'mode' | 'match';
    targetId: string;
    enabled: boolean;
  }) => Promise<void>;
  onPublishResult?: (
    params: PublishResultPayload
  ) => Promise<{ creditedPlayers: number; totalCoinsCredited: number }>;
  onCreditUserCoins: (params: {
    targetUid: string;
    amount: number;
    walletTarget: 'winWallet' | 'depositWallet';
    reason?: string;
  }) => Promise<{ targetUsername: string; newWinBalance: number; newDepositBalance: number }>;
  onProcessWithdrawal: (params: {
    requestId: string;
    decision: 'paid' | 'rejected';
    adminNote?: string;
  }) => Promise<void>;
  onSaveBranding: (params: {
    appName: string;
    adminName: string;
    apkDownloadUrl?: string;
  }) => Promise<void>;
  onSaveAdminConfig: (params: {
    adminEmail: string;
    allowBootstrapAdmin: boolean;
  }) => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState<'rooms' | 'results' | 'payouts' | 'settings'>(
    initialTab
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedResultContestKey, setSelectedResultContestKey] = useState<string>(
    () => contests[0]?.cycleId || contests[0]?.id || ''
  );
  const [payoutMatchKey, setPayoutMatchKey] = useState<string>('');
  const [payoutMatchSeq, setPayoutMatchSeq] = useState<number>(0);
  const [lastResultBanner, setLastResultBanner] = useState('');
  const [togglingModeId, setTogglingModeId] = useState<string | null>(null);
  const [modeControlError, setModeControlError] = useState('');

  const pendingWithdrawalsCount = withdrawalRequests.filter((r) => r.status === 'pending').length;
  const activeModesCount = GAME_CATEGORIES.filter(
    (cat) => arenaControls.modes[cat.id] !== false
  ).length;

  const handleToggleMode = async (categoryId: string, nextEnabled: boolean) => {
    if (!onToggleArenaControl) return;
    setTogglingModeId(categoryId);
    setModeControlError('');
    try {
      await onToggleArenaControl({
        targetType: 'mode',
        targetId: categoryId,
        enabled: nextEnabled,
      });
    } catch (err) {
      setModeControlError(err instanceof Error ? err.message : 'Failed to update mode status.');
    } finally {
      setTogglingModeId(null);
    }
  };

  const handleToggleMatch = async (contestId: string, nextEnabled: boolean) => {
    if (!onToggleArenaControl) return;
    await onToggleArenaControl({
      targetType: 'match',
      targetId: contestId,
      enabled: nextEnabled,
    });
  };

  const orderedContests = [...contests]
    .filter((c) => selectedCategory === 'all' || c.categoryId === selectedCategory)
    .sort((a, b) => {
      const order = { upcoming: 0, ongoing: 1, resulted: 2 };
      return order[a.status] - order[b.status];
    });

  const sortedForResult = [...contests].sort((a, b) => {
    if (a.filledSpots !== b.filledSpots) return b.filledSpots - a.filledSpots;
    return a.id.localeCompare(b.id);
  });
  const activeResultContest =
    sortedForResult.find(
      (c) => (c.cycleId || c.id) === selectedResultContestKey || c.id === selectedResultContestKey
    ) ||
    sortedForResult[0] ||
    null;
  const activeResultCycleId = activeResultContest
    ? activeResultContest.cycleId || activeResultContest.id
    : '';

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <Shield className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
              {branding.adminName} Panel
            </h2>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto space-y-4">
        {/* Top Tab Switcher */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#131C2E] border border-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('rooms')}
            className={`min-h-[44px] px-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'rooms'
                ? 'bg-[#0B345B] text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <KeyRound className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">Rooms &amp; Match</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('results')}
            className={`min-h-[44px] px-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'results'
                ? 'bg-[#0B345B] text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="truncate">Match Results</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('payouts')}
            className={`min-h-[44px] px-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'payouts'
                ? 'bg-[#0B345B] text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Send className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">
              Send Coins{pendingWithdrawalsCount > 0 ? ` (${pendingWithdrawalsCount})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`min-h-[44px] px-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[#0B345B] text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <AtSign className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="truncate">Settings</span>
          </button>
        </div>

        {activeTab === 'settings' ? (
          <AdminSettingsTab
            key={`${branding.appName}_${branding.adminName}_${branding.apkDownloadUrl}_${adminConfig.adminEmail}_${String(adminConfig.allowBootstrapAdmin)}`}
            branding={branding}
            adminConfig={adminConfig}
            currentUserEmail={currentUserEmail}
            onSaveBranding={onSaveBranding}
            onSaveAdminConfig={onSaveAdminConfig}
          />
        ) : activeTab === 'payouts' ? (
          <AdminPayoutsTab
            contests={contests}
            usersList={usersList}
            withdrawalRequests={withdrawalRequests}
            initialMatchKey={payoutMatchKey}
            initialMatchSeq={payoutMatchSeq}
            onCreditUserCoins={onCreditUserCoins}
            onProcessWithdrawal={onProcessWithdrawal}
          />
        ) : activeTab === 'results' ? (
          <div className="space-y-4">
            <div className="bg-[#131C2E] border border-slate-800 rounded-2xl p-4 space-y-2.5">
              <label
                htmlFor="admin-result-contest-select"
                className="block text-xs font-bold text-amber-300"
              >
                Select Match to Publish Result &amp; Credit Winners
              </label>
              <select
                id="admin-result-contest-select"
                value={activeResultCycleId}
                onChange={(e) => setSelectedResultContestKey(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1523] border border-slate-700 text-xs sm:text-sm font-semibold text-white"
              >
                {sortedForResult.map((c) => {
                  const cId = c.cycleId || c.id;
                  const isRes = Boolean(resultsMap[cId]) || c.status === 'resulted';
                  return (
                    <option key={cId} value={cId}>
                      #{c.id} · {c.title} ({c.filledSpots}/{c.totalSpots} joined)
                      {isRes ? ' [RESULTED]' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            {lastResultBanner && (
              <div className="bg-emerald-500/15 border border-emerald-400/40 rounded-2xl p-3.5 text-xs sm:text-sm font-semibold text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{lastResultBanner}</span>
              </div>
            )}

            {activeResultContest && onPublishResult && (
              <AdminPublishResultCard
                key={activeResultCycleId}
                contest={activeResultContest}
                usersList={usersList}
                existingResult={resultsMap[activeResultCycleId] || null}
                onPublishResult={async (payload) => {
                  const res = await onPublishResult(payload);
                  setLastResultBanner(
                    `Match #${payload.displayContestId} ka result publish ho gaya (${res.creditedPlayers} player(s), +${res.totalCoinsCredited} Coins) aur match turant agle din ke liye naya reset ho gaya hai!`
                  );
                  window.setTimeout(() => setLastResultBanner(''), 6500);
                  return res;
                }}
              />
            )}
          </div>
        ) : (
          <>
            {/* Game Modes ON/OFF Control Panel */}
            <div className="bg-[#131C2E] border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Power className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    Game Modes Control (ON / OFF)
                  </h3>
                </div>
                <span className="text-xs font-semibold text-slate-300">
                  {activeModesCount} / {GAME_CATEGORIES.length} Modes ON
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Turn any game mode OFF to hide it from players and lock new match joins in that mode.
              </p>
              {modeControlError && (
                <p className="text-xs text-rose-400 font-semibold">{modeControlError}</p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {GAME_CATEGORIES.map((cat) => {
                  const isModeOn = arenaControls.modes[cat.id] !== false;
                  const isBusy = togglingModeId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleMode(cat.id, !isModeOn)}
                      aria-pressed={isModeOn}
                      className={`min-h-[46px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer disabled:opacity-60 ${
                        isModeOn
                          ? 'bg-[#0D1523] border-emerald-500/35 hover:border-emerald-400/60'
                          : 'bg-rose-950/25 border-rose-500/45 hover:border-rose-400/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{cat.title}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {contests.filter((c) => c.categoryId === cat.id).length} matches
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 ${
                          isModeOn
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/25 text-rose-200'
                        }`}
                      >
                        <Power className="w-3 h-3" />
                        {isBusy ? '...' : isModeOn ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#131C2E] border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-slate-300">
                Daily matches auto-renew the next day after finishing. Toggle individual Matches ON/OFF,
                edit Coins or Date &amp; Time, or publish Room ID/Pass below.
              </p>
              <select
                aria-label="Filter by game mode"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="min-h-[42px] px-3 rounded-xl bg-[#0D1523] border border-slate-700 text-xs sm:text-sm font-semibold text-white shrink-0"
              >
                <option value="all">All Modes ({contests.length})</option>
                {GAME_CATEGORIES.map((cat) => {
                  const isModeOn = arenaControls.modes[cat.id] !== false;
                  return (
                    <option key={cat.id} value={cat.id}>
                      {cat.title} ({contests.filter((c) => c.categoryId === cat.id).length})
                      {!isModeOn ? ' (OFF)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            {orderedContests.map((contest) => {
              const roomKey = contest.cycleId || contest.id;
              const savedRoom = roomsMap[roomKey];
              const isMatchEnabled = arenaControls.matches[contest.id] !== false;
              const isModeEnabled = arenaControls.modes[contest.categoryId] !== false;
              return (
                <AdminContestRoomRow
                  key={`${roomKey}_${savedRoom?.roomId || ''}_${savedRoom?.roomPass || ''}_${contest.scheduleLabel}_${contest.prizePool}_${contest.perKill}_${contest.entryFee}`}
                  contest={contest}
                  initialRoomId={savedRoom?.roomId || contest.roomId || ''}
                  initialRoomPass={savedRoom?.roomPass || contest.roomPass || ''}
                  isMatchEnabled={isMatchEnabled}
                  isModeEnabled={isModeEnabled}
                  onToggleMatch={handleToggleMatch}
                  onPublishRoom={onPublishRoom}
                  onUpdateSchedule={onUpdateSchedule}
                  onUpdatePricing={onUpdatePricing}
                  onResetNextDay={onResetNextDay}
                  onOpenMatchPayouts={(key) => {
                    setPayoutMatchKey(key);
                    setPayoutMatchSeq((n) => n + 1);
                    setActiveTab('payouts');
                  }}
                />
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

