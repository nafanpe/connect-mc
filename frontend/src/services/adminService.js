import Cookies from 'js-cookie';

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://connectmc.onrender.com').replace(/\/+$/, '');

function queryString(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

async function request(path, { method = 'GET', adminToken, body, signal } = {}) {
  const userToken = Cookies.get('token');

  if (!userToken) {
    const error = new Error('Please sign in with Google or Discord first.');
    error.status = 401;
    error.code = 'login_required';
    throw error;
  }

  const headers = { Authorization: `Bearer ${userToken}` };
  if (adminToken) headers['X-Admin-Token'] = adminToken;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/admin${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    const error = new Error('Could not reach the server. Check your connection and try again.');
    error.status = 0;
    error.code = 'network_error';
    throw error;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status}).`);
    error.status = response.status;
    error.code = data.code;
    error.details = data;
    throw error;
  }

  return data;
}

export const adminAPI = {
  me: (signal) => request('/me', { signal }),

  setupTwoFactor: () => request('/2fa/setup', { method: 'POST' }),
  enableTwoFactor: (code) => request('/2fa/enable', { method: 'POST', body: { code } }),
  stepUp: (code) => request('/step-up', { method: 'POST', body: { code } }),

  sessions: (adminToken) => request('/sessions', { adminToken }),
  revokeSession: (id, adminToken) => request(`/sessions/${id}`, { method: 'DELETE', adminToken }),
  revokeOtherSessions: (adminToken) => request('/sessions/revoke-others', { method: 'POST', adminToken }),
  logout: (adminToken) => request('/logout', { method: 'POST', adminToken }),
  regenerateRecoveryCodes: (adminToken) => request('/2fa/recovery-codes', { method: 'POST', adminToken }),

  overview: (adminToken, signal) => request('/overview', { adminToken, signal }),

  servers: (params, adminToken, signal) => request(`/servers${queryString(params)}`, { adminToken, signal }),
  server: (id, adminToken, signal) => request(`/servers/${id}`, { adminToken, signal }),
  updateServer: (id, body, adminToken) => request(`/servers/${id}`, { method: 'PUT', body, adminToken }),
  deleteServer: (id, confirmName, adminToken) => request(`/servers/${id}`, {
    method: 'DELETE',
    body: { confirm_name: confirmName },
    adminToken,
  }),
  restoreServer: (id, adminToken) => request(`/servers/${id}/restore`, { method: 'POST', adminToken }),
  syncServer: (id, adminToken) => request(`/servers/${id}/sync`, { method: 'POST', adminToken }),
  recalculateVotes: (id, adminToken) => request(`/servers/${id}/recalc-votes`, { method: 'POST', adminToken }),

  users: (params, adminToken, signal) => request(`/users${queryString(params)}`, { adminToken, signal }),
  user: (id, adminToken, signal) => request(`/users/${id}`, { adminToken, signal }),
  verifyUser: (id, adminToken) => request(`/users/${id}/verify`, { method: 'POST', adminToken }),
  suspendUser: (id, reason, adminToken) => request(`/users/${id}/suspend`, {
    method: 'POST',
    body: { reason },
    adminToken,
  }),
  unsuspendUser: (id, adminToken) => request(`/users/${id}/unsuspend`, { method: 'POST', adminToken }),

  votes: (params, adminToken, signal) => request(`/votes${queryString(params)}`, { adminToken, signal }),
  deleteVote: (id, adminToken) => request(`/votes/${id}`, { method: 'DELETE', adminToken }),

  audit: (params, adminToken, signal) => request(`/audit${queryString(params)}`, { adminToken, signal }),
};
