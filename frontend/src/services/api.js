import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000,
});

// Attach token from localStorage on each request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('geoalert_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle 401 globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('geoalert_token');
      delete api.defaults.headers.common['Authorization'];
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  refresh: () => api.post('/auth/refresh'),
};

// Users
export const userAPI = {
  getProfile: () => api.get('/users/me'),
  updateLocation: (data) => api.put('/users/location', data),
  updatePreferences: (data) => api.put('/users/preferences', data),
  updateProfile: (data) => api.put('/users/profile', data),
  getNearby: (params) => api.get('/users/nearby', { params }),
};

// Alerts
export const alertAPI = {
  getAlerts: (params) => api.get('/alerts', { params }),
  getHistory: (params) => api.get('/alerts/history', { params }),
  getNearby: (params) => api.get('/alerts/nearby', { params }),
  getAlert: (id) => api.get(`/alerts/${id}`),
  trigger: (data) => api.post('/alerts/trigger', data),
  deactivate: (id) => api.delete(`/alerts/${id}`),
  getAnalytics: () => api.get('/alerts/analytics'),
};

// Subscriptions
export const subscriptionAPI = {
  getAll: () => api.get('/subscriptions'),
  create: (data) => api.post('/subscriptions', data),
  get: (id) => api.get(`/subscriptions/${id}`),
  update: (id, data) => api.put(`/subscriptions/${id}`, data),
  delete: (id) => api.delete(`/subscriptions/${id}`),
};

// Admin
export const adminAPI = {
  getStats: () => api.get('/admin/stats'),
  getUsers: (params) => api.get('/admin/users', { params }),
  deactivateUser: (id) => api.put(`/admin/users/${id}/deactivate`),
  updateRole: (id, role) => api.put(`/admin/users/${id}/role`, { role }),
  broadcast: (data) => api.post('/admin/broadcast', data),
};

export default api;
