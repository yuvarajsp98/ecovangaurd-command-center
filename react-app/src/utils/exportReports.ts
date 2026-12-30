import type { CorridorFilter, RetrievalIncident, Signboard } from './fleet';

function escapeCsvCell(value: string | number | null | undefined): string {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildCorridorCsv(
  corridor: CorridorFilter,
  signboards: Signboard[],
  incidents: RetrievalIncident[]
): string {
  const filteredSigns =
    corridor === 'All' ? signboards : signboards.filter((s) => s.corridor === corridor);
  const signIds = new Set(filteredSigns.map((s) => s.id));
  const filteredIncidents = incidents.filter((i) => signIds.has(i.signId));

  const lines: string[] = [
    `EcoVanguard Command Center Report — Corridor: ${corridor} — Generated: ${new Date().toISOString()}`,
    '',
    'SECTION 1: ENERGY HARVEST & BATTERY HEALTH LOGS',
    [
      'Pole ID',
      'Name',
      'Corridor',
      'KM Marker',
      'Status',
      'Mode',
      'Solar PV (W)',
      'Micro-VAWT Wind (W)',
      'Load Draw (W)',
      'Battery Voltage (V)',
      'Battery SoC (%)',
      'Monsoon Autonomy (Days)',
      'Tilt (Deg)',
      'LED Current (mA)',
      'Brightness (%)',
      'Radar Vehicles',
      'Rain/Fog (%)',
      'Active Fault',
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const s of filteredSigns) {
    const t = s.telemetry;
    lines.push(
      [
        s.id,
        s.name,
        s.corridor,
        s.kmMarker,
        s.status,
        s.mode,
        t.solarInputW,
        t.windInputW,
        t.loadDrawW,
        t.batteryVoltageV,
        t.batterySocPct,
        t.monsoonAutonomyDays,
        t.poleTiltDeg,
        t.ledCurrentMa,
        t.currentBrightnessPct,
        t.radarVehicleCount,
        t.rainMoisturePct,
        s.faultReason ?? 'None',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push(
    '',
    'SECTION 2: HISTORICAL REPAIR DISPATCH TIMELINES',
    ['Ticket ID', 'Sign ID', 'Location', 'Fault Type', 'Severity', 'Stage', 'Assigned Technician', 'Trigger Reading', 'Spare Parts', 'Timeline Audit']
      .map(escapeCsvCell)
      .join(',')
  );

  for (const inc of filteredIncidents) {
    const timeline = inc.stageHistory
      .map((h) => `S${h.stage} @ ${h.timestamp} (${h.actor}): ${h.note}`)
      .join(' | ');
    lines.push(
      [
        inc.id,
        inc.signId,
        inc.signName,
        inc.faultType,
        inc.severity,
        `${inc.stage}/5`,
        inc.assignedTech,
        inc.triggerReading,
        inc.spareParts.join('; '),
        timeline,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return lines.join('\r\n');
}

export function triggerDownload(filename: string, content: string, mime = 'text/csv;charset=utf-8;'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
