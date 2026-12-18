import battlexLogoImg from '../assets/images/battlex_app_logo_1797512514079.jpg';

export function CoinIcon({ size = 16 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-amber-950 font-bold shrink-0 shadow-sm border border-amber-200/60"
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.56)) }}
      aria-hidden="true"
    >
      B
    </span>
  );
}

export function BattleXMark({ className = 'w-8 h-8 rounded-lg' }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-[#060B18] flex items-center justify-center shrink-0 ${className}`}>
      <img
        src={battlexLogoImg}
        alt="BattleX emblem"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
    </div>
  );
}
