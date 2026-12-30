import { useState } from 'react';
import {
  AlertTriangle,
  BatteryWarning,
  Car,
  CloudRain,
  LightbulbOff,
  RotateCcw,
  Sliders,
  Sun,
  Wind,
} from 'lucide-react';
import type { EnvironmentState, Signboard } from '../types/fleet';
import { formatHourLabel } from '../utils/telemetry';

interface SimulatorPanelProps {
  environment: EnvironmentState;
  signboards: Signboard[];
  onUpdateEnv: (patch: Partial<EnvironmentState>) => void;
  onResetEnv: () => void;
  onTriggerVehiclePass: (signId: string) => void;
  onSimulateImpact: (signId: string) => void;
  onSimulateLedFault: (signId: string) => void;
  compact?: boolean;
}

export function SimulatorPanel({
  environment,
  signboards,
  onUpdateEnv,
  onResetEnv,
  onTriggerVehiclePass,
  onSimulateImpact,
  onSimulateLedFault,
  compact = false,
}: SimulatorPanelProps) {
  const [targetSignId, setTargetSignId] = useState(signboards[0]?.id || 'EV-NH275-01');

  return (
    <div className={`space-y-4 ${compact ? '' : 'glass-card rounded-2xl p-5'}`}>
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1F2937] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
              <Sliders className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Interactive Hardware & Weather Simulator
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Drag sliders to stress-test Solar PV, Micro-VAWT Wind, YL-83 Monsoon Rain, RCWL-0516 Radar & MPU6050 Impact alerts live.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-bold ${
                environment.manualOverride
                  ? 'bg-orange-500/20 text-orange-400 border border-orange-500/40'
                  : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
              }`}
            >
              {environment.manualOverride ? 'SIM OVERRIDE ACTIVE' : 'LIVE AUTO FEED'}
            </span>
            <button
              onClick={onResetEnv}
              className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#1F2937] px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-cyan-500"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Env
            </button>
          </div>
        </div>
      )}

      {/* Environment Sliders */}
      <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
        <EnvSlider
          icon={<Sun className="h-4 w-4 text-amber-400" />}
          label="Time of Day (Sun Position)"
          display={`${formatHourLabel(environment.timeOfDayHour)} hrs`}
          value={environment.timeOfDayHour}
          min={0}
          max={24}
          step={0.5}
          color="amber"
          onChange={(v) => onUpdateEnv({ manualOverride: true, timeOfDayHour: v })}
        />
        <EnvSlider
          icon={<CloudRain className="h-4 w-4 text-sky-400" />}
          label="Monsoon Rain / Fog Intensity"
          display={`${Math.round(environment.monsoonIntensityPct)}%`}
          value={environment.monsoonIntensityPct}
          min={0}
          max={100}
          step={1}
          color="cyan"
          onChange={(v) => onUpdateEnv({ manualOverride: true, monsoonIntensityPct: v })}
        />
        <EnvSlider
          icon={<Wind className="h-4 w-4 text-emerald-400" />}
          label="Wind Speed / Traffic Slipstream"
          display={`${Math.round(environment.windSpeedKmh)} km/h`}
          value={environment.windSpeedKmh}
          min={0}
          max={90}
          step={1}
          color="emerald"
          onChange={(v) => onUpdateEnv({ manualOverride: true, windSpeedKmh: v })}
        />
        <EnvSlider
          icon={<BatteryWarning className="h-4 w-4 text-orange-500" />}
          label="Battery Drain Stress Test"
          display={`${Math.round(environment.batteryDrainStressPct)}%`}
          value={environment.batteryDrainStressPct}
          min={0}
          max={100}
          step={5}
          color=""
          onChange={(v) => onUpdateEnv({ manualOverride: true, batteryDrainStressPct: v })}
        />
      </div>

      {/* Hardware Event Triggers */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-100/70 dark:bg-[#0B111E] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Target Signboard Event Injection
          </span>
          <select
            value={targetSignId}
            onChange={(e) => setTargetSignId(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-[#1F2937] bg-white dark:bg-[#111827] px-2.5 py-1 font-mono text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            {signboards.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} — {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
          <button
            onClick={() => onTriggerVehiclePass(targetSignId)}
            className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/45 bg-amber-500/15 py-2.5 px-3 text-xs font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-slate-950 transition-all"
          >
            <Car className="h-4 w-4" /> Trigger Passing Vehicle
          </button>
          <button
            onClick={() => onSimulateImpact(targetSignId)}
            className="flex items-center justify-center gap-2 rounded-xl border border-red-500/50 bg-red-500/15 py-2.5 px-3 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white transition-all"
          >
            <AlertTriangle className="h-4 w-4" /> Simulate Pole Collision
          </button>
          <button
            onClick={() => onSimulateLedFault(targetSignId)}
            className="flex items-center justify-center gap-2 rounded-xl border border-orange-500/45 bg-orange-500/15 py-2.5 px-3 text-xs font-bold text-orange-600 dark:text-orange-400 hover:bg-orange-500 hover:text-white transition-all"
          >
            <LightbulbOff className="h-4 w-4" /> Simulate LED Open-Circuit
          </button>
        </div>
      </div>

      {compact && (
        <button
          onClick={onResetEnv}
          className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-[#1F2937] py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-cyan-500"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset Environment to Live Auto
        </button>
      )}
    </div>
  );
}

function EnvSlider({
  icon,
  label,
  display,
  value,
  min,
  max,
  step,
  color,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  display: string;
  value: number;
  min: number;
  max: number;
  step: number;
  color: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-100/60 dark:bg-[#0B111E] p-3">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
          {icon}
          {label}
        </span>
        <span className="font-mono font-bold tabular-nums text-cyan-600 dark:text-cyan-400">
          {display}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`ev-slider ${color}`}
      />
    </div>
  );
}
