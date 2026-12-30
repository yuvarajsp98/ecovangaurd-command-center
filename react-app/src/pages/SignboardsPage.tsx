import { useState } from 'react';
import {
  LayoutGrid,
  List,
  MapPin,
  Radar,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Wind,
  Zap,
} from 'lucide-react';
import type { HealthStatus, OperatingMode, Signboard } from '../types/fleet';
import { statusColorHex, statusLabel } from '../utils/telemetry';
import { DigitalTwinSign } from '../components/DigitalTwinSign';

interface SignboardsPageProps {
  signboards: Signboard[];
  onSelectSign: (id: string) => void;
  onRemoteAction: (signId: string, mode: OperatingMode) => void;
}

export function SignboardsPage({ signboards, onSelectSign, onRemoteAction }: SignboardsPageProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [statusFilter, setStatusFilter] = useState<'all' | HealthStatus>('all');
  const [sortBy, setSortBy] = useState<'id' | 'soc' | 'tilt' | 'brightness'>('id');

  const filtered = signboards
    .filter((s) => (statusFilter === 'all' ? true : s.status === statusFilter))
    .sort((a, b) => {
      if (sortBy === 'soc') return a.telemetry.batterySocPct - b.telemetry.batterySocPct;
      if (sortBy === 'tilt') return b.telemetry.poleTiltDeg - a.telemetry.poleTiltDeg;
      if (sortBy === 'brightness') return b.telemetry.currentBrightnessPct - a.telemetry.currentBrightnessPct;
      return a.id.localeCompare(b.id);
    });

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="glass-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'healthy', 'low-battery', 'damaged', 'maintenance'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                statusFilter === st
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'border border-slate-200 dark:border-[#1F2937] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {st === 'all' ? 'All Status' : statusLabel(st)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-lg border border-slate-200 dark:border-[#1F2937] bg-white dark:bg-[#111827] px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="id">Sort: Pole ID</option>
              <option value="soc">Sort: Lowest Battery</option>
              <option value="tilt">Sort: Highest Tilt</option>
              <option value="brightness">Sort: Brightness</option>
            </select>
          </div>

          <div className="flex rounded-lg border border-slate-200 dark:border-[#1F2937] p-0.5 bg-slate-100/70 dark:bg-[#111827]">
            <button
              onClick={() => setViewMode('grid')}
              className={`rounded-md p-1.5 ${viewMode === 'grid' ? 'bg-orange-500 text-white' : 'text-slate-500'}`}
              title="Grid View"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`rounded-md p-1.5 ${viewMode === 'table' ? 'bg-orange-500 text-white' : 'text-slate-500'}`}
              title="Table View"
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Grid View */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {filtered.map((sign) => {
            const t = sign.telemetry;
            const color = statusColorHex(sign.status);
            return (
              <div
                key={sign.id}
                onClick={() => onSelectSign(sign.id)}
                className="group glass-card rounded-2xl p-3.5 cursor-pointer hover:border-orange-500/50 hover:shadow-lg transition-all flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-sm font-extrabold text-slate-900 dark:text-white">
                      {sign.id}
                    </div>
                    <div className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                      {sign.name}
                    </div>
                  </div>
                  <span
                    className="shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                    style={{ backgroundColor: `${color}22`, color }}
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                    {statusLabel(sign.status)}
                  </span>
                </div>

                <DigitalTwinSign sign={sign} compact />

                <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px] tabular-nums">
                  <div className="rounded-lg bg-slate-100/80 dark:bg-[#0B111E] px-2 py-1.5">
                    <div className="text-[9px] text-slate-400">2S LiFePO4</div>
                    <div className={`font-bold ${t.batterySocPct < sign.config.lowBatteryThresholdPct ? 'text-amber-500' : 'text-emerald-500'}`}>
                      {t.batterySocPct.toFixed(0)}% ({t.batteryVoltageV.toFixed(1)}V)
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-100/80 dark:bg-[#0B111E] px-2 py-1.5">
                    <div className="flex items-center gap-0.5 text-[9px] text-slate-400">
                      <Sun className="h-2.5 w-2.5 text-amber-400" />
                      <Wind className="h-2.5 w-2.5 text-cyan-400" />
                      IN
                    </div>
                    <div className="font-bold text-cyan-500">
                      {(t.solarInputW + t.windInputW).toFixed(1)}W
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-100/80 dark:bg-[#0B111E] px-2 py-1.5">
                    <div className="text-[9px] text-slate-400">MPU TILT</div>
                    <div className={`font-bold ${Math.abs(t.poleTiltDeg) > 15 ? 'text-red-500' : 'text-slate-700 dark:text-slate-200'}`}>
                      {t.poleTiltDeg.toFixed(1)}°
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-[#1F2937] text-[11px]">
                  <span className="flex items-center gap-1 font-mono text-slate-500 dark:text-slate-400">
                    <MapPin className="h-3 w-3 text-orange-500" />
                    {sign.corridor} • km {sign.kmMarker}
                  </span>
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onRemoteAction(sign.id, 'force-100')}
                      title="Force 100%"
                      className="rounded-md border border-slate-200 dark:border-[#1F2937] p-1 text-orange-500 hover:bg-orange-500/15"
                    >
                      <Zap className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => onRemoteAction(sign.id, 'strobe')}
                      title="Emergency Strobe"
                      className="rounded-md border border-slate-200 dark:border-[#1F2937] p-1 text-red-500 hover:bg-red-500/15"
                    >
                      <ShieldAlert className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-[#1F2937] bg-slate-100/80 dark:bg-[#0B111E] text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Pole ID / Location</th>
                  <th className="px-3 py-3">Corridor</th>
                  <th className="px-3 py-3">Health</th>
                  <th className="px-3 py-3">Battery</th>
                  <th className="px-3 py-3">Solar / Wind</th>
                  <th className="px-3 py-3">Output / LED</th>
                  <th className="px-3 py-3">Radar / Rain</th>
                  <th className="px-3 py-3">Tilt</th>
                  <th className="px-4 py-3 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-[#1F2937]/70">
                {filtered.map((sign) => {
                  const t = sign.telemetry;
                  const color = statusColorHex(sign.status);
                  return (
                    <tr
                      key={sign.id}
                      onClick={() => onSelectSign(sign.id)}
                      className="cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/45 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">{sign.id}</div>
                        <div className="text-[11px] text-slate-500">{sign.name}</div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {sign.corridor}
                        <div className="text-[10px] text-slate-400">km {sign.kmMarker}</div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{ backgroundColor: `${color}22`, color }}
                        >
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                          {statusLabel(sign.status)}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums whitespace-nowrap">
                        <span className={t.batterySocPct < sign.config.lowBatteryThresholdPct ? 'text-amber-500 font-bold' : 'text-emerald-500 font-bold'}>
                          {t.batterySocPct.toFixed(1)}%
                        </span>
                        <div className="text-[10px] text-slate-400">{t.batteryVoltageV.toFixed(2)}V • {t.monsoonAutonomyDays}d</div>
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums whitespace-nowrap">
                        <span className="text-amber-500">{t.solarInputW}W</span> / <span className="text-cyan-400">{t.windInputW}W</span>
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums whitespace-nowrap">
                        <span className="text-orange-500 font-bold">{t.currentBrightnessPct}%</span>
                        <div className={`text-[10px] ${sign.ledOpenCircuitFault ? 'text-red-500 font-bold' : 'text-slate-400'}`}>
                          {t.ledCurrentMa} mA
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <Radar className="h-3 w-3 text-orange-400" />
                          {t.radarVehicleCount}
                        </span>
                        <div className="text-[10px] text-sky-400">Rain {t.rainMoisturePct}%</div>
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums whitespace-nowrap">
                        <span className={Math.abs(t.poleTiltDeg) > 15 ? 'text-red-500 font-bold' : 'text-slate-700 dark:text-slate-200'}>
                          {t.poleTiltDeg.toFixed(1)}°
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onRemoteAction(sign.id, 'force-100')}
                            className="rounded-md border border-orange-500/40 bg-orange-500/10 px-2 py-1 text-[10px] font-bold text-orange-500 hover:bg-orange-500/20"
                          >
                            100%
                          </button>
                          <button
                            onClick={() => onRemoteAction(sign.id, 'strobe')}
                            className="rounded-md border border-red-500/40 bg-red-500/10 px-2 py-1 text-[10px] font-bold text-red-500 hover:bg-red-500/20"
                          >
                            Strobe
                          </button>
                          <button
                            onClick={() => onSelectSign(sign.id)}
                            className="rounded-md border border-slate-300 dark:border-[#1F2937] px-2 py-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:border-cyan-500"
                          >
                            Inspect
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
