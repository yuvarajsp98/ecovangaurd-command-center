import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Car,
  CloudRain,
  Compass,
  Cpu,
  Lightbulb,
  MapPin,
  Power,
  Radar,
  RefreshCw,
  Send,
  ShieldAlert,
  Sun,
  Wind,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type { FogSensitivity, OperatingMode, SignConfig, Signboard } from '../types/fleet';
import { statusColorHex, statusLabel } from '../utils/telemetry';
import { DigitalTwinSign } from './DigitalTwinSign';
import { EnergyFlowMini } from './EnergyFlowMini';

interface InspectorDrawerProps {
  sign: Signboard | null;
  onClose: () => void;
  onPushConfig: (signId: string, config: Partial<SignConfig>) => void;
  onRemoteAction: (signId: string, mode: OperatingMode) => void;
  onTriggerVehiclePass: (signId: string) => void;
  onSimulateImpact: (signId: string) => void;
}

export function InspectorDrawer({
  sign,
  onClose,
  onPushConfig,
  onRemoteAction,
  onTriggerVehiclePass,
  onSimulateImpact,
}: InspectorDrawerProps) {
  const [draft, setDraft] = useState<SignConfig | null>(null);
  const [pushing, setPushing] = useState(false);

  useEffect(() => {
    if (sign) {
      setDraft({ ...sign.config });
    }
  }, [sign?.id, sign?.config.configRevision]);

  if (!sign || !draft) return null;

  const t = sign.telemetry;
  const color = statusColorHex(sign.status);

  const handlePush = () => {
    setPushing(true);
    setTimeout(() => {
      onPushConfig(sign.id, {
        ecoStandbyBrightnessPct: draft.ecoStandbyBrightnessPct,
        boostBrightnessPct: draft.boostBrightnessPct,
        radarHoldTimerSec: draft.radarHoldTimerSec,
        lowBatteryThresholdPct: draft.lowBatteryThresholdPct,
        rainFogSensitivity: draft.rainFogSensitivity,
      });
      setPushing(false);
    }, 320);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/55 backdrop-blur-[2px]" onClick={onClose} />

      {/* Drawer panel */}
      <aside className="relative z-10 flex h-full w-full max-w-[490px] flex-col border-l border-slate-200 dark:border-[#1F2937] bg-white dark:bg-[#0D1321] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-[#1F2937] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-extrabold text-slate-900 dark:text-white">
                {sign.id}
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: `${color}22`, color }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                {statusLabel(sign.status)}
              </span>
            </div>
            <p className="mt-0.5 truncate text-sm font-medium text-slate-600 dark:text-slate-300">
              {sign.name}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3 text-orange-500" />
                {sign.gps.lat.toFixed(4)}°N, {sign.gps.lng.toFixed(4)}°E
              </span>
              <span>{sign.corridor} • km {sign.kmMarker}</span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-[#1F2937] p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-white"
            aria-label="Close inspector"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Active fault alert banner */}
          {sign.faultReason && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/45 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
              <div>
                <div className="font-bold uppercase tracking-wide text-[10px] text-red-500">
                  Active Telemetry Anomaly
                </div>
                <p className="mt-0.5">{sign.faultReason}</p>
              </div>
            </div>
          )}

          {/* Live Visual Digital Twin */}
          <DigitalTwinSign sign={sign} />

          {/* Energy Flow Diagram */}
          <EnergyFlowMini sign={sign} />

          {/* Instant Remote Action Controls */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Instant Remote Controls
              </h3>
              <span className="font-mono text-[10px] text-cyan-500">
                MODE: {sign.mode.toUpperCase()}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <ActionButton
                icon={<Zap className="h-3.5 w-3.5" />}
                label="Force 100%"
                active={sign.mode === 'force-100'}
                tone="orange"
                onClick={() => onRemoteAction(sign.id, 'force-100')}
              />
              <ActionButton
                icon={<ShieldAlert className="h-3.5 w-3.5" />}
                label="Emergency Strobe"
                active={sign.mode === 'strobe'}
                tone="red"
                onClick={() => onRemoteAction(sign.id, 'strobe')}
              />
              <ActionButton
                icon={<Power className="h-3.5 w-3.5" />}
                label="Auto Adaptive"
                active={sign.mode === 'auto'}
                tone="emerald"
                onClick={() => onRemoteAction(sign.id, 'auto')}
              />
              <ActionButton
                icon={<RefreshCw className={`h-3.5 w-3.5 ${sign.mode === 'rebooting' ? 'animate-spin' : ''}`} />}
                label="ESP32 Reboot"
                active={sign.mode === 'rebooting'}
                tone="cyan"
                onClick={() => onRemoteAction(sign.id, 'rebooting')}
              />
              <ActionButton
                icon={<Wrench className="h-3.5 w-3.5" />}
                label="Maintenance"
                active={sign.mode === 'maintenance'}
                tone="slate"
                onClick={() => onRemoteAction(sign.id, 'maintenance')}
              />
              <ActionButton
                icon={<Car className="h-3.5 w-3.5" />}
                label="Test Radar Car"
                active={t.radarHoldRemainingSec > 0}
                tone="amber"
                onClick={() => onTriggerVehiclePass(sign.id)}
              />
            </div>
          </section>

          {/* Power & Sensor Telemetry Grid */}
          <section>
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Live Sensor Telemetry (2s Refresh)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <MetricTile
                icon={<BatteryCharging className="h-3.5 w-3.5 text-emerald-500" />}
                label="2S LiFePO4 Pack"
                value={`${t.batteryVoltageV.toFixed(2)} V`}
                sub={`SoC ${t.batterySocPct.toFixed(1)}% • ${t.monsoonAutonomyDays.toFixed(1)}d autonomy`}
                highlight={t.batterySocPct < sign.config.lowBatteryThresholdPct ? 'amber' : undefined}
              />
              <MetricTile
                icon={<Sun className="h-3.5 w-3.5 text-amber-400" />}
                label="Solar PV Input"
                value={`${t.solarInputW.toFixed(1)} W`}
                sub={`Ambient: ${Math.round(t.ambientLux)} lux (${t.ambientLux < 350 ? 'Night' : 'Day'})`}
              />
              <MetricTile
                icon={<Wind className="h-3.5 w-3.5 text-cyan-400" />}
                label="Micro-VAWT Wind"
                value={`${t.windInputW.toFixed(1)} W`}
                sub={`Enclosure: ${t.internalTempC.toFixed(1)}°C`}
              />
              <MetricTile
                icon={<Lightbulb className="h-3.5 w-3.5 text-orange-500" />}
                label="LED Strip Draw"
                value={`${t.ledCurrentMa} mA`}
                sub={`Output: ${t.currentBrightnessPct}%`}
                highlight={sign.ledOpenCircuitFault ? 'red' : undefined}
              />
              <MetricTile
                icon={<Radar className="h-3.5 w-3.5 text-orange-400" />}
                label="RCWL-0516 Radar"
                value={`${t.radarVehicleCount.toLocaleString()} cars`}
                sub={t.radarHoldRemainingSec > 0 ? `BOOST HOLD: ${t.radarHoldRemainingSec}s` : 'Standby Ready'}
                highlight={t.radarHoldRemainingSec > 0 ? 'orange' : undefined}
              />
              <MetricTile
                icon={<CloudRain className="h-3.5 w-3.5 text-sky-400" />}
                label="YL-83 Rain / Fog"
                value={`${t.rainMoisturePct}%`}
                sub={`Sens: ${sign.config.rainFogSensitivity}`}
              />
              <MetricTile
                icon={<Compass className="h-3.5 w-3.5 text-emerald-400" />}
                label="MPU6050 Tilt / G"
                value={`${t.poleTiltDeg.toFixed(1)}°`}
                sub={`Vibration: ${t.vibrationG.toFixed(2)} G`}
                highlight={Math.abs(t.poleTiltDeg) > 15 ? 'red' : undefined}
              />
              <MetricTile
                icon={<Cpu className="h-3.5 w-3.5 text-cyan-400" />}
                label="ESP32 Heartbeat"
                value={`${t.lastHeartbeatSecAgo}s ago`}
                sub={`${t.firmwareVersion} • ${t.signalRssiDbm} dBm`}
              />
            </div>
          </section>

          {/* Editable Remote Parameters */}
          <section className="rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-50/90 dark:bg-[#111827] p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                Remote Parameter Editor
              </h3>
              <span className="font-mono text-[10px] text-slate-400">
                rev.{sign.config.configRevision}
              </span>
            </div>

            <SliderField
              label="Eco Standby Brightness"
              value={draft.ecoStandbyBrightnessPct}
              unit="%"
              min={5}
              max={50}
              color=""
              onChange={(v) => setDraft({ ...draft, ecoStandbyBrightnessPct: v })}
            />
            <SliderField
              label="Vehicle / Fog Boost Brightness"
              value={draft.boostBrightnessPct}
              unit="%"
              min={60}
              max={100}
              color="amber"
              onChange={(v) => setDraft({ ...draft, boostBrightnessPct: v })}
            />
            <SliderField
              label="Radar Hold Timer"
              value={draft.radarHoldTimerSec}
              unit="s"
              min={5}
              max={60}
              color="cyan"
              onChange={(v) => setDraft({ ...draft, radarHoldTimerSec: v })}
            />
            <SliderField
              label="Low-Battery Failsafe Threshold"
              value={draft.lowBatteryThresholdPct}
              unit="%"
              min={10}
              max={30}
              color="emerald"
              onChange={(v) => setDraft({ ...draft, lowBatteryThresholdPct: v })}
            />

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Rain / Fog Auto-Boost Sensitivity
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Low', 'Medium', 'High'] as FogSensitivity[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDraft({ ...draft, rainFogSensitivity: lvl })}
                    className={`rounded-lg border py-1.5 text-xs font-semibold transition-all ${
                      draft.rainFogSensitivity === lvl
                        ? 'border-orange-500 bg-orange-500 text-white shadow-sm'
                        : 'border-slate-300 dark:border-[#1F2937] bg-white dark:bg-[#0B111E] text-slate-600 dark:text-slate-300 hover:border-orange-500/50'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handlePush}
              disabled={pushing}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 py-2.5 text-sm font-bold text-white shadow-glow-orange hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-60"
            >
              <Send className={`h-4 w-4 ${pushing ? 'animate-pulse' : ''}`} />
              {pushing ? 'Transmitting to ESP32...' : 'Push Config to ESP32'}
            </button>
          </section>

          {/* Simulate pole impact quick trigger */}
          {sign.status !== 'damaged' && (
            <button
              onClick={() => onSimulateImpact(sign.id)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 py-2 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-500/20 transition-colors"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Simulate Pole Impact / Damage on {sign.id}
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

function ActionButton({
  icon,
  label,
  active,
  tone,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  tone: 'orange' | 'red' | 'emerald' | 'cyan' | 'slate' | 'amber';
  onClick: () => void;
}) {
  const activeStyle = {
    orange: 'border-orange-500 bg-orange-500 text-white shadow-glow-orange',
    red: 'border-red-500 bg-red-600 text-white shadow-glow-crimson',
    emerald: 'border-emerald-500 bg-emerald-600 text-white shadow-glow-emerald',
    cyan: 'border-cyan-500 bg-cyan-600 text-white shadow-glow-cyan',
    amber: 'border-amber-500 bg-amber-500 text-slate-950',
    slate: 'border-slate-500 bg-slate-600 text-white',
  }[tone];

  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-semibold transition-all ${
        active
          ? activeStyle
          : 'border-slate-200 dark:border-[#1F2937] bg-slate-100/80 dark:bg-[#111827] text-slate-700 dark:text-slate-300 hover:border-orange-500/40 hover:text-slate-900 dark:hover:text-white'
      }`}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}

function MetricTile({
  icon,
  label,
  value,
  sub,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  highlight?: 'red' | 'amber' | 'orange';
}) {
  const borderClass =
    highlight === 'red'
      ? 'border-red-500/50 bg-red-500/10'
      : highlight === 'amber'
        ? 'border-amber-500/45 bg-amber-500/10'
        : highlight === 'orange'
          ? 'border-orange-500/45 bg-orange-500/10'
          : 'border-slate-200 dark:border-[#1F2937] bg-slate-100/60 dark:bg-[#111827]/90';

  return (
    <div className={`rounded-xl border p-2.5 ${borderClass}`}>
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
        {value}
      </div>
      <div className="mt-0.5 truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
        {sub}
      </div>
    </div>
  );
}

function SliderField({
  label,
  value,
  unit,
  min,
  max,
  color,
  onChange,
}: {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  color: string;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
        <span className="font-mono font-bold tabular-nums text-orange-600 dark:text-orange-400">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`ev-slider ${color}`}
      />
    </div>
  );
}
