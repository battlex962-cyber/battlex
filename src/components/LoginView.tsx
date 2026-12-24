import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Swords,
  Wallet,
  Trophy,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  KeyRound,
  AtSign,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { BattleXMark } from './CoinBadge';
import { PWAInstallButton } from './AppDownloadUI';

interface LoginViewProps {
  onLogin: (params: { email: string; password: string }) => Promise<void>;
  onEmailSignUp: (params: {
    name: string;
    username: string;
    phoneNumber: string;
    email: string;
    password: string;
  }) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onVerifyResetCode?: (oobCode: string) => Promise<string>;
  onConfirmResetPassword?: (oobCode: string, newPassword: string) => Promise<void>;
  onClearResetLink?: () => void;
  initialResetOobCode?: string;
  resetSenderEmail?: string;
  onGoogleSignIn: () => Promise<void>;
  onContinueAsGuest?: () => void;
  isAdminPortal?: boolean;
  appName?: string;
  apkDownloadUrl?: string;
}

const RESET_COOLDOWN_SEC = 45;

export function LoginView({
  onLogin,
  onEmailSignUp,
  onResetPassword,
  onVerifyResetCode,
  onConfirmResetPassword,
  onClearResetLink,
  initialResetOobCode = '',
  resetSenderEmail = '',
  onGoogleSignIn,
  onContinueAsGuest,
  isAdminPortal = false,
  appName = 'BattleX',
  apkDownloadUrl = '',
}: LoginViewProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset' | 'confirmReset'>(
    initialResetOobCode ? 'confirmReset' : isAdminPortal ? 'login' : 'signup'
  );

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetCooldown, setResetCooldown] = useState(0);

  const [resetOobCode, setResetOobCode] = useState(initialResetOobCode);
  const [verifiedResetEmail, setVerifiedResetEmail] = useState('');
  const [verifyingResetCode, setVerifyingResetCode] = useState(Boolean(initialResetOobCode));
  const [resetLinkError, setResetLinkError] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewResetPassword, setShowNewResetPassword] = useState(false);
  const [loginBannerMsg, setLoginBannerMsg] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const cleanEmail = email.trim().toLowerCase();
  const isInvalidLoginError =
    mode === 'login' &&
    /invalid gmail|invalid.*password|wrong-password|invalid-credential/i.test(errorMsg);

  useEffect(() => {
    if (resetCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResetCooldown((sec) => Math.max(0, sec - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resetCooldown]);

  useEffect(() => {
    if (!initialResetOobCode) return;
    let active = true;
    setResetOobCode(initialResetOobCode);
    setMode('confirmReset');
    setErrorMsg('');
    setResetLinkError('');
    setVerifyingResetCode(true);

    if (!onVerifyResetCode) {
      setVerifyingResetCode(false);
      return;
    }

    onVerifyResetCode(initialResetOobCode)
      .then((accountEmail) => {
        if (!active) return;
        setVerifiedResetEmail(accountEmail);
        setResetEmail(accountEmail);
        setEmail(accountEmail);
      })
      .catch((err) => {
        if (!active) return;
        setResetLinkError(
          err instanceof Error && err.message
            ? err.message
            : 'This password reset link is invalid or has expired.'
        );
      })
      .finally(() => {
        if (active) setVerifyingResetCode(false);
      });

    return () => {
      active = false;
    };
  }, [initialResetOobCode, onVerifyResetCode]);

  const switchMode = (nextMode: 'login' | 'signup' | 'reset' | 'confirmReset') => {
    if (mode === 'confirmReset' && nextMode !== 'confirmReset') {
      onClearResetLink?.();
    }
    setMode(nextMode);
    setErrorMsg('');
    if (nextMode !== 'login') {
      setLoginBannerMsg('');
    }
    if (nextMode === 'reset') {
      setResetSent(false);
      setResetLinkError('');
      if (email.includes('@')) {
        setResetEmail(email.trim());
      } else if (verifiedResetEmail.includes('@')) {
        setResetEmail(verifiedResetEmail);
      }
    } else if (nextMode === 'login' && resetEmail.includes('@')) {
      setEmail(resetEmail.trim());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoginBannerMsg('');
    setLoading(true);
    try {
      if (mode === 'confirmReset') {
        if (!onConfirmResetPassword) {
          throw new Error('Password reset handler is unavailable. Please request a new link.');
        }
        if (newResetPassword.length < 6) {
          throw new Error('New password must be at least 6 characters.');
        }
        if (newResetPassword !== confirmNewPassword) {
          throw new Error('New password and Confirm password do not match.');
        }
        await onConfirmResetPassword(resetOobCode, newResetPassword);
        const targetEmail = (verifiedResetEmail || resetEmail || email).trim().toLowerCase();
        onClearResetLink?.();
        setResetOobCode('');
        setNewResetPassword('');
        setConfirmNewPassword('');
        setPassword('');
        if (targetEmail) {
          setEmail(targetEmail);
        }
        setMode('login');
        setLoginBannerMsg('Password updated! Ab apna naya password daal kar login karein.');
      } else if (mode === 'reset') {
        const cleanReset = resetEmail.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanReset) || cleanReset.endsWith('@battlex.app')) {
          throw new Error('Please enter a valid registered Gmail address.');
        }
        if (resetSent && resetCooldown > 0) {
          throw new Error(`Please wait ${resetCooldown}s before requesting another reset link.`);
        }
        await onResetPassword(cleanReset);
        setResetEmail(cleanReset);
        setResetSent(true);
        setResetCooldown(RESET_COOLDOWN_SEC);
      } else if (mode === 'signup') {
        const cleanName = fullName.trim();
        const cleanUsername = username
          .trim()
          .toLowerCase()
          .replace(/^@+/, '')
          .replace(/\s+/g, '_')
          .replace(/[^a-z0-9_]/g, '')
          .slice(0, 24);
        const cleanMobile = mobileNumber.replace(/\D/g, '').slice(0, 15);

        if (cleanName.length < 2) {
          throw new Error('Please enter your full name (at least 2 characters).');
        }
        if (cleanUsername.length < 3) {
          throw new Error('Please enter a username (at least 3 letters, numbers, or _).');
        }
        if (cleanMobile.length < 10) {
          throw new Error('Please enter a valid 10-digit mobile number.');
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.endsWith('@battlex.app')) {
          throw new Error('Please enter a valid Gmail address.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }

        await onEmailSignUp({
          name: cleanName,
          username: cleanUsername,
          phoneNumber: cleanMobile,
          email: cleanEmail,
          password,
        });
      } else {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          throw new Error('Please enter a valid Gmail address.');
        }
        if (!password) {
          throw new Error('Please enter your password.');
        }
        await onLogin({ email: cleanEmail, password });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Authentication failed. Please check your details.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleClick = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Google sign-in was cancelled or blocked. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0C131F] text-slate-100 flex flex-col justify-center px-4 py-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
        {/* Brand & Tournament Overview */}
        <div className="lg:col-span-6 bg-gradient-to-br from-[#0B345B] via-[#102544] to-[#0D1523] border border-slate-700/60 rounded-3xl p-6 sm:p-9 flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <BattleXMark className="w-12 h-12 rounded-2xl border border-indigo-400/30 shadow-lg" />
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide text-white leading-none">
                  {appName}
                </h1>
                <p className="text-xs text-amber-400 font-semibold mt-1">
                  Competitive Mobile Esports Arena
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight text-balance">
                Drop In. Book Your Slot. Compete Fair.
              </h2>
              <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed">
                Join daily BR Full Map, Clash Squad, Lone Wolf, and Survival tournaments with your
                own {appName} account, wallet ledger, and live leaderboard ranking.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-black/25 border border-white/10 rounded-2xl p-3.5 space-y-1.5">
              <Swords className="w-5 h-5 text-amber-400" />
              <div className="text-sm font-bold text-white">12 Modes</div>
              <p className="text-xs text-slate-300">Solo, Duo, Squad &amp; Free lobbies.</p>
            </div>
            <div className="bg-black/25 border border-white/10 rounded-2xl p-3.5 space-y-1.5">
              <Wallet className="w-5 h-5 text-emerald-400" />
              <div className="text-sm font-bold text-white">Coin Wallet</div>
              <p className="text-xs text-slate-300">Deposit, win &amp; withdraw via UPI.</p>
            </div>
            <div className="bg-black/25 border border-white/10 rounded-2xl p-3.5 space-y-1.5">
              <Trophy className="w-5 h-5 text-sky-400" />
              <div className="text-sm font-bold text-white">Rankings</div>
              <p className="text-xs text-slate-300">Weekly &amp; monthly top winners.</p>
            </div>
          </div>
        </div>

        {/* Auth Card */}
        <div className="lg:col-span-6 bg-[#131C2E] border border-slate-800 rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-5">
          {isAdminPortal && (
            <div className="bg-amber-500/15 border border-amber-400/40 rounded-2xl p-3.5 text-xs text-amber-200 space-y-1">
              <div className="font-bold text-amber-300">Admin Portal Login</div>
              <p>
                Admin access ke liye niche <strong>Continue with Google</strong> par click karke
                apne authorized Admin Google email se login karein.
              </p>
            </div>
          )}

          {mode === 'confirmReset' ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Login
              </button>

              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400 flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-display text-2xl font-bold text-white">Set New Password</h3>
                  <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                    {verifiedResetEmail
                      ? `Account: ${verifiedResetEmail}`
                      : 'Create a strong new password for your account.'}
                  </p>
                </div>
              </div>

              {verifyingResetCode ? (
                <div className="bg-[#0D1523] border border-slate-800 rounded-xl p-4 text-xs text-slate-300">
                  Reset link verify ho raha hai...
                </div>
              ) : resetLinkError ? (
                <div className="space-y-3">
                  <div
                    role="alert"
                    className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-rose-200 leading-relaxed"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{resetLinkError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="w-full min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    Request New Reset Link
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="confirm-reset-password"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="confirm-reset-password"
                        type={showNewResetPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={newResetPassword}
                        onChange={(e) => setNewResetPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full min-h-[46px] pl-10 pr-11 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewResetPassword((prev) => !prev)}
                        aria-label={showNewResetPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showNewResetPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="confirm-reset-password-repeat"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="confirm-reset-password-repeat"
                        type={showNewResetPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                      />
                    </div>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 flex items-start gap-2.5 text-xs text-rose-200 leading-relaxed"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm sm:text-base transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {loading ? 'Updating Password...' : 'Save New Password'}
                  </button>
                </form>
              )}
            </div>
          ) : mode === 'reset' ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Login
              </button>

              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400 flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-display text-2xl font-bold text-white">Forgot Password</h3>
                  <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                    Apna registered Gmail daalein — aapko naya password banane ke liye ek reset
                    link bheja jayega.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="reset-email"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Registered Gmail Address
                    </label>
                    {resetSent && (
                      <button
                        type="button"
                        onClick={() => {
                          setResetSent(false);
                          setResetCooldown(0);
                          setErrorMsg('');
                        }}
                        className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                      >
                        Change Email
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reset-email"
                      type="email"
                      required
                      maxLength={120}
                      autoComplete="email"
                      value={resetEmail}
                      onChange={(e) => {
                        setResetEmail(e.target.value);
                        setResetSent(false);
                        setErrorMsg('');
                      }}
                      placeholder="yourname@gmail.com"
                      className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 flex items-start gap-2.5 text-xs text-rose-200 leading-relaxed"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {resetSent && (
                  <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl p-3.5 space-y-2 text-xs text-emerald-200 leading-relaxed">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                      <span>
                        Agar <strong>{resetEmail.trim().toLowerCase()}</strong> par Email/Password
                        account hai, toh password reset link bhej diya gaya hai.
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-100/90 pl-6">
                      Email na dikhe toh Gmail ke <strong>Spam / Junk / Promotions</strong> ya{' '}
                      <strong>All Mail</strong> folder mein check karein
                      {resetSenderEmail ? (
                        <>
                          {' '}
                          (sender: <strong className="break-all">{resetSenderEmail}</strong>)
                        </>
                      ) : null}
                      .
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || (resetSent && resetCooldown > 0)}
                  className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm sm:text-base transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
                >
                  {resetSent && !loading && <RefreshCw className="w-4 h-4" />}
                  <span>
                    {loading
                      ? 'Sending Reset Link...'
                      : resetSent
                      ? resetCooldown > 0
                        ? `Resend Reset Link (${resetCooldown}s)`
                        : 'Resend Reset Link'
                      : 'Send Password Reset Link'}
                  </span>
                </button>
              </form>

              <div className="bg-[#0D1523] border border-slate-800 rounded-xl p-3 text-[11px] text-slate-400 leading-relaxed">
                Agar account <strong>Continue with Google</strong> se banaya tha toh reset email
                nahi aayega — seedha niche <strong>Continue with Google</strong> se login karein.
                Login ke baad password banana ho toh <strong>Menu → My Profile</strong> mein jakar
                set kar sakte hain.
              </div>
            </div>
          ) : (
            <>
              {/* Login / Sign Up Switch */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B111E] border border-slate-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`min-h-[44px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                      mode === 'login'
                        ? 'bg-[#0B345B] text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className={`min-h-[44px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                      mode === 'signup'
                        ? 'bg-[#0B345B] text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Sign Up
                  </button>
                </div>

                <div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    {mode === 'signup' ? `Create ${appName} Account` : 'Welcome Back'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1">
                    {mode === 'signup'
                      ? 'Enter your name, username, mobile number, email, and password to sign up.'
                      : 'Enter your registered email address and password.'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                {mode === 'signup' && (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="auth-fullname"
                        className="block text-xs font-semibold text-slate-300"
                      >
                        Name
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-fullname"
                          type="text"
                          required
                          minLength={2}
                          maxLength={40}
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Rahul Kumar"
                          className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="auth-username"
                          className="block text-xs font-semibold text-slate-300"
                        >
                          Username
                        </label>
                        <div className="relative">
                          <AtSign className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="auth-username"
                            type="text"
                            required
                            minLength={3}
                            maxLength={24}
                            autoComplete="username"
                            value={username}
                            onChange={(e) =>
                              setUsername(
                                e.target.value
                                  .toLowerCase()
                                  .replace(/\s+/g, '_')
                                  .replace(/[^a-z0-9_]/g, '')
                                  .slice(0, 24)
                              )
                            }
                            placeholder="e.g. rahul_pro"
                            className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="auth-mobile"
                          className="block text-xs font-semibold text-slate-300"
                        >
                          Mobile Number
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="auth-mobile"
                            type="tel"
                            inputMode="numeric"
                            required
                            minLength={10}
                            maxLength={15}
                            autoComplete="tel"
                            value={mobileNumber}
                            onChange={(e) =>
                              setMobileNumber(e.target.value.replace(/\D/g, '').slice(0, 15))
                            }
                            placeholder="10-digit mobile"
                            className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white tabular-nums"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-slate-300"
                  >
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      maxLength={120}
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="yourname@gmail.com"
                      className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-xs font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'signup' ? 'Create password (min 6 chars)' : 'Enter password'
                      }
                      className="w-full min-h-[46px] pl-10 pr-11 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {loginBannerMsg && mode === 'login' && (
                  <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl p-3 flex items-start gap-2.5 text-xs text-emerald-200 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                    <span>{loginBannerMsg}</span>
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 flex items-start gap-2.5 text-xs text-rose-200 leading-relaxed"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div>{errorMsg}</div>
                      {isInvalidLoginError && (
                        <button
                          type="button"
                          onClick={() => switchMode('reset')}
                          className="text-amber-300 hover:text-amber-200 font-bold underline underline-offset-2 cursor-pointer"
                        >
                          Forgot Password? Reset Link Bhejein
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm sm:text-base transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading
                    ? 'Please wait...'
                    : mode === 'signup'
                    ? 'Create Account'
                    : `Login to ${appName}`}
                </button>
              </form>
            </>
          )}

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-800" />
            <span className="shrink mx-3 text-xs text-slate-500">or</span>
            <div className="flex-grow border-t border-slate-800" />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleClick}
              className="w-full min-h-[48px] px-5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            {onContinueAsGuest && (
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="w-full min-h-[44px] px-4 rounded-xl border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Browse Tournaments First</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <PWAInstallButton
              appName={appName}
              apkDownloadUrl={apkDownloadUrl}
              variant="full"
            />
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Mobile players only · Fair-play verified lobbies.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
