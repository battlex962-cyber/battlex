import { useState } from 'react';
import {
  ShieldCheck,
  Swords,
  Wallet,
  Trophy,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Phone,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  KeyRound,
} from 'lucide-react';
import { BattleXMark } from './CoinBadge';
import { PWAInstallButton } from './AppDownloadUI';

interface LoginViewProps {
  onLogin: (params: { identifier: string; password: string }) => Promise<void>;
  onPhoneSignUp: (params: {
    username: string;
    phoneNumber: string;
    password: string;
  }) => Promise<void>;
  onEmailSignUp: (params: {
    username: string;
    email: string;
    phoneNumber?: string;
    password: string;
  }) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onContinueAsGuest?: () => void;
  isAdminPortal?: boolean;
  appName?: string;
  apkDownloadUrl?: string;
}

export function LoginView({
  onLogin,
  onPhoneSignUp,
  onEmailSignUp,
  onResetPassword,
  onGoogleSignIn,
  onContinueAsGuest,
  isAdminPortal = false,
  appName = 'BattleX',
  apkDownloadUrl = '',
}: LoginViewProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>(
    isAdminPortal ? 'login' : 'signup'
  );
  const [signupMethod, setSignupMethod] = useState<'email' | 'phone'>('email');
  const [username, setUsername] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      if (mode === 'reset') {
        await onResetPassword(resetEmail);
        setResetSent(true);
      } else if (mode === 'signup') {
        if (signupMethod === 'email') {
          await onEmailSignUp({ username, email, phoneNumber, password });
        } else {
          await onPhoneSignUp({ username, phoneNumber, password });
        }
      } else {
        await onLogin({ identifier, password });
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

  const openResetMode = () => {
    setErrorMsg('');
    setResetSent(false);
    if (identifier.includes('@')) {
      setResetEmail(identifier.trim());
    }
    setMode('reset');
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

          {mode === 'reset' ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                  setResetSent(false);
                }}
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
                    Apna registered Email daalein — aapko naya password banane ke liye ek reset link
                    bheja jayega.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="reset-email" className="block text-xs font-semibold text-slate-300">
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reset-email"
                      type="email"
                      required
                      maxLength={120}
                      value={resetEmail}
                      onChange={(e) => {
                        setResetEmail(e.target.value);
                        setResetSent(false);
                      }}
                      placeholder="yourname@gmail.com"
                      className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 flex items-start gap-2.5 text-xs text-rose-200">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {resetSent && (
                  <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-200 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                    <span>
                      Agar <strong>{resetEmail.trim().toLowerCase()}</strong> par account hai, toh
                      password reset link bhej diya gaya hai. Apna Inbox aur Spam folder check
                      karke link se naya password create karein.
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm sm:text-base transition-colors cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Sending Reset Link...' : 'Send Password Reset Link'}
                </button>
              </form>

              <div className="bg-[#0D1523] border border-slate-800 rounded-xl p-3 text-[11px] text-slate-400 leading-relaxed">
                Google se account banaya tha toh niche <strong>Continue with Google</strong> se
                seedha login kar sakte hain. Login ke baad password badalna ho, toh{' '}
                <strong>Menu → My Profile</strong> mein jakar naya password set karein.
              </div>
            </div>
          ) : (
            <>
              {/* Login / Sign Up Switch */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B111E] border border-slate-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setErrorMsg('');
                    }}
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
                    onClick={() => {
                      setMode('signup');
                      setErrorMsg('');
                    }}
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
                      ? 'Create account with Email (supports Forgot Password) or Phone.'
                      : 'Enter your registered Email or Phone Number and password.'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'signup' ? (
                  <>
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B111E] border border-slate-800 rounded-xl">
                      <button
                        type="button"
                        onClick={() => {
                          setSignupMethod('email');
                          setErrorMsg('');
                        }}
                        className={`min-h-[36px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                          signupMethod === 'email'
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Email (Recommended)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSignupMethod('phone');
                          setErrorMsg('');
                        }}
                        className={`min-h-[36px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                          signupMethod === 'phone'
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Phone Number
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="auth-username"
                        className="block text-xs font-semibold text-slate-300"
                      >
                        Your Name
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-username"
                          type="text"
                          required
                          minLength={2}
                          maxLength={40}
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="e.g. Rahul Kumar"
                          className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                        />
                      </div>
                    </div>

                    {signupMethod === 'email' ? (
                      <>
                        <div className="space-y-1.5">
                          <label
                            htmlFor="auth-email"
                            className="block text-xs font-semibold text-slate-300"
                          >
                            Email Address (Used for Forgot Password recovery)
                          </label>
                          <div className="relative">
                            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              id="auth-email"
                              type="email"
                              required
                              maxLength={120}
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="yourname@gmail.com"
                              className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="auth-phone-opt"
                            className="block text-xs font-semibold text-slate-300"
                          >
                            Phone Number (Optional)
                          </label>
                          <div className="relative">
                            <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              id="auth-phone-opt"
                              type="tel"
                              inputMode="numeric"
                              value={phoneNumber}
                              onChange={(e) => setPhoneNumber(e.target.value)}
                              placeholder="10-digit mobile number"
                              className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white font-mono"
                            />
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-1.5">
                        <label
                          htmlFor="auth-phone"
                          className="block text-xs font-semibold text-slate-300"
                        >
                          Phone Number
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="auth-phone"
                            type="tel"
                            inputMode="numeric"
                            required
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            placeholder="10-digit mobile number"
                            className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white font-mono"
                          />
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Tip: Forgot Password email link ke liye <strong>Email</strong> signup use
                          karein.
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-identifier"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Email or Phone Number
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-identifier"
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="yourname@gmail.com or 10-digit phone"
                        className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                      />
                    </div>
                  </div>
                )}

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
                        onClick={openResetMode}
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

                {errorMsg && (
                  <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 flex items-start gap-2.5 text-xs text-rose-200">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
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
