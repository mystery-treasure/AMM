import apiClient from './client';
import type {
  AlertListResponse, Alert, AlertQuery, Facet, AlertStats,
  DataSource, User, Role, Permission, SystemSettings,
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
  updateStatus: (fingerprint: string, status: string) =>
    apiClient.put('/alerts/status', { fingerprint, status }),
  dismiss: (fingerprint: string, reason: string = '') =>
    apiClient.post('/alerts/dismiss', { fingerprint, reason }),
  batchDismiss: (fingerprints: string[], reason: string = '') =>
    apiClient.post('/alerts/batch-dismiss', { fingerprints, reason }),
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
