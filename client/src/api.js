const BASE = '/api';

function getToken() {
  return localStorage.getItem('token');
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};

  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Check that the API is running.');
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // Some responses have no body.
  }

  if (!res.ok) {
    const error = new Error(data?.error || `Request failed with status ${res.status}`);
    error.status = res.status;
    throw error;
  }

  return data;
}

export const api = {
  register: (payload) => request('/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload, auth: false }),
  me: () => request('/auth/me'),

  listProjects: () => request('/projects'),
  createProject: (payload) => request('/projects', { method: 'POST', body: payload }),
  getProject: (id) => request(`/projects/${id}`),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),

  listEndpoints: (projectId) => request(`/projects/${projectId}/endpoints`),
  createEndpoint: (projectId, payload) =>
    request(`/projects/${projectId}/endpoints`, { method: 'POST', body: payload }),
  updateEndpoint: (id, payload) => request(`/endpoints/${id}`, { method: 'PATCH', body: payload }),
  deleteEndpoint: (id) => request(`/endpoints/${id}`, { method: 'DELETE' }),

  listLogs: (projectId) => request(`/projects/${projectId}/logs`),
  clearLogs: (projectId) => request(`/projects/${projectId}/logs`, { method: 'DELETE' }),
};
