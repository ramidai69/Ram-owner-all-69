import type { Metadata, Viewport } from 'next';
import type { EbirrOfficialReceiptData } from '@/components/ebirr/EbirrOfficialReceiptView';
import type { StoredReceipt } from './receipt-store';

export const EBIRR_RECEIPT_BASE_URL = 'https://reciept-ebirr-com.vercel.app';

export function buildEbirrReceiptUrl(ref: string): string {
  const cleanRef = String(ref || '').trim();
  return cleanRef
    ? `${EBIRR_RECEIPT_BASE_URL}/kaafimf/${encodeURIComponent(cleanRef)}`
    : `${EBIRR_RECEIPT_BASE_URL}/ebirr-official-receipt`;
}

export function buildEbirrApiUrl(apiPath: string): string {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  if (typeof window !== 'undefined') {
    const origin = window.location?.origin || '';
    const hostname = window.location?.hostname || '';
    const protocol = window.location?.protocol || '';
    if (
      origin.includes('appassets.androidplatform.net') ||
      protocol === 'file:' ||
      hostname.endsWith('.run.app')
    ) {
      return `${EBIRR_RECEIPT_BASE_URL}${normalizedPath}`;
    }
  }
  return normalizedPath;
}

export const EBIRR_RECEIPT_VIEWPORT: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
  themeColor: '#24a456',
};

export function buildEbirrReceiptMetadata(ref?: string): Metadata {
  const cleanRef = String(ref || '').trim();
  const title = cleanRef ? `Ebirr Receipt - ${cleanRef}` : 'Ebirr Receipt';
  const description = cleanRef
    ? `Official Ebirr transaction receipt (${cleanRef}).`
    : 'Official Ebirr transaction receipt viewer.';

  return {
    title,
    description,
    manifest: '/ebirr-receipt-manifest.json',
    icons: {
      icon: '/ebirr-assets/ebirr-app-icon.png',
      shortcut: '/ebirr-assets/ebirr-app-icon.png',
      apple: '/ebirr-assets/ebirr-app-icon.png',
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: 'Ebirr Receipt',
    },
    openGraph: {
      title,
      description,
      siteName: 'Ebirr Receipt',
      type: 'website',
      images: [
        {
          url: '/ebirr-assets/ebirr-app-icon.png',
          width: 512,
          height: 512,
          alt: 'Ebirr Receipt',
        },
      ],
    },
    twitter: {
      card: 'summary',
      title,
      description,
      images: ['/ebirr-assets/ebirr-app-icon.png'],
    },
  };
}

export const EBIRR_RECEIPT_METADATA: Metadata = buildEbirrReceiptMetadata();

export const EBIRR_RECEIPT_QUERY_KEYS = [
  'ref',
  'amt',
  'date',
  'user',
  'senderNo',
  'senderType',
  'name',
  'rec',
  'status',
  'reason',
  'bank',
  'mode',
  'channel',
  'fee',
  'vat',
  'dmc',
  'discount',
  'totalPaid',
  'words',
] as const;

export function extractEbirrReceiptOverrides(
  sp: Record<string, string | string[] | undefined>,
  fallbackRef?: string
): Record<string, string> {
  const overrides: Record<string, string> = {};
  for (const k of EBIRR_RECEIPT_QUERY_KEYS) {
    const val = sp[k];
    const picked = Array.isArray(val) ? val[0] : val;
    if (typeof picked === 'string' && picked.trim()) {
      overrides[k] = picked.trim();
    }
  }
  if (!overrides.ref) {
    const alt = sp.TID ?? sp.tid;
    const pickedAlt = Array.isArray(alt) ? alt[0] : alt;
    const resolved = (typeof pickedAlt === 'string' && pickedAlt.trim()) || (fallbackRef || '').trim();
    if (resolved) overrides.ref = resolved;
  }
  return overrides;
}

function toNum(raw: string | undefined, fallback = 0): number {
  if (!raw) return fallback;
  const parsed = parseFloat(String(raw).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function buildEbirrPaymentChannel(seed: string): string {
  const digits = String(seed || '').replace(/\D/g, '');
  const tail = digits.slice(-8).padStart(8, '0');
  const suffix = String(seed || 'RGD9Z')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(-5)
    .padEnd(5, 'Z');
  return `P;38323${tail};${suffix}`;
}

export function formatEbirrEatTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  // East Africa Time (UTC+03:00)
  const eatMs = date.getTime() + 3 * 60 * 60 * 1000;
  const d = new Date(eatMs);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} +0300 EAT`;
}

export function mapStoredReceiptToEbirrOfficial(
  stored: StoredReceipt | null | undefined,
  overrides?: Partial<Record<string, string>>
): Partial<EbirrOfficialReceiptData> | undefined {
  const pick = (key: string, storedVal?: string): string => {
    const o = overrides?.[key];
    if (o && o.trim()) return o.trim();
    return storedVal ? String(storedVal).trim() : '';
  };

  const hasStoredEbirr = Boolean(stored && (stored.brand === 'ebirr' || (stored.ref && parseFloat(String(stored.amt || '0')) > 0)));
  const hasOverride = Boolean(overrides && Object.values(overrides).some((v) => v && v.trim()));
  if (!hasStoredEbirr && !hasOverride) {
    return undefined;
  }

  const ref = pick('ref', stored?.ref) || pick('TID') || pick('tid');
  const amount = toNum(pick('amt', stored?.amt), 0);
  const discountAmount = toNum(pick('discount', stored?.discountAmount), 0);
  const charges = toNum(pick('fee', stored?.serviceCharge || stored?.totalCharges), 0);
  const disasterManagementCharge = toNum(pick('dmc', stored?.disasterCharge), 0);
  const vat = toNum(pick('vat', stored?.vat), 0);
  const computedTotal = Math.max(0, amount - discountAmount + charges + disasterManagementCharge + vat);
  const totalAmountPaid = toNum(pick('totalPaid', stored?.totalPaidAmount), computedTotal);

  const senderName = pick('user', stored?.user) || 'Ebirr User';
  const senderEbirrNo = pick('senderNo', stored?.senderEbirrNo || stored?.acc);
  const senderType = pick('senderType', stored?.senderType) || 'Customer';
  const receiverName = pick('name', stored?.name);
  const receiverAccount = pick('rec', stored?.rec);
  const reason = pick('reason', stored?.reason);
  const bank = pick('bank', stored?.bank);
  const paymentMode =
    pick('mode', stored?.paymentMode) ||
    (bank ? 'ProcessMMTPartnerRemittance' : 'SendMoney');
  const paymentReason =
    reason ||
    (bank
      ? `Transfer ETB${amount} to ${receiverName || receiverAccount} (${bank})`
      : `Transfer ETB${amount} to ${receiverName || receiverAccount}`);

  return {
    ...(pick('date', stored?.date) ? { dateText: pick('date', stored?.date) } : {}),
    ...(ref ? { receiptNo: ref } : {}),
    currency: 'ETB',
    amount,
    discountAmount,
    charges,
    disasterManagementCharge,
    vat,
    totalAmountPaid,
    senderName,
    ...(senderEbirrNo ? { senderEbirrNo } : {}),
    senderType,
    ...(receiverName ? { receiverName } : {}),
    ...(receiverAccount ? { receiverAccount } : {}),
    status: pick('status', stored?.status) || 'Completed',
    ...(pick('words', stored?.amountInWords) ? { amountInWords: pick('words', stored?.amountInWords) } : {}),
    paymentMode,
    paymentReason,
    paymentChannel: pick('channel', stored?.paymentChannel) || buildEbirrPaymentChannel(ref),
  };
}

export function buildEbirrP2pSmsText(params: {
  transferId: string;
  amount: string;
  charges?: string;
  vat?: string;
  receiverName: string;
  receiverMobile: string;
  dateText: string;
  balance: string;
}): string {
  const id = String(params.transferId || '').trim();
  const amt = String(params.amount || '0').trim();
  const charges = String(params.charges ?? '0.00').trim() || '0.00';
  const vat = String(params.vat ?? '0.00').trim() || '0.00';
  const name = String(params.receiverName || '').trim();
  const rawDigits = String(params.receiverMobile || '').replace(/\D/g, '');
  const shortPhone =
    rawDigits.startsWith('251') && rawDigits.length === 12
      ? rawDigits.slice(3)
      : rawDigits.startsWith('0') && rawDigits.length === 10
        ? rawDigits.slice(1)
        : rawDigits;
  const dt = String(params.dateText || '').trim();
  const bal = String(params.balance || '0.00').trim();
  return `EBIRR-KAAFI-> Id: ${id}, You sent ETB${amt}, Charges:ETB${charges} with VAT:ETB${vat} to ${name}(${shortPhone}) at ${dt}, Your Balance is ETB${bal}. ${buildEbirrReceiptUrl(id)}`;
}

export function buildEbirrOtherBankSmsText(params: {
  transferId: string;
  amount: string;
  charges?: string;
  vat?: string;
  accountNumber: string;
  receiverName?: string;
  balance: string;
}): string {
  const id = String(params.transferId || '').trim();
  const amt = String(params.amount || '0').trim();
  const charges = String(params.charges ?? '0.02').trim() || '0.02';
  const vat = String(params.vat ?? '0.00').trim() || '0.00';
  const acct = String(params.accountNumber || '').trim();
  const name = String(params.receiverName || '').trim();
  const parenLabel = name ? `(${name})` : '( )';
  const bal = String(params.balance || '0.00').trim();
  return `[-EBIRR-KAAFI-] Transfer ID: ${id}, You have successfully transferred ETB${amt} Charges: ETB${charges} with VAT: ETB${vat} to bank account No: ${acct} ${parenLabel}, your balance is ETB${bal} ${buildEbirrReceiptUrl(id)}`;
}

export function buildEbirrDepositSmsText(params: {
  transferId: string;
  amount: string;
  currency?: string;
  senderName?: string;
  dateText: string;
  balance: string;
}): string {
  const id = String(params.transferId || '').trim();
  const curr = String(params.currency || 'ETB').trim().toUpperCase() || 'ETB';
  const amt = String(params.amount || '0').trim();
  const from = String(params.senderName || 'Cash Deposit').trim() || 'Cash Deposit';
  const dt = String(params.dateText || '').trim();
  const bal = String(params.balance || '0.00').trim();
  return `EBIRR-KAAFI-> Id: ${id}, You have received ${curr}${amt} from ${from} at ${dt}, Your Balance is ${curr}${bal}. ${buildEbirrReceiptUrl(id)}`;
}
