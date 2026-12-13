import apiClient from './apiClient';

export const authApi = {
  bootstrapAdmin: (payload) =>
    apiClient.post('/auth/bootstrap-admin', payload).then((r) => r.data.data),
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data.data),
  refresh: () => apiClient.post('/auth/refresh').then((r) => r.data.data),
  logout: () => apiClient.post('/auth/logout').then((r) => r.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data.data),
  changePassword: (payload) => apiClient.patch('/auth/change-password', payload).then((r) => r.data),
};

export const userApi = {
  list: (params) => apiClient.get('/users', { params }).then((r) => r.data.data),
  create: (payload) => apiClient.post('/users', payload).then((r) => r.data.data),
  update: (id, payload) => apiClient.patch(`/users/${id}`, payload).then((r) => r.data.data),
  deactivate: (id) => apiClient.delete(`/users/${id}`).then((r) => r.data),
};

export const siteApi = {
  list: (params) => apiClient.get('/sites', { params }).then((r) => r.data.data),
  create: (payload) => apiClient.post('/sites', payload).then((r) => r.data.data),
  update: (id, payload) => apiClient.patch(`/sites/${id}`, payload).then((r) => r.data.data),
};

export const panelApi = {
  list: (params) => apiClient.get('/panels', { params }).then((r) => r.data),
  get: (id) => apiClient.get(`/panels/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post('/panels', payload).then((r) => r.data.data),
  update: (id, payload) => apiClient.patch(`/panels/${id}`, payload).then((r) => r.data.data),
  archive: (id) => apiClient.delete(`/panels/${id}`).then((r) => r.data),
};

export const scheduleApi = {
  list: (params) => apiClient.get('/schedules', { params }).then((r) => r.data.data),
  create: (payload) => apiClient.post('/schedules', payload).then((r) => r.data.data),
  update: (id, payload) => apiClient.patch(`/schedules/${id}`, payload).then((r) => r.data.data),
  generateDue: () => apiClient.post('/schedules/generate-due').then((r) => r.data.data),
  generateSingle: (id) => apiClient.post(`/schedules/${id}/generate-task`).then((r) => r.data.data),
};

export const taskApi = {
  list: (params) => apiClient.get('/tasks', { params }).then((r) => r.data),
  get: (id) => apiClient.get(`/tasks/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post('/tasks', payload).then((r) => r.data.data),
  createFromRecord: (payload) => apiClient.post('/tasks/from-record', payload).then((r) => r.data.data),
  update: (id, payload) => apiClient.patch(`/tasks/${id}`, payload).then((r) => r.data.data),
  updateStatus: (id, payload) => apiClient.patch(`/tasks/${id}/status`, payload).then((r) => r.data.data),
};

export const recordApi = {
  list: (params) => apiClient.get('/records', { params }).then((r) => r.data),
  get: (id) => apiClient.get(`/records/${id}`).then((r) => r.data.data),
  create: (payload) => apiClient.post('/records', payload).then((r) => r.data.data),
  verify: (id, payload) => apiClient.patch(`/records/${id}/verify`, payload).then((r) => r.data.data),
  exportCsv: (params) =>
    apiClient.get('/records/export', { params, responseType: 'blob' }).then((r) => r.data),
};

export const dashboardApi = {
  admin: () => apiClient.get('/dashboard/admin').then((r) => r.data.data),
  technician: () => apiClient.get('/dashboard/technician').then((r) => r.data.data),
  auditLogs: (params) => apiClient.get('/audit-logs', { params }).then((r) => r.data),
};
