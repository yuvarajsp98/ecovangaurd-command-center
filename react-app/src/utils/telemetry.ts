import type { EnvironmentState, HealthStatus, Signboard } from '../types/fleet';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatTimeIST(date: Date = new Date()): string {
  return date.toLocaleTimeString('en-IN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatHourLabel(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatINR(amount: number): string {
  return '₹' + Math.round(amount).toLocaleString('en-IN');
}

export type StructuralAlertKind = 'none' | 'pole-tilt' | 'hit-accident';

/**
 * Dual MPU6050 Structural Alert Classifier:
 *  - Alert Type A (CRITICAL: HIT / ACCIDENT): peakG > 2.5g OR angularJerkDegS > 120°/s (often knockdown tilt > 35°)
 *  - Alert Type B (WARNING: POLE TILT): static tilt between 12° and 35° with low impact force
 */
export function classifyStructuralAlert(
  peakG: number,
  poleTiltDeg: number,
  angularJerkDegS = 0
): StructuralAlertKind {
  const absTilt = Math.abs(poleTiltDeg);
  if (peakG > 2.5 || angularJerkDegS > 120 || absTilt > 35) {
    return 'hit-accident';
  }
  if (absTilt >= 12 && absTilt <= 35) {
    return 'pole-tilt';
  }
  return 'none';
}

export function evaluateHealthStatus(sign: Signboard): { status: HealthStatus; reason: string | null } {
  if (sign.mode === 'maintenance') {
    return { status: 'maintenance', reason: sign.faultReason || 'Scheduled field maintenance in progress' };
  }
  const structural = classifyStructuralAlert(sign.telemetry.vibrationG, sign.telemetry.poleTiltDeg);
  if (structural === 'hit-accident') {
    return {
      status: 'damaged',
      reason: `CRITICAL HIT / ACCIDENT — Peak ${sign.telemetry.vibrationG.toFixed(1)}g | Knockdown ${sign.telemetry.poleTiltDeg.toFixed(1)}° — Dispatch Patrol + Crane`,
    };
  }
  if (structural === 'pole-tilt') {
    return {
      status: 'low-battery', // Distinct warning tier (amber)
      reason: `WARNING: POLE TILT — Static inclination ${sign.telemetry.poleTiltDeg.toFixed(1)}° (12°–35° range) — Schedule leveling crew`,
    };
  }
  if (sign.ledOpenCircuitFault || (sign.telemetry.ambientLux < 80 && sign.telemetry.ledCurrentMa === 0 && sign.telemetry.batterySocPct > 2)) {
    return {
      status: 'damaged',
      reason: `LED Open-Circuit (0 mA draw at ${Math.round(sign.telemetry.ambientLux)} lux night)`,
    };
  }
  if (sign.telemetry.lastHeartbeatSecAgo > 600) {
    return {
      status: 'damaged',
      reason: `Heartbeat offline (${Math.round(sign.telemetry.lastHeartbeatSecAgo / 60)} min timeout)`,
    };
  }
  if (sign.telemetry.batterySocPct < sign.config.lowBatteryThresholdPct) {
    return {
      status: 'low-battery',
      reason: `Battery SoC ${sign.telemetry.batterySocPct.toFixed(1)}% below ${sign.config.lowBatteryThresholdPct}% failsafe threshold`,
    };
  }
  return { status: 'healthy', reason: null };
}

export function stepSignboardTelemetry(
  sign: Signboard,
  env: EnvironmentState,
  nowMs: number
): Signboard {
  // Complete reboot cycle if timer elapsed
  const rebootDone = sign.mode === 'rebooting' && sign.rebootUntilMs && nowMs >= sign.rebootUntilMs;
  const mode = rebootDone ? 'auto' : sign.mode;

  const t = sign.telemetry;
  const c = sign.config;

  // Ambient lux model from simulator or gentle live variation
  let ambientLux = t.ambientLux;
  let rainMoisture = t.rainMoisturePct;
  let windBaseKmh = env.windSpeedKmh;

  if (env.manualOverride) {
    const sunCurve = Math.max(0, Math.sin(((env.timeOfDayHour - 6) / 12) * Math.PI));
    const monsoonDim = 1 - (env.monsoonIntensityPct / 100) * 0.72;
    const corridorBoost = sign.corridor === 'SH-17 Ghat' ? 0.78 : 1;
    ambientLux = Math.round(clamp(sunCurve * 65000 * monsoonDim * corridorBoost + (sunCurve === 0 ? 12 : 40), 6, 85000));
    const rainOffset = sign.corridor === 'SH-17 Ghat' ? 14 : sign.corridor === 'NH-766' ? 4 : -4;
    rainMoisture = clamp(env.monsoonIntensityPct + rainOffset + (Math.random() - 0.5) * 4, 0, 100);
    windBaseKmh = env.windSpeedKmh + (sign.corridor === 'SH-17 Ghat' ? 8 : 0);
  } else {
    ambientLux = clamp(t.ambientLux + (Math.random() - 0.5) * 8, 12, 420);
    rainMoisture = clamp(t.rainMoisturePct + (Math.random() - 0.5) * 1.4, 8, 96);
    windBaseKmh = 24 + (sign.corridor === 'SH-17 Ghat' ? 14 : 0) + (Math.random() - 0.5) * 8;
  }

  // Solar PV & Micro-VAWT Wind harvesting
  const solarFactor = env.manualOverride
    ? Math.max(0, Math.sin(((env.timeOfDayHour - 6) / 12) * Math.PI)) * (1 - (env.monsoonIntensityPct / 100) * 0.68)
    : clamp(t.solarInputW / 18, 0.08, 0.92);
  const shadePenalty = sign.id === 'EV-NH275-04' ? 0.35 : 1;
  const solarInputW = Number(clamp((solarFactor * 18.5 * shadePenalty) + (Math.random() - 0.5) * 0.4, 0, 19.8).toFixed(1));
  const windInputW = Number(clamp(Math.pow(windBaseKmh / 24, 1.35) * 4.8 + (Math.random() - 0.5) * 0.6, 0.4, 16.5).toFixed(1));

  // Radar hold countdown
  const holdRemaining = Math.max(0, t.radarHoldRemainingSec - 2);
  let radarCount = t.radarVehicleCount;
  let newHold = holdRemaining;
  if (!env.manualOverride && Math.random() < 0.14 && mode === 'auto') {
    radarCount += 1;
    if (holdRemaining === 0 && Math.random() < 0.45) {
      newHold = c.radarHoldTimerSec;
    }
  }

  // Compute adaptive target brightness
  const fogThreshold = c.rainFogSensitivity === 'High' ? 45 : c.rainFogSensitivity === 'Medium' ? 65 : 82;
  const fogBoostActive = rainMoisture >= fogThreshold;
  const isLowBattery = t.batterySocPct < c.lowBatteryThresholdPct;

  let targetBrightness = c.ecoStandbyBrightnessPct;
  if (mode === 'maintenance' || mode === 'rebooting') {
    targetBrightness = 0;
  } else if (sign.ledOpenCircuitFault) {
    targetBrightness = 0;
  } else if (mode === 'force-100') {
    targetBrightness = 100;
  } else if (mode === 'strobe') {
    targetBrightness = 95;
  } else if (isLowBattery) {
    targetBrightness = Math.max(5, Math.min(c.ecoStandbyBrightnessPct, 14));
  } else if (newHold > 0 || fogBoostActive) {
    targetBrightness = c.boostBrightnessPct;
  } else if (ambientLux > 600) {
    // Daytime dim standby to save battery
    targetBrightness = Math.min(10, c.ecoStandbyBrightnessPct);
  }

  // Load draw & LED current
  const espBaseW = mode === 'rebooting' ? 1.5 : 0.85;
  const ledPowerW = sign.ledOpenCircuitFault ? 0 : (targetBrightness / 100) * (mode === 'strobe' ? 8.2 : 11.4);
  const loadDrawW = Number((espBaseW + ledPowerW).toFixed(1));
  const ledCurrentMa = sign.ledOpenCircuitFault || targetBrightness === 0
    ? 0
    : Math.round((targetBrightness / 100) * 1580 + (Math.random() - 0.5) * 28);

  // Battery SoC drift (gentle realistic rate + optional simulator drain stress)
  const netPowerW = solarInputW + windInputW - loadDrawW;
  const drainStressPenalty = env.manualOverride ? (env.batteryDrainStressPct / 100) * 2.2 : 0;
  const deltaSoc = netPowerW * 0.018 - drainStressPenalty;
  const batterySocPct = Number(clamp(t.batterySocPct + deltaSoc, 4, 100).toFixed(1));

  // 2S LiFePO4 voltage curve (approx 5.6V empty → 7.0V full)
  const batteryVoltageV = Number(clamp(5.6 + (batterySocPct / 100) * 1.38 + (Math.random() - 0.5) * 0.02, 5.5, 7.1).toFixed(2));

  // Realistic monsoon autonomy days based on 2S LiFePO4 76.8 Wh pack
  // Adaptive smart-sign duty cycle uses average net load (not peak continuous 100% draw)
  const packWhRemaining = (batterySocPct / 100) * 76.8; // 6.4V * 12Ah
  const avgDutyLoadW = mode === 'strobe' ? 1.35 : mode === 'force-100' ? 2.1 : 0.48 + (targetBrightness / 100) * 0.42;
  const avgMonsoonHarvestW = Math.min(avgDutyLoadW * 0.65, windInputW * 0.045 + (solarInputW * 0.015));
  const netDailyDrawW = Math.max(0.32, avgDutyLoadW - avgMonsoonHarvestW);
  const monsoonAutonomyDays = Number(clamp(packWhRemaining / (netDailyDrawW * 24), 0.3, 9.8).toFixed(1));

  // Micro jitter for MPU6050
  const vibrationG = Number(
    clamp(
      t.poleTiltDeg > 15 ? 0.45 + Math.random() * 0.35 : 0.04 + (windBaseKmh / 160) + Math.random() * 0.05,
      0.02,
      4.5
    ).toFixed(2)
  );

  const updated: Signboard = {
    ...sign,
    mode,
    rebootUntilMs: rebootDone ? undefined : sign.rebootUntilMs,
    telemetry: {
      ...t,
      batteryVoltageV,
      batterySocPct,
      solarInputW,
      windInputW,
      loadDrawW,
      monsoonAutonomyDays,
      ambientLux,
      radarVehicleCount: radarCount,
      radarHoldRemainingSec: newHold,
      rainMoisturePct: Math.round(rainMoisture),
      vibrationG,
      ledCurrentMa,
      currentBrightnessPct: Math.round(targetBrightness),
      internalTempC: Number(clamp(t.internalTempC + (Math.random() - 0.5) * 0.15, 16, 42).toFixed(1)),
      lastHeartbeatSecAgo: mode === 'rebooting' ? 0 : Math.min(28, Math.max(2, t.lastHeartbeatSecAgo + (Math.random() > 0.5 ? -2 : 2))),
    },
  };

  const health = evaluateHealthStatus(updated);
  updated.status = health.status;
  updated.faultReason = health.reason;
  return updated;
}

export function statusColorHex(status: HealthStatus): string {
  switch (status) {
    case 'healthy':
      return '#10B981';
    case 'low-battery':
      return '#F59E0B';
    case 'damaged':
      return '#EF4444';
    case 'maintenance':
      return '#64748B';
  }
}

export function statusLabel(status: HealthStatus): string {
  switch (status) {
    case 'healthy':
      return 'Optimal';
    case 'low-battery':
      return 'Eco / Low Batt';
    case 'damaged':
      return 'Fault / Damaged';
    case 'maintenance':
      return 'Maintenance';
  }
}
