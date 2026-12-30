export type UserRole = 'manager' | 'crew';

export interface WebhookRuleSet {
  tiltCritical: boolean;
  ledOpenCircuit: boolean;
  lowBattery: boolean;
  emergencyStrobe: boolean;
  crewAiResolved: boolean;
}

export interface WebhookEndpoint {
  id: string;
  name: string;
  platform: 'slack' | 'discord' | 'teams' | 'telegram' | 'generic';
  url: string;
  enabled: boolean;
  tiltThresholdDeg: number;
  batteryThresholdPct: number;
  rules: WebhookRuleSet;
}

export interface AlertNotification {
  id: string;
  timestamp: string;
  signId: string;
  causeOnly: string;
  severity: 'critical' | 'warning' | 'resolved';
  recipients: string[];
  webhookDelivery: string;
  read: boolean;
}

export interface MaintenanceSchedule {
  id: string;
  signId: string;
  title: string;
  assignedTech: string;
  dueDate: string;
  cadence: 'once' | 'weekly' | 'monthly' | 'pre-monsoon';
  status: 'scheduled' | 'in-progress' | 'completed';
  requestedHelp?: boolean;
}

export interface AiVerificationResult {
  id: string;
  incidentId: string;
  signId: string;
  model: string;
  verdict: 'PASS' | 'REVIEW';
  confidencePct: number;
  checks: { label: string; pass: boolean }[];
  summary: string;
  verifiedAt: string;
  photoDataUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  sources?: string[];
}
