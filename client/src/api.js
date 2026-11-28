// Thin fetch wrapper. The JWT lives in localStorage (as in Lecture 7) and is sent as a Bearer token.
const TOKEN_KEY = 'reelbay.token';

export const tokenStore = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t) => { try { localStorage.setItem(TOKEN_KEY, t); } catch { /* private mode */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } },
};

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'Could not reach the server. If the app was asleep it can take up to a minute to wake up. Please try again.');
  }
  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  if (!res.ok || (json && json.success === false)) {
    if (res.status === 401 && token && !path.startsWith('/api/users/login')) {
      tokenStore.clear();
      window.dispatchEvent(new Event('reelbay:signed-out'));
    }
    throw new ApiError(res.status, (json && (json.message || json.error)) || `Request failed (${res.status}).`, json && json.details);
  }
  return json ? json.data : null;
}
