import {
  AlertTriangle,
  BatteryLow,
  CheckCircle2,
  Fuel,
  Menu,
  Moon,
  RotateCcw,
  Search,
  Signpost,
  Sun,
  Zap,
} from 'lucide-react';
import type { CorridorFilter } from '../types/fleet';
import { formatINR } from '../utils/telemetry';

interface TopBarProps {
  onOpenMobileMenu: () => void;
  totalSigns: number;
  healthyCount: number;
  lowBatteryCount: number;
  damagedCount: number;
  energySavedKwh: number;
  dieselCostSavedInr: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  corridorFilter: CorridorFilter;
  onCorridorChange: (c: CorridorFilter) => void;
  clockText: string;
  isDark: boolean;
  onToggleTheme: () => void;
  onResetDemo: () => void;
}

const CORRIDORS: CorridorFilter[] = ['All', 'NH-275 Mysuru', 'SH-17 Ghat', 'NH-766'];

export function TopBar({
  onOpenMobileMenu,
  totalSigns,
  healthyCount,
  lowBatteryCount,
  damagedCount,
  energySavedKwh,
  dieselCostSavedInr,
  searchQuery,
  onSearchChange,
  corridorFilter,
  onCorridorChange,
  clockText,
  isDark,
  onToggleTheme,
  onResetDemo,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-[#1F2937] bg-white/85 dark:bg-[#090D16]/90 backdrop-blur-xl">
      {/* Row 1: Search, Corridor Filter, Clock, Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 lg:px-5">
        <div className="flex items-center gap-2 flex-1 min-w-[220px]">
          <button
            onClick={onOpenMobileMenu}
            className="rounded-lg border border-slate-200 dark:border-[#1F2937] p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>

          {/* Search */}
          <div className="relative flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search Pole ID or Highway..."
              className="w-full rounded-lg border border-slate-200 dark:border-[#1F2937] bg-slate-100/80 dark:bg-[#111827] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500/40"
            />
          </div>

          {/* Corridor Filter pills */}
          <div className="hidden xl:flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#1F2937] bg-slate-100/70 dark:bg-[#111827] p-0.5">
            {CORRIDORS.map((corridor) => (
              <button
                key={corridor}
                onClick={() => onCorridorChange(corridor)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all whitespace-nowrap ${
                  corridorFilter === corridor
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {corridor}
              </button>
            ))}
          </div>
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-2">
          <select
            value={corridorFilter}
            onChange={(e) => onCorridorChange(e.target.value as CorridorFilter)}
            className="xl:hidden rounded-lg border border-slate-200 dark:border-[#1F2937] bg-slate-100/80 dark:bg-[#111827] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 focus:border-orange-500 focus:outline-none"
            aria-label="Filter corridor"
          >
            {CORRIDORS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#1F2937] bg-slate-100/80 dark:bg-[#111827] px-2.5 py-1.5 font-mono text-xs tabular-nums text-cyan-700 dark:text-cyan-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {clockText} IST
          </div>

          <button
            onClick={onToggleTheme}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#1F2937] bg-slate-100/80 dark:bg-[#111827] px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-orange-500/50 transition-colors"
            title={isDark ? 'Switch to Daylight Field Mode' : 'Switch to Dark Telemetry Mode'}
          >
            {isDark ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-slate-600" />}
            <span className="hidden md:inline">{isDark ? 'Daylight' : 'Dark'}</span>
          </button>

          <button
            onClick={onResetDemo}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#1F2937] bg-slate-100/80 dark:bg-[#111827] px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-red-500/50 hover:text-red-500 transition-colors"
            title="Reset all demo data to initial NH-275 seed"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Reset Demo</span>
          </button>
        </div>
      </div>

      {/* Row 2: Live Fleet KPI Pills */}
      <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-200/70 dark:border-[#1F2937]/80 px-3.5 py-2 lg:px-5 no-scrollbar">
        <KpiPill
          icon={<Signpost className="h-3.5 w-3.5 text-slate-400" />}
          label="Total Signs"
          value={String(totalSigns)}
          tone="slate"
        />
        <KpiPill
          icon={<CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
          label="Online & Healthy"
          value={String(healthyCount)}
          tone="emerald"
        />
        <KpiPill
          icon={<BatteryLow className="h-3.5 w-3.5 text-amber-500" />}
          label="Low Battery"
          value={String(lowBatteryCount)}
          tone="amber"
        />
        <KpiPill
          icon={<AlertTriangle className="h-3.5 w-3.5 text-red-500" />}
          label="Damaged / Tilted"
          value={String(damagedCount)}
          tone="red"
          pulse={damagedCount > 0}
        />
        <KpiPill
          icon={<Zap className="h-3.5 w-3.5 text-cyan-500" />}
          label="Grid Power Saved"
          value={`${energySavedKwh.toFixed(1)} kWh`}
          tone="cyan"
        />
        <KpiPill
          icon={<Fuel className="h-3.5 w-3.5 text-orange-500" />}
          label="Diesel Cost Saved"
          value={formatINR(dieselCostSavedInr)}
          tone="orange"
        />
      </div>
    </header>
  );
}

function KpiPill({
  icon,
  label,
  value,
  tone,
  pulse = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: 'slate' | 'emerald' | 'amber' | 'red' | 'cyan' | 'orange';
  pulse?: boolean;
}) {
  const toneClass = {
    slate: 'border-slate-300/70 dark:border-[#1F2937] bg-slate-100/80 dark:bg-[#111827]',
    emerald: 'border-emerald-500/30 bg-emerald-500/10',
    amber: 'border-amber-500/30 bg-amber-500/10',
    red: 'border-red-500/40 bg-red-500/10',
    cyan: 'border-cyan-500/30 bg-cyan-500/10',
    orange: 'border-orange-500/30 bg-orange-500/10',
  }[tone];

  const valClass = {
    slate: 'text-slate-900 dark:text-white',
    emerald: 'text-emerald-700 dark:text-emerald-400',
    amber: 'text-amber-700 dark:text-amber-400',
    red: 'text-red-700 dark:text-red-400',
    cyan: 'text-cyan-700 dark:text-cyan-400',
    orange: 'text-orange-700 dark:text-orange-400',
  }[tone];

  return (
    <div
      className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs ${toneClass} ${
        pulse ? 'ring-1 ring-red-500/40' : ''
      }`}
    >
      {icon}
      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
        {label}:
      </span>
      <span className={`font-mono text-xs font-bold tabular-nums whitespace-nowrap ${valClass}`}>
        {value}
      </span>
    </div>
  );
}
