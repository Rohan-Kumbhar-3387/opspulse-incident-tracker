import { apiRequest, buildQueryString } from './client.js';

export const opspulseApi = {
  checkHealth: () => apiRequest('/health'),
  getAnalyticsSummary: () => apiRequest('/analytics/summary'),

  // Services
  listServices: (filters = {}) => apiRequest(`/services${buildQueryString(filters)}`),
  getService: (id) => apiRequest(`/services/${id}`),
  createService: (body) =>
    apiRequest('/services', { method: 'POST', body: JSON.stringify(body) }),
  updateService: (id, body) =>
    apiRequest(`/services/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteService: (id, { cascade = false } = {}) =>
    apiRequest(`/services/${id}${cascade ? '?cascade=true' : ''}`, { method: 'DELETE' }),

  // Incidents
  listIncidents: (filters = {}) => apiRequest(`/incidents${buildQueryString(filters)}`),
  getIncident: (id) => apiRequest(`/incidents/${id}`),
  createIncident: (body) =>
    apiRequest('/incidents', { method: 'POST', body: JSON.stringify(body) }),
  updateIncident: (id, body) =>
    apiRequest(`/incidents/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  transitionStatus: (id, body) =>
    apiRequest(`/incidents/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),
  addNote: (id, body) =>
    apiRequest(`/incidents/${id}/notes`, { method: 'POST', body: JSON.stringify(body) }),
  deleteIncident: (id) => apiRequest(`/incidents/${id}`, { method: 'DELETE' }),
};
