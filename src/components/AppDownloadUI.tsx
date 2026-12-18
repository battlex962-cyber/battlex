import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  Monitor,
  Tablet,
  Share,
  X,
  CheckCircle2,
  ExternalLink,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall, type DevicePlatform } from '../hooks/usePWAInstall';
import { BattleXMark } from './CoinBadge';

interface DownloadAppModalProps {
  appName: string;
  apkDownloadUrl?: string;
  isInstallable: boolean;
  isIOS: boolean;
  defaultDevice: DevicePlatform;
  onTriggerInstall: () => Promise<boolean>;
  onClose: () => void;
}

export function DownloadAppModal({
  appName,
  apkDownloadUrl,
  isInstallable,
  isIOS,
  defaultDevice,
  onTriggerInstall,
  onClose,
}: DownloadAppModalProps) {
  const [selectedTab, setSelectedTab] = useState<DevicePlatform>(defaultDevice);
  const [installing, setInstalling] = useState(false);
  const [installedNow, setInstalledNow] = useState(false);

  const handleInstallClick = async () => {
    setInstalling(true);
    try {
      const accepted = await onTriggerInstall();
      if (accepted) {
        setInstalledNow(true);
      }
    } finally {
      setInstalling(false);
    }
  };

  const tabs: Array<{ id: DevicePlatform; label: string; icon: React.ReactNode }> = [
    { id: 'android', label: 'Android', icon: <Smartphone className="w-3.5 h-3.5" /> },
    { id: 'desktop', label: 'Desktop / PC', icon: <Monitor className="w-3.5 h-3.5" /> },
    { id: 'tablet', label: 'Tablet', icon: <Tablet className="w-3.5 h-3.5" /> },
    { id: 'ios', label: 'iPhone / iPad', icon: <Share className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-[#131C2E] border border-slate-700 rounded-2xl overflow-hidden shadow-2xl my-auto">
        {/* Header */}
        <div className="bg-[#0B345B] px-5 py-4 flex items-center justify-between gap-3 border-b border-slate-700/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <BattleXMark className="w-10 h-10 rounded-xl border border-amber-400/40 shadow-md" />
            <div className="min-w-0">
              <h3 className="font-display text-xl font-bold text-white truncate">
                Install {appName} App
              </h3>
              <p className="text-xs text-slate-200 truncate">
                Mobile, Tablet &amp; Desktop App Experience
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* APK / Home Screen Logo Preview */}
          <div className="bg-[#0B111E] border border-slate-800 rounded-xl p-3.5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-200">
                APK &amp; Phone Launcher Preview
              </span>
              <span className="text-[11px] font-medium text-amber-400">
                Adaptive Safe-Zone
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="flex flex-col items-center gap-1.5 bg-[#121A2C] border border-slate-800/80 rounded-xl py-3 px-2">
                <BattleXMark className="w-14 h-14 rounded-2xl border border-amber-400/35 shadow-lg" />
                <span className="text-[11px] font-semibold text-white truncate max-w-full">
                  {appName}
                </span>
                <span className="text-[10px] text-slate-400">Rounded Icon</span>
              </div>

              <div className="flex flex-col items-center gap-1.5 bg-[#121A2C] border border-slate-800/80 rounded-xl py-3 px-2">
                <img
                  src="/pwa-maskable-512x512.png"
                  alt={`${appName} adaptive circle icon`}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-full border border-amber-400/35 shadow-lg object-cover bg-[#02081E]"
                />
                <span className="text-[11px] font-semibold text-white truncate max-w-full">
                  {appName}
                </span>
                <span className="text-[10px] text-slate-400">Circle APK</span>
              </div>

              <div className="flex flex-col items-center justify-center gap-1.5 bg-[#0B345B] border border-slate-700/70 rounded-xl py-3 px-2">
                <BattleXMark className="w-10 h-10 rounded-xl border border-indigo-400/30 shadow-md" />
                <span className="font-display text-xs font-bold tracking-wide text-white truncate max-w-full">
                  {appName}
                </span>
                <span className="text-[10px] text-slate-300">Splash Screen</span>
              </div>
            </div>
          </div>

          {installedNow ? (
            <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl p-4 flex items-center gap-3 text-sm text-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{appName} app installed! You can now launch it from your home screen or desktop.</span>
            </div>
          ) : (
            <>
              {/* Direct One-Tap Install CTA if browser prompt is ready */}
              {isInstallable && (
                <button
                  type="button"
                  disabled={installing}
                  onClick={handleInstallClick}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-4 h-4" />
                  <span>{installing ? 'Installing App...' : `Install ${appName} App Now (1-Tap)`}</span>
                </button>
              )}

              {/* Direct APK Download CTA if Admin provided an .apk file URL */}
              {apkDownloadUrl ? (
                <a
                  href={apkDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="w-full min-h-[48px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Download Android APK (.apk)</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <div className="bg-amber-500/10 border border-amber-400/30 rounded-xl p-3.5 text-xs text-amber-100 space-y-2">
                  <p className="font-bold text-amber-300">
                    {isInstallable
                      ? '1-Tap App Install Ready (No .apk file needed)'
                      : 'Direct .apk file abhi attached nahi hai'}
                  </p>
                  <p className="text-slate-300 leading-relaxed">
                    {isInstallable
                      ? 'Upar green "Install App Now" button dabakar bina kisi .apk ke seedhe phone/PC mein app install karein.'
                      : 'Preview frame ke andar browser auto-install block karta hai. Is site ko seedhe Chrome/Edge mein khol kar "Install App" karein, ya Admin Panel mein apna .apk link add karein.'}
                  </p>
                  {!isInstallable && typeof window !== 'undefined' && window.self !== window.top && (
                    <a
                      href={window.location.origin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
                    >
                      <span>Open in Browser Tab to Install</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </>
          )}

          {/* Device Tabs */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-300">
              Install Guide by Device
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#0B111E] border border-slate-800 rounded-xl">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedTab(tab.id)}
                  className={`min-h-[38px] px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    selectedTab === tab.id
                      ? 'bg-[#0B345B] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="bg-[#0D1523] border border-slate-800 rounded-xl p-4 text-xs sm:text-sm text-slate-200 space-y-2 leading-relaxed">
              {selectedTab === 'android' && (
                <>
                  <p className="font-bold text-amber-400">Android Mobile Install:</p>
                  <ol className="list-decimal list-inside space-y-1 text-slate-300">
                    <li>Open the website link directly in <strong>Google Chrome</strong>.</li>
                    <li>
                      Tap the <strong>Install {appName}</strong> button above, or tap Chrome&apos;s{' '}
                      <strong>⋮ (3-dots)</strong> menu → <strong>Add to Home screen / Install app</strong>.
                    </li>
                    <li>
                      {apkDownloadUrl
                        ? 'Or tap "Download Android APK" above to download the .apk installer directly.'
                        : 'It installs on your home screen like an APK with full-screen mode & instant updates.'}
                    </li>
                  </ol>
                </>
              )}

              {selectedTab === 'desktop' && (
                <>
                  <p className="font-bold text-amber-400">Desktop / Laptop (Windows &amp; Mac):</p>
                  <ol className="list-decimal list-inside space-y-1 text-slate-300">
                    <li>Open this site in <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong>.</li>
                    <li>
                      Click the <strong>Install icon</strong> on the right side of the address bar
                      (or click <strong>Install {appName} App Now</strong> if shown above).
                    </li>
                    <li>{appName} opens in its own desktop app window from Start Menu / Dock.</li>
                  </ol>
                </>
              )}

              {selectedTab === 'tablet' && (
                <>
                  <p className="font-bold text-amber-400">Android Tablet / iPad:</p>
                  <ol className="list-decimal list-inside space-y-1 text-slate-300">
                    <li>
                      On <strong>Android Tablet (Chrome)</strong>: Tap <strong>⋮ Menu → Install app</strong>.
                    </li>
                    <li>
                      On <strong>iPad (Safari)</strong>: Tap the <strong>Share</strong> icon →{' '}
                      <strong>Add to Home Screen</strong>.
                    </li>
                  </ol>
                </>
              )}

              {(selectedTab === 'ios' || (isIOS && selectedTab !== 'android' && selectedTab !== 'desktop' && selectedTab !== 'tablet')) && (
                <>
                  <p className="font-bold text-amber-400">iPhone / iPad (Safari):</p>
                  <ol className="list-decimal list-inside space-y-1 text-slate-300">
                    <li>Open this website in <strong>Safari</strong> browser.</li>
                    <li>Tap the <strong>Share</strong> button at the bottom/top toolbar.</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong> → <strong>Add</strong>.</li>
                  </ol>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const PWAInstallButton: React.FC<{
  appName?: string;
  apkDownloadUrl?: string;
  variant?: 'header' | 'full';
}> = ({ appName = 'BattleX', apkDownloadUrl, variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, devicePlatform, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);

  // Suppress install UI if already running inside installed standalone app and no direct APK download exists
  if (isInstalled && !apkDownloadUrl) {
    return null;
  }

  const handlePress = async () => {
    if (isInstallable && !apkDownloadUrl) {
      const ok = await install();
      if (!ok) {
        setShowModal(true);
      }
      return;
    }
    setShowModal(true);
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handlePress}
          title="Download / Install App"
          className="min-h-[40px] px-3 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 border border-emerald-400/40 inline-flex items-center gap-1.5 text-xs font-bold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">{apkDownloadUrl ? 'APK / App' : 'Install App'}</span>
          <span className="sm:hidden">App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handlePress}
          className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 hover:text-emerald-200 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>
            {apkDownloadUrl
              ? `Download ${appName} App / APK (Phone, Tablet & PC)`
              : `Install ${appName} App (Phone, Tablet & PC)`}
          </span>
        </button>
      )}

      {showModal && (
        <DownloadAppModal
          appName={appName}
          apkDownloadUrl={apkDownloadUrl}
          isInstallable={isInstallable}
          isIOS={isIOS}
          defaultDevice={devicePlatform}
          onTriggerInstall={install}
          onClose={() => setShowModal(false)}
        />
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Offline Mode — Cached app data active</span>
    </div>
  );
};
