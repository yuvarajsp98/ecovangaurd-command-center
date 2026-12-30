export type CorridorId = 'NH-275 Mysuru' | 'SH-17 Ghat' | 'NH-766';
export type CorridorFilter = 'All' | CorridorId;

export type NavTab = 'overview' | 'signboards' | 'triage' | 'analytics' | 'simulator';

export type HealthStatus = 'healthy' | 'low-battery' | 'damaged' | 'maintenance';

export type OperatingMode = 'auto' | 'force-100' | 'strobe' | 'maintenance' | 'rebooting';

export type FogSensitivity = 'Low' | 'Medium' | 'High';

export type SignGlyphType =
  | 'curve-right'
  | 'curve-left'
  | 'hairpin'
  | 'junction'
  | 'wildlife'
  | 'bridge'
  | 'fog-chevron';

export interface SignTelemetry {
  batteryVoltageV: number;      // 2S LiFePO4 pack (~5.6V–7.2V)
  batterySocPct: number;        // 0–100%
  solarInputW: number;          // Solar PV panel W
  windInputW: number;           // Micro-VAWT W
  loadDrawW: number;            // Current LED + ESP32 load W
  monsoonAutonomyDays: number;  // Estimated autonomy in overcast rain
  ambientLux: number;           // 0–100000 lux
  radarVehicleCount: number;    // Cumulative RCWL-0516 detections today
  radarHoldRemainingSec: number;// Active countdown after vehicle pass
  rainMoisturePct: number;      // YL-83 rain/fog moisture %
  poleTiltDeg: number;          // MPU6050 tilt from vertical
  vibrationG: number;           // MPU6050 acceleration/vibration
  ledCurrentMa: number;         // LED strip current draw (0 = open-circuit)
  currentBrightnessPct: number; // Real-time output 0–100%
  signalRssiDbm: number;        // LoRa / LTE RSSI
  internalTempC: number;        // Enclosure temp
  lastHeartbeatSecAgo: number;  // Seconds since last ping
  firmwareVersion: string;
}

export interface SignConfig {
  ecoStandbyBrightnessPct: number;    // 5–50%, default 20%
  boostBrightnessPct: number;         // 60–100%, default 100%
  radarHoldTimerSec: number;          // 5–60s
  lowBatteryThresholdPct: number;     // 10–30%, default 15%
  rainFogSensitivity: FogSensitivity; // Low / Medium / High
  configRevision: number;
  lastPushedAt: string | null;
}

export interface Signboard {
  id: string;
  name: string;
  corridor: CorridorId;
  kmMarker: number;
  gps: { lat: number; lng: number };
  mapPos: { x: number; y: number }; // Coordinates on 1000x560 SVG corridor map
  signType: SignGlyphType;
  signLabel: string;
  mode: OperatingMode;
  status: HealthStatus;
  telemetry: SignTelemetry;
  config: SignConfig;
  faultReason: string | null;
  rebootUntilMs?: number;
  ledOpenCircuitFault?: boolean;
}

export type RetrievalStage = 1 | 2 | 3 | 4 | 5;

export interface RetrievalIncident {
  id: string;
  signId: string;
  signName: string;
  corridor: CorridorId;
  faultType: 'Tilt / Impact' | 'LED Open-Circuit' | 'Low Battery Critical' | 'Heartbeat Lost';
  severity: 'critical' | 'warning';
  detectedAt: string;
  gps: { lat: number; lng: number };
  kmMarker: number;
  triggerReading: string;
  stage: RetrievalStage;
  assignedTech: string;
  spareParts: string[];
  notes: string;
  stageHistory: { stage: RetrievalStage; timestamp: string; actor: string; note: string }[];
}

export interface EnvironmentState {
  manualOverride: boolean;
  timeOfDayHour: number;     // 0–24
  monsoonIntensityPct: number; // 0–100
  windSpeedKmh: number;      // 0–90
  batteryDrainStressPct: number; // 0–100 extra load/cloud stress
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'warning' | 'error' | 'info';
}

export interface TelemetryStreamPoint {
  time: string;
  solarW: number;
  windW: number;
  loadW: number;
  avgBrightness: number;
}

export interface CommandLogEntry {
  id: string;
  timestamp: string;
  target: string;
  action: string;
  operator: string;
  status: 'ACK' | 'ALERT' | 'INFO';
}

export interface FleetState {
  signboards: Signboard[];
  incidents: RetrievalIncident[];
  environment: EnvironmentState;
  energySavedKwh: number;
  dieselCostSavedInr: number;
  commandLogs: CommandLogEntry[];
  streamHistory: TelemetryStreamPoint[];
}
