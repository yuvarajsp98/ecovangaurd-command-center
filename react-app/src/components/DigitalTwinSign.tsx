import type { Signboard } from '../types/fleet';

interface DigitalTwinSignProps {
  sign: Signboard;
  compact?: boolean;
}

export function DigitalTwinSign({ sign, compact = false }: DigitalTwinSignProps) {
  const { currentBrightnessPct, poleTiltDeg, rainMoisturePct, ambientLux } = sign.telemetry;
  const isStrobe = sign.mode === 'strobe' && !sign.ledOpenCircuitFault;
  const isOff = sign.mode === 'maintenance' || sign.mode === 'rebooting' || sign.ledOpenCircuitFault;
  const visualBrightness = isOff ? 0 : Math.max(0.08, currentBrightnessPct / 100);
  const clampedTilt = Math.max(-34, Math.min(34, poleTiltDeg));
  const isNight = ambientLux < 350;
  const isRainy = rainMoisturePct > 45;

  const glyphColor = isOff ? '#334155' : '#F97316';
  const glowStrength = isOff ? 0 : Math.round(6 + visualBrightness * 26);

  const renderGlyph = () => {
    switch (sign.signType) {
      case 'curve-right':
        return (
          <path
            d="M42 78 L42 54 C42 40 52 34 64 34 L72 34 M62 24 L74 34 L62 44"
            fill="none"
            stroke={glyphColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      case 'curve-left':
        return (
          <path
            d="M66 78 L66 54 C66 40 56 34 44 34 L36 34 M46 24 L34 34 L46 44"
            fill="none"
            stroke={glyphColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      case 'hairpin':
        return (
          <path
            d="M36 78 L36 42 C36 27 64 27 64 42 L64 72 M54 62 L64 74 L74 62"
            fill="none"
            stroke={glyphColor}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      case 'bridge':
        return (
          <g fill="none" stroke={glyphColor} strokeWidth="6" strokeLinecap="round">
            <path d="M32 76 L44 50 L44 26" />
            <path d="M76 76 L64 50 L64 26" />
            <line x1="32" y1="50" x2="76" y2="50" strokeDasharray="4 4" strokeWidth="3.5" />
          </g>
        );
      case 'junction':
        return (
          <path
            d="M54 78 L54 46 M54 50 L36 32 M54 50 L72 32 M36 42 L36 30 L48 30 M60 30 L72 30 L72 42"
            fill="none"
            stroke={glyphColor}
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      case 'wildlife':
        return (
          <g fill="none" stroke={glyphColor} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M54 24 L54 54" />
            <circle cx="54" cy="68" r="3" fill={glyphColor} />
            <path d="M30 48 L44 38 L54 46 L66 36 L78 48" strokeWidth="4" />
          </g>
        );
      case 'fog-chevron':
      default:
        return (
          <g fill="none" stroke={glyphColor} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M26 36 L44 54 L26 72" />
            <path d="M46 36 L64 54 L46 72" />
            <path d="M66 36 L84 54 L66 72" />
          </g>
        );
    }
  };

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-2xl border border-slate-700/70 ${
        compact ? 'h-40' : 'h-52'
      } flex flex-col items-center justify-end`}
      style={{
        background: isNight
          ? 'radial-gradient(circle at 50% 42%, rgba(249,115,22,0.16), #070B14 70%)'
          : 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)',
      }}
    >
      {/* Atmosphere rain/fog overlay */}
      {isRainy && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(148,163,184,${0.08 + (rainMoisturePct / 100) * 0.22}) 0%, transparent 75%)`,
          }}
        >
          <svg className="h-full w-full opacity-35" viewBox="0 0 300 200" preserveAspectRatio="none">
            {Array.from({ length: 18 }).map((_, i) => (
              <line
                key={i}
                x1={i * 18 + 8}
                y1={(i * 23) % 140}
                x2={i * 18 - 4}
                y2={((i * 23) % 140) + 26}
                stroke="#94A3B8"
                strokeWidth="1"
              />
            ))}
          </svg>
        </div>
      )}

      {/* Horizon & road */}
      <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-slate-950 via-slate-900 to-slate-800/80 border-t border-slate-700/50" />

      {/* Tilted Digital Twin Assembly */}
      <div
        className="relative z-10 flex flex-col items-center transition-transform duration-700 ease-out origin-bottom mb-2"
        style={{ transform: `rotate(${clampedTilt}deg)` }}
      >
        {/* Micro-VAWT turbine + solar panel crown */}
        <div className="flex items-end gap-3 mb-0.5">
          <div className="h-3 w-12 -rotate-12 rounded-sm border border-cyan-400/50 bg-gradient-to-r from-cyan-950 via-sky-900 to-cyan-950 shadow-sm" />
          <div className="flex flex-col items-center">
            <div className="h-5 w-4 rounded-full border border-emerald-400/60 bg-slate-900/90 flex items-center justify-center">
              <span className="h-3 w-[2px] bg-emerald-400 animate-spin" style={{ animationDuration: `${Math.max(0.45, 2.2 - sign.telemetry.windInputW * 0.14)}s` }} />
            </div>
            <div className="h-1.5 w-1 bg-slate-500" />
          </div>
        </div>

        {/* Backlit Smart Signboard Panel */}
        <div
          className={`relative flex items-center justify-center rounded-xl border-2 bg-[#0b0f17] ${
            isStrobe ? 'animate-strobe-flash' : ''
          }`}
          style={{
            width: compact ? 88 : 108,
            height: compact ? 88 : 108,
            borderColor: isOff ? '#475569' : '#F97316',
            boxShadow: isOff
              ? 'none'
              : `0 0 ${glowStrength}px rgba(249, 115, 22, ${0.25 + visualBrightness * 0.6}), inset 0 0 ${Math.round(glowStrength * 0.5)}px rgba(249,115,22,${0.12 + visualBrightness * 0.35})`,
          }}
        >
          <svg
            viewBox="0 0 108 100"
            className="h-full w-full p-1.5"
            style={{ opacity: isOff ? 0.45 : Math.max(0.28, visualBrightness) }}
          >
            <polygon
              points="54,6 102,90 6,90"
              fill="none"
              stroke={isOff ? '#475569' : '#F97316'}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            {renderGlyph()}
          </svg>

          {sign.ledOpenCircuitFault && (
            <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-red-950/65">
              <span className="rounded bg-red-600 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white uppercase">
                LED Open 0mA
              </span>
            </div>
          )}
          {sign.mode === 'rebooting' && (
            <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-slate-950/80">
              <span className="font-mono text-[10px] font-bold text-cyan-400 animate-pulse">
                REBOOTING...
              </span>
            </div>
          )}
        </div>

        {/* Galvanized pole */}
        <div className="h-8 w-2.5 bg-gradient-to-r from-slate-600 via-slate-400 to-slate-700" />
      </div>

      {/* Top status badges inside preview */}
      <div className="absolute left-3 top-2.5 z-20 flex items-center gap-1.5">
        <span className="rounded-md border border-slate-700 bg-slate-950/85 px-2 py-0.5 font-mono text-[10px] font-bold text-orange-400">
          {sign.signLabel}
        </span>
        {isStrobe && (
          <span className="rounded-md bg-orange-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white animate-pulse">
            STROBE
          </span>
        )}
      </div>

      <div className="absolute right-3 top-2.5 z-20 flex flex-col items-end gap-1">
        <span className="rounded-md border border-slate-700 bg-slate-950/85 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-white">
          OUT: {currentBrightnessPct}%
        </span>
        <span
          className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
            Math.abs(poleTiltDeg) > 15
              ? 'border-red-500/60 bg-red-950/90 text-red-400'
              : 'border-slate-700 bg-slate-950/85 text-emerald-400'
          }`}
        >
          TILT: {poleTiltDeg.toFixed(1)}°
        </span>
      </div>
    </div>
  );
}
