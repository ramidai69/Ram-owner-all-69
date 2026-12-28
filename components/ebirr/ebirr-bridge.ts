'use client';

export interface EbirrUssdResult {
  ok: boolean;
  receiverName?: string;
  reason?: string;
  raw?: string;
}

export interface EbirrTxPayload {
  account: string;
  receiverMobile: string;
  receiverName: string;
  amount: string;
  description: string;
  kind?: 'p2p' | 'bank';
  bankName?: string;
  transferId?: string;
}

interface EbirrAndroidBridge {
  startEbirrLookup?: (mobile: string, pin?: string) => void;
  startEbirrOtherBankLookup?: (bankNumber: number, beneficiaryAccount: string, pin?: string) => void;
  startUssdLookup?: (mobile: string, pin?: string) => void;
  cancelUssdLookup?: () => void;
  onTransferSubmitted?: (payloadJson: string) => void;
  getSelfAppInfo?: () => string;
  openExternalUrl?: (url: string) => void;
}

declare global {
  interface Window {
    __onEbirrUssdResult?: (nameOrStatus: string) => void;
  }
}

function getEbirrBridge(): EbirrAndroidBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { Android?: EbirrAndroidBridge }).Android;
}

/**
 * Live configuration for Ebirr *602# Send Money receiver lookup steps.
 */
export const EBIRR_USSD_CONFIG = {
  dialCode: '*602#',
  sendMoneyMenuPath: ['1', '<PIN>', '2'] as string[],
  configured: true,
};

export function isEbirrNativeApk(): boolean {
  const b = getEbirrBridge();
  return Boolean(b && (typeof b.startEbirrLookup === 'function' || typeof b.startUssdLookup === 'function'));
}

export function isEbirrOtherBankNativeSupported(): boolean {
  const b = getEbirrBridge();
  return Boolean(b && typeof b.startEbirrOtherBankLookup === 'function');
}

export function cancelEbirrUssd(): void {
  try {
    getEbirrBridge()?.cancelUssdLookup?.();
  } catch {
    // ignore bridge errors
  }
}

/**
 * Requests a live receiver name lookup via the native Android Ebirr USSD service.
 * Resolves cleanly with `reason: 'not_native'` in browsers or `reason: 'ussd_not_configured'`
 * when the native APK returns `__EBIRR_USSD_NOT_CONFIGURED__`.
 */
function runEbirrUssdPromise(
  invoke: (bridge: EbirrAndroidBridge) => boolean,
  timeoutMs: number
): Promise<EbirrUssdResult> {
  return new Promise<EbirrUssdResult>((resolve) => {
    let settled = false;
    let timer: number | null = null;

    const cleanup = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
      window.removeEventListener('ebirr-ussd-result', onEvent as EventListener);
    };

    const finish = (res: EbirrUssdResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(res);
    };

    const handleRaw = (rawVal: unknown) => {
      const value = typeof rawVal === 'string' ? rawVal.trim() : '';
      if (!value) {
        finish({ ok: false, reason: 'empty', raw: value });
        return;
      }
      if (value === '__EBIRR_USSD_NOT_CONFIGURED__') {
        finish({ ok: false, reason: 'ussd_not_configured', raw: value });
        return;
      }
      if (value === '__EBIRR_USSD_CANCELLED__' || value === '__CBE_USSD_CANCELLED__') {
        finish({ ok: false, reason: 'cancelled', raw: value });
        return;
      }
      if (value.startsWith('__EBIRR_USSD_ERROR__:')) {
        finish({
          ok: false,
          reason: value.slice('__EBIRR_USSD_ERROR__:'.length).trim() || 'error',
          raw: value,
        });
        return;
      }
      finish({ ok: true, receiverName: value, raw: value });
    };

    const onEvent = (ev: CustomEvent<{ value?: string } | string>) => {
      const detail = ev?.detail;
      handleRaw(typeof detail === 'string' ? detail : detail?.value);
    };

    window.__onEbirrUssdResult = (val: string) => handleRaw(val);
    window.addEventListener('ebirr-ussd-result', onEvent as EventListener);

    timer = window.setTimeout(() => {
      cancelEbirrUssd();
      finish({ ok: false, reason: 'timeout' });
    }, timeoutMs);

    try {
      const bridge = getEbirrBridge();
      if (!bridge || !invoke(bridge)) {
        finish({ ok: false, reason: 'ussd_not_configured' });
      }
    } catch {
      finish({ ok: false, reason: 'bridge_error' });
    }
  });
}

export function requestEbirrVerifyReceiver(
  receiverMobile: string,
  pin = '',
  timeoutMs = 45000
): Promise<EbirrUssdResult> {
  if (typeof window === 'undefined' || !isEbirrNativeApk()) {
    return Promise.resolve({ ok: false, reason: 'not_native' });
  }
  return runEbirrUssdPromise((bridge) => {
    if (typeof bridge.startEbirrLookup === 'function') {
      bridge.startEbirrLookup(receiverMobile, pin);
      return true;
    }
    if (typeof bridge.startUssdLookup === 'function') {
      bridge.startUssdLookup(receiverMobile, pin);
      return true;
    }
    return false;
  }, timeoutMs);
}

/**
 * Requests a live Other Bank / CBE beneficiary name lookup via *602# -> 8 -> 4.
 * Uses a 5 Birr probe amount and immediately cancels on the confirmation screen (0 Birr sent).
 */
export function requestEbirrVerifyOtherBank(
  bankNumber: number,
  beneficiaryAccount: string,
  pin = '',
  timeoutMs = 55000
): Promise<EbirrUssdResult> {
  if (typeof window === 'undefined' || !isEbirrNativeApk()) {
    return Promise.resolve({ ok: false, reason: 'not_native' });
  }
  if (!isEbirrOtherBankNativeSupported()) {
    return Promise.resolve({ ok: false, reason: 'ussd_not_configured' });
  }
  return runEbirrUssdPromise((bridge) => {
    if (typeof bridge.startEbirrOtherBankLookup === 'function') {
      bridge.startEbirrOtherBankLookup(bankNumber, beneficiaryAccount, pin);
      return true;
    }
    return false;
  }, timeoutMs);
}

export function notifyEbirrTxSubmitted(payload: EbirrTxPayload): void {
  try {
    getEbirrBridge()?.onTransferSubmitted?.(JSON.stringify(payload));
  } catch {
    // ignore bridge errors
  }
}
