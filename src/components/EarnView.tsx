import { useState } from 'react';
import { ArrowLeft, Gift, Copy, Check, Share2, Send } from 'lucide-react';

interface EarnViewProps {
  referralCode: string;
  onBack: () => void;
}

export function EarnView({ referralCode, onBack }: EarnViewProps) {
  const [copied, setCopied] = useState(false);

  const shareText = `Join BattleX Esports Arena using my referral code ${referralCode} and get 5 bonus coins on registration!`;
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-[#0B345B] -mx-4 sm:mx-0 sm:rounded-2xl px-4 py-3 flex items-center gap-3 border-b sm:border border-slate-700/60">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide">
          Refer & Earn
        </h2>
      </div>

      <div className="max-w-2xl mx-auto bg-gradient-to-b from-[#0B345B] via-[#1b2949] to-[#4f4678] rounded-3xl p-6 sm:p-8 text-center text-white border border-slate-700/60 shadow-lg space-y-6">
        <h3 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight text-balance">
          Refer your friend and Earn
        </h3>

        <div className="w-28 h-28 rounded-3xl bg-amber-400/15 border border-amber-300/30 mx-auto flex items-center justify-center">
          <Gift className="w-16 h-16 text-amber-400" strokeWidth={1.6} />
        </div>

        <p className="text-sm sm:text-base text-slate-100/90 leading-relaxed max-w-md mx-auto">
          Invite your friends on BattleX using your Referral Code and earn{' '}
          <strong className="text-amber-300">5 Coins</strong> in depositWallet when they join
          their first paid match. Your friends also get{' '}
          <strong className="text-amber-300">5 Coins</strong> as a Register Bonus!
        </p>

        {/* Copyable Code Box */}
        <div className="max-w-sm mx-auto space-y-2">
          <div className="text-xs font-medium text-slate-200/80">Your referral code</div>
          <div className="flex items-center justify-between gap-2 bg-white/15 border border-dashed border-white/50 rounded-2xl px-4 py-2.5">
            <span className="font-mono text-base sm:text-lg font-bold tracking-wider text-white">
              {referralCode}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy referral code"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-5 h-5 text-emerald-300" /> : <Copy className="w-5 h-5" />}
            </button>
          </div>
          {copied && (
            <p className="text-xs text-emerald-300 font-medium">
              Referral code copied to clipboard
            </p>
          )}
        </div>

        {/* Share Buttons */}
        <div className="pt-2 space-y-3">
          <div className="text-xs font-medium text-slate-200/80">Share your referral code via</div>
          <div className="grid grid-cols-3 gap-2.5 max-w-md mx-auto">
            <a
              href={`https://t.me/share/url?url=${encodeURIComponent(appUrl)}&text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 px-3 transition-colors"
            >
              <Send className="w-4 h-4 shrink-0" />
              <span>Telegram</span>
            </a>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(appUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 px-3 transition-colors"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>Facebook</span>
            </a>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 px-3 transition-colors"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
