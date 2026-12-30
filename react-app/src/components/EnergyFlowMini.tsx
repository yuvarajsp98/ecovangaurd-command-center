import type { Signboard } from '../types/fleet';

export function EnergyFlowMini({ sign }: { sign: Signboard }) {
  const { solarInputW, windInputW, loadDrawW, batterySocPct, batteryVoltageV } = sign.telemetry;
  const totalIn = solarInputW + windInputW;
  const charging = totalIn >= loadDrawW;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-100/70 dark:bg-[#0B111E] p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Hybrid Energy Flow
        </span>
        <span
          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
            charging
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
          }`}
        >
          {charging ? `+${(totalIn - loadDrawW).toFixed(1)}W Net Charge` : `${(totalIn - loadDrawW).toFixed(1)}W Discharging`}
        </span>
      </div>

      <svg viewBox="0 0 360 112" className="w-full h-auto">
        {/* Flowing connector lines */}
        <path
          d="M84 28 C122 28, 122 56, 152 56"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="2.5"
          strokeDasharray="6 6"
          className={solarInputW > 0.2 ? 'animate-dash-flow' : 'opacity-25'}
        />
        <path
          d="M84 84 C122 84, 122 56, 152 56"
          fill="none"
          stroke="#06B6D4"
          strokeWidth="2.5"
          strokeDasharray="6 6"
          className={windInputW > 0.2 ? 'animate-dash-flow' : 'opacity-25'}
        />
        <path
          d="M208 56 L274 56"
          fill="none"
          stroke="#F97316"
          strokeWidth="2.5"
          strokeDasharray="6 6"
          className={loadDrawW > 0.2 ? 'animate-dash-flow' : 'opacity-25'}
        />

        {/* Solar Node */}
        <rect x="6" y="10" width="78" height="36" rx="8" fill="#111827" stroke="#F59E0B" strokeOpacity="0.65" />
        <text x="45" y="24" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontWeight="600">SOLAR PV</text>
        <text x="45" y="39" textAnchor="middle" fill="#FBBF24" fontSize="11.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
          {solarInputW.toFixed(1)}W
        </text>

        {/* Micro-VAWT Node */}
        <rect x="6" y="66" width="78" height="36" rx="8" fill="#111827" stroke="#06B6D4" strokeOpacity="0.65" />
        <text x="45" y="80" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontWeight="600">MICRO-VAWT</text>
        <text x="45" y="95" textAnchor="middle" fill="#22D3EE" fontSize="11.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
          {windInputW.toFixed(1)}W
        </text>

        {/* Battery / BMS Center Node */}
        <rect x="148" y="28" width="66" height="56" rx="10" fill="#111827" stroke={batterySocPct < 20 ? '#EF4444' : '#10B981'} strokeWidth="1.5" />
        <text x="181" y="45" textAnchor="middle" fill="#94A3B8" fontSize="7.8" fontWeight="700">2S LiFePO4</text>
        <text
          x="181"
          y="63"
          textAnchor="middle"
          fill={batterySocPct < 20 ? '#F87171' : '#34D399'}
          fontSize="13.5"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
        >
          {Math.round(batterySocPct)}%
        </text>
        <text x="181" y="76" textAnchor="middle" fill="#CBD5E1" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
          {batteryVoltageV.toFixed(2)}V
        </text>

        {/* Load Node */}
        <rect x="274" y="34" width="80" height="44" rx="8" fill="#111827" stroke="#F97316" strokeOpacity="0.7" />
        <text x="314" y="51" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontWeight="600">LED + ESP32</text>
        <text x="314" y="68" textAnchor="middle" fill="#FB923C" fontSize="11.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
          {loadDrawW.toFixed(1)}W
        </text>
      </svg>
    </div>
  );
}
