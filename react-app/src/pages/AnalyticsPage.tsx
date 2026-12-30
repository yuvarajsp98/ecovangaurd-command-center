import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BatteryCharging, CloudRain, Fuel, Leaf, Sun, Wind } from 'lucide-react';
import { HOURLY_HARVEST_BASELINE } from '../data/seedData';
import type { EnvironmentState, Signboard, TelemetryStreamPoint } from '../types/fleet';
import { formatINR } from '../utils/telemetry';

interface AnalyticsPageProps {
  signboards: Signboard[];
  streamHistory: TelemetryStreamPoint[];
  environment: EnvironmentState;
  energySavedKwh: number;
  dieselCostSavedInr: number;
}

export function AnalyticsPage({
  signboards,
  streamHistory,
  environment,
  energySavedKwh,
  dieselCostSavedInr,
}: AnalyticsPageProps) {
  const avgSolar = signboards.reduce((acc, s) => acc + s.telemetry.solarInputW, 0) / Math.max(1, signboards.length);
  const avgWind = signboards.reduce((acc, s) => acc + s.telemetry.windInputW, 0) / Math.max(1, signboards.length);
  const avgAutonomy =
    signboards.reduce((acc, s) => acc + s.telemetry.monsoonAutonomyDays, 0) / Math.max(1, signboards.length);
  const co2SavedKg = energySavedKwh * 0.82;

  const autonomyData = signboards.map((s) => ({
    name: s.id.replace('EV-', ''),
    autonomyDays: s.telemetry.monsoonAutonomyDays,
    soc: Math.round(s.telemetry.batterySocPct),
    status: s.status,
  }));

  const corridorSavings = (['NH-275 Mysuru', 'SH-17 Ghat', 'NH-766'] as const).map((c) => {
    const group = signboards.filter((s) => s.corridor === c);
    return {
      corridor: c,
      solarW: Number(group.reduce((a, s) => a + s.telemetry.solarInputW, 0).toFixed(1)),
      windW: Number(group.reduce((a, s) => a + s.telemetry.windInputW, 0).toFixed(1)),
      loadW: Number(group.reduce((a, s) => a + s.telemetry.loadDrawW, 0).toFixed(1)),
    };
  });

  // Scale 24h baseline subtly by simulator monsoon/wind if manual override active
  const hourlyChart = HOURLY_HARVEST_BASELINE.map((row) => {
    const solarScale = environment.manualOverride ? 1 - (environment.monsoonIntensityPct / 100) * 0.65 : 1;
    const windScale = environment.manualOverride ? Math.max(0.3, environment.windSpeedKmh / 28) : 1;
    return {
      ...row,
      solarW: Number((row.solarW * solarScale).toFixed(1)),
      windW: Number((row.windW * windScale).toFixed(1)),
    };
  });

  return (
    <div className="space-y-4">
      {/* KPI summary row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={<Sun className="h-4 w-4 text-amber-400" />}
          label="Avg Solar PV / Pole"
          value={`${avgSolar.toFixed(1)} W`}
          sub="Mono-PERC 20W array"
        />
        <StatCard
          icon={<Wind className="h-4 w-4 text-cyan-400" />}
          label="Avg Micro-VAWT / Pole"
          value={`${avgWind.toFixed(1)} W`}
          sub="Traffic slipstream + wind"
        />
        <StatCard
          icon={<BatteryCharging className="h-4 w-4 text-emerald-400" />}
          label="Mean Monsoon Autonomy"
          value={`${avgAutonomy.toFixed(1)} days`}
          sub="2S LiFePO4 76.8 Wh pack"
        />
        <StatCard
          icon={<Leaf className="h-4 w-4 text-emerald-500" />}
          label="CO₂ Offset (Grid/Diesel)"
          value={`${co2SavedKg.toFixed(1)} kg`}
          sub={`${formatINR(dieselCostSavedInr)} saved`}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="glass-card rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                24-Hour Hybrid Harvesting Profile
              </h3>
              <p className="text-[11px] text-slate-500">
                Solar PV vs. Micro-VAWT Wind generation against adaptive LED load
              </p>
            </div>
            <CloudRain className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyChart}>
                <defs>
                  <linearGradient id="solarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="windGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                <XAxis dataKey="hour" tick={{ fill: '#94A3B8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} unit="W" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B111E',
                    borderColor: '#1F2937',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="solarW" name="Solar PV (W)" stroke="#F59E0B" fill="url(#solarGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="windW" name="Micro-VAWT (W)" stroke="#06B6D4" fill="url(#windGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="loadW" name="LED Load (W)" stroke="#F97316" fill="transparent" strokeDasharray="4 4" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live Telemetry Stream */}
        <div className="glass-card rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Live Fleet Power Telemetry Stream
              </h3>
              <p className="text-[11px] text-slate-500">
                Real-time rolling average across all 12 poles (2-second tick)
              </p>
            </div>
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-500">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              LIVE
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={streamHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                <XAxis dataKey="time" tick={{ fill: '#94A3B8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} unit="W" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B111E',
                    borderColor: '#1F2937',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="solarW" name="Avg Solar (W)" stroke="#F59E0B" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="windW" name="Avg Wind (W)" stroke="#06B6D4" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="loadW" name="Avg Load (W)" stroke="#F97316" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="glass-card rounded-2xl p-4 xl:col-span-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Estimated Monsoon Autonomy per Signboard (Days)
          </h3>
          <p className="mb-3 text-[11px] text-slate-500">
            Days of continuous operation under overcast rain conditions at current SoC & adaptive duty cycle
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={autonomyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} unit="d" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B111E',
                    borderColor: '#1F2937',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="autonomyDays" name="Autonomy (Days)" radius={[6, 6, 0, 0]}>
                  {autonomyData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={
                        entry.status === 'damaged'
                          ? '#EF4444'
                          : entry.status === 'low-battery'
                            ? '#F59E0B'
                            : '#10B981'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 flex flex-col justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Corridor Harvest Balance
            </h3>
            <p className="mb-3 text-[11px] text-slate-500">
              Combined live generation vs. load by highway corridor
            </p>
            <div className="space-y-3">
              {corridorSavings.map((c) => {
                const totalIn = c.solarW + c.windW;
                const surplus = totalIn - c.loadW;
                return (
                  <div
                    key={c.corridor}
                    className="rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-100/70 dark:bg-[#0B111E] p-3"
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-800 dark:text-slate-100">{c.corridor}</span>
                      <span className={`font-mono ${surplus >= 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
                        {surplus >= 0 ? `+${surplus.toFixed(1)}W` : `${surplus.toFixed(1)}W`}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-500">
                      <span>Solar {c.solarW}W</span>
                      <span>Wind {c.windW}W</span>
                      <span>Load {c.loadW}W</span>
                    </div>
                    <div className="mt-1.5 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
                      <div className="bg-amber-400 h-full" style={{ width: `${Math.min(100, (c.solarW / Math.max(1, totalIn)) * 100)}%` }} />
                      <div className="bg-cyan-400 h-full" style={{ width: `${Math.min(100, (c.windW / Math.max(1, totalIn)) * 100)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-3 flex items-center gap-2.5">
            <Fuel className="h-5 w-5 text-orange-500 shrink-0" />
            <div className="text-[11px]">
              <div className="font-bold text-orange-600 dark:text-orange-400">
                100% Off-Grid Highway Resilience
              </div>
              <div className="text-slate-600 dark:text-slate-400">
                {energySavedKwh.toFixed(1)} kWh avoided grid trenching & diesel genset costs.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="glass-card rounded-2xl p-3.5">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1.5 font-mono text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
        {value}
      </div>
      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{sub}</div>
    </div>
  );
}
