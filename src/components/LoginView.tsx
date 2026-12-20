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
  Phone,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import { BattleXMark } from './CoinBadge';
import { PWAInstallButton } from './AppDownloadUI';

interface LoginViewProps {
  onLogin: (params: { email: string; password: string }) => Promise<void>;
  onSendGmailOtp: (email: string) => Promise<{
    expiresInSeconds: number;
    resendAfterSeconds: number;
  }>;
  onVerifyGmailOtp: (params: {
    email: string;
    otp: string;
  }) => Promise<{ email: string; verificationToken: string }>;
  onSendPhoneOtp: (phoneNumber: string) => Promise<{
    e164Phone: string;
    resendAfterSeconds: number;
  }>;
  onVerifyPhoneOtp: (params: {
    otp: string;
    username?: string;
    phoneNumber?: string;
  }) => Promise<void>;
  onEmailSignUp: (params: {
    username: string;
    email: string;
    password: string;
    verificationToken?: string;
    useFirebaseVerificationLink?: boolean;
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
  onSendGmailOtp,
  onVerifyGmailOtp,
  onSendPhoneOtp,
  onVerifyPhoneOtp,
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
  const [verifyMethod, setVerifyMethod] = useState<'otp' | 'link' | 'phone'>('otp');
  const [loginMethod, setLoginMethod] = useState<'email' | 'phone'>('email');

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otp, setOtp] = useState('');
  const [otpSentTo, setOtpSentTo] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpInfoMsg, setOtpInfoMsg] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [verificationToken, setVerificationToken] = useState('');

  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneOtpSentTo, setPhoneOtpSentTo] = useState('');
  const [phoneResendCooldown, setPhoneResendCooldown] = useState(0);
  const [phoneInfoMsg, setPhoneInfoMsg] = useState('');
  const [sendingPhoneOtp, setSendingPhoneOtp] = useState(false);

  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phoneNumber.replace(/\D/g, '');
  const isPhoneMode =
    (mode === 'signup' && verifyMethod === 'phone') ||
    (mode === 'login' && loginMethod === 'phone');

  const otpSentForCurrentEmail = Boolean(otpSentTo && otpSentTo === cleanEmail);
  const otpVerifiedForCurrentEmail = Boolean(
    verifiedEmail && verificationToken && verifiedEmail === cleanEmail
  );
  const phoneOtpSentForCurrent = Boolean(phoneOtpSentTo && phoneOtpSentTo === cleanPhone);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (phoneResendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setPhoneResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phoneResendCooldown]);

  const switchMode = (nextMode: 'login' | 'signup' | 'reset') => {
    setMode(nextMode);
    setErrorMsg('');
    setOtpInfoMsg('');
    setPhoneInfoMsg('');
    if (nextMode !== 'signup') {
      setOtp('');
      setOtpSentTo('');
      setVerifiedEmail('');
      setVerificationToken('');
    }
    setPhoneOtp('');
    setPhoneOtpSentTo('');
    if (nextMode === 'reset') {
      setResetSent(false);
      if (email.includes('@')) {
        setResetEmail(email.trim());
      }
    }
  };

  const switchVerifyMethod = (next: 'otp' | 'link' | 'phone') => {
    setVerifyMethod(next);
    setOtp('');
    setOtpSentTo('');
    setVerifiedEmail('');
    setVerificationToken('');
    setPhoneOtp('');
    setPhoneOtpSentTo('');
    setErrorMsg('');
    setOtpInfoMsg('');
    setPhoneInfoMsg('');
  };

  const switchLoginMethod = (next: 'email' | 'phone') => {
    setLoginMethod(next);
    setPhoneOtp('');
    setPhoneOtpSentTo('');
    setErrorMsg('');
    setPhoneInfoMsg('');
  };

  const handleSendOtp = async () => {
    if (sendingOtp || verifyingOtp || loading) return;
    if (otpSentForCurrentEmail && resendCooldown > 0) return;
    setErrorMsg('');
    setOtpInfoMsg('');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.endsWith('@battlex.app')) {
      setErrorMsg('Please enter a valid Gmail address first.');
      return;
    }

    setSendingOtp(true);
    try {
      const result = await onSendGmailOtp(cleanEmail);
      setEmail(cleanEmail);
      setOtp('');
      setOtpSentTo(cleanEmail);
      setVerifiedEmail('');
      setVerificationToken('');
      setResendCooldown(result.resendAfterSeconds);
      setOtpInfoMsg(
        `6-digit OTP ${cleanEmail} par bhej diya gaya hai. Apna Inbox aur Spam folder check karein.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'OTP send nahi ho paya. Please Gmail aur network check karke dobara try karein.'
      );
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtpInline = async () => {
    if (verifyingOtp || sendingOtp || loading || otpVerifiedForCurrentEmail) return;
    setErrorMsg('');

    if (!otpSentForCurrentEmail) {
      setErrorMsg('Pehle Gmail dal kar Send OTP click karein.');
      return;
    }
    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setErrorMsg('Please enter the 6-digit OTP sent to your Gmail.');
      return;
    }

    setVerifyingOtp(true);
    try {
      const verified = await onVerifyGmailOtp({
        email: cleanEmail,
        otp: cleanOtp,
      });
      setVerifiedEmail(verified.email);
      setVerificationToken(verified.verificationToken);
      setOtpInfoMsg('Gmail verified! Ab apna password set karke Create Account click karein.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Invalid or expired OTP. Please check and try again.'
      );
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleSendPhoneOtp = async () => {
    if (sendingPhoneOtp || loading) return;
    if (phoneOtpSentForCurrent && phoneResendCooldown > 0) return;
    setErrorMsg('');
    setPhoneInfoMsg('');

    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }

    setSendingPhoneOtp(true);
    try {
      const result = await onSendPhoneOtp(phoneNumber);
      setPhoneOtp('');
      setPhoneOtpSentTo(cleanPhone);
      setPhoneResendCooldown(result.resendAfterSeconds);
      setPhoneInfoMsg(`6-digit SMS OTP ${result.e164Phone} par bhej diya gaya hai.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'SMS OTP send nahi ho paya. Please mobile number aur Firebase Phone Auth settings check karein.'
      );
    } finally {
      setSendingPhoneOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      if (mode === 'reset') {
        await onResetPassword(resetEmail);
        setResetSent(true);
      } else if (isPhoneMode) {
        if (!phoneOtpSentForCurrent) {
          setLoading(false);
          await handleSendPhoneOtp();
          return;
        }
        if (mode === 'signup' && username.trim().length < 2) {
          throw new Error('Please enter your name (at least 2 characters).');
        }
        const cleanCode = phoneOtp.replace(/\D/g, '');
        if (cleanCode.length !== 6) {
          throw new Error('Please enter the 6-digit SMS OTP.');
        }
        await onVerifyPhoneOtp({
          otp: cleanCode,
          username: mode === 'signup' ? username.trim() : undefined,
          phoneNumber,
        });
      } else if (mode === 'signup') {
        if (verifyMethod === 'link') {
          await onEmailSignUp({
            username,
            email,
            password,
            useFirebaseVerificationLink: true,
          });
        } else if (!otpSentForCurrentEmail) {
          setLoading(false);
          await handleSendOtp();
          return;
        } else {
          const cleanName = username.trim();
          if (cleanName.length < 2) {
            throw new Error('Please enter your name (at least 2 characters).');
          }
          if (password.length < 6) {
            throw new Error('Password must be at least 6 characters.');
          }
          if (otpVerifiedForCurrentEmail) {
            await onEmailSignUp({
              username: cleanName,
              email: verifiedEmail,
              password,
              verificationToken,
            });
          } else {
            const cleanOtp = otp.replace(/\D/g, '');
            if (cleanOtp.length !== 6) {
              throw new Error('Please enter the 6-digit OTP sent to your Gmail.');
            }
            const verified = await onVerifyGmailOtp({
              email: cleanEmail,
              otp: cleanOtp,
            });
            setVerifiedEmail(verified.email);
            setVerificationToken(verified.verificationToken);
            await onEmailSignUp({
              username: cleanName,
              email: verified.email,
              password,
              verificationToken: verified.verificationToken,
            });
          }
        }
      } else {
        await onLogin({ email, password });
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
      {/* Invisible reCAPTCHA mount target for Firebase Phone SMS OTP */}
      <div id="battlex-recaptcha-container" className="sr-only" />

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

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="reset-email" className="block text-xs font-semibold text-slate-300">
                    Registered Gmail Address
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
                    {isPhoneMode
                      ? 'Mobile number dal kar SMS OTP verify karein.'
                      : mode === 'signup'
                      ? verifyMethod === 'otp'
                        ? 'Gmail dal kar Send OTP dabayein — 6-digit OTP verify karke account banayein.'
                        : 'Direct signup karein — Gmail par Firebase verification link aayega.'
                      : 'Enter your registered Gmail address and password.'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'signup' ? (
                  <div className="grid grid-cols-3 gap-1 p-1 bg-[#0B111E] border border-slate-800 rounded-xl">
                    <button
                      type="button"
                      onClick={() => switchVerifyMethod('otp')}
                      className={`min-h-[38px] px-1 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        verifyMethod === 'otp'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Gmail OTP</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => switchVerifyMethod('link')}
                      className={`min-h-[38px] px-1 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        verifyMethod === 'link'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Email Link</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => switchVerifyMethod('phone')}
                      className={`min-h-[38px] px-1 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        verifyMethod === 'phone'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Phone OTP</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B111E] border border-slate-800 rounded-xl">
                    <button
                      type="button"
                      onClick={() => switchLoginMethod('email')}
                      className={`min-h-[38px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        loginMethod === 'email'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Gmail Login
                    </button>
                    <button
                      type="button"
                      onClick={() => switchLoginMethod('phone')}
                      className={`min-h-[38px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        loginMethod === 'phone'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Phone OTP
                    </button>
                  </div>
                )}

                {mode === 'signup' && (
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
                )}

                {isPhoneMode ? (
                  <>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="auth-phone-otp-number"
                        className="block text-xs font-semibold text-slate-300"
                      >
                        Mobile Number (India +91)
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-1 min-w-0">
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="auth-phone-otp-number"
                            type="tel"
                            inputMode="tel"
                            required
                            maxLength={16}
                            value={phoneNumber}
                            onChange={(e) => {
                              setPhoneNumber(e.target.value);
                              const nextDigits = e.target.value.replace(/\D/g, '');
                              if (phoneOtpSentTo && nextDigits !== phoneOtpSentTo) {
                                setPhoneOtpSentTo('');
                                setPhoneOtp('');
                                setPhoneInfoMsg('');
                              }
                            }}
                            placeholder="10-digit mobile number"
                            className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm font-mono text-white placeholder:font-sans"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleSendPhoneOtp}
                          disabled={
                            sendingPhoneOtp ||
                            loading ||
                            (phoneOtpSentForCurrent && phoneResendCooldown > 0)
                          }
                          className="shrink-0 min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          {sendingPhoneOtp ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Sending...</span>
                            </>
                          ) : phoneOtpSentForCurrent && phoneResendCooldown > 0 ? (
                            <span>{phoneResendCooldown}s</span>
                          ) : phoneOtpSentForCurrent ? (
                            <span>Resend OTP</span>
                          ) : (
                            <span>Send OTP</span>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="auth-phone-otp-code"
                          className="block text-xs font-semibold text-slate-300"
                        >
                          SMS OTP (6 Digits)
                        </label>
                        {phoneOtpSentForCurrent && (
                          <span className="text-[11px] font-semibold text-emerald-400">
                            OTP Sent
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-phone-otp-code"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          required={phoneOtpSentForCurrent}
                          value={phoneOtp}
                          onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder={phoneOtpSentForCurrent ? 'Enter 6-digit SMS OTP' : 'OTP'}
                          className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm font-mono font-bold tracking-[0.25em] text-white placeholder:font-sans placeholder:font-normal placeholder:tracking-normal"
                        />
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Live SMS OTP ke liye Firebase Console mein Phone Auth + Blaze plan ON
                        hona chahiye.
                      </p>
                    </div>

                    {phoneInfoMsg && (
                      <div className="bg-emerald-500/10 border border-emerald-500/35 rounded-xl p-3 flex items-start gap-2.5 text-xs text-emerald-200 leading-relaxed">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                        <span>{phoneInfoMsg}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="auth-email"
                        className="block text-xs font-semibold text-slate-300"
                      >
                        Gmail Address
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-1 min-w-0">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="auth-email"
                            type="email"
                            required
                            maxLength={120}
                            autoComplete="email"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              const nextLower = e.target.value.trim().toLowerCase();
                              if (otpSentTo && nextLower !== otpSentTo) {
                                setOtpSentTo('');
                                setOtp('');
                                setOtpInfoMsg('');
                              }
                              if (verifiedEmail && nextLower !== verifiedEmail) {
                                setVerifiedEmail('');
                                setVerificationToken('');
                              }
                            }}
                            placeholder="yourname@gmail.com"
                            className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white"
                          />
                        </div>
                        {mode === 'signup' && verifyMethod === 'otp' && (
                          <button
                            type="button"
                            onClick={handleSendOtp}
                            disabled={
                              sendingOtp ||
                              loading ||
                              (otpSentForCurrentEmail && resendCooldown > 0)
                            }
                            className="shrink-0 min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            {sendingOtp ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                <span>Sending...</span>
                              </>
                            ) : otpSentForCurrentEmail && resendCooldown > 0 ? (
                              <span>{resendCooldown}s</span>
                            ) : otpSentForCurrentEmail ? (
                              <span>Resend OTP</span>
                            ) : (
                              <span>Send OTP</span>
                            )}
                          </button>
                        )}
                      </div>
                      {mode === 'signup' && verifyMethod === 'link' && (
                        <p className="text-[11px] text-slate-400">
                          Signup ke baad is Gmail par Firebase verification link bheja jayega.
                        </p>
                      )}
                    </div>

                    {mode === 'signup' && verifyMethod === 'otp' && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="auth-otp"
                            className="block text-xs font-semibold text-slate-300"
                          >
                            Gmail OTP (6 Digits)
                          </label>
                          {otpVerifiedForCurrentEmail ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Verified
                            </span>
                          ) : (
                            otpSentForCurrentEmail && (
                              <span className="text-[11px] font-semibold text-emerald-400">
                                OTP Sent
                              </span>
                            )
                          )}
                        </div>
                        <div className="flex gap-2">
                          <div className="relative flex-1 min-w-0">
                            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              id="auth-otp"
                              type="text"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={6}
                              readOnly={otpVerifiedForCurrentEmail}
                              required={otpSentForCurrentEmail && !otpVerifiedForCurrentEmail}
                              value={otp}
                              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                              placeholder={otpSentForCurrentEmail ? 'Enter 6-digit OTP' : 'OTP'}
                              className={`w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#0D1523] border focus:outline-none text-sm font-mono font-bold tracking-[0.25em] text-white placeholder:font-sans placeholder:font-normal placeholder:tracking-normal ${
                                otpVerifiedForCurrentEmail
                                  ? 'border-emerald-500/60 text-emerald-300'
                                  : 'border-slate-700 focus:border-amber-400'
                              }`}
                            />
                          </div>
                          {otpSentForCurrentEmail && (
                            <button
                              type="button"
                              onClick={handleVerifyOtpInline}
                              disabled={
                                verifyingOtp ||
                                sendingOtp ||
                                loading ||
                                otpVerifiedForCurrentEmail ||
                                otp.replace(/\D/g, '').length !== 6
                              }
                              className={`shrink-0 min-h-[46px] px-4 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                                otpVerifiedForCurrentEmail
                                  ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                                  : 'bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-60'
                              }`}
                            >
                              {otpVerifiedForCurrentEmail ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Verified</span>
                                </>
                              ) : verifyingOtp ? (
                                <>
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                  <span>Verifying...</span>
                                </>
                              ) : (
                                <span>Verify OTP</span>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {otpInfoMsg && mode === 'signup' && verifyMethod === 'otp' && (
                      <div className="bg-emerald-500/10 border border-emerald-500/35 rounded-xl p-3 flex items-start gap-2.5 text-xs text-emerald-200 leading-relaxed">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                        <span>{otpInfoMsg}</span>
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
                  </>
                )}

                {errorMsg && (
                  <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 flex items-start gap-2.5 text-xs text-rose-200 leading-relaxed">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || sendingOtp || verifyingOtp || sendingPhoneOtp}
                  className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm sm:text-base transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading
                    ? isPhoneMode
                      ? 'Verifying OTP...'
                      : mode === 'signup' && verifyMethod === 'otp' && !otpVerifiedForCurrentEmail
                      ? 'Verifying OTP...'
                      : 'Please wait...'
                    : isPhoneMode
                    ? phoneOtpSentForCurrent
                      ? mode === 'signup'
                        ? 'Verify OTP & Create Account'
                        : 'Verify OTP & Login'
                      : 'Send SMS OTP'
                    : mode === 'signup'
                    ? verifyMethod === 'link' || otpVerifiedForCurrentEmail
                      ? 'Create Account'
                      : otpSentForCurrentEmail
                      ? 'Verify OTP & Create Account'
                      : 'Send OTP to Gmail'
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
