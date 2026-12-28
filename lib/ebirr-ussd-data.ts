import {
  formatEbirrAmountText,
  formatEbirrReceiptDate,
  generateEbirrTransferId,
  saveEbirrReceiptRecord,
  type StoredEbirrReceipt,
} from '@/components/ebirr-preview/utils/receiptActions';
import { getUssdPin } from '@/components/ebirr-preview/utils/pinStorage';

export const EBIRR_USER_PROFILE_KEY = 'ebirr_user_profile_v1';
export const EBIRR_ACCOUNT_ID_KEY = 'ebirr_account_number_v1';
export const EBIRR_RECEIPT_HISTORY_KEY = 'ebirr_receipt_history_v1';
export const EBIRR_USSD_LANGUAGE_KEY = 'ebirr_ussd_language_v1';

export const EBIRR_SERVICE_SELECT_MSG = [
  'Welcome to Ebirr Service',
  '1. Ebirr Kaafi',
  '2. Coopay Ebirr',
  '3. NIB  Ebirr',
  '4. Wegagen Ebirr',
  '5. AHADU Ebirr',
].join('\n');

export const EBIRR_PIN_PROMPT_MSG = [
  '<--EBIRR-KAAFIMF-- >',
  'Welcome! Please enter your PIN.',
].join('\n');

export const EBIRR_MAIN_MENU_MSG = [
  'EBIRR-KAAFI',
  '1. Show Balance',
  '2. Send Money',
  '3. Withdraw Money',
  '4. Payments',
  '5. Show Tran',
  '6. Mobile Card',
  '7. Account Management',
  '8. KAAFIMF Bank',
].join('\n');

export const EBIRR_PAYMENTS_MENU_MSG = [
  'Payments',
  '1. Merchant Payment',
  '2. Bill Payment',
].join('\n');

export const EBIRR_SHOW_TRAN_MENU_MSG = [
  'Show Tran',
  '1. Single Tran',
  '2. Mini Statement',
].join('\n');

export const EBIRR_MINI_STATEMENT_MENU_MSG = [
  'Mini Statement',
  '1. Last Tran',
  '2. Mini Statement',
  '3. Last Bill Payment',
].join('\n');

export const EBIRR_STATEMENT_OF_MSG = [
  'Statement of:',
  '1.Sent',
  '2.Received',
].join('\n');

export const EBIRR_MOBILE_CARD_MENU_MSG = [
  'EBIRR-KAAFI',
  '1. Self Airtime Recharge',
  '2. Friend Airtime',
  '3. Internet Bundle Recharge',
].join('\n');

export const EBIRR_ACCOUNT_MGMT_MENU_MSG = [
  'Account Management',
  '1. Change Pin',
  '2. Change Language',
  '3. Change SIM',
  '4. BlockWithCriteria',
].join('\n');

export const EBIRR_LANGUAGE_MENU_MSG = [
  'Please Choose Language',
  '1. English',
  '2. Somali',
  '3. Afan Oromo',
  '4. Amharic',
].join('\n');

export const EBIRR_KAAFIMF_BANK_MENU_MSG = [
  'KAAFIMF Bank',
  '1. Bank Balance Query',
  '2. Ebirr To Bank',
  '3. Bank To Ebirr',
  '4. Ebirr To Other Banks',
  '5. Ac2Ac Transfer',
  '6. confirm acc To acc',
  '7. Change Bank PIN',
  '8. Bank Mini Statement',
].join('\n');

export const EBIRR_OTHER_BANKS_LIST: readonly string[] = [
  'KAAFIMF BANK',
  'Cooperative Bank of Oromia',
  'Ebirr Wallet',
  'CBE',
  'CBE BIRR',
  'Nib Bank',
  'Awash International Bank',
  'Bank of Abyssinia',
  'Dashen Bank',
  'Berhan International Bank',
  'Abay Bank',
  'Zemen',
  'Wegagen Bank S.C',
  'Amhara Bank',
  'One Micro Finance',
  'Anbesa Int. Bank',
  'Siinqee Bank',
  'Kacha',
  'Gadaa Bank',
  'Bunna Bank',
  'Tsedey Bank',
  'Shabelle Bank Sc',
  'Sidama Bank',
  'Oromia bank',
  'Vision Fund Micro Finance',
  'YaYa PII',
  'Ahadu Bank',
  'DIRE MFI',
  'Rammis Bank',
  'Sahal MFI',
  'HALAL PAY',
  'Hibret Bank',
  'Rays MFI',
  'Nisir Micro Finance',
  'Dedebit MFI',
  'GOH betoch Bank',
  'Tsehay Bank',
  'Addis Bank',
  'Lion international bank',
  'Siket Bank',
  'Enat Bank',
  'M-Pesa',
  'RASMI BANK',
  'ZamZam Bank',
  'Omo Bank Sc',
  'Hijira Bank',
  'DECSI-Microfinance',
  'H-CASH',
  'SAHAY PAY',
  'VitaBirr Financial Services SC',
  'CBO IPs',
  'Metemamen Micro-finance S.C',
  'Siinqee wallet',
];

export const EBIRR_BANKS_PER_PAGE = 6;
export const EBIRR_BANK_TOTAL_PAGES = Math.ceil(
  EBIRR_OTHER_BANKS_LIST.length / EBIRR_BANKS_PER_PAGE
);

export const EBIRR_LANGUAGES: Record<string, string> = {
  '1': 'English',
  '2': 'Somali',
  '3': 'Afan Oromo',
  '4': 'Amharic',
};

export function formatEbirrOtherBanksPage(page: number): string {
  const safePage = Math.max(1, Math.min(EBIRR_BANK_TOTAL_PAGES, page));
  const startIdx = (safePage - 1) * EBIRR_BANKS_PER_PAGE;
  const endIdx = Math.min(EBIRR_OTHER_BANKS_LIST.length, startIdx + EBIRR_BANKS_PER_PAGE);
  const lines: string[] = ['Please Choose Bank Account'];
  for (let i = startIdx; i < endIdx; i++) {
    lines.push(`${i + 1}. ${EBIRR_OTHER_BANKS_LIST[i]}`);
  }
  if (safePage < EBIRR_BANK_TOTAL_PAGES) {
    lines.push('#. NEXT');
  }
  if (safePage > 1) {
    lines.push('*. BACK');
  }
  return lines.join('\n');
}

export function getEbirrBankByNumber(num: number): string | null {
  if (!Number.isInteger(num) || num < 1 || num > EBIRR_OTHER_BANKS_LIST.length) {
    return null;
  }
  return EBIRR_OTHER_BANKS_LIST[num - 1];
}

/**
 * Validates beneficiary account format cleanly.
 * CBE (commercial bank account) strictly requires 13 digits; CBE BIRR & wallets accept phone numbers.
 */
export function isValidEbirrBeneficiaryAccount(bankName: string, rawInput: string): boolean {
  const clean = rawInput.replace(/[\s-]/g, '');
  if (!clean) return false;
  const lower = bankName.trim().toLowerCase();
  if (lower === 'cbe') {
    return /^\d{13}$/.test(clean);
  }
  if (lower === 'cbe birr' || lower === 'ebirr wallet' || lower === 'm-pesa') {
    const digits = clean.replace(/\D/g, '');
    return digits.length >= 9 && digits.length <= 12;
  }
  return /^[0-9A-Za-z]{6,24}$/.test(clean);
}

interface StoredEbirrReceiver {
  id?: string;
  account?: string;
  name?: string;
}

export interface EbirrRuntimeSnapshot {
  name: string;
  accountId: string;
  phoneNumber: string;
  balanceNumber: number;
  balanceRaw: string;
  currency: string;
  savedReceivers: StoredEbirrReceiver[];
}

function normalizePhoneTail(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 9) return digits.slice(-9);
  return raw.trim().toLowerCase();
}

export function normalizeEbirrInternationalPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('251') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `251${digits.slice(1)}`;
  if ((digits.startsWith('9') || digits.startsWith('7')) && digits.length === 9) {
    return `251${digits}`;
  }
  return digits;
}

export function formatEbirrDisplayPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return raw.trim();
  if (digits.startsWith('251') && digits.length === 12) return `0${digits.slice(3)}`;
  if ((digits.startsWith('9') || digits.startsWith('7')) && digits.length === 9) return `0${digits}`;
  return digits;
}

export function readEbirrRuntimeSnapshot(): EbirrRuntimeSnapshot {
  const fallback: EbirrRuntimeSnapshot = {
    name: 'Ebirr User',
    accountId: '',
    phoneNumber: '',
    balanceNumber: 0,
    balanceRaw: '0',
    currency: 'ETB',
    savedReceivers: [],
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const accountId = (window.localStorage.getItem(EBIRR_ACCOUNT_ID_KEY) || '').trim();
    const raw = window.localStorage.getItem(EBIRR_USER_PROFILE_KEY);
    if (!raw) return { ...fallback, accountId };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const balStr =
      typeof parsed.balance === 'string' && parsed.balance.trim()
        ? parsed.balance.trim()
        : '0';
    const balNum = parseFloat(balStr.replace(/,/g, ''));
    const safeBalNum = Number.isFinite(balNum) && balNum >= 0 ? balNum : 0;
    const savedReceivers = Array.isArray(parsed.savedReceivers)
      ? (parsed.savedReceivers as StoredEbirrReceiver[])
      : [];
    return {
      name:
        typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name.trim()
          : fallback.name,
      accountId,
      phoneNumber: typeof parsed.phoneNumber === 'string' ? parsed.phoneNumber.trim() : '',
      balanceNumber: safeBalNum,
      balanceRaw: balStr,
      currency:
        typeof parsed.currency === 'string' && parsed.currency.trim()
          ? parsed.currency.trim().toUpperCase()
          : 'ETB',
      savedReceivers,
    };
  } catch {
    return fallback;
  }
}

export function formatEbirrBalanceAlert(): string {
  const snap = readEbirrRuntimeSnapshot();
  const intlPhone = normalizeEbirrInternationalPhone(snap.phoneNumber);
  const label =
    snap.accountId && intlPhone
      ? `${snap.accountId}-${intlPhone}`
      : snap.accountId || intlPhone || 'Ebirr Wallet';
  const balDisplay = Number.isFinite(snap.balanceNumber)
    ? snap.balanceRaw.replace(/,/g, '')
    : '0';
  return `<-EBIRR-KAAFI- > Your account (${label})\navailable balance: ${snap.currency}${balDisplay}`;
}

export function verifyEbirrUssdPin(entered: string): boolean {
  const clean = entered.trim();
  if (!clean) return false;
  return clean === getUssdPin();
}

export function resolveEbirrReceiverName(
  accountOrPhone: string,
  fallbackContacts: Array<{ name: string; phone: string }> = []
): string {
  const query = accountOrPhone.trim();
  if (!query) return '';
  const queryClean = query.replace(/[\s\-()]/g, '').toLowerCase();
  const queryTail = normalizePhoneTail(query);
  const snap = readEbirrRuntimeSnapshot();

  const exact = snap.savedReceivers.find(
    (r) => (r.account || '').replace(/[\s\-()]/g, '').toLowerCase() === queryClean
  );
  if (exact?.name?.trim()) return exact.name.trim();

  if (queryTail.length >= 9) {
    const byPhone = snap.savedReceivers.find((r) => normalizePhoneTail(r.account || '') === queryTail);
    if (byPhone?.name?.trim()) return byPhone.name.trim();

    const byContact = fallbackContacts.find((c) => normalizePhoneTail(c.phone || '') === queryTail);
    if (byContact?.name?.trim()) return byContact.name.trim();
  }

  return formatEbirrDisplayPhone(query) || query;
}

export function formatEbirrSendConfirmMsg(
  amountRaw: string,
  receiverName: string,
  mobile: string
): string {
  const amtClean = amountRaw.replace(/,/g, '').trim();
  const displayMob = formatEbirrDisplayPhone(mobile);
  const nameText = receiverName.trim() || displayMob;
  return `Are you sure to transfer ETB${amtClean} to ${nameText}(${displayMob}), Charges: ETB0 ?\n1. Yes\n2. No`;
}

export function executeEbirrP2pTransfer(
  mobile: string,
  amountNumber: number,
  receiverName: string
): { ok: true; message: string; transferId: string; newBalance: number } | { ok: false; message: string } {
  const snap = readEbirrRuntimeSnapshot();
  if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
    return { ok: false, message: 'Invalid amount' };
  }
  if (amountNumber > snap.balanceNumber) {
    return { ok: false, message: 'Your account balance is not sufficient' };
  }

  const nextBal = Math.max(0, Math.round((snap.balanceNumber - amountNumber) * 1000) / 1000);
  const nextBalStr = Number.isInteger(nextBal) ? String(nextBal) : String(nextBal);
  const transferId = generateEbirrTransferId();
  const now = new Date();
  const dateText = formatEbirrReceiptDate(now, 'p2p');
  const displayMob = formatEbirrDisplayPhone(mobile);
  const safeName = receiverName.trim() || displayMob;
  const senderIntl = normalizeEbirrInternationalPhone(snap.phoneNumber);

  // Persist updated Ebirr wallet balance independently of CBEBirr storage
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(EBIRR_USER_PROFILE_KEY);
      const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      window.localStorage.setItem(
        EBIRR_USER_PROFILE_KEY,
        JSON.stringify({
          ...parsed,
          balance: nextBalStr,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  const receipt: StoredEbirrReceipt = {
    kind: 'p2p',
    amountText: formatEbirrAmountText(String(amountNumber), snap.currency),
    amountNumber,
    currency: snap.currency,
    senderName: snap.name,
    senderNumber: senderIntl || snap.phoneNumber,
    receiverName: safeName,
    receiverLabel: 'Receiver number :',
    receiverValue: normalizeEbirrInternationalPhone(mobile) || displayMob,
    dateText,
    transferId,
    description: 'USSD Send Money',
    createdAtMs: now.getTime(),
  };
  saveEbirrReceiptRecord(receipt);

  return {
    ok: true,
    transferId,
    newBalance: nextBal,
    message: `<-EBIRR-KAAFI- > Tran ID:${transferId}, You have sent ETB${amountNumber} to ${safeName}(${displayMob}) at ${dateText}, Charges: ETB0`,
  };
}

export function formatEbirrOtherBankConfirmMsg(
  amountRaw: string,
  receiverName: string,
  account: string
): string {
  const amtClean = amountRaw.replace(/,/g, '').trim();
  const acctClean = account.replace(/[\s-]/g, '').trim();
  const nameText = receiverName.trim() || acctClean;
  return `Are you sure you want to transfer ETB${amtClean} to ${nameText}(${acctClean}) ?\n1 Yes\n2 No`;
}

export function executeEbirrOtherBankTransfer(
  bankName: string,
  account: string,
  amountNumber: number,
  receiverName: string,
  comment = ''
): { ok: true; message: string; transferId: string; newBalance: number } | { ok: false; message: string } {
  const snap = readEbirrRuntimeSnapshot();
  if (!Number.isFinite(amountNumber) || amountNumber < 5) {
    return { ok: false, message: 'Minimum transfer amount is ETB5' };
  }
  if (amountNumber > snap.balanceNumber) {
    return { ok: false, message: 'Your account balance is not sufficient' };
  }

  const nextBal = Math.max(0, Math.round((snap.balanceNumber - amountNumber) * 1000) / 1000);
  const nextBalStr = Number.isInteger(nextBal) ? String(nextBal) : String(nextBal);
  const transferId = generateEbirrTransferId();
  const now = new Date();
  const dateText = formatEbirrReceiptDate(now, 'bank');
  const acctClean = account.replace(/[\s-]/g, '').trim();
  const safeName = receiverName.trim() || acctClean;
  const senderIntl = normalizeEbirrInternationalPhone(snap.phoneNumber);

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(EBIRR_USER_PROFILE_KEY);
      const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      window.localStorage.setItem(
        EBIRR_USER_PROFILE_KEY,
        JSON.stringify({
          ...parsed,
          balance: nextBalStr,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  const receipt: StoredEbirrReceipt = {
    kind: 'bank',
    amountText: formatEbirrAmountText(String(amountNumber), snap.currency),
    amountNumber,
    currency: snap.currency,
    senderName: snap.name,
    senderNumber: senderIntl || snap.phoneNumber,
    receiverName: safeName,
    receiverLabel: 'Receiver Account No :',
    receiverValue: acctClean,
    dateText,
    transferId,
    description: comment.trim() || bankName.trim() || 'Other Bank Transfer',
    createdAtMs: now.getTime(),
  };
  saveEbirrReceiptRecord(receipt);

  return {
    ok: true,
    transferId,
    newBalance: nextBal,
    message: `[-EBIRR-KAAFI-] Tran ID:${transferId}, You have sent ETB${amountNumber} to ${safeName} at ${dateText}`,
  };
}

export function readEbirrReceiptHistory(): StoredEbirrReceipt[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(EBIRR_RECEIPT_HISTORY_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as StoredEbirrReceipt[]) : [];
  } catch {
    return [];
  }
}

export function formatEbirrMiniStatement(kind: 'last' | 'mini' | 'bill' | 'sent' | 'received'): string {
  const history = readEbirrReceiptHistory();
  if (kind === 'bill') {
    return 'No bill payment transactions found';
  }
  if (kind === 'received') {
    return 'No received transactions found';
  }
  if (history.length === 0) {
    return 'No transactions found';
  }
  if (kind === 'last') {
    const t = history[0];
    return `<-EBIRR-KAAFI- > Last Tran\nID:${t.transferId}\n${t.amountText} to ${t.receiverName}\n${t.dateText}`;
  }
  const items = history.slice(0, 5).map(
    (t, idx) => `${idx + 1}. ${t.amountText} -> ${t.receiverName} (${t.transferId})`
  );
  return `<-EBIRR-KAAFI- >\n${items.join('\n')}`;
}
