export type AlertSeverity = 'critical' | 'high' | 'warning' | 'info' | 'low';
export type AlertStatus = 'firing' | 'resolved' | 'acknowledged' | 'suppressed' | 'pending';

export interface AlertNote {
  id: number;
  alert_id: string;
  content: string;
  author: string;
  created_at: string;
}

export interface Alert {
  id: string;
  fingerprint: string;
  name: string;
  status: AlertStatus;
  severity: AlertSeverity;
  source: string;
  source_type: string;
  message: string;
  description: string;
  url: string;
  environment: string;
  service: string;
  labels: Record<string, string>;
  tags: string[];
  enrich_fields: Record<string, any>;
  assignee: string;
  silenced: boolean;
  inhibited: boolean;
  muted: boolean;
  dismissed: boolean;
  dismiss_reason: string;
  dismiss_until: string | null;
  last_received: string;
  created_at: string;
  updated_at: string;
  notes: AlertNote[];
}

export interface AlertListResponse {
  items: Alert[];
  total: number;
  page: number;
  page_size: number;
}

export interface AlertQuery {
  search?: string;
  severity?: string[];
  status?: string[];
  source?: string[];
  dismissed?: boolean;
  environment?: string[];
  service?: string[];
  date_from?: string;
  date_to?: string;
  page: number;
  page_size: number;
  sort_by: string;
  sort_dir: 'asc' | 'desc';
}

export interface FacetOption {
  label: string;
  value: string | number;
  count: number;
}

export interface Facet {
  id: string;
  name: string;
  property_path: string;
  options: FacetOption[];
}

export interface DataSource {
  id: number;
  name: string;
  source_type: string;
  description: string;
  config: Record<string, any>;
  is_enabled: boolean;
  status: string;
  last_sync_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: number;
  username: string;
  email: string;
  display_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Role {
  id: number;
  name: string;
  display_name: string;
  description: string;
  created_at: string;
}

export interface Permission {
  id: number;
  name: string;
  resource: string;
  action: string;
  description: string;
}

export interface SystemSettings {
  alert_retention_days: number;
  auto_refresh_interval: number;
  max_alerts_per_page: number;
  enable_webhook: boolean;
  webhook_url: string;
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  smtp_password: string;
  smtp_from: string;
  agent_api_key: string | null;
  agent_endpoint: string | null;
  data_retention_days: number;
  notification_channels: string[];
}

export interface AlertStats {
  total: number;
  firing: number;
  acknowledged: number;
  resolved: number;
  critical: number;
  dismissed: number;
  last_24h: number;
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  webhook_url: string;
  enabled: boolean;
  triggers: string[];
  created_by: string;
}

export interface WorkflowExecution {
  id: string;
  workflow_id: string;
  workflow_name: string;
  status: 'running' | 'success' | 'error' | 'pending';
  started_at: string;
  finished_at: string | null;
  alert_fingerprint: string;
  result: Record<string, any>;
}
