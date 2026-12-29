import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('visora_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authApi = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const visitorApi = {
  list: (params) => api.get('/visitors', { params }).then((r) => r.data),
  stats: () => api.get('/visitors/stats').then((r) => r.data),
  create: (payload) => api.post('/visitors', payload).then((r) => r.data),
  updateStatus: (id, status) =>
    api.patch(`/visitors/${id}/status`, { status }).then((r) => r.data),
};

export const userApi = {
  list: (params) => api.get('/users', { params }).then((r) => r.data),
  update: (id, payload) => api.patch(`/users/${id}`, payload).then((r) => r.data),
  updateMyProfile: (payload) => api.patch('/users/profile', payload).then((r) => r.data),
  toggleStatus: (id, isActive) =>
    api.patch(`/users/${id}/status`, { isActive }).then((r) => r.data),
};

export const alertApi = {
  list: (params) => api.get('/alerts', { params }).then((r) => r.data),
  create: (payload) => api.post('/alerts', payload).then((r) => r.data),
  resolve: (id) => api.patch(`/alerts/${id}/resolve`).then((r) => r.data),
};

export const sosApi = {
  list: () => api.get('/sos').then((r) => r.data),
  updateStatus: (id, status) => api.patch(`/sos/${id}/status`, { status }).then((r) => r.data),
};

export const incidentApi = {
  list: (params) => api.get('/incidents', { params }).then((r) => r.data),
  create: (payload) => api.post('/incidents', payload).then((r) => r.data),
  assign: (id, assigneeId, note) =>
    api.patch(`/incidents/${id}/assign`, { assigneeId, note }).then((r) => r.data),
  updateStatus: (id, status, resolutionNotes) =>
    api.patch(`/incidents/${id}/status`, { status, resolutionNotes }).then((r) => r.data),
};

export const notificationApi = {
  list: () => api.get('/notifications').then((r) => r.data),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data),
  updatePreferences: (payload) =>
    api.patch('/notifications/preferences', payload).then((r) => r.data),
};

export const complaintApi = {
  list: (params) => api.get('/complaints', { params }).then((r) => r.data),
  manage: (id, payload) => api.patch(`/complaints/${id}/manage`, payload).then((r) => r.data),
};

export const parkingApi = {
  listSlots: () => api.get('/parking/slots').then((r) => r.data),
  createSlot: (payload) => api.post('/parking/slots', payload).then((r) => r.data),
  allocate: (payload) => api.post('/parking/allocate', payload).then((r) => r.data),
  release: (slotId) => api.post(`/parking/release/${slotId}`).then((r) => r.data),
  history: () => api.get('/parking/history').then((r) => r.data),
};

export const reportApi = {
  summary: (params) => api.get('/reports/summary', { params }).then((r) => r.data),
  exportFile: (module, format, params) =>
    api
      .get('/reports/export', {
        params: { module, format, ...params },
        responseType: 'blob',
      })
      .then((r) => r.data),
};

export const searchApi = {
  query: (params) => api.get('/search', { params }).then((r) => r.data),
  suggestions: (q) => api.get('/search/suggestions', { params: { q } }).then((r) => r.data),
};

export const announcementApi = {
  list: (params) => api.get('/announcements', { params }).then((r) => r.data),
  create: (payload) => api.post('/announcements', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/announcements/${id}`, payload).then((r) => r.data),
};

export const guardApi = {
  list: () => api.get('/guards').then((r) => r.data),
  manage: (id, payload) => api.patch(`/guards/${id}/manage`, payload).then((r) => r.data),
  listShifts: () => api.get('/guards/shifts').then((r) => r.data),
  createShift: (payload) => api.post('/guards/shifts', payload).then((r) => r.data),
  updateShiftStatus: (id, status) =>
    api.patch(`/guards/shifts/${id}/status`, { status }).then((r) => r.data),
  listActivities: () => api.get('/guards/activities').then((r) => r.data),
};
