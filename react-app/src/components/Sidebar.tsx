import {
  Activity,
  AlertOctagon,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Map,
  Signpost,
  Sliders,
  X,
} from 'lucide-react';
import type { NavTab } from '../types/fleet';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  damagedCount: number;
  lowBatteryCount: number;
}

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: typeof Map }[] = [
  { id: 'overview', label: 'Fleet Overview & Map', shortLabel: 'Map', icon: Map },
  { id: 'signboards', label: 'Live Signboards', shortLabel: 'Signs', icon: Signpost },
  { id: 'triage', label: 'Damage & Fault Triage', shortLabel: 'Triage', icon: AlertOctagon },
  { id: 'analytics', label: 'Energy & Weather', shortLabel: 'Energy', icon: Activity },
  { id: 'simulator', label: 'Hardware Simulator', shortLabel: 'Sim', icon: Sliders },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  damagedCount,
  lowBatteryCount,
}: SidebarProps) {
  const renderNavContent = (isCompact: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-[#1F2937] px-3.5">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-white/20 bg-white p-0.5">
            <img src="./assets/ecovanguard-icon.png" alt="EcoVanguard Logo" className="h-full w-full object-contain" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-[#090D16] bg-emerald-400" />
          </div>
          {!isCompact && (
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                Eco<span className="text-orange-500">Vanguard</span>
              </div>
              <div className="truncate font-mono text-[10px] uppercase tracking-widest text-slate-500 dark:text-slate-400">
                Command Center
              </div>
            </div>
          )}
        </div>
        <button
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-500/15 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 space-y-1.5 p-2.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const badge =
            item.id === 'triage' && damagedCount + lowBatteryCount > 0
              ? {
                  count: damagedCount + lowBatteryCount,
                  critical: damagedCount > 0,
                }
              : null;

          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              title={isCompact ? item.label : undefined}
              className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                active
                  ? 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/35 shadow-sm'
                  : 'border border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-orange-500' : 'text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                }`}
              />
              {!isCompact && <span className="truncate flex-1 text-left">{item.label}</span>}
              {badge && (
                <span
                  className={`${
                    isCompact
                      ? 'absolute right-1.5 top-1.5 h-2 w-2 rounded-full'
                      : 'rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold'
                  } ${
                    badge.critical
                      ? 'bg-red-500 text-white'
                      : 'bg-amber-500 text-slate-950'
                  }`}
                >
                  {isCompact ? '' : badge.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Hardware link pill & collapse button */}
      <div className="border-t border-slate-200 dark:border-[#1F2937] p-2.5 space-y-2">
        {!isCompact && (
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3 py-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                LoRa/LTE Mesh Live
              </span>
              <span className="font-mono">2s</span>
            </div>
            <div className="mt-1 flex items-center gap-1.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
              <Cpu className="h-3 w-3 text-cyan-500" />
              ESP32-WROOM • 2S LiFePO4
            </div>
          </div>
        )}

        <button
          onClick={onToggleCollapse}
          className="hidden lg:flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-[#1F2937] py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-4 w-4" /><span>Collapse</span></>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:flex shrink-0 flex-col border-r border-slate-200 dark:border-[#1F2937] bg-white/90 dark:bg-[#0B111E]/95 backdrop-blur-xl transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
      >
        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onCloseMobile} />
          <aside className="relative z-10 flex w-[264px] max-w-[82vw] flex-col border-r border-slate-200 dark:border-[#1F2937] bg-white dark:bg-[#0B111E] shadow-2xl">
            {renderNavContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}
