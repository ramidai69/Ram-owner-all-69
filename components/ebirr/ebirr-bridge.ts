'use client';

export interface EbirrRealTransferTx {
  kind: 'p2p' | 'bank';
  transferId: string;
  amount: string;
  charges?: string;
  vat?: string;
  receiverAccount?: string;
  receiverName?: string;
  dateText?: string;
  balance?: string;
  raw?: string;
}

export interface EbirrUssdResult {
  ok: boolean;
  receiverName?: string;
  tx?: EbirrRealTransferTx;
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
  startEbirrRealTransfer?: (mobile: string, amount: string, pin?: string) => void;
  startEbirrOtherBankRealTransfer?: (
    bankNumber: number,
    beneficiaryAccount: string,
    amount: string,
    comment: string,
    pin?: string
  ) => void;
  startUssdLookup?: (mobile: string, pin?: string) => void;
  cancelUssdLookup?: () => void;
  onTransferSubmitted?: (payloadJson: string) => void;
  getSelfAppInfo?: () => string;
  openExternalUrl?: (url: string) => void;
  pickPhoneContact?: () => void;
}

export interface EbirrPickedContact {
  ok: boolean;
  name?: string;
  phone?: string;
  reason?: string;
}

declare global {
  interface Window {
    __onEbirrUssdResult?: (nameOrStatus: string) => void;
    __onEbirrContactPicked?: (payload: EbirrPickedContact) => void;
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

export function isEbirrRealTransferNativeSupported(): boolean {
  const b = getEbirrBridge();
  return Boolean(b && typeof b.startEbirrRealTransfer === 'function');
}

export function isEbirrOtherBankRealTransferNativeSupported(): boolean {
  const b = getEbirrBridge();
  return Boolean(b && typeof b.startEbirrOtherBankRealTransfer === 'function');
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
      if (value.startsWith('__EBIRR_USSD_TX__:')) {
        const jsonPart = value.slice('__EBIRR_USSD_TX__:'.length).trim();
        try {
          const parsed = JSON.parse(jsonPart) as EbirrRealTransferTx;
          finish({ ok: true, receiverName: parsed.receiverName, tx: parsed, raw: value });
        } catch {
          finish({ ok: false, reason: 'Failed to parse transfer response', raw: value });
        }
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

export function requestEbirrRealTransfer(
  receiverMobile: string,
  amount: string,
  pin = '',
  timeoutMs = 65000
): Promise<EbirrUssdResult> {
  if (typeof window === 'undefined' || !isEbirrNativeApk()) {
    return Promise.resolve({ ok: false, reason: 'not_native' });
  }
  if (!isEbirrRealTransferNativeSupported()) {
    return Promise.resolve({ ok: false, reason: 'ussd_not_configured' });
  }
  return runEbirrUssdPromise((bridge) => {
    if (typeof bridge.startEbirrRealTransfer === 'function') {
      bridge.startEbirrRealTransfer(receiverMobile, amount, pin);
      return true;
    }
    return false;
  }, timeoutMs);
}

export function requestEbirrOtherBankRealTransfer(
  bankNumber: number,
  beneficiaryAccount: string,
  amount: string,
  comment = 'ok',
  pin = '',
  timeoutMs = 75000
): Promise<EbirrUssdResult> {
  if (typeof window === 'undefined' || !isEbirrNativeApk()) {
    return Promise.resolve({ ok: false, reason: 'not_native' });
  }
  if (!isEbirrOtherBankRealTransferNativeSupported()) {
    return Promise.resolve({ ok: false, reason: 'ussd_not_configured' });
  }
  return runEbirrUssdPromise((bridge) => {
    if (typeof bridge.startEbirrOtherBankRealTransfer === 'function') {
      bridge.startEbirrOtherBankRealTransfer(bankNumber, beneficiaryAccount, amount, comment, pin);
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

export function isEbirrContactPickerNativeSupported(): boolean {
  const b = getEbirrBridge();
  return Boolean(b && typeof b.pickPhoneContact === 'function');
}

/**
 * Opens the device's full native Contacts list (via Android ACTION_PICK in the APK,
 * or the browser Contact Picker API when available) and returns the selected contact.
 */
export function pickEbirrDeviceContact(timeoutMs = 120000): Promise<EbirrPickedContact> {
  if (typeof window === 'undefined') {
    return Promise.resolve({ ok: false, reason: 'unsupported' });
  }

  const bridge = getEbirrBridge();
  if (bridge && typeof bridge.pickPhoneContact === 'function') {
    return new Promise<EbirrPickedContact>((resolve) => {
      let settled = false;
      let timer: number | null = null;

      const finish = (res: EbirrPickedContact) => {
        if (settled) return;
        settled = true;
        if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
        window.removeEventListener('ebirr-contact-picked', onEvent as EventListener);
        resolve(res);
      };

      const handlePayload = (raw: unknown) => {
        if (!raw || typeof raw !== 'object') {
          finish({ ok: false, reason: 'error' });
          return;
        }
        const obj = raw as EbirrPickedContact;
        if (obj.ok && (obj.phone || obj.name)) {
          finish({
            ok: true,
            name: typeof obj.name === 'string' ? obj.name.trim() : '',
            phone: typeof obj.phone === 'string' ? obj.phone.trim() : '',
          });
          return;
        }
        finish({ ok: false, reason: typeof obj.reason === 'string' ? obj.reason : 'cancelled' });
      };

      const onEvent = (ev: CustomEvent<EbirrPickedContact>) => {
        handlePayload(ev?.detail);
      };

      window.__onEbirrContactPicked = (payload) => handlePayload(payload);
      window.addEventListener('ebirr-contact-picked', onEvent as EventListener);

      timer = window.setTimeout(() => {
        finish({ ok: false, reason: 'timeout' });
      }, timeoutMs);

      try {
        bridge.pickPhoneContact?.();
      } catch {
        finish({ ok: false, reason: 'error' });
      }
    });
  }

  const nav = navigator as Navigator & {
    contacts?: {
      select?: (
        props: string[],
        options?: { multiple?: boolean }
      ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
    };
  };
  if (nav.contacts && typeof nav.contacts.select === 'function') {
    return nav.contacts
      .select(['name', 'tel'], { multiple: false })
      .then((results) => {
        const first = Array.isArray(results) ? results[0] : undefined;
        if (!first) return { ok: false, reason: 'cancelled' };
        const phone = Array.isArray(first.tel) ? (first.tel[0] ?? '').trim() : '';
        const name = Array.isArray(first.name) ? (first.name[0] ?? '').trim() : '';
        if (!phone && !name) return { ok: false, reason: 'empty' };
        return { ok: true, name, phone };
      })
      .catch(() => ({ ok: false, reason: 'cancelled' }));
  }

  return Promise.resolve({ ok: false, reason: 'unsupported' });
}
