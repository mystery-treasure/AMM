import apiClient from './client';
import type {
  AlertListResponse, Alert, AlertQuery, Facet, AlertStats,
  DataSource, User, Role, Permission, SystemSettings,
  Workflow,
} from '../types';

// ===== Auth =====
export const authApi = {
  login: (username: string, password: string) =>
    apiClient.post('/auth/login', { username, password }),
  getMe: () => apiClient.get('/auth/me'),
};

// ===== Alerts =====
export const alertsApi = {
  query: (query: AlertQuery) =>
    apiClient.post<AlertListResponse>('/alerts/query', query),
  getById: (id: string) =>
    apiClient.get<Alert>(`/alerts/${id}`),
  updateStatus: (fingerprint: string, status: string, note: string = '') =>
    apiClient.put('/alerts/status', { fingerprint, status, note }),
  batchUpdateStatus: (fingerprints: string[], status: string, note: string = '') =>
    apiClient.post('/alerts/batch-status', { fingerprints, status, note }),
  dismiss: (fingerprint: string, reason: string = '', dismissUntil: string | null = null) =>
    apiClient.post('/alerts/dismiss', { fingerprint, reason, dismiss_until: dismissUntil }),
  batchDismiss: (fingerprints: string[], reason: string = '', dismissUntil: string | null = null) =>
    apiClient.post('/alerts/batch-dismiss', { fingerprints, reason, dismiss_until: dismissUntil }),
  restore: (fingerprint: string) =>
    apiClient.post('/alerts/restore', { fingerprint }),
  addNote: (fingerprint: string, content: string, author: string = '') =>
    apiClient.post('/alerts/note', { fingerprint, content, author }),
  delete: (id: string) =>
    apiClient.delete(`/alerts/${id}`),
  ingest: (payload: Record<string, any>) =>
    apiClient.post('/alerts/ingest', payload),
  getFacets: () =>
    apiClient.get<Facet[]>('/alerts/facets/list'),
  getStats: () =>
    apiClient.get<AlertStats>('/alerts/stats/overview'),
  runWorkflow: (fingerprint: string, workflowName: string, webhookUrl?: string, inputs?: Record<string, any>) =>
    apiClient.post('/alerts/workflows/run', { fingerprint, action: workflowName, webhook_url: webhookUrl, inputs }),
};

// ===== Workflows =====
export const workflowsApi = {
  list: () =>
    apiClient.get<Workflow[]>('/settings/workflows'),
  run: (workflowId: string, fingerprint?: string, inputs?: Record<string, any>) =>
    apiClient.post(`/settings/workflows/${workflowId}/run`, { fingerprint, inputs }),
};

// ===== DataSources =====
export const datasourcesApi = {
  list: () =>
    apiClient.get<DataSource[]>('/datasources'),
  create: (data: Partial<DataSource>) =>
    apiClient.post<DataSource>('/datasources', data),
  get: (id: number) =>
    apiClient.get<DataSource>(`/datasources/${id}`),
  update: (id: number, data: Partial<DataSource>) =>
    apiClient.put<DataSource>(`/datasources/${id}`, data),
  delete: (id: number) =>
    apiClient.delete(`/datasources/${id}`),
  test: (id: number) =>
    apiClient.post(`/datasources/${id}/test`),
};

// ===== Users =====
export const usersApi = {
  list: () =>
    apiClient.get<User[]>('/users'),
  create: (data: Partial<User> & { password?: string }) =>
    apiClient.post<User>('/users', data),
  get: (id: number) =>
    apiClient.get<User>(`/users/${id}`),
  update: (id: number, data: Partial<User>) =>
    apiClient.put<User>(`/users/${id}`, data),
  delete: (id: number) =>
    apiClient.delete(`/users/${id}`),
  listRoles: () =>
    apiClient.get<Role[]>('/users/roles'),
  createRole: (data: Partial<Role>) =>
    apiClient.post<Role>('/users/roles', data),
  deleteRole: (id: number) =>
    apiClient.delete(`/users/roles/${id}`),
  listPermissions: () =>
    apiClient.get<Permission[]>('/users/permissions'),
};

// ===== Settings =====
export const settingsApi = {
  get: () =>
    apiClient.get<SystemSettings>('/settings'),
  update: (updates: { key: string; value: any }[]) =>
    apiClient.put('/settings', updates),
  health: () =>
    apiClient.get('/settings/health'),
};
