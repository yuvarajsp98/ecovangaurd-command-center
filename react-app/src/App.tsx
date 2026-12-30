import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  ChevronRight,
  Clock,
  Sliders,
  Sparkles,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import { CorridorMap } from './components/CorridorMap';
import { InspectorDrawer } from './components/InspectorDrawer';
import { Sidebar } from './components/Sidebar';
import { SimulatorPanel } from './components/SimulatorPanel';
import { ToastStack } from './components/ToastStack';
import { TopBar } from './components/TopBar';
import { createInitialFleetState, STORAGE_KEY } from './data/seedData';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SignboardsPage } from './pages/SignboardsPage';
import { TriagePage } from './pages/TriagePage';
import type {
  CorridorFilter,
  CorridorId,
  EnvironmentState,
  FleetState,
  NavTab,
  OperatingMode,
  RetrievalIncident,
  SignConfig,
  ToastMessage,
} from './types/fleet';
import { formatTimeIST, statusColorHex, statusLabel, stepSignboardTelemetry } from './utils/telemetry';

function loadInitialState(): FleetState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FleetState;
      if (parsed && Array.isArray(parsed.signboards) && parsed.signboards.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean seed state if storage unavailable or corrupted
  }
  return createInitialFleetState();
}

export default function App() {
  const [fleet, setFleet] = useState<FleetState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [corridorFilter, setCorridorFilter] = useState<CorridorFilter>('All');
  const [selectedSignId, setSelectedSignId] = useState<string | null>(null);
  const [floatingSimOpen, setFloatingSimOpen] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [clockText, setClockText] = useState(() => formatTimeIST());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Apply Dark Telemetry / Daylight Field theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  // Persist fleet state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fleet));
    } catch {
      // Ignore quota errors
    }
  }, [fleet]);

  // Toast helper
  const pushToast = useCallback(
    (title: string, description: string | undefined, variant: ToastMessage['variant'] = 'info') => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // Live 1s clock
  useEffect(() => {
    const id = setInterval(() => setClockText(formatTimeIST()), 1000);
    return () => clearInterval(id);
  }, []);

  // Close inspector drawer on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedSignId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Live 2s telemetry engine
  useEffect(() => {
    const id = setInterval(() => {
      const nowMs = Date.now();
      const label = formatTimeIST().slice(0, 8);
      setFleet((prev) => {
        const updatedSigns = prev.signboards.map((s) =>
          stepSignboardTelemetry(s, prev.environment, nowMs)
        );
        const avgSolar = Number(
          (updatedSigns.reduce((a, s) => a + s.telemetry.solarInputW, 0) / updatedSigns.length).toFixed(1)
        );
        const avgWind = Number(
          (updatedSigns.reduce((a, s) => a + s.telemetry.windInputW, 0) / updatedSigns.length).toFixed(1)
        );
        const avgLoad = Number(
          (updatedSigns.reduce((a, s) => a + s.telemetry.loadDrawW, 0) / updatedSigns.length).toFixed(1)
        );
        const avgBrightness = Math.round(
          updatedSigns.reduce((a, s) => a + s.telemetry.currentBrightnessPct, 0) / updatedSigns.length
        );
        const energyInc = 0.002;
        return {
          ...prev,
          signboards: updatedSigns,
          energySavedKwh: Number((prev.energySavedKwh + energyInc).toFixed(3)),
          dieselCostSavedInr: Math.round(prev.dieselCostSavedInr + energyInc * 726),
          streamHistory: [
            ...prev.streamHistory.slice(-17),
            { time: label, solarW: avgSolar, windW: avgWind, loadW: avgLoad, avgBrightness },
          ],
        };
      });
    }, 2000);
    return () => clearInterval(id);
  }, []);

  // Derived KPI counts
  const counts = useMemo(() => {
    const total = fleet.signboards.length;
    const healthy = fleet.signboards.filter((s) => s.status === 'healthy').length;
    const lowBattery = fleet.signboards.filter((s) => s.status === 'low-battery').length;
    const damaged = fleet.signboards.filter((s) => s.status === 'damaged').length;
    return { total, healthy, lowBattery, damaged };
  }, [fleet.signboards]);

  // Filtered signboards for search + corridor
  const visibleSignboards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fleet.signboards.filter((s) => {
      const corridorMatch = corridorFilter === 'All' || s.corridor === corridorFilter;
      if (!corridorMatch) return false;
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.corridor.toLowerCase().includes(q) ||
        s.signLabel.toLowerCase().includes(q)
      );
    });
  }, [fleet.signboards, searchQuery, corridorFilter]);

  const selectedSign = useMemo(
    () => fleet.signboards.find((s) => s.id === selectedSignId) ?? null,
    [fleet.signboards, selectedSignId]
  );

  // Handlers
  const appendLog = (prev: FleetState, target: string, action: string, status: 'ACK' | 'ALERT' | 'INFO') => [
    {
      id: `LOG-${Date.now().toString().slice(-5)}`,
      timestamp: new Date().toISOString(),
      target,
      action,
      operator: 'Control Desk',
      status,
    },
    ...prev.commandLogs.slice(0, 19),
  ];

  const handlePushConfig = (signId: string, configPatch: Partial<SignConfig>) => {
    setFleet((prev) => ({
      ...prev,
      signboards: prev.signboards.map((s) =>
        s.id === signId
          ? {
              ...s,
              config: {
                ...s.config,
                ...configPatch,
                configRevision: s.config.configRevision + 1,
                lastPushedAt: new Date().toISOString(),
              },
            }
          : s
      ),
      commandLogs: appendLog(
        prev,
        signId,
        `Pushed Config (Eco ${configPatch.ecoStandbyBrightnessPct}%, Boost ${configPatch.boostBrightnessPct}%, Hold ${configPatch.radarHoldTimerSec}s)`,
        'ACK'
      ),
    }));
    pushToast(`Config Pushed to ${signId}`, 'ESP32 ACK received via LoRa/LTE mesh.', 'success');
  };

  const handleRemoteAction = (signId: string, mode: OperatingMode) => {
    const rebootUntilMs = mode === 'rebooting' ? Date.now() + 4500 : undefined;
    setFleet((prev) => ({
      ...prev,
      signboards: prev.signboards.map((s) =>
        s.id === signId
          ? {
              ...s,
              mode,
              rebootUntilMs,
              telemetry: {
                ...s.telemetry,
                currentBrightnessPct:
                  mode === 'force-100'
                    ? 100
                    : mode === 'strobe'
                      ? 95
                      : mode === 'maintenance' || mode === 'rebooting'
                        ? 0
                        : s.telemetry.currentBrightnessPct,
              },
            }
          : s
      ),
      commandLogs: appendLog(prev, signId, `Remote mode switched → ${mode.toUpperCase()}`, 'ACK'),
    }));

    const modeLabels: Record<OperatingMode, string> = {
      'force-100': 'Forced 100% Illumination',
      strobe: 'Emergency Strobe Activated',
      auto: 'Reset to Auto Adaptive Mode',
      rebooting: 'ESP32 Soft-Reboot Initiated',
      maintenance: 'Marked Under Maintenance',
    };
    pushToast(
      `${signId}: ${modeLabels[mode]}`,
      mode === 'strobe' ? 'High-visibility hazard pulse active.' : 'Remote command acknowledged.',
      mode === 'strobe' ? 'warning' : 'success'
    );
  };

  const handleBulkCorridorAction = (corridor: CorridorId | 'All', mode: OperatingMode) => {
    let count = 0;
    setFleet((prev) => ({
      ...prev,
      signboards: prev.signboards.map((s) => {
        if (corridor !== 'All' && s.corridor !== corridor) return s;
        if (s.mode === 'maintenance') return s;
        count += 1;
        return {
          ...s,
          mode,
          telemetry: {
            ...s.telemetry,
            currentBrightnessPct: mode === 'force-100' ? 100 : mode === 'strobe' ? 95 : s.telemetry.currentBrightnessPct,
          },
        };
      }),
      commandLogs: appendLog(prev, corridor === 'All' ? 'ALL CORRIDORS' : corridor, `Bulk storm override → ${mode.toUpperCase()}`, 'ACK'),
    }));
    pushToast(
      `Bulk Command: ${mode.toUpperCase()}`,
      `Applied across ${count} active signboards on ${corridor === 'All' ? 'all highways' : corridor}.`,
      mode === 'strobe' ? 'warning' : 'success'
    );
  };

  const handleTriggerVehiclePass = (signId: string) => {
    setFleet((prev) => {
      const target = prev.signboards.find((s) => s.id === signId);
      if (!target) return prev;
      return {
        ...prev,
        signboards: prev.signboards.map((s) =>
          s.id === signId
            ? {
                ...s,
                telemetry: {
                  ...s.telemetry,
                  radarVehicleCount: s.telemetry.radarVehicleCount + 1,
                  radarHoldRemainingSec: s.config.radarHoldTimerSec,
                  currentBrightnessPct: s.ledOpenCircuitFault ? 0 : s.config.boostBrightnessPct,
                  vibrationG: Number((0.28 + Math.random() * 0.25).toFixed(2)),
                },
              }
            : s
        ),
        commandLogs: appendLog(prev, signId, `RCWL-0516 radar trigger — Boosted for ${target.config.radarHoldTimerSec}s`, 'INFO'),
      };
    });
    pushToast(`Vehicle Detected @ ${signId}`, 'RCWL-0516 Radar triggered boost hold timer.', 'info');
  };

  const handleSimulateImpact = (signId: string) => {
    const tilt = Number((22 + Math.random() * 14).toFixed(1));
    const gForce = Number((2.8 + Math.random() * 1.4).toFixed(2));
    setFleet((prev) => {
      const sign = prev.signboards.find((s) => s.id === signId);
      if (!sign) return prev;
      const newIncident: RetrievalIncident = {
        id: `INC-2026-${String(Math.floor(100 + Math.random() * 899))}`,
        signId: sign.id,
        signName: sign.name,
        corridor: sign.corridor,
        faultType: 'Tilt / Impact',
        severity: 'critical',
        detectedAt: new Date().toISOString(),
        gps: { ...sign.gps },
        kmMarker: sign.kmMarker,
        triggerReading: `MPU6050 Tilt ${tilt}° | Peak ${gForce}G`,
        stage: 1,
        assignedTech: 'Unassigned',
        spareParts: [],
        notes: 'Simulated collision impact event triggered from Command Center.',
        stageHistory: [
          {
            stage: 1,
            timestamp: new Date().toISOString(),
            actor: 'Auto-Triage Engine',
            note: `MPU6050 spike detected (${tilt}°, ${gForce}G). GPS pinpointed.`,
          },
        ],
      };
      return {
        ...prev,
        signboards: prev.signboards.map((s) =>
          s.id === signId
            ? {
                ...s,
                status: 'damaged',
                mode: 'strobe',
                faultReason: `MPU6050 Tilt ${tilt}° (>15° limit) — Simulated vehicle impact`,
                telemetry: { ...s.telemetry, poleTiltDeg: tilt, vibrationG: gForce },
              }
            : s
        ),
        incidents: [newIncident, ...prev.incidents],
        commandLogs: appendLog(prev, signId, `CRITICAL IMPACT: Tilt ${tilt}° / ${gForce}G`, 'ALERT'),
      };
    });
    pushToast(
      `CRITICAL: ${signId} Pole Impact!`,
      `MPU6050 tilt ${tilt}° (${gForce}G). Retrieval ticket created.`,
      'error'
    );
  };

  const handleSimulateLedFault = (signId: string) => {
    setFleet((prev) => {
      const sign = prev.signboards.find((s) => s.id === signId);
      if (!sign) return prev;
      const newIncident: RetrievalIncident = {
        id: `INC-2026-${String(Math.floor(100 + Math.random() * 899))}`,
        signId: sign.id,
        signName: sign.name,
        corridor: sign.corridor,
        faultType: 'LED Open-Circuit',
        severity: 'critical',
        detectedAt: new Date().toISOString(),
        gps: { ...sign.gps },
        kmMarker: sign.kmMarker,
        triggerReading: 'LED Current 0 mA @ night',
        stage: 1,
        assignedTech: 'Unassigned',
        spareParts: ['Amber LED Matrix Strip (24W)'],
        notes: 'Simulated LED driver/connector open-circuit.',
        stageHistory: [
          {
            stage: 1,
            timestamp: new Date().toISOString(),
            actor: 'Auto-Triage Engine',
            note: 'Nighttime current dropped to 0 mA.',
          },
        ],
      };
      return {
        ...prev,
        signboards: prev.signboards.map((s) =>
          s.id === signId
            ? {
                ...s,
                ledOpenCircuitFault: true,
                status: 'damaged',
                faultReason: 'LED Open-Circuit (0 mA draw at night)',
                telemetry: { ...s.telemetry, ledCurrentMa: 0, currentBrightnessPct: 0 },
              }
            : s
        ),
        incidents: [newIncident, ...prev.incidents],
        commandLogs: appendLog(prev, signId, 'CRITICAL: LED Open-Circuit 0 mA detected', 'ALERT'),
      };
    });
    pushToast(`LED Fault on ${signId}`, '0 mA open-circuit logged in Damage Triage.', 'error');
  };

  const handleUpdateIncident = (
    id: string,
    patch: Partial<RetrievalIncident>,
    logNote?: string
  ) => {
    setFleet((prev) => ({
      ...prev,
      incidents: prev.incidents.map((inc) => {
        if (inc.id !== id) return inc;
        const nextHistory = logNote
          ? [
              ...inc.stageHistory,
              {
                stage: patch.stage ?? inc.stage,
                timestamp: new Date().toISOString(),
                actor: 'Control Desk',
                note: logNote,
              },
            ]
          : inc.stageHistory;
        return { ...inc, ...patch, stageHistory: nextHistory };
      }),
    }));
    if (logNote) {
      pushToast(`Ticket ${id} Updated`, logNote, 'info');
    }
  };

  const handleVerifyRestore = (incidentId: string) => {
    const incident = fleet.incidents.find((i) => i.id === incidentId);
    if (!incident) return;

    setFleet((prev) => ({
      ...prev,
      incidents: prev.incidents.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              stage: 5,
              stageHistory: [
                ...inc.stageHistory,
                {
                  stage: 5,
                  timestamp: new Date().toISOString(),
                  actor: 'Control Desk',
                  note: 'Verified healthy telemetry & restored online.',
                },
              ],
            }
          : inc
      ),
      signboards: prev.signboards.map((s) =>
        s.id === incident.signId
          ? {
              ...s,
              mode: 'auto',
              status: 'healthy',
              faultReason: null,
              ledOpenCircuitFault: false,
              telemetry: {
                ...s.telemetry,
                poleTiltDeg: 0.4,
                vibrationG: 0.06,
                batterySocPct: Math.max(s.telemetry.batterySocPct, 78),
                batteryVoltageV: Math.max(s.telemetry.batteryVoltageV, 6.64),
                ledCurrentMa: 760,
                currentBrightnessPct: s.config.ecoStandbyBrightnessPct,
              },
            }
          : s
      ),
      commandLogs: appendLog(prev, incident.signId, `Restored to Working Condition (${incident.id})`, 'ACK'),
    }));

    pushToast(
      `${incident.signId} Restored Online`,
      'Tilt reset, LED verified nominal, status returned to Optimal.',
      'success'
    );
  };

  const handleUpdateEnv = (patch: Partial<EnvironmentState>) => {
    setFleet((prev) => ({
      ...prev,
      environment: { ...prev.environment, ...patch },
    }));
  };

  const handleResetEnv = () => {
    setFleet((prev) => ({
      ...prev,
      environment: {
        manualOverride: false,
        timeOfDayHour: 23.2,
        monsoonIntensityPct: 32,
        windSpeedKmh: 28,
        batteryDrainStressPct: 0,
      },
    }));
    pushToast('Simulator Reset', 'Returned fleet to live ambient telemetry feed.', 'info');
  };

  const handleResetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setFleet(createInitialFleetState());
    setSelectedSignId(null);
    setCorridorFilter('All');
    setSearchQuery('');
    pushToast('Demo Data Reset', 'Restored initial 12-pole NH-275 Mysuru fleet seed.', 'warning');
  };

  // Fleet aggregates for Overview sidebar cards
  const totalSolar = fleet.signboards.reduce((a, s) => a + s.telemetry.solarInputW, 0);
  const totalWind = fleet.signboards.reduce((a, s) => a + s.telemetry.windInputW, 0);
  const avgAutonomy =
    fleet.signboards.reduce((a, s) => a + s.telemetry.monsoonAutonomyDays, 0) /
    Math.max(1, fleet.signboards.length);
  const criticalIncidents = fleet.incidents.filter((i) => i.stage < 5);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F1F5F9] dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        damagedCount={counts.damaged}
        lowBatteryCount={counts.lowBattery}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          totalSigns={counts.total}
          healthyCount={counts.healthy}
          lowBatteryCount={counts.lowBattery}
          damagedCount={counts.damaged}
          energySavedKwh={fleet.energySavedKwh}
          dieselCostSavedInr={fleet.dieselCostSavedInr}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          corridorFilter={corridorFilter}
          onCorridorChange={setCorridorFilter}
          clockText={clockText}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          onResetDemo={handleResetDemoData}
        />

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto p-3.5 lg:p-5 space-y-4">
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-8">
                  <CorridorMap
                    signboards={visibleSignboards}
                    selectedSignId={selectedSignId}
                    corridorFilter={corridorFilter}
                    onSelectSign={setSelectedSignId}
                    onBulkCorridorAction={handleBulkCorridorAction}
                  />
                </div>

                {/* Right Operational Column */}
                <div className="xl:col-span-4 flex flex-col gap-4">
                  {/* Live Fleet Energy Card */}
                  <div className="glass-card rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Hybrid Fleet Generation
                      </span>
                      <span className="flex items-center gap-1 font-mono text-[10px] font-bold text-emerald-500">
                        <Activity className="h-3 w-3" /> 100% Off-Grid
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                      <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-2.5">
                        <Sun className="h-3.5 w-3.5 text-amber-400 mb-1" />
                        <div className="text-sm font-extrabold text-amber-500">{totalSolar.toFixed(1)}W</div>
                        <div className="text-[9px] text-slate-500">Solar Array</div>
                      </div>
                      <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-2.5">
                        <Wind className="h-3.5 w-3.5 text-cyan-400 mb-1" />
                        <div className="text-sm font-extrabold text-cyan-400">{totalWind.toFixed(1)}W</div>
                        <div className="text-[9px] text-slate-500">Micro-VAWT</div>
                      </div>
                      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-2.5">
                        <BatteryCharging className="h-3.5 w-3.5 text-emerald-400 mb-1" />
                        <div className="text-sm font-extrabold text-emerald-400">{avgAutonomy.toFixed(1)}d</div>
                        <div className="text-[9px] text-slate-500">Autonomy</div>
                      </div>
                    </div>
                  </div>

                  {/* Active Fault & Triage Queue */}
                  <div className="glass-card rounded-2xl p-4 flex-1 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
                        Active Fault Queue ({criticalIncidents.length})
                      </span>
                      <button
                        onClick={() => setActiveTab('triage')}
                        className="flex items-center gap-0.5 text-[11px] font-bold text-orange-500 hover:underline"
                      >
                        Open Pipeline <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2 max-h-[250px] overflow-y-auto pr-0.5">
                      {criticalIncidents.length === 0 ? (
                        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-6 text-center text-xs font-semibold text-emerald-500">
                          All 12 signboards operating nominally
                        </div>
                      ) : (
                        criticalIncidents.map((inc) => (
                          <button
                            key={inc.id}
                            onClick={() => setSelectedSignId(inc.signId)}
                            className={`w-full text-left rounded-xl border p-2.5 transition-all hover:scale-[1.01] ${
                              inc.severity === 'critical'
                                ? 'border-red-500/40 bg-red-500/10'
                                : 'border-amber-500/35 bg-amber-500/10'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-extrabold text-slate-900 dark:text-white">
                                {inc.signId}
                              </span>
                              <span className="rounded bg-black/25 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-white">
                                Stage {inc.stage}/5
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                              {inc.faultType} — {inc.signName}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                              {inc.triggerReading} • {inc.assignedTech}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom row: Compact Fleet Strip + Command Log */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="glass-card rounded-2xl p-4 xl:col-span-8">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Quick Pole Telemetry ({visibleSignboards.length})
                    </h3>
                    <button
                      onClick={() => setActiveTab('signboards')}
                      className="text-[11px] font-bold text-orange-500 hover:underline"
                    >
                      View All Grid / Table
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {visibleSignboards.map((s) => {
                      const col = statusColorHex(s.status);
                      return (
                        <button
                          key={s.id}
                          onClick={() => setSelectedSignId(s.id)}
                          className="rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-100/60 dark:bg-[#0B111E] p-2.5 text-left hover:border-orange-500/50 transition-all"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[11px] font-bold text-slate-900 dark:text-white truncate">
                              {s.id.replace('EV-', '')}
                            </span>
                            <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: col }} />
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-slate-500">{statusLabel(s.status)}</div>
                          <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] tabular-nums">
                            <span className="text-emerald-500 font-bold">{Math.round(s.telemetry.batterySocPct)}%</span>
                            <span className="text-orange-500 font-bold">{s.telemetry.currentBrightnessPct}%</span>
                            <span className={Math.abs(s.telemetry.poleTiltDeg) > 15 ? 'text-red-500 font-bold' : 'text-cyan-400'}>
                              {s.telemetry.poleTiltDeg.toFixed(1)}°
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Command Audit Log */}
                <div className="glass-card rounded-2xl p-4 xl:col-span-4">
                  <div className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-cyan-400" />
                    Recent Command & Fault Log
                  </div>
                  <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
                    {fleet.commandLogs.slice(0, 8).map((log) => (
                      <div
                        key={log.id}
                        className="rounded-lg border border-slate-200/70 dark:border-[#1F2937] bg-slate-100/50 dark:bg-[#0B111E] px-2.5 py-2 text-[11px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-orange-500">{log.target}</span>
                          <span
                            className={`rounded px-1.5 py-0.2 font-mono text-[9px] font-bold ${
                              log.status === 'ALERT'
                                ? 'bg-red-500/20 text-red-400'
                                : log.status === 'ACK'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : 'bg-cyan-500/20 text-cyan-400'
                            }`}
                          >
                            {log.status}
                          </span>
                        </div>
                        <div className="mt-0.5 text-slate-600 dark:text-slate-300 leading-snug">
                          {log.action}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'signboards' && (
            <SignboardsPage
              signboards={visibleSignboards}
              onSelectSign={setSelectedSignId}
              onRemoteAction={handleRemoteAction}
            />
          )}

          {activeTab === 'triage' && (
            <TriagePage
              signboards={fleet.signboards}
              incidents={fleet.incidents}
              onSimulateImpact={handleSimulateImpact}
              onUpdateIncident={handleUpdateIncident}
              onVerifyRestore={handleVerifyRestore}
              onSelectSign={setSelectedSignId}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsPage
              signboards={visibleSignboards.length > 0 ? visibleSignboards : fleet.signboards}
              streamHistory={fleet.streamHistory}
              environment={fleet.environment}
              energySavedKwh={fleet.energySavedKwh}
              dieselCostSavedInr={fleet.dieselCostSavedInr}
            />
          )}

          {activeTab === 'simulator' && (
            <SimulatorPanel
              environment={fleet.environment}
              signboards={fleet.signboards}
              onUpdateEnv={handleUpdateEnv}
              onResetEnv={handleResetEnv}
              onTriggerVehiclePass={handleTriggerVehiclePass}
              onSimulateImpact={handleSimulateImpact}
              onSimulateLedFault={handleSimulateLedFault}
            />
          )}
        </main>
      </div>

      {/* Slide-Over Digital Twin Inspector Drawer */}
      <InspectorDrawer
        sign={selectedSign}
        onClose={() => setSelectedSignId(null)}
        onPushConfig={handlePushConfig}
        onRemoteAction={handleRemoteAction}
        onTriggerVehiclePass={handleTriggerVehiclePass}
        onSimulateImpact={handleSimulateImpact}
      />

      {/* Floating Live Field Simulator Toggle Pill */}
      {activeTab !== 'simulator' && (
        <div className="fixed bottom-4 right-4 z-40">
          {floatingSimOpen ? (
            <div className="w-[330px] max-w-[calc(100vw-2rem)] rounded-2xl border border-cyan-500/40 glass-card shadow-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                  <Sparkles className="h-4 w-4 text-cyan-400" />
                  Live Field Simulator
                </span>
                <button
                  onClick={() => setFloatingSimOpen(false)}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-500/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <SimulatorPanel
                compact
                environment={fleet.environment}
                signboards={fleet.signboards}
                onUpdateEnv={handleUpdateEnv}
                onResetEnv={handleResetEnv}
                onTriggerVehiclePass={handleTriggerVehiclePass}
                onSimulateImpact={handleSimulateImpact}
                onSimulateLedFault={handleSimulateLedFault}
              />
            </div>
          ) : (
            <button
              onClick={() => setFloatingSimOpen(true)}
              className="flex items-center gap-2 rounded-full border border-cyan-500/45 bg-[#0B111E]/95 px-4 py-2.5 text-xs font-bold text-cyan-300 shadow-glow-cyan hover:border-orange-500 hover:text-orange-300 transition-all backdrop-blur-md"
            >
              <Sliders className="h-3.5 w-3.5" />
              Live Simulator
              {fleet.environment.manualOverride && (
                <span className="h-2 w-2 rounded-full bg-orange-400 animate-pulse" />
              )}
            </button>
          )}
        </div>
      )}

      {/* Toasts */}
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
