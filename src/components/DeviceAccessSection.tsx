import { useState } from 'react';
import {
  Monitor,
  Smartphone,
  Copy,
  Check,
  Download,
  ChevronDown,
  Globe,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { DownloadAppModal } from './AppDownloadUI';

interface DeviceAccessBannerProps {
  appName?: string;
  onJumpToGuide: () => void;
  onCopyLink: () => void;
  copied: boolean;
}

export function DeviceAccessBanner({
  appName = 'BattleX',
  onJumpToGuide,
  onCopyLink,
  copied,
}: DeviceAccessBannerProps) {
  return (
    <section
      aria-label="How to open on PC and Mobile"
      className="bg-gradient-to-r from-[#0B345B] via-[#102544] to-[#131C2E] border border-slate-700/70 rounded-2xl px-4 py-3.5 sm:px-6 sm:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3.5"
    >
      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-white/10 text-amber-400 flex items-center justify-center shrink-0">
          <Monitor className="w-5 h-5" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-wide leading-tight text-balance">
            How to Open on PC &amp; Mobile
          </h2>
          <p className="text-xs sm:text-sm text-slate-200/90 leading-snug">
            {appName} runs seamlessly on Windows &amp; Mac browsers and as an Android / iOS PWA.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onCopyLink}
          className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Link Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 shrink-0" />
              <span>Copy Link</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onJumpToGuide}
          className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <span>View Steps</span>
          <ChevronDown className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </section>
  );
}

interface DeviceAccessCardProps {
  appName?: string;
  apkDownloadUrl?: string;
  onCopyLink: () => void;
  copied: boolean;
}

export function DeviceAccessCard({
  appName = 'BattleX',
  apkDownloadUrl = '',
  onCopyLink,
  copied,
}: DeviceAccessCardProps) {
  const { isInstallable, isInstalled, isIOS, devicePlatform, install } = usePWAInstall();
  const [showInstallModal, setShowInstallModal] = useState(false);

  const handleInstallAction = async () => {
    if (isInstallable && !apkDownloadUrl) {
      const accepted = await install();
      if (!accepted) {
        setShowInstallModal(true);
      }
      return;
    }
    setShowInstallModal(true);
  };

  const currentOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';

  return (
    <>
      <section
        id="pc-mobile-guide"
        aria-labelledby="pc-mobile-guide-title"
        className="bg-[#131C2E] border border-slate-800 rounded-2xl overflow-hidden scroll-mt-20"
      >
        {/* Header Row */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
              <span>Windows</span>
              <span aria-hidden="true">·</span>
              <span>Mac</span>
              <span aria-hidden="true">·</span>
              <span>Android PWA</span>
              <span aria-hidden="true">·</span>
              <span>iOS PWA</span>
            </div>
            <h2
              id="pc-mobile-guide-title"
              className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide text-balance"
            >
              Open {appName} on PC &amp; Mobile
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Use the same account, wallet coins, and tournament slots across desktop browsers and
              your phone home screen.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onCopyLink}
              className="min-h-[44px] px-4 rounded-xl bg-[#0D1523] hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" />
                  <span>Copy Website URL</span>
                </>
              )}
            </button>

            {(!isInstalled || apkDownloadUrl) && (
              <button
                type="button"
                onClick={handleInstallAction}
                className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{apkDownloadUrl ? 'Install / Download' : 'Install App'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Two-column Guide separated by hairline divider (no nested cards) */}
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800">
          {/* Desktop / PC */}
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#0B345B] text-sky-300 flex items-center justify-center shrink-0">
                <Monitor className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-display text-xl font-bold text-white leading-tight">
                  01. Windows &amp; Mac Browsers
                </h3>
                <p className="text-xs text-slate-400">
                  Chrome · Edge · Safari · Firefox
                </p>
              </div>
            </div>

            <ol className="space-y-3 text-xs sm:text-sm text-slate-200 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-amber-400 mt-0.5 tabular-nums shrink-0">
                  1.
                </span>
                <span>
                  Copy the website URL and paste it directly into your PC browser address bar.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-amber-400 mt-0.5 tabular-nums shrink-0">
                  2.
                </span>
                <span>
                  Keep browser cookies enabled and sign in with your registered Gmail or Google
                  account.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-amber-400 mt-0.5 tabular-nums shrink-0">
                  3.
                </span>
                <span>
                  If a page looks outdated or blank, press{' '}
                  <strong className="text-white font-semibold">Ctrl + Shift + R</strong> (Mac:{' '}
                  <strong className="text-white font-semibold">Cmd + Shift + R</strong>) to hard
                  refresh.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-amber-400 mt-0.5 tabular-nums shrink-0">
                  4.
                </span>
                <span>
                  Optional: Click the install icon in Chrome or Edge address bar to pin {appName}{' '}
                  as a desktop app.
                </span>
              </li>
            </ol>
          </div>

          {/* Mobile PWA */}
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-emerald-600/20 text-emerald-300 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-display text-xl font-bold text-white leading-tight">
                  02. Android &amp; iOS PWA
                </h3>
                <p className="text-xs text-slate-400">
                  Chrome on Android · Safari on iPhone &amp; iPad
                </p>
              </div>
            </div>

            <ol className="space-y-3 text-xs sm:text-sm text-slate-200 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-emerald-400 mt-0.5 tabular-nums shrink-0">
                  1.
                </span>
                <span>
                  <strong className="text-white font-semibold">Android (Chrome):</strong> Tap{' '}
                  <strong className="text-white font-semibold">Install App</strong> above, or open
                  the browser menu and select{' '}
                  <strong className="text-white font-semibold">Add to Home screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-emerald-400 mt-0.5 tabular-nums shrink-0">
                  2.
                </span>
                <span>
                  <strong className="text-white font-semibold">iPhone / iPad (Safari):</strong>{' '}
                  Tap the <strong className="text-white font-semibold">Share</strong> button and
                  choose <strong className="text-white font-semibold">Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-emerald-400 mt-0.5 tabular-nums shrink-0">
                  3.
                </span>
                <span>
                  Open {appName} directly from your home screen for fullscreen layout, fast loading,
                  and seamless sync.
                </span>
              </li>
            </ol>
          </div>
        </div>

        {/* Quiet URL Helper Footer */}
        <div className="px-5 py-3.5 sm:px-6 bg-[#0F1727] border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-2 min-w-0">
            <Globe className="w-4 h-4 text-slate-500 shrink-0" />
            <span className="truncate">
              {currentOrigin ? (
                <>
                  Current link:{' '}
                  <span className="font-mono text-slate-200">{currentOrigin}</span>
                </>
              ) : (
                `Open ${appName} directly using the website link in your browser address bar.`
              )}
            </span>
          </div>
          <span className="shrink-0">
            Tip: Same Gmail login syncs your wallet &amp; matches on all devices.
          </span>
        </div>
      </section>

      {showInstallModal && (
        <DownloadAppModal
          appName={appName}
          apkDownloadUrl={apkDownloadUrl}
          isInstallable={isInstallable}
          isIOS={isIOS}
          defaultDevice={devicePlatform}
          onTriggerInstall={install}
          onClose={() => setShowInstallModal(false)}
        />
      )}
    </>
  );
}
