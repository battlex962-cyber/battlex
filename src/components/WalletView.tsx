import { useState } from 'react';
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  ShieldCheck,
  Smartphone,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Trophy,
  Plus,
  Clock,
  XCircle,
  Lock,
  Copy,
  Check,
  Ticket,
} from 'lucide-react';
import {
  WITHDRAWAL_SLABS,
  type WalletTransaction,
  type WithdrawalRequest,
} from '../types';
import { CoinIcon } from './CoinBadge';

interface WalletViewProps {
  depositBalance: number;
  winBalance: number;
  transactions: WalletTransaction[];
  withdrawalRequests?: WithdrawalRequest[];
  isSignedIn: boolean;
  onBack: () => void;
  onDeposit: (amount: number, methodLabel: string) => Promise<void>;
  onWithdraw: (amount: number, upiId: string) => Promise<WithdrawalRequest | undefined>;
  onRequestSignIn: () => void;
}

const COIN_PACKS = [
  { amount: 20, tag: 'Starter' },
  { amount: 50, tag: 'Quick Play' },
  { amount: 100, tag: 'Popular' },
  { amount: 250, tag: 'Squad Pack' },
  { amount: 500, tag: 'Pro Pass' },
  { amount: 1000, tag: 'Mega Pack' },
] as const;

const PAYMENT_METHODS = [
  { id: 'upi', label: 'UPI / GPay', icon: Smartphone },
  { id: 'phonepe', label: 'PhonePe', icon: Smartphone },
  { id: 'paytm', label: 'Paytm UPI', icon: Wallet },
  { id: 'card', label: 'Card / Bank', icon: CreditCard },
] as const;

export function WalletView({
  depositBalance,
  winBalance,
  transactions,
  withdrawalRequests = [],
  isSignedIn,
  onBack,
  onDeposit,
  onWithdraw,
  onRequestSignIn,
}: WalletViewProps) {
  const [actionTab, setActionTab] = useState<'add' | 'withdraw'>('add');
  const [amountInput, setAmountInput] = useState('100');
  const [selectedWithdrawSlab, setSelectedWithdrawSlab] = useState<number>(WITHDRAWAL_SLABS[0]);
  const [selectedMethod, setSelectedMethod] = useState<string>('upi');
  const [upiInput, setUpiInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [copiedCodeKey, setCopiedCodeKey] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'credit' | 'debit'>('all');

  const totalBalance = depositBalance + winBalance;
  const parsedAmount =
    actionTab === 'add'
      ? Math.max(0, Math.floor(Number(amountInput) || 0))
      : selectedWithdrawSlab;
  const selectedMethodObj =
    PAYMENT_METHODS.find((m) => m.id === selectedMethod) ?? PAYMENT_METHODS[0];
  const minSlab = WITHDRAWAL_SLABS[0];
  const canWithdrawSelected = winBalance >= selectedWithdrawSlab;

  const filteredTransactions = transactions.filter((tx) => {
    if (historyFilter === 'all') return true;
    return tx.type === historyFilter;
  });

  const handleCopyCode = async (key: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Ignore clipboard restrictions
    }
    setCopiedCodeKey(key);
    window.setTimeout(() => setCopiedCodeKey(null), 1600);
  };

  const handleActionTabChange = (nextTab: 'add' | 'withdraw') => {
    setActionTab(nextTab);
    setErrorMsg('');
    setSuccessMsg('');
    setGeneratedCode('');
    if (nextTab === 'add') {
      setAmountInput('100');
    } else {
      const highestAffordable = [...WITHDRAWAL_SLABS]
        .reverse()
        .find((slab) => winBalance >= slab);
      setSelectedWithdrawSlab(highestAffordable ?? WITHDRAWAL_SLABS[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setGeneratedCode('');

    if (!isSignedIn) {
      onRequestSignIn();
      return;
    }

    if (actionTab === 'add') {
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        setErrorMsg('Please enter a valid coin amount greater than 0.');
        return;
      }
      if (parsedAmount > 10000) {
        setErrorMsg('Maximum 10,000 coins can be added in a single deposit.');
        return;
      }
    } else {
      if (!(WITHDRAWAL_SLABS as readonly number[]).includes(selectedWithdrawSlab)) {
        setErrorMsg('Please pick one of the locked redeem slabs (100 to 1000).');
        return;
      }
      if (selectedWithdrawSlab > winBalance) {
        setErrorMsg(
          winBalance < minSlab
            ? `Minimum ${minSlab} Win Balance coins required to unlock withdrawal.`
            : `Insufficient Win Balance for ${selectedWithdrawSlab} slab. Available: ${winBalance} coins.`
        );
        return;
      }
      if (!upiInput.trim() || !upiInput.includes('@')) {
        setErrorMsg('Enter a valid UPI ID or Email (for example: player@okaxis).');
        return;
      }
    }

    setBusy(true);
    try {
      if (actionTab === 'add') {
        await onDeposit(
          parsedAmount,
          `${selectedMethodObj.label} Deposit (+${parsedAmount} Coins)`
        );
        setSuccessMsg(`${parsedAmount} coins added to your Deposit Balance via ${selectedMethodObj.label}.`);
      } else {
        const created = await onWithdraw(selectedWithdrawSlab, upiInput.trim());
        const code = created?.withdrawalCode || '';
        setGeneratedCode(code);
        setSuccessMsg(
          `₹${selectedWithdrawSlab} (${selectedWithdrawSlab} coins) withdrawal submitted for ${upiInput.trim()}.`
        );
        setUpiInput('');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Transaction failed. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-24 sm:pb-10">
      {/* Top Bar */}
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center justify-between gap-3 border-b sm:border border-slate-700/60">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide truncate">
            Wallet &amp; Add Coins
          </h2>
        </div>
        <span className="text-xs font-semibold text-amber-300 tabular-nums whitespace-nowrap shrink-0">
          1 Coin = ₹1
        </span>
      </div>

      {/* Main 2-Column Responsive Grid: Balance Vault + Add/Withdraw Station */}
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Balance Vault Card */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#0B345B] via-[#102544] to-[#0D1523] border border-slate-700/70 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold tracking-wider text-amber-300">
                BATTLEX COIN VAULT
              </span>
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            </div>

            <div className="space-y-1">
              <div className="text-xs text-slate-300">Available Total Balance</div>
              <div className="flex items-center gap-2.5 font-display text-4xl sm:text-5xl font-extrabold text-white tabular-nums leading-none">
                <CoinIcon size={30} />
                <span>{totalBalance}</span>
              </div>
            </div>
          </div>

          {/* Deposit vs Win Breakdown separated by hairline divider */}
          <div className="pt-5 border-t border-white/10 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="text-xs text-slate-300">Deposit Balance</div>
                <div className="flex items-center gap-1.5 text-lg sm:text-xl font-bold text-white tabular-nums">
                  <CoinIcon size={16} />
                  <span>{depositBalance}</span>
                </div>
                <p className="text-[11px] text-slate-400">Used to join matches</p>
              </div>

              <div className="space-y-1 pl-4 border-l border-white/10">
                <div className="flex items-center gap-1 text-xs text-emerald-300">
                  <Trophy className="w-3.5 h-3.5 shrink-0" />
                  <span>Win Balance</span>
                </div>
                <div className="flex items-center gap-1.5 text-lg sm:text-xl font-bold text-emerald-400 tabular-nums">
                  <CoinIcon size={16} />
                  <span>{winBalance}</span>
                </div>
                <p className="text-[11px] text-slate-400">Withdrawable via UPI</p>
              </div>
            </div>

            {!isSignedIn && (
              <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200">
                <span>Login required to save or add coins.</span>
                <button
                  type="button"
                  onClick={onRequestSignIn}
                  className="px-4 min-h-[40px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold whitespace-nowrap cursor-pointer"
                >
                  Login / Sign Up
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Interactive Add Balance & Withdraw Station */}
        <div className="lg:col-span-7 bg-[#131C2E] border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          {/* Segmented Mode Selector */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B111E] border border-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => handleActionTabChange('add')}
              className={`min-h-[44px] rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                actionTab === 'add'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Plus className="w-4 h-4" />
              Add Balance
            </button>
            <button
              type="button"
              onClick={() => handleActionTabChange('withdraw')}
              className={`min-h-[44px] rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                actionTab === 'withdraw'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              Withdraw Coins
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              {actionTab === 'add' ? (
                <>
                  {/* Quick Coin Packs Grid */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-300">Select Coin Pack</span>
                      <span className="text-slate-400">Instant credit to Deposit Wallet</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      {COIN_PACKS.map((pack) => {
                        const isSelected = String(pack.amount) === amountInput;
                        return (
                          <button
                            key={pack.amount}
                            type="button"
                            onClick={() => {
                              setAmountInput(String(pack.amount));
                              setErrorMsg('');
                              setSuccessMsg('');
                            }}
                            className={`min-h-[64px] px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                              isSelected
                                ? 'bg-amber-500/15 border-amber-400 text-white'
                                : 'bg-[#0D1523] border-slate-800 hover:border-slate-600 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="inline-flex items-center gap-1 font-display text-lg font-bold tabular-nums">
                                <CoinIcon size={14} />+{pack.amount}
                              </span>
                            </div>
                            <span
                              className={`text-[11px] font-medium truncate ${
                                isSelected ? 'text-amber-300' : 'text-slate-400'
                              }`}
                            >
                              {pack.tag} · ₹{pack.amount}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Amount Input */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="wallet-amt"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Or Enter Custom Coins (1 – 10,000)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                        <CoinIcon size={18} />
                      </span>
                      <input
                        id="wallet-amt"
                        type="number"
                        min={1}
                        max={10000}
                        required
                        value={amountInput}
                        onChange={(e) => {
                          setAmountInput(e.target.value);
                          setErrorMsg('');
                          setSuccessMsg('');
                        }}
                        className="w-full min-h-[48px] pl-10 pr-20 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-base font-bold font-mono text-white tabular-nums"
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 tabular-nums">
                        ₹{parsedAmount}
                      </span>
                    </div>
                  </div>

                  {/* Payment Method Selector */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-300">Payment Method</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {PAYMENT_METHODS.map((method) => {
                        const Icon = method.icon;
                        const active = selectedMethod === method.id;
                        return (
                          <button
                            key={method.id}
                            type="button"
                            onClick={() => setSelectedMethod(method.id)}
                            className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-[#0B345B] border-sky-400 text-white'
                                : 'bg-[#0D1523] border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{method.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Withdraw Info Banner */}
                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 text-xs text-emerald-200 leading-relaxed flex items-start gap-2">
                    <Lock className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                    <span>
                      Withdrawal amounts <strong className="text-white">100 se 1000 coins</strong> ke
                      fixed redeem slabs par locked hain. Slab select karke request bhejte hi aapko
                      ek unique <strong className="text-amber-300">Withdrawal Code</strong> milega.
                    </span>
                  </div>

                  {/* Locked Withdrawal / Redeem Slabs Grid */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-300 inline-flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                        Select Locked Redeem Amount
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        Win Bal: <strong className="text-emerald-400">{winBalance}</strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      {WITHDRAWAL_SLABS.map((slab) => {
                        const isSelected = selectedWithdrawSlab === slab;
                        const unlocked = winBalance >= slab;
                        return (
                          <button
                            key={slab}
                            type="button"
                            onClick={() => {
                              setSelectedWithdrawSlab(slab);
                              setErrorMsg('');
                              setSuccessMsg('');
                            }}
                            className={`min-h-[60px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                              isSelected
                                ? unlocked
                                  ? 'bg-rose-500/20 border-rose-400 text-white shadow-sm'
                                  : 'bg-slate-800/80 border-amber-400/70 text-slate-200'
                                : unlocked
                                ? 'bg-[#0D1523] border-slate-700 hover:border-slate-500 text-slate-100'
                                : 'bg-[#0A101B] border-slate-800/80 text-slate-500 opacity-75 hover:opacity-95'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="inline-flex items-center gap-1 font-display text-lg font-bold tabular-nums">
                                <CoinIcon size={14} />
                                {slab}
                              </span>
                              {!unlocked && <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                            </div>
                            <span
                              className={`text-[11px] font-medium truncate ${
                                isSelected
                                  ? unlocked
                                    ? 'text-rose-200'
                                    : 'text-amber-300'
                                  : unlocked
                                  ? 'text-emerald-400'
                                  : 'text-slate-500'
                              }`}
                            >
                              {unlocked ? `Redeem ₹${slab}` : `Need ${slab} Win`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="wallet-upi"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Your UPI ID or Redeem Email (Available Win Balance: {winBalance} coins)
                    </label>
                    <input
                      id="wallet-upi"
                      type="text"
                      required
                      value={upiInput}
                      onChange={(e) => {
                        setUpiInput(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="player@okaxis or email@gmail.com"
                      className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#0D1523] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white font-mono"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-800/80">
              {/* Live Balance Preview Row */}
              <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
                <span>
                  {actionTab === 'add' ? 'Balance After Deposit' : 'Win Balance After Withdrawal'}
                </span>
                <span className="font-bold text-white inline-flex items-center gap-1">
                  <CoinIcon size={13} />
                  {actionTab === 'add'
                    ? totalBalance + parsedAmount
                    : Math.max(0, winBalance - parsedAmount)}
                </span>
              </div>

              {errorMsg && (
                <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 flex items-start gap-2 text-xs text-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl p-3.5 space-y-2 text-xs text-emerald-200">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                    <span>{successMsg}</span>
                  </div>
                  {generatedCode && (
                    <div className="bg-[#0B111E] border border-emerald-400/40 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase tracking-wider text-slate-400">
                          Your Withdrawal Code
                        </div>
                        <div className="font-mono text-sm font-bold text-amber-300 tracking-wide truncate">
                          {generatedCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyCode('latest', generatedCode)}
                        className="px-2.5 min-h-[32px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedCodeKey === 'latest' ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || (actionTab === 'withdraw' && !canWithdrawSelected)}
                className={`w-full min-h-[48px] rounded-xl font-bold text-sm sm:text-base text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  actionTab === 'add'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {busy
                  ? 'Processing...'
                  : !isSignedIn
                  ? 'Login to Continue'
                  : actionTab === 'add'
                  ? `Add ${parsedAmount} Coins Now`
                  : canWithdrawSelected
                  ? `Withdraw ₹${selectedWithdrawSlab} (${selectedWithdrawSlab} Coins)`
                  : `Need ${selectedWithdrawSlab} Win Coins`}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Withdrawal Requests Status */}
      {withdrawalRequests.length > 0 && (
        <div className="max-w-5xl mx-auto space-y-3">
          <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
            Your Withdrawal Requests
          </h3>
          <div className="bg-[#131C2E] border border-slate-800 rounded-2xl divide-y divide-slate-800/80 overflow-hidden">
            {withdrawalRequests.map((req) => (
              <div
                key={req.requestId}
                className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      req.status === 'paid'
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : req.status === 'rejected'
                        ? 'bg-rose-500/15 text-rose-400'
                        : 'bg-amber-500/15 text-amber-400'
                    }`}
                  >
                    {req.status === 'paid' ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : req.status === 'rejected' ? (
                      <XCircle className="w-5 h-5" />
                    ) : (
                      <Clock className="w-5 h-5" />
                    )}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-semibold text-white truncate">
                      UPI / Email: <span className="font-mono text-sky-300">{req.upiId}</span>
                    </div>
                    {req.withdrawalCode && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 font-mono font-bold text-amber-300">
                          <Ticket className="w-3 h-3 shrink-0" />
                          {req.withdrawalCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(req.requestId, req.withdrawalCode!)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
                        >
                          {copiedCodeKey === req.requestId ? (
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
                    <div className="text-xs text-slate-400 truncate">
                      {req.timestampLabel}
                      {req.adminNote ? ` · Ref/Code: ${req.adminNote}` : ''}
                    </div>
                  </div>
                </div>

                <div className="text-right tabular-nums shrink-0">
                  <div className="text-sm sm:text-base font-bold text-white inline-flex items-center gap-1">
                    <CoinIcon size={14} />
                    <span>{req.amount}</span>
                    <span className="text-xs text-slate-400 font-normal">(₹{req.amount})</span>
                  </div>
                  <div
                    className={`text-xs font-bold uppercase tracking-wide ${
                      req.status === 'paid'
                        ? 'text-emerald-400'
                        : req.status === 'rejected'
                        ? 'text-rose-400'
                        : 'text-amber-400'
                    }`}
                  >
                    {req.status === 'paid'
                      ? 'Paid to UPI'
                      : req.status === 'rejected'
                      ? 'Declined (Refunded)'
                      : 'Pending Admin Payout'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Wallet History Ledger */}
      <div className="max-w-5xl mx-auto space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
            Transaction History
          </h3>
          <div className="flex items-center gap-1 p-1 bg-[#131C2E] border border-slate-800 rounded-xl">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'credit', label: 'Added' },
                { id: 'debit', label: 'Spent' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHistoryFilter(tab.id)}
                className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  historyFilter === tab.id
                    ? 'bg-[#0B345B] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="bg-[#131C2E] border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
            No transactions found here yet. Add coins or join a tournament to track your ledger.
          </div>
        ) : (
          <div className="bg-[#131C2E] border border-slate-800 rounded-2xl divide-y divide-slate-800/80 overflow-hidden">
            {filteredTransactions.map((tx) => {
              const isCredit = tx.type === 'credit';
              return (
                <div
                  key={tx.id}
                  className="p-4 sm:px-5 flex items-center justify-between gap-4 hover:bg-slate-800/30 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isCredit
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="w-5 h-5" />
                      ) : (
                        <ArrowUpRight className="w-5 h-5" />
                      )}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-semibold text-white truncate">
                        {tx.description}
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        <span>{tx.txNumber}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{tx.timestampLabel}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{tx.walletSource === 'depositWallet' ? 'Deposit Wallet' : 'Win Wallet'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right tabular-nums shrink-0">
                    <div
                      className={`text-sm sm:text-base font-bold ${
                        isCredit ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {tx.amount}
                    </div>
                    <div className="text-[11px] text-slate-400">Bal: {tx.newBalance}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
