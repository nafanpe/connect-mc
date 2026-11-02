const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://connectmc.onrender.com').replace(/\/+$/, '');

const VIEW_KEY_PREFIX = 'cmc:view:';

/**
 * Fire-and-forget engagement tracking. Never throws and never blocks the UI.
 * The backend dedupes per visitor, so repeated calls are safe.
 */
export function trackServerEvent(serverId, type) {
  if (typeof window === 'undefined' || !serverId || !type) return;
  if (typeof navigator !== 'undefined' && navigator.webdriver) return;

  // Show the view event once per tab. Other tabs are covered by server-side dedupe.
  if (type === 'view') {
    try {
      const key = `${VIEW_KEY_PREFIX}${serverId}`;
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // Private mode / blocked storage: fall through to server-side dedupe.
    }
  }

  const url = `${API_BASE_URL}/api/track/${encodeURIComponent(serverId)}?type=${encodeURIComponent(type)}`;

  // sendBeacon survives navigation/unload and, with no custom headers, does not
  // trigger a CORS preflight. The endpoint acknowledges with 204.
  try {
    if (typeof navigator.sendBeacon === 'function' && navigator.sendBeacon(url)) return;
  } catch {
    // Fall through to fetch.
  }

  try {
    fetch(url, { method: 'POST', keepalive: true, mode: 'no-cors', credentials: 'omit' }).catch(() => {});
  } catch {
    // Analytics must never break the page.
  }
}
