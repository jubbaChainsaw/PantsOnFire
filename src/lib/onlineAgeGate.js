const KEY = 'pof-online-age-confirmed';

export function hasConfirmedOnlineAge() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function confirmOnlineAge() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* private mode */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pof-online-age'));
  }
}
