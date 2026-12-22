import { useState, useEffect } from 'react';
import {
  Megaphone,
  Play,
  CalendarDays,
  CheckSquare,
  Crosshair,
  Shield,
  Flame,
  Swords,
  Target,
  Zap,
  Gift,
  ChevronRight,
  Power,
} from 'lucide-react';
import { ANNOUNCEMENT_TEXT, BATTLEX_ASSETS, GAME_CATEGORIES } from '../data/mockTournaments';
import type { GameCategory } from '../types';
import { CoinIcon } from './CoinBadge';
import { DeviceAccessBanner, DeviceAccessCard } from './DeviceAccessSection';

interface HomeViewProps {
  appName?: string;
  apkDownloadUrl?: string;
  modeControls?: Record<string, boolean>;
  isAdmin?: boolean;
  onOpenMyMatches: (filter: 'ongoing' | 'upcoming' | 'resulted') => void;
  onOpenCategory: (categoryId: string) => void;
  onOpenGuide: () => void;
  onOpenFeedback: () => void;
  onShowToast?: (message: string) => void;
  joinedCounts: { ongoing: number; upcoming: number; resulted: number };
}

function CategoryEmblem({ type }: { type: GameCategory['emblemType'] }) {
  const iconProps = { className: 'w-9 h-9 text-white/90', strokeWidth: 1.75 };
  switch (type) {
    case 'br':
      return <Crosshair {...iconProps} />;
    case 'cs':
      return <Swords {...iconProps} />;
    case 'survival':
      return <Flame {...iconProps} />;
    case 'lonewolf':
      return <Zap {...iconProps} />;
    case 'onetap':
      return <Target {...iconProps} />;
    case 'reverse':
      return <Shield {...iconProps} />;
    case 'ump':
      return <Crosshair {...iconProps} />;
    case 'free':
      return <Gift {...iconProps} />;
    case 'headshot':
      return <Target {...iconProps} />;
  }
}

export function HomeView({
  appName = 'BattleX',
  apkDownloadUrl = '',
  modeControls = {},
  isAdmin = false,
  onOpenMyMatches,
  onOpenCategory,
  onOpenGuide,
  onOpenFeedback,
  onShowToast,
  joinedCounts,
}: HomeViewProps) {
  const [bannerIndex, setBannerIndex] = useState(0);
  const [linkCopied, setLinkCopied] = useState(false);

  const handleCopySiteLink = () => {
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    if (!url) return;
    const markCopied = () => {
      setLinkCopied(true);
      onShowToast?.('Website link copied! Paste it in your PC or mobile browser.');
      window.setTimeout(() => setLinkCopied(false), 2200);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(url)
        .then(markCopied)
        .catch(() => {
          onShowToast?.('Could not copy automatically. Copy the link from your address bar.');
        });
    } else {
      onShowToast?.('Copy the website link from your browser address bar.');
    }
  };

  const handleJumpToDeviceGuide = () => {
    const el = document.getElementById('pc-mobile-guide');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const visibleCategories = GAME_CATEGORIES.filter(
    (cat) => isAdmin || modeControls[cat.id] !== false
  );
  const liveModesCount = GAME_CATEGORIES.filter(
    (cat) => modeControls[cat.id] !== false
  ).length;

  useEffect(() => {
    const interval = window.setInterval(() => {
      setBannerIndex((prev) => (prev === 0 ? 1 : 0));
    }, 5000);
    return () => window.clearInterval(interval);
  }, []);

  const activeBanner =
    bannerIndex === 0
      ? {
          title: `${appName.toUpperCase()} APP FULL GUIDE!`,
          subtitle: 'How to join matches, track room IDs, deposit & withdraw coins cleanly.',
          image: BATTLEX_ASSETS.bannerGuide,
          ctaLabel: 'More details',
          onAction: onOpenGuide,
        }
      : {
          title: 'SHARE YOUR FEEDBACK & WIN COINS!',
          subtitle: `Give honest ${appName} lobby feedback and stand a chance to earn up to 100 bonus coins.`,
          image: BATTLEX_ASSETS.bannerFeedback,
          ctaLabel: 'Open Form',
          onAction: onOpenFeedback,
        };

  return (
    <div className="space-y-6 pb-8">
      {/* Announcement Ticker */}
      <div className="bg-[#121C2D] border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center gap-3 overflow-hidden">
        <span className="w-8 h-8 rounded-lg bg-[#0B345B] text-amber-400 flex items-center justify-center shrink-0">
          <Megaphone className="w-4 h-4" />
        </span>
        <div className="flex-1 overflow-hidden relative">
          <div className="animate-marquee text-xs sm:text-sm text-slate-200 font-medium">
            <span className="pr-12">{ANNOUNCEMENT_TEXT}</span>
            <span className="pr-12" aria-hidden="true">
              {ANNOUNCEMENT_TEXT}
            </span>
          </div>
        </div>
      </div>

      {/* Top Layout Split on Desktop: Promo Banner + My Matches Quick Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Promo Carousel */}
        <div className="lg:col-span-7 flex flex-col">
          <div className="relative flex-1 min-h-[190px] sm:min-h-[220px] rounded-2xl overflow-hidden bg-[#131C2E] border border-slate-800">
            <img
              src={activeBanner.image}
              alt={activeBanner.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover absolute inset-0"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#071526]/95 via-[#071526]/75 to-transparent" />
            <div className="relative z-10 h-full p-5 sm:p-6 flex flex-col justify-between max-w-md">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-amber-400 tracking-wide">
                  {appName} Official Arena
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight text-balance">
                  {activeBanner.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
                  {activeBanner.subtitle}
                </p>
              </div>
              <div className="pt-4 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={activeBanner.onAction}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {activeBanner.ctaLabel}
                </button>
                <div className="flex items-center gap-2">
                  {[0, 1].map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Show banner ${idx + 1}`}
                      onClick={() => setBannerIndex(idx)}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        bannerIndex === idx ? 'w-6 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* My Matches Quick Cards */}
        <div className="lg:col-span-5 flex flex-col justify-between bg-[#131C2E] border border-slate-800 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide">
              My Matches
            </h2>
            <button
              type="button"
              onClick={() => onOpenMyMatches('upcoming')}
              className="text-xs font-semibold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1 min-h-[36px] cursor-pointer"
            >
              View All
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3 flex-1">
            <button
              type="button"
              onClick={() => onOpenMyMatches('ongoing')}
              className="bg-slate-100 hover:bg-white text-slate-900 rounded-xl p-3 flex flex-col items-center justify-center gap-2 transition-transform active:scale-[0.98] min-h-[104px] cursor-pointer"
            >
              <span className="w-10 h-10 rounded-full bg-emerald-600/15 text-emerald-700 flex items-center justify-center">
                <Play className="w-5 h-5 fill-current" />
              </span>
              <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">Ongoing</span>
              <span className="text-[11px] text-slate-600 tabular-nums">
                {joinedCounts.ongoing} live
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenMyMatches('upcoming')}
              className="bg-slate-100 hover:bg-white text-slate-900 rounded-xl p-3 flex flex-col items-center justify-center gap-2 transition-transform active:scale-[0.98] min-h-[104px] cursor-pointer"
            >
              <span className="w-10 h-10 rounded-full bg-teal-600/15 text-teal-700 flex items-center justify-center">
                <CalendarDays className="w-5 h-5" />
              </span>
              <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">Upcoming</span>
              <span className="text-[11px] text-slate-600 tabular-nums">
                {joinedCounts.upcoming} joined
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenMyMatches('resulted')}
              className="bg-slate-100 hover:bg-white text-slate-900 rounded-xl p-3 flex flex-col items-center justify-center gap-2 transition-transform active:scale-[0.98] min-h-[104px] cursor-pointer"
            >
              <span className="w-10 h-10 rounded-full bg-emerald-600/15 text-emerald-700 flex items-center justify-center">
                <CheckSquare className="w-5 h-5" />
              </span>
              <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">Completed</span>
              <span className="text-[11px] text-slate-600 tabular-nums">
                {joinedCounts.resulted} done
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* How to Open on PC & Mobile Banner */}
      <DeviceAccessBanner
        appName={appName}
        copied={linkCopied}
        onCopyLink={handleCopySiteLink}
        onJumpToGuide={handleJumpToDeviceGuide}
      />

      {/* Esports Games Grid */}
      <section className="space-y-3.5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide">
            Esports Games
          </h2>
          <span className="text-xs text-slate-400">
            {liveModesCount} live tournament mode{liveModesCount === 1 ? '' : 's'} · Tap to join
          </span>
        </div>

        {visibleCategories.length === 0 ? (
          <div className="bg-[#131C2E] border border-slate-800 rounded-2xl py-12 px-5 text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto">
              <Power className="w-6 h-6" />
            </div>
            <h3 className="font-display text-lg font-bold text-white">
              All Game Modes Currently OFF
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 max-w-sm mx-auto">
              Admin has temporarily turned off tournament modes. Check back soon!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {visibleCategories.map((cat) => {
              const isModeOff = modeControls[cat.id] === false;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onOpenCategory(cat.id)}
                  className={`group text-left bg-[#131C2E] border rounded-2xl overflow-hidden transition-all active:scale-[0.98] cursor-pointer flex flex-col ${
                    isModeOff
                      ? 'border-rose-500/50 opacity-70 hover:border-rose-400'
                      : 'border-slate-800 hover:border-amber-400/60'
                  }`}
                >
                  <div className={`relative aspect-[4/3] w-full bg-gradient-to-br ${cat.accentGradient} overflow-hidden`}>
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4 relative">
                        <div
                          className="absolute inset-0 opacity-20"
                          style={{
                            backgroundImage:
                              'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.28) 1px, transparent 1px)',
                            backgroundSize: '14px 14px',
                          }}
                        />
                        <div className="w-16 h-16 rounded-2xl bg-black/30 border border-white/15 flex items-center justify-center mb-2">
                          <CategoryEmblem type={cat.emblemType} />
                        </div>
                      </div>
                    )}
                    <div
                      className={`absolute inset-0 bg-gradient-to-br ${cat.accentGradient} opacity-20 mix-blend-color pointer-events-none`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080E1A]/95 via-black/25 to-black/15" />
                    <div className="absolute top-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold tracking-wider text-amber-300 drop-shadow uppercase">
                        {appName}
                      </span>
                      {isModeOff && (
                        <span className="px-2 py-0.5 rounded bg-rose-600 text-[10px] font-extrabold text-white uppercase tracking-wide">
                          OFF
                        </span>
                      )}
                    </div>
                    <div className="absolute bottom-2.5 left-3 right-3">
                      <div className="font-display text-lg sm:text-xl font-extrabold text-white leading-tight tracking-wide">
                        {cat.badgeText}
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">{cat.subtitle}</div>
                    </div>
                  </div>

                  <div className="px-3 py-2.5 bg-[#101827] flex items-center justify-between gap-2 border-t border-slate-800/80">
                    <span className="text-xs font-bold text-slate-100 truncate">{cat.title}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 tabular-nums shrink-0">
                      {cat.entryDisplay === 'FREE' ? (
                        <span className="text-emerald-400">FREE</span>
                      ) : (
                        <>
                          <CoinIcon size={13} />
                          {cat.entryDisplay}
                        </>
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Dedicated How to Open on PC & Mobile Instruction Card */}
      <DeviceAccessCard
        appName={appName}
        apkDownloadUrl={apkDownloadUrl}
        copied={linkCopied}
        onCopyLink={handleCopySiteLink}
      />
    </div>
  );
}
