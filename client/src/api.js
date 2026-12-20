const BASE_URL = '/api';

export class ApiError extends Error {
  constructor(message, status, fields) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields ?? {};
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      credentials: 'same-origin',
      headers: options.body ? { 'Content-Type': 'application/json', ...options.headers } : options.headers,
    });
  } catch {
    throw new ApiError('Could not reach the server. Is the API running?', 0);
  }
  if (response.status === 204) return null;
  let payload = null;
  try { payload = await response.json(); } catch { /* no JSON body */ }
  if (!response.ok) {
    throw new ApiError(payload?.error?.message ?? `Request failed with status ${response.status}.`, response.status, payload?.error?.fields);
  }
  return payload;
}

export function getMe() { return request('/auth/me'); }
export function signup(credentials) { return request('/auth/signup', { method: 'POST', body: JSON.stringify(credentials) }); }
export function login(credentials) { return request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }); }
export function logout() { return request('/auth/logout', { method: 'POST' }); }
export function listReadings({ limit = 100 } = {}) { return request(`/readings?limit=${encodeURIComponent(limit)}`); }
export function getReports(date) { return request(`/readings/reports?date=${encodeURIComponent(date)}`); }
export function createReading(reading) { return request('/readings', { method: 'POST', body: JSON.stringify(reading) }); }
export function updateReading(id, reading) { return request(`/readings/${id}`, { method: 'PUT', body: JSON.stringify(reading) }); }
export function deleteReading(id) { return request(`/readings/${id}`, { method: 'DELETE' }); }
