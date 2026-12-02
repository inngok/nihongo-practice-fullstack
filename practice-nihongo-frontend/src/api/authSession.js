import { API_BASE_URL } from '../config.js';

export const SESSION_CHANGED = 'nihongo:session-changed';
let refreshPromise = null;

export function clearSession() {
  localStorage.removeItem('nihongo_token');
  localStorage.removeItem('nihongo_refresh_token');
  localStorage.removeItem('nihongo_user');
  window.dispatchEvent(new Event(SESSION_CHANGED));
}

// Both fetch and Axios share this promise. Web Locks also serialize other tabs.
export function refreshSession(failedAccessToken) {
  if (refreshPromise) return refreshPromise;
  const refresh = async () => {
    const currentAccessToken = localStorage.getItem('nihongo_token');
    if (failedAccessToken && currentAccessToken && currentAccessToken !== failedAccessToken) {
      return currentAccessToken;
    }
    const refreshToken = localStorage.getItem('nihongo_refresh_token');
    if (!refreshToken || refreshToken === 'undefined' || refreshToken === 'null') {
      clearSession();
      throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      signal: AbortSignal.timeout(30000),
    });
    // A logout or another login may have happened while the request was pending.
    if (localStorage.getItem('nihongo_refresh_token') !== refreshToken) {
      throw new Error('Phiên đăng nhập đã thay đổi. Vui lòng thử lại.');
    }
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) clearSession();
      throw new Error(response.status === 401 || response.status === 403
        ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
        : 'Chưa thể gia hạn phiên. Vui lòng thử lại sau.');
    }
    const data = await response.json();
    if (localStorage.getItem('nihongo_refresh_token') !== refreshToken) {
      throw new Error('Phiên đăng nhập đã thay đổi. Vui lòng thử lại.');
    }
    if (!data.accessToken || !data.refreshToken) throw new Error('Phản hồi gia hạn phiên không hợp lệ.');
    localStorage.setItem('nihongo_refresh_token', data.refreshToken);
    localStorage.setItem('nihongo_token', data.accessToken);
    return data.accessToken;
  };
  refreshPromise = Promise.resolve().then(() => {
    if (globalThis.navigator?.locks?.request) {
      return navigator.locks.request('nihongo-refresh-session', refresh);
    }
    return refresh();
  }).finally(() => { refreshPromise = null; });
  return refreshPromise;
}
