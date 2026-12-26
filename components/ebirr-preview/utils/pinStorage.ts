const LOGIN_PIN_STORAGE_KEY = 'ebirr_login_pin_v1';
const USSD_PIN_STORAGE_KEY = 'ebirr_ussd_pin_v1';

export const DEFAULT_APP_PIN = '6969';

export function getLoginPin(): string {
  if (typeof window === 'undefined') return DEFAULT_APP_PIN;
  try {
    const saved = window.localStorage.getItem(LOGIN_PIN_STORAGE_KEY);
    return saved && saved.trim() ? saved.trim() : DEFAULT_APP_PIN;
  } catch {
    return DEFAULT_APP_PIN;
  }
}

export function setLoginPin(nextPin: string): void {
  const cleaned = nextPin.trim();
  if (!cleaned) return;
  try {
    window.localStorage.setItem(LOGIN_PIN_STORAGE_KEY, cleaned);
  } catch {
    // Ignore storage errors
  }
}

export function getUssdPin(): string {
  if (typeof window === 'undefined') return DEFAULT_APP_PIN;
  try {
    const saved = window.localStorage.getItem(USSD_PIN_STORAGE_KEY);
    return saved && saved.trim() ? saved.trim() : DEFAULT_APP_PIN;
  } catch {
    return DEFAULT_APP_PIN;
  }
}

export function setUssdPin(nextPin: string): void {
  const cleaned = nextPin.trim();
  if (!cleaned) return;
  try {
    window.localStorage.setItem(USSD_PIN_STORAGE_KEY, cleaned);
  } catch {
    // Ignore storage errors
  }
}
