import { useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Kanban,
  MapPin,
  Plus,
  UserCheck,
  Wrench,
  Zap,
} from 'lucide-react';
import { FIELD_TECHNICIANS, RETRIEVAL_STAGES, SPARE_PART_CATALOG } from '../data/seedData';
import type { RetrievalIncident, RetrievalStage, Signboard } from '../types/fleet';

interface TriagePageProps {
  signboards: Signboard[];
  incidents: RetrievalIncident[];
  onSimulateImpact: (signId: string) => void;
  onUpdateIncident: (id: string, patch: Partial<RetrievalIncident>, logNote?: string) => void;
  onVerifyRestore: (incidentId: string) => void;
  onSelectSign: (id: string) => void;
}

export function TriagePage({
  signboards,
  incidents,
  onSimulateImpact,
  onUpdateIncident,
  onVerifyRestore,
  onSelectSign,
}: TriagePageProps) {
  const [view, setView] = useState<'kanban' | 'timeline'>('kanban');
  const [targetSignId, setTargetSignId] = useState<string>(
    signboards.find((s) => s.status === 'healthy')?.id || signboards[0]?.id || ''
  );
  const [expandedId, setExpandedId] = useState<string | null>(incidents[0]?.id ?? null);

  const healthySigns = signboards.filter((s) => s.status === 'healthy');

  const stageStyle = (stage: RetrievalStage) => {
    switch (stage) {
      case 1:
        return 'border-red-500/45 bg-red-500/10 text-red-500';
      case 2:
        return 'border-orange-500/45 bg-orange-500/10 text-orange-500';
      case 3:
        return 'border-amber-500/45 bg-amber-500/10 text-amber-500';
      case 4:
        return 'border-cyan-500/45 bg-cyan-500/10 text-cyan-500';
      case 5:
        return 'border-emerald-500/45 bg-emerald-500/10 text-emerald-500';
    }
  };

  return (
    <div className="space-y-4">
      {/* Automated Anomaly Banner & Simulate Impact Control */}
      <div className="glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/15 text-red-500">
            <AlertOctagon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Broken Signage Tracking & 5-Stage Retrieval Pipeline
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Auto-flags MPU6050 Tilt &gt; 15° • LED Open-Circuit 0 mA at night • Battery &lt; 15% • Heartbeat Offline &gt; 10m
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={targetSignId}
            onChange={(e) => setTargetSignId(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-[#1F2937] bg-white dark:bg-[#111827] px-2.5 py-2 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            {(healthySigns.length > 0 ? healthySigns : signboards).map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} — {s.name}
              </option>
            ))}
          </select>

          <button
            onClick={() => targetSignId && onSimulateImpact(targetSignId)}
            className="flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white shadow-glow-crimson hover:bg-red-500 transition-colors"
          >
            <Zap className="h-3.5 w-3.5" />
            Simulate Pole Impact / Damage
          </button>

          <div className="flex rounded-lg border border-slate-200 dark:border-[#1F2937] p-0.5 bg-slate-100/70 dark:bg-[#111827]">
            <button
              onClick={() => setView('kanban')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                view === 'kanban' ? 'bg-orange-500 text-white' : 'text-slate-500'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" /> Kanban
            </button>
            <button
              onClick={() => setView('timeline')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                view === 'timeline' ? 'bg-orange-500 text-white' : 'text-slate-500'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" /> Timeline
            </button>
          </div>
        </div>
      </div>

      {/* Kanban 5-Stage Board */}
      {view === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          {RETRIEVAL_STAGES.map((col) => {
            const colItems = incidents.filter((inc) => inc.stage === col.stage);
            return (
              <div
                key={col.stage}
                className="glass-card rounded-2xl p-3 flex flex-col gap-2.5 min-h-[280px]"
              >
                <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-[#1F2937] pb-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border font-mono text-[10px] font-bold ${stageStyle(col.stage)}`}
                    >
                      {col.stage}
                    </span>
                    <span className="truncate text-[11px] font-bold text-slate-800 dark:text-slate-100">
                      {col.short}
                    </span>
                  </div>
                  <span className="rounded-full bg-slate-200/80 dark:bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    {colItems.length}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5">
                  {colItems.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300/60 dark:border-[#1F2937] py-8 text-center text-[11px] text-slate-400">
                      No tickets in stage
                    </div>
                  ) : (
                    colItems.map((inc) => (
                      <IncidentCard
                        key={inc.id}
                        incident={inc}
                        expanded={expandedId === inc.id}
                        onToggleExpand={() => setExpandedId(expandedId === inc.id ? null : inc.id)}
                        onUpdateIncident={onUpdateIncident}
                        onVerifyRestore={onVerifyRestore}
                        onSelectSign={onSelectSign}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Timeline View */
        <div className="space-y-3">
          {incidents.map((inc) => (
            <div key={inc.id} className="glass-card rounded-2xl p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-400">{inc.id}</span>
                    <button
                      onClick={() => onSelectSign(inc.signId)}
                      className="font-mono text-sm font-extrabold text-orange-500 hover:underline"
                    >
                      {inc.signId}
                    </button>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {inc.signName}
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${stageStyle(inc.stage)}`}>
                      Stage {inc.stage} / 5
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-500">
                    <span>{inc.faultType}: {inc.triggerReading}</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-orange-500" />
                      {inc.gps.lat.toFixed(4)}°N, {inc.gps.lng.toFixed(4)}°E (km {inc.kmMarker})
                    </span>
                    <span className="flex items-center gap-1">
                      <UserCheck className="h-3 w-3 text-cyan-500" />
                      {inc.assignedTech}
                    </span>
                  </div>
                </div>

                {inc.stage < 5 ? (
                  <button
                    onClick={() =>
                      inc.stage === 4
                        ? onVerifyRestore(inc.id)
                        : onUpdateIncident(
                            inc.id,
                            { stage: (inc.stage + 1) as RetrievalStage },
                            `Advanced to stage ${inc.stage + 1}`
                          )
                    }
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white ${
                      inc.stage === 4
                        ? 'bg-emerald-600 hover:bg-emerald-500'
                        : 'bg-orange-500 hover:bg-orange-400'
                    }`}
                  >
                    {inc.stage === 4 ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verify & Restore Online
                      </>
                    ) : (
                      <>
                        Advance Stage <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-500">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Restored
                  </span>
                )}
              </div>

              {/* Stage Progress Bar */}
              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {RETRIEVAL_STAGES.map((st) => (
                  <div
                    key={st.stage}
                    className={`h-1.5 rounded-full ${
                      st.stage <= inc.stage ? 'bg-orange-500' : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                ))}
              </div>

              {/* Audit history */}
              <div className="mt-3 space-y-1.5 border-l-2 border-slate-200 dark:border-[#1F2937] pl-3">
                {inc.stageHistory.map((h, i) => (
                  <div key={i} className="text-[11px] flex flex-wrap items-center gap-2">
                    <span className="font-mono text-slate-400 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(h.timestamp).toLocaleTimeString('en-IN', { hour12: false })}
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{h.actor}:</span>
                    <span className="text-slate-500 dark:text-slate-400">{h.note}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function IncidentCard({
  incident,
  expanded,
  onToggleExpand,
  onUpdateIncident,
  onVerifyRestore,
  onSelectSign,
}: {
  incident: RetrievalIncident;
  expanded: boolean;
  onToggleExpand: () => void;
  onUpdateIncident: (id: string, patch: Partial<RetrievalIncident>, logNote?: string) => void;
  onVerifyRestore: (incidentId: string) => void;
  onSelectSign: (id: string) => void;
}) {
  const [customPart, setCustomPart] = useState('');

  const togglePart = (part: string) => {
    const exists = incident.spareParts.includes(part);
    const next = exists
      ? incident.spareParts.filter((p) => p !== part)
      : [...incident.spareParts, part];
    onUpdateIncident(incident.id, { spareParts: next });
  };

  const addCustomPart = () => {
    const trimmed = customPart.trim();
    if (!trimmed) return;
    if (!incident.spareParts.includes(trimmed)) {
      onUpdateIncident(incident.id, { spareParts: [...incident.spareParts, trimmed] });
    }
    setCustomPart('');
  };

  return (
    <div
      className={`rounded-xl border p-2.5 transition-all ${
        incident.stage === 5
          ? 'border-emerald-500/30 bg-emerald-500/5'
          : incident.severity === 'critical'
            ? 'border-red-500/35 bg-white dark:bg-[#0B111E]'
            : 'border-amber-500/35 bg-white dark:bg-[#0B111E]'
      }`}
    >
      <div className="flex items-start justify-between gap-1.5">
        <div>
          <button
            onClick={() => onSelectSign(incident.signId)}
            className="font-mono text-xs font-extrabold text-orange-500 hover:underline"
          >
            {incident.signId}
          </button>
          <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 leading-tight">
            {incident.faultType}
          </div>
        </div>
        <button
          onClick={onToggleExpand}
          className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
        >
          {expanded ? 'Hide' : 'Edit'}
        </button>
      </div>

      <p className="mt-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
        {incident.triggerReading}
      </p>

      <div className="mt-1.5 flex items-center gap-1 text-[10px] text-slate-500">
        <UserCheck className="h-3 w-3 text-cyan-500 shrink-0" />
        <span className="truncate">{incident.assignedTech}</span>
      </div>

      {incident.spareParts.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {incident.spareParts.map((part) => (
            <span
              key={part}
              className="inline-flex items-center gap-1 rounded bg-slate-200/80 dark:bg-slate-800 px-1.5 py-0.5 text-[9px] font-medium text-slate-700 dark:text-slate-300"
            >
              <Wrench className="h-2.5 w-2.5 text-orange-400" />
              {part}
            </span>
          ))}
        </div>
      )}

      {expanded && (
        <div className="mt-2.5 space-y-2 border-t border-slate-200 dark:border-[#1F2937] pt-2.5">
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Assign Technician
            </label>
            <select
              value={incident.assignedTech}
              onChange={(e) =>
                onUpdateIncident(
                  incident.id,
                  { assignedTech: e.target.value },
                  `Assigned ${e.target.value}`
                )
              }
              className="mt-0.5 w-full rounded-md border border-slate-300 dark:border-[#1F2937] bg-white dark:bg-[#111827] px-2 py-1 text-[11px] text-slate-800 dark:text-slate-100"
            >
              {FIELD_TECHNICIANS.map((tech) => (
                <option key={tech} value={tech}>
                  {tech}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Spare Parts Replaced
            </label>
            <div className="mt-1 max-h-24 overflow-y-auto space-y-1 pr-1">
              {SPARE_PART_CATALOG.slice(0, 6).map((part) => (
                <label key={part} className="flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={incident.spareParts.includes(part)}
                    onChange={() => togglePart(part)}
                    className="accent-orange-500 rounded"
                  />
                  <span className="truncate">{part}</span>
                </label>
              ))}
            </div>
            <div className="mt-1.5 flex gap-1">
              <input
                type="text"
                value={customPart}
                onChange={(e) => setCustomPart(e.target.value)}
                placeholder="Other part..."
                className="flex-1 min-w-0 rounded-md border border-slate-300 dark:border-[#1F2937] bg-white dark:bg-[#111827] px-2 py-1 text-[10px]"
              />
              <button
                onClick={addCustomPart}
                className="rounded-md bg-slate-700 px-1.5 py-1 text-white hover:bg-orange-500"
                title="Add part"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stage action button */}
      {incident.stage < 5 && (
        <div className="mt-2.5 flex gap-1.5">
          {incident.stage < 4 ? (
            <button
              onClick={() =>
                onUpdateIncident(
                  incident.id,
                  { stage: (incident.stage + 1) as RetrievalStage },
                  `Moved to Stage ${incident.stage + 1}: ${RETRIEVAL_STAGES[incident.stage].short}`
                )
              }
              className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-orange-500/15 border border-orange-500/40 py-1.5 text-[10px] font-bold text-orange-600 dark:text-orange-400 hover:bg-orange-500 hover:text-white transition-colors"
            >
              Next Stage <ArrowRight className="h-3 w-3" />
            </button>
          ) : (
            <button
              onClick={() => onVerifyRestore(incident.id)}
              className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-emerald-600 py-1.5 text-[10px] font-bold text-white shadow-glow-emerald hover:bg-emerald-500 transition-colors"
            >
              <CheckCircle2 className="h-3 w-3" /> Verify & Restore Online
            </button>
          )}
        </div>
      )}
    </div>
  );
}
