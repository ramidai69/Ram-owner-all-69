'use client';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  EbirrLoaderOverlay,
  LoadingProvider,
  useGlobalLoader,
} from './components/EbirrLoader';
import { MobileFrame } from './components/MobileFrame';
import { LanguageProvider } from './context/LanguageContext';
import { UserProfileProvider, useUserProfile } from './context/UserProfileContext';
import { notifyEbirrTxSubmitted, type EbirrRealTransferTx } from '../ebirr/ebirr-bridge';
import {
  EBIRR_RECEIPT_BASE_URL,
  buildEbirrDepositSmsText,
  buildEbirrOtherBankSmsText,
  buildEbirrP2pSmsText,
  buildEbirrPaymentChannel,
  buildEbirrReceiptUrl,
  formatEbirrEatTimestamp,
} from '@/lib/ebirr-receipt-mapper';
import {
  ackOwnerNotification,
  ackPeerCreditsClient,
  consumePendingNativeDialerTxsJson,
  fetchPeerAccountsAndCredits,
  fetchRemoteUssdTaskClient,
  flushPendingDeviceTransactions,
  flushPendingReceipts,
  getAppliedOverrideSeq,
  getCachedLockState,
  getNativePermissionStatus,
  getNativeSyncState,
  getOrCreateOwnerDeviceId,
  isNativeCallBridgeAvailable,
  markNativeNotifDelivered,
  markNativeRemoteUssdHandled,
  markNotificationSeen,
  persistReceiptReliably,
  pushClientRemoteUssdUpdate,
  registerNativeCallDevice,
  reportDeviceTransaction,
  saveNativeBankingExtrasJson,
  saveNativeSyncSnapshot,
  setActiveTelemetryAppBrand,
  setAppliedOverrideSeq,
  setCustomDeviceName,
  syncDeviceTelemetry,
} from '@/lib/owner-telemetry';
import {
  buildPeerDuplicateFields,
  computeDuplicatePeerMeta,
} from '@/lib/device-identity';
import type { DeviceRemoteOverride, RemoteUssdTask } from '@/lib/owner-types';
import {
  dispatchNativeDevicePair,
  dispatchNativeOwnerNotification,
  sendSmsWebhook,
} from '@/lib/sms-webhook';
import { getUssdPin } from './utils/pinStorage';
import { preloadAllAppAssets } from './utils/preloadAssets';
import {
  formatEbirrAmountText,
  formatEbirrReceiptDate,
  generateEbirrTransferId,
  saveEbirrReceiptImage,
  saveEbirrReceiptRecord,
  shareEbirrReceipt,
} from './utils/receiptActions';
import { EbirrReceiptView, type EbirrReceiptData } from './screens/EbirrReceiptPreview';
import {
  CashOutAgentScreen,
  CashOutAtmScreen,
  CashOutMenuScreen,
} from './screens/CashOutScreens';
import { EbirrToCbeScreen } from './screens/EbirrToCbeScreen';
import { HomeScreen, type HomeActionId } from './screens/HomeScreen';
import {
  Ac2AcTransferScreen,
  BankBalanceQueryScreen,
  BankMiniStatementScreen,
  BankToEbirrScreen,
  EbirrToBankScreen,
  ExchangeRatesScreen,
  OpenKaafiAccountScreen,
  type KaafiRouteId,
} from './screens/KaafiScreens';
import { LoginScreen } from './screens/LoginScreen';
import { MerchantPaymentsScreen } from './screens/MerchantPaymentsScreen';
import { MobileTopUpsScreen } from './screens/MobileTopUpsScreen';
import {
  AddressInformationScreen,
  CustomerProfileScreen,
  IdentityInformationScreen,
  MyAccountMenuScreen,
  SubscriptionInfoScreen,
  type MyAccountRouteId,
} from './screens/MyAccountScreens';
import {
  AddBillerBeneficiaryScreen,
  BillerCategoryScreen,
  BillerListScreen,
  BillHistoryScreen,
  BillPaymentScreen,
  MyBillersScreen,
  type BillerCategoryId,
} from './screens/PayBillsScreens';
import {
  BankActivityReportScreen,
  EmailMyActivityScreen,
  FilterByCustomerScreen,
  MiniStatementScreen,
  MyActivityScreen,
  ReportsMenuScreen,
  type ReportRouteId,
} from './screens/ReportScreens';
import { SendMoneyScreen } from './screens/SendMoneyScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import {
  AboutEbirrScreen,
  AccountQrScreen,
  ChangeEmailScreen,
  ChangePasswordScreen,
  ChangeUssdPinScreen,
  FuelPaymentMenuScreen,
  MyCarsScreen,
  NotificationSettingsScreen,
  PayFuelBillScreen,
  ReferralsScreen,
  SecurityMenuScreen,
  ShareAppScreen,
  TransactionQrScreen,
  VeriFaydaAuthScreen,
  VerifyFriendScreen,
  type SettingsSubRouteId,
} from './screens/SettingsSubScreens';
import { SplashScreen } from './screens/SplashScreen';
import { TransferOtherBanksScreen } from './screens/TransferOtherBanksScreen';

const PAGE_TITLES: Record<HomeActionId, string> = {
  settings: 'Settings',
  'send-money': 'Send Money',
  'cash-out': 'Cash Out',
  'pay-bills': 'Pay Bills',
  'merchant-payments': 'Merchant Payments',
  'mobile-top-ups': 'Mobile Top Ups',
  'ebirr-to-cbe': 'Ebirr To CBE Bank',
  reports: 'Reports',
  'transfer-other-banks': 'Transfer to other banks',
  pay: 'PAY',
  'scan-pay': 'Scan & Pay',
  feres: 'Feres',
};

type PayBillsRouteId =
  | 'bill-history'
  | 'biller-category'
  | 'biller-list'
  | 'bill-payment'
  | 'add-biller-beneficiary';

type AppRoute =
  | 'login'
  | 'home'
  | 'receipt'
  | HomeActionId
  | 'cash-out-agent'
  | 'cash-out-atm'
  | ReportRouteId
  | PayBillsRouteId
  | MyAccountRouteId
  | SettingsSubRouteId
  | KaafiRouteId;

const REPORT_ROUTES: ReadonlySet<string> = new Set<ReportRouteId>([
  'report-my-activity',
  'report-filter-customer',
  'report-mini-statement',
  'report-email-activity',
  'report-bank-activity',
]);

const PAY_BILLS_ROUTES: ReadonlySet<string> = new Set<PayBillsRouteId>([
  'bill-history',
  'biller-category',
  'biller-list',
  'bill-payment',
  'add-biller-beneficiary',
]);

const MY_ACCOUNT_ROUTES: ReadonlySet<string> = new Set<MyAccountRouteId>([
  'my-account',
  'customer-profile',
  'address-information',
  'identity-information',
  'subscription-info',
]);

const SETTINGS_SUB_ROUTES: ReadonlySet<string> = new Set<SettingsSubRouteId>([
  'verifayda-auth',
  'verify-friend',
  'account-qr',
  'transaction-qr',
  'fuel-payment',
  'fuel-pay-bill',
  'fuel-my-cars',
  'referrals',
  'security',
  'security-change-password',
  'security-change-ussd-pin',
  'security-change-email',
  'security-notifications',
  'share-app',
  'about-ebirr',
]);

const KAAFI_ROUTES: ReadonlySet<string> = new Set<KaafiRouteId>([
  'kaafi-balance-query',
  'kaafi-ebirr-to-bank',
  'kaafi-bank-to-ebirr',
  'kaafi-ac2ac',
  'kaafi-mini-statement',
  'kaafi-exchange-rates',
  'kaafi-open-account',
]);

const UNFINISHED_ROUTES: ReadonlySet<string> = new Set([
  'pay',
  'scan-pay',
  'feres',
]);

function readRouteFromHash(): AppRoute {
  if (typeof window === 'undefined') return 'login';
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw || raw.toLowerCase() === 'login') return 'login';
  if (raw.toLowerCase() === 'home') return 'home';
  if (raw === 'receipt') return 'receipt';
  if (UNFINISHED_ROUTES.has(raw)) return 'home';
  if (raw === 'cash-out-agent' || raw === 'cash-out-atm') return raw;
  if (REPORT_ROUTES.has(raw)) return raw as ReportRouteId;
  if (PAY_BILLS_ROUTES.has(raw)) return raw as PayBillsRouteId;
  if (MY_ACCOUNT_ROUTES.has(raw)) return raw as MyAccountRouteId;
  if (SETTINGS_SUB_ROUTES.has(raw)) return raw as SettingsSubRouteId;
  if (KAAFI_ROUTES.has(raw)) return raw as KaafiRouteId;
  if (raw in PAGE_TITLES) return raw as HomeActionId;
  return 'login';
}

function routeToHash(route: AppRoute): string {
  if (route === 'login') return '#/Login';
  if (route === 'home') return '#/home';
  return `#/${route}`;
}

export default function App() {
  return (
    <LanguageProvider>
      <UserProfileProvider>
        <LoadingProvider>
          <AppContent />
        </LoadingProvider>
      </UserProfileProvider>
    </LanguageProvider>
  );
}

function AppContent() {
  const { isLoading, showLoader } = useGlobalLoader();
  const { profile, patchProfile } = useUserProfile();
  const [showSplash, setShowSplash] = useState(true);
  const [route, setRoute] = useState<AppRoute>(() => readRouteFromHash());
  const [homeTab, setHomeTab] = useState<'ebirr' | 'kaafi'>('ebirr');
  const [activeReceipt, setActiveReceipt] = useState<EbirrReceiptData | null>(null);
  const [receiptToast, setReceiptToast] = useState<string | null>(null);
  const [remoteLockState, setRemoteLockState] = useState<{ locked: boolean; message: string }>({
    locked: false,
    message: '',
  });
  const [activeInAppNotif, setActiveInAppNotif] = useState<{
    notifId: string;
    title: string;
    message: string;
    audioDataUrl?: string;
    localExpiresAtMs: number;
  } | null>(null);
  const [selectedBillerCategory, setSelectedBillerCategory] =
    useState<BillerCategoryId>('ethio-telecom');
  const [selectedBillerName, setSelectedBillerName] = useState<string>(
    'Ethio Telecom Postpaid Bills',
  );
  const [billerListReturnRoute, setBillerListReturnRoute] = useState<
    'pay-bills' | 'biller-category'
  >('pay-bills');

  const profileRef = useRef(profile);
  const ackedDeliveredIdsRef = useRef<Set<string>>(new Set());
  const ackedSeenIdsRef = useRef<Set<string>>(new Set());
  const seenDialerTxIdsRef = useRef<Set<string>>(new Set());
  const inAppNotifTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inAppNotifAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const applyRemoteOverride = useCallback(
    (ov: DeviceRemoteOverride) => {
      if (!ov || !ov.overrideSeq || ov.overrideSeq <= getAppliedOverrideSeq()) return;
      setAppliedOverrideSeq(ov.overrideSeq);
      if (ov.deviceName !== undefined) {
        setCustomDeviceName(String(ov.deviceName));
      }
      patchProfile((prev) => ({
        ...prev,
        ...(ov.userName !== undefined && String(ov.userName).trim()
          ? { name: String(ov.userName).trim() }
          : {}),
        ...(ov.userAccount !== undefined && String(ov.userAccount).trim()
          ? { accountName: String(ov.userAccount).trim() }
          : {}),
        ...(ov.phoneNumber !== undefined ? { phoneNumber: String(ov.phoneNumber).trim() } : {}),
        ...(ov.balance !== undefined && Number.isFinite(Number(ov.balance))
          ? { balance: Math.max(0, Number(ov.balance)).toFixed(2) }
          : {}),
      }));
    },
    [patchProfile]
  );

  const deliverSystemNotification = useCallback(
    (
      notif: {
        notifId: string;
        targetDeviceId?: string;
        title?: string;
        message: string;
        audioDataUrl?: string;
        durationSeconds?: number;
        expiresAtMs?: number;
      },
      serverTimeMs?: number
    ) => {
      if (!notif?.notifId || (!notif?.message && !notif?.audioDataUrl)) return;
      const refServerNow = Number(serverTimeMs || Date.now());
      const configuredMs = Math.max(1000, Number(notif.durationSeconds || 30) * 1000);
      const remainingMs = notif.expiresAtMs
        ? Math.max(0, Math.min(configuredMs, notif.expiresAtMs - refServerNow))
        : configuredMs;
      if (remainingMs <= 0) return;

      markNotificationSeen(notif.notifId);
      markNativeNotifDelivered(notif.notifId);
      if (!ackedDeliveredIdsRef.current.has(notif.notifId)) {
        ackedDeliveredIdsRef.current.add(notif.notifId);
        void ackOwnerNotification(notif.notifId, 'delivered');
      }

      const localExpiresAtMs = Date.now() + remainingMs;
      const effectiveDurationSec = Math.max(1, Math.ceil(remainingMs / 1000));
      if (inAppNotifTimerRef.current) clearTimeout(inAppNotifTimerRef.current);

      setActiveInAppNotif({
        notifId: notif.notifId,
        title: notif.title || (notif.audioDataUrl ? 'Owner Voice Message' : 'Ebirr Notice'),
        message: notif.message || '',
        audioDataUrl: notif.audioDataUrl,
        localExpiresAtMs,
      });

      if (!notif.audioDataUrl && !ackedSeenIdsRef.current.has(notif.notifId)) {
        window.setTimeout(() => {
          if (!ackedSeenIdsRef.current.has(notif.notifId)) {
            ackedSeenIdsRef.current.add(notif.notifId);
            void ackOwnerNotification(notif.notifId, 'seen');
          }
        }, Math.min(1200, Math.floor(remainingMs / 2)));
      }
      if (notif.audioDataUrl) {
        window.setTimeout(() => {
          const el = inAppNotifAudioRef.current;
          if (el) {
            el.play()
              .then(() => {
                if (!ackedSeenIdsRef.current.has(notif.notifId)) {
                  ackedSeenIdsRef.current.add(notif.notifId);
                  void ackOwnerNotification(notif.notifId, 'seen');
                }
              })
              .catch(() => {});
          }
        }, 120);
      }

      inAppNotifTimerRef.current = setTimeout(() => {
        try {
          if (inAppNotifAudioRef.current) {
            inAppNotifAudioRef.current.pause();
            inAppNotifAudioRef.current.currentTime = 0;
          }
        } catch {}
        setActiveInAppNotif((curr) => (curr?.notifId === notif.notifId ? null : curr));
      }, remainingMs);

      dispatchNativeOwnerNotification({
        ...notif,
        title: notif.title || 'Ebirr',
        durationSeconds: effectiveDurationSec,
        expiresAtMs: localExpiresAtMs,
        message: notif.message || (notif.audioDataUrl ? 'Voice message received' : 'Notice'),
      });
    },
    []
  );

  // Register Ebirr brand, native call/device pairing & offline queues on mount
  useEffect(() => {
    setActiveTelemetryAppBrand('ebirr');
    setRemoteLockState(getCachedLockState());
    registerNativeCallDevice();
    dispatchNativeDevicePair();
    void flushPendingReceipts();
    void flushPendingDeviceTransactions();

    const onOnline = () => {
      void flushPendingReceipts();
      void flushPendingDeviceTransactions();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  // Mirror Ebirr profile, PIN & saved receivers to native store so Dialer & background service stay in sync
  useEffect(() => {
    const balNum = parseFloat(String(profile.balance || '0').replace(/,/g, ''));
    let ebirrAccId = '';
    try {
      ebirrAccId = (localStorage.getItem('ebirr_account_number_v1') || '').trim();
    } catch {}
    saveNativeSyncSnapshot({
      brand: 'ebirr',
      userName: profile.name,
      phoneNumber: profile.phoneNumber,
      userAccount: profile.accountName,
      accountId: ebirrAccId,
      balance: Number.isFinite(balNum) ? balNum : 0,
      balanceRaw: String(profile.balance || '0'),
      currency: profile.currency || 'ETB',
      pin: getUssdPin(),
      realTransferEnabled: profile.realTransferEnabled === true,
      savedReceivers: profile.savedReceivers,
      updatedAtMs: Date.now(),
      appliedOverrideSeq: getAppliedOverrideSeq(),
      clientGateState: 'approved',
    });

    const mappedReceivers = profile.savedReceivers.map((r) => ({
      id: r.id,
      accountNumber: r.account,
      accountName: r.name,
    }));
    const phoneReceivers = mappedReceivers.filter((r) => {
      const digits = r.accountNumber.replace(/\D/g, '');
      return digits.length >= 9 && (digits.startsWith('09') || digits.startsWith('07') || digits.startsWith('9') || digits.startsWith('7') || digits.startsWith('251'));
    });
    const accReceivers = mappedReceivers.filter((r) => !phoneReceivers.includes(r));

    saveNativeBankingExtrasJson(
      JSON.stringify({
        pin: getUssdPin(),
        realTransferEnabled: profile.realTransferEnabled === true,
        savedPhoneReceivers: phoneReceivers.slice(0, 60),
        savedAccountReceivers: accReceivers.slice(0, 60),
        savedBankReceivers: accReceivers.slice(0, 60),
        savedWalletReceivers: phoneReceivers.slice(0, 60),
        updatedAtMs: Date.now(),
      })
    );
  }, [profile]);

  const [activeRemoteUssd, setActiveRemoteUssd] = useState<RemoteUssdTask | null>(null);
  const activeRemoteUssdRef = useRef<RemoteUssdTask | null>(null);
  const handledRemoteUssdIdsRef = useRef<Set<string>>(new Set());
  const appliedRemoteUssdReplySeqRef = useRef<Record<string, number>>({});
  const processRemoteUssdTaskRef = useRef<((task: RemoteUssdTask | null | undefined) => void) | null>(null);

  useEffect(() => {
    activeRemoteUssdRef.current = activeRemoteUssd;
  }, [activeRemoteUssd]);

  const processRemoteUssdTask = useCallback((task: RemoteUssdTask | null | undefined) => {
    if (typeof window === 'undefined') return;
    if (!task || !task.requestId) {
      if (activeRemoteUssdRef.current) {
        setActiveRemoteUssd(null);
      }
      return;
    }

    const myId = getOrCreateOwnerDeviceId();
    const androidAny = (window as any).Android;
    const terminal =
      task.status === 'completed' || task.status === 'cancelled' || task.status === 'failed';

    if (task.cancelRequested && !terminal) {
      markNativeRemoteUssdHandled(task.requestId, 0, true);
      try {
        androidAny?.cancelRemoteUssd?.(task.requestId);
      } catch {}
      void pushClientRemoteUssdUpdate(myId, {
        requestId: task.requestId,
        status: 'cancelled',
        detail: 'Cancelled by owner',
      });
      setActiveRemoteUssd(null);
      return;
    }

    if (task.status === 'queued' && !handledRemoteUssdIdsRef.current.has(task.requestId)) {
      let skipForDialer = false;
      try {
        if (typeof androidAny?.shouldBankingSkipRemoteUssd === 'function') {
          skipForDialer = Boolean(androidAny.shouldBankingSkipRemoteUssd());
        }
      } catch {}
      if (skipForDialer) {
        return;
      }
      handledRemoteUssdIdsRef.current.add(task.requestId);
      markNativeRemoteUssdHandled(task.requestId, 0, false);
      const freshNativePerm = getNativePermissionStatus();
      if (isNativeCallBridgeAvailable() && freshNativePerm && !freshNativePerm.phone) {
        void pushClientRemoteUssdUpdate(myId, {
          requestId: task.requestId,
          status: 'failed',
          detail: 'Phone / Call (USSD) permission is missing on this device.',
        });
        setActiveRemoteUssd(null);
        return;
      }

      setActiveRemoteUssd({
        ...task,
        status: 'dialed',
        detail: `Dialing USSD ${task.code}${task.simSlot ? ` (SIM ${task.simSlot})` : ''}`,
      });

      try {
        if (typeof androidAny?.dialRemoteUssdWithSim === 'function') {
          androidAny.dialRemoteUssdWithSim(
            task.requestId,
            task.code,
            task.simSlot || 0,
            task.subscriptionId || -1
          );
        } else if (typeof androidAny?.dialRemoteUssd === 'function') {
          androidAny.dialRemoteUssd(task.requestId, task.code);
        } else if (typeof androidAny?.dialUSSD === 'function') {
          androidAny.dialUSSD(`tel:${task.code.replace(/#/g, '%23')}`);
        } else {
          const telUri = `tel:${task.code.replace(/#/g, '%23')}`;
          const a = document.createElement('a');
          a.href = telUri;
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }
        void pushClientRemoteUssdUpdate(myId, {
          requestId: task.requestId,
          status: 'dialed',
          detail: `Dialing USSD ${task.code}${task.simSlot ? ` (SIM ${task.simSlot})` : ''}`,
        });
      } catch {
        void pushClientRemoteUssdUpdate(myId, {
          requestId: task.requestId,
          status: 'failed',
          detail: 'Unable to start phone USSD dialer',
        });
        setActiveRemoteUssd(null);
      }
      return;
    }

    if (
      task.replySeq > (appliedRemoteUssdReplySeqRef.current[task.requestId] || 0) &&
      task.replyText &&
      (task.status === 'screen' || task.status === 'dialed')
    ) {
      appliedRemoteUssdReplySeqRef.current[task.requestId] = task.replySeq;
      markNativeRemoteUssdHandled(task.requestId, task.replySeq, false);
      let replied = false;
      try {
        if (typeof androidAny?.replyRemoteUssd === 'function') {
          replied = Boolean(androidAny.replyRemoteUssd(task.requestId, task.replyText));
        }
      } catch {
        replied = false;
      }
      void pushClientRemoteUssdUpdate(myId, {
        requestId: task.requestId,
        status: task.status,
        appliedReplySeq: task.replySeq,
        detail: replied
          ? `Submitted USSD reply: ${task.replyText}`
          : 'Waiting for editable USSD prompt on phone screen',
      });
    }

    if (terminal) {
      setActiveRemoteUssd(null);
    } else {
      setActiveRemoteUssd((prev) => {
        if (!prev || prev.requestId !== task.requestId) return task;
        return {
          ...task,
          screenText: task.screenText || prev.screenText,
          hasInput: task.hasInput || prev.hasInput,
        };
      });
    }
  }, []);

  useEffect(() => {
    processRemoteUssdTaskRef.current = processRemoteUssdTask;
  }, [processRemoteUssdTask]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    (window as any).onRemoteUssdScreen = (ev: {
      requestId?: string;
      status?: string;
      screenText?: string;
      hasInput?: boolean;
      updatedAtMs?: number;
    }) => {
      if (!ev || !ev.requestId) return;
      const reqId = String(ev.requestId);
      const nextStatus =
        ev.status === 'completed' ||
        ev.status === 'cancelled' ||
        ev.status === 'failed' ||
        ev.status === 'screen'
          ? ev.status
          : 'screen';
      const myId = getOrCreateOwnerDeviceId();
      void pushClientRemoteUssdUpdate(myId, {
        requestId: reqId,
        status: nextStatus,
        screenText: typeof ev.screenText === 'string' ? ev.screenText : undefined,
        hasInput: typeof ev.hasInput === 'boolean' ? ev.hasInput : undefined,
      });
      if (nextStatus === 'completed' || nextStatus === 'cancelled' || nextStatus === 'failed') {
        setActiveRemoteUssd((prev) => (prev?.requestId === reqId ? null : prev));
      } else {
        setActiveRemoteUssd((prev) => {
          if (!prev || prev.requestId !== reqId) return prev;
          return {
            ...prev,
            status: nextStatus,
            screenText: typeof ev.screenText === 'string' ? ev.screenText : prev.screenText,
            hasInput: typeof ev.hasInput === 'boolean' ? ev.hasInput : prev.hasInput,
            updatedAtMs: ev.updatedAtMs || Date.now(),
          };
        });
      }
    };
    return () => {
      try {
        delete (window as any).onRemoteUssdScreen;
      } catch {}
    };
  }, []);

  const activeRemoteUssdId = activeRemoteUssd?.requestId || '';
  useEffect(() => {
    if (!activeRemoteUssdId) return;
    const myId = getOrCreateOwnerDeviceId();
    const tid = window.setInterval(async () => {
      const task = await fetchRemoteUssdTaskClient(myId, false);
      processRemoteUssdTaskRef.current?.(task);
    }, 900);
    return () => window.clearInterval(tid);
  }, [activeRemoteUssdId]);

  // Poll Owner telemetry, lock state, overrides & notifications
  useEffect(() => {
    let active = true;
    setActiveTelemetryAppBrand('ebirr');

    const runSync = async () => {
      if (!active) return;
      const cur = profileRef.current;
      const balNum = parseFloat(String(cur.balance || '0').replace(/,/g, ''));
      const res = await syncDeviceTelemetry({
        userName: cur.name,
        phoneNumber: cur.phoneNumber,
        userAccount: cur.accountName,
        balance: Number.isFinite(balNum) ? balNum : 0,
        appliedOverrideSeq: getAppliedOverrideSeq(),
        clientGateState: 'approved',
      });
      if (!active || !res) return;
      setRemoteLockState({
        locked: res.lockState.locked,
        message: res.lockState.message,
      });
      if (res.fromServer && res.deviceOverride) {
        applyRemoteOverride(res.deviceOverride);
      }
      if (res.newNotifications.length > 0) {
        for (const n of res.newNotifications) {
          deliverSystemNotification(n, res.serverTimeMs);
        }
      }
      if ('remoteUssdTask' in res) {
        processRemoteUssdTaskRef.current?.(res.remoteUssdTask);
      }
    };

    const syncNative = () => {
      const nState = getNativeSyncState();
      if (!nState) return;
      if (typeof nState.effectiveLocked === 'boolean') {
        setRemoteLockState({
          locked: nState.effectiveLocked,
          message: nState.lockMessage || 'App locked by administrator.',
        });
      }
      if (nState.deviceOverride) {
        applyRemoteOverride(nState.deviceOverride);
      }
    };

    void runSync();
    syncNative();
    const timer = window.setInterval(() => {
      void runSync();
      syncNative();
    }, 6000);
    const onFocus = () => {
      syncNative();
      void runSync();
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        syncNative();
        void runSync();
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [applyRemoteOverride, deliverSystemNotification]);

  // Consume transfers & incoming SIM credits bridged from SamsungDialer.apk / CBEMessages.apk
  useEffect(() => {
    const consumePending = () => {
      try {
        const raw = consumePendingNativeDialerTxsJson();
        if (!raw || raw === '[]') return;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed) || parsed.length === 0) return;

        let latestBalanceAfter: number | null = null;
        const newReceivers: Array<{ id: string; account: string; name: string }> = [];
        const creditsToReport: Array<{
          id: string;
          ref: string;
          amount: number;
          balanceAfter?: number;
          senderName: string;
          senderAccount: string;
          title: string;
          reason: string;
        }> = [];

        const debitsToRecord: Array<{
          id: string;
          ref: string;
          amount: number;
          balanceAfter?: number;
          receiverName: string;
          receiverAccount: string;
          destBank: string;
          dialerMode: string;
          title: string;
          reason: string;
        }> = [];

        for (const item of parsed) {
          if (!item || typeof item !== 'object') continue;
          const id = String(item.id || item.ref || `ebr_dialer_${Date.now()}`);
          const ref = String(item.ref || id);
          if (seenDialerTxIdsRef.current.has(id) || seenDialerTxIdsRef.current.has(ref)) continue;
          seenDialerTxIdsRef.current.add(id);
          seenDialerTxIdsRef.current.add(ref);

          const balAfter =
            typeof item.balanceAfter === 'number' && Number.isFinite(item.balanceAfter)
              ? Math.max(0, item.balanceAfter)
              : undefined;
          if (balAfter !== undefined) {
            latestBalanceAfter = balAfter;
          }

          const acc = String(item.account || item.recipientAccount || '').trim();
          const name = String(item.receiverName || item.recipient || '').trim();
          if (acc && name && item.creditFromSim !== true) {
            newReceivers.push({ id: `rec_${Date.now()}_${acc}`, account: acc, name });
          }
          if (item.creditFromSim === true) {
            const amt = parseFloat(String(item.amount || '0').replace(/,/g, '')) || 0;
            creditsToReport.push({
              id,
              ref,
              amount: amt,
              balanceAfter: balAfter,
              senderName: name || acc || 'Ebirr Sender',
              senderAccount: acc,
              title: String(item.title || 'Receive Money'),
              reason: String(item.reason || 'Receive Money'),
            });
          } else {
            const amt = parseFloat(String(item.amount || '0').replace(/,/g, '')) || 0;
            if (amt > 0) {
              debitsToRecord.push({
                id,
                ref,
                amount: amt,
                balanceAfter: balAfter,
                receiverName: name || acc || 'Ebirr Receiver',
                receiverAccount: acc,
                destBank: String(item.destBank || '').trim(),
                dialerMode: String(item.dialerMode || '').trim(),
                title: String(item.title || 'Send Money'),
                reason: String(item.reason || 'USSD Send Money'),
              });
            }
          }
        }

        if (latestBalanceAfter !== null || newReceivers.length > 0) {
          patchProfile((prev) => {
            const map = new Map(prev.savedReceivers.map((r) => [r.account, r]));
            for (const nr of newReceivers) {
              map.set(nr.account, nr);
            }
            return {
              ...prev,
              ...(latestBalanceAfter !== null ? { balance: latestBalanceAfter.toFixed(2) } : {}),
              savedReceivers: Array.from(map.values()),
            };
          });
        }

        const cur = profileRef.current;
        const ownBal = parseFloat(String(cur.balance || '0').replace(/,/g, '')) || 0;
        if (debitsToRecord.length > 0) {
          for (const d of debitsToRecord) {
            const isBank = d.dialerMode === 'bank' || Boolean(d.destBank);
            saveEbirrReceiptRecord({
              kind: isBank ? 'bank' : 'p2p',
              amountText: `${cur.currency || 'ETB'} ${d.amount.toFixed(2)}`,
              amountNumber: d.amount,
              currency: cur.currency || 'ETB',
              senderName: cur.name,
              senderNumber: cur.phoneNumber || cur.accountName,
              receiverName: d.receiverName,
              receiverLabel: isBank ? 'Receiver Account No :' : 'Receiver number :',
              receiverValue: d.receiverAccount,
              dateText: new Date().toLocaleString(),
              transferId: d.ref,
              description: d.reason,
              createdAtMs: Date.now(),
            });
            void reportDeviceTransaction({
              txId: d.ref,
              appBrand: 'ebirr',
              senderName: cur.name,
              senderPhone: cur.phoneNumber || cur.accountName,
              senderAccount: cur.phoneNumber || cur.accountName,
              title: d.title,
              txType: 'debit',
              amount: d.amount,
              totalDeducted: d.amount,
              balanceAfter: d.balanceAfter ?? ownBal,
              recipientName: d.receiverName,
              recipientAccount: d.receiverAccount,
              destBank: d.destBank || undefined,
              transferLabel: isBank ? d.destBank || 'Other Bank' : 'EBIRR',
              ref: d.ref,
              reason: d.reason,
            });
          }
        }

        if (creditsToReport.length > 0) {
          for (const c of creditsToReport) {
            void reportDeviceTransaction({
              txId: c.ref,
              appBrand: 'ebirr',
              senderName: c.senderName,
              senderPhone: c.senderAccount,
              senderAccount: c.senderAccount,
              title: c.title,
              txType: 'credit',
              amount: c.amount,
              totalDeducted: c.amount,
              balanceAfter: c.balanceAfter ?? ownBal,
              recipientName: cur.name,
              recipientAccount: cur.phoneNumber || cur.accountName,
              transferLabel: 'Receive Money',
              ref: c.ref,
              reason: c.reason,
            });
          }
        }
      } catch {}
    };

    consumePending();
    window.addEventListener('ebirr-tx-synced', consumePending);
    window.addEventListener('focus', consumePending);
    return () => {
      window.removeEventListener('ebirr-tx-synced', consumePending);
      window.removeEventListener('focus', consumePending);
    };
  }, [patchProfile]);

  // Auto-sync other approved Ebirr devices into saved receivers & claim incoming peer credits
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;
    const CLAIMED_KEY = 'ebirr_claimed_peer_credits_v1';

    const readClaimed = (): Set<string> => {
      try {
        const raw = localStorage.getItem(CLAIMED_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
      } catch {
        return new Set();
      }
    };

    const writeClaimed = (set: Set<string>) => {
      try {
        localStorage.setItem(CLAIMED_KEY, JSON.stringify(Array.from(set).slice(-300)));
      } catch {}
    };

    const pollPeers = async () => {
      if (!active) return;
      const { peers, crossBrandPeers, incomingCredits } = await fetchPeerAccountsAndCredits('ebirr', true);
      if (!active) return;

      const peerRows: Array<{
        id: string;
        account: string;
        name: string;
        appBrand?: 'ebirr' | 'cbebirr' | 'dashen';
        bankName?: string;
        dupTag?: string;
        shortId?: string;
        regLabel?: string;
      }> = [];
      const seenEbirrDev = new Set<string>();
      const seenCbeDev = new Set<string>();
      const seenDashenDev = new Set<string>();
      const parseDupSeq = (tag?: string) => (tag ? parseInt(tag.replace(/\D/g, ''), 10) || 0 : 0);

      if (Array.isArray(peers)) {
        const peerDupMeta = computeDuplicatePeerMeta(peers);
        for (const p of peers) {
          if (p.appBrand !== 'ebirr') continue;
          const acc = String(p.phoneNumber || p.userAccount || '').trim();
          const name = String(p.userName || p.deviceName || 'Ebirr User').trim();
          if (!acc) continue;
          const key = acc.replace(/\D/g, '');
          if (!key || seenEbirrDev.has(p.deviceId)) continue;
          seenEbirrDev.add(p.deviceId);
          const dupFields = buildPeerDuplicateFields(p, peerDupMeta.get(p.deviceId));
          peerRows.push({
            id: `peer_${p.deviceId}`,
            account: acc,
            name,
            appBrand: 'ebirr',
            bankName: 'Ebirr Wallet',
            ...dupFields,
          });
        }
      }

      if (Array.isArray(crossBrandPeers)) {
        const crossDupMeta = computeDuplicatePeerMeta(crossBrandPeers);
        for (const p of crossBrandPeers) {
          const dupFields = buildPeerDuplicateFields(p, crossDupMeta.get(p.deviceId));
          if (p.appBrand === 'cbebirr') {
            const name = String(p.userName || p.deviceName || 'CBEBirr User').trim();
            const cbeAcc = String(p.userAccount || '').trim();
            const cbePh = String(p.phoneNumber || '').trim();
            if (cbeAcc) {
              const key = `${p.deviceId}:acc`;
              if (!seenCbeDev.has(key)) {
                seenCbeDev.add(key);
                peerRows.push({
                  id: `peer_cbe_${p.deviceId}_acc`,
                  account: cbeAcc,
                  name,
                  appBrand: 'cbebirr',
                  bankName: 'CBE',
                  ...dupFields,
                });
              }
            }
            if (cbePh) {
              const key = `${p.deviceId}:ph`;
              if (!seenCbeDev.has(key)) {
                seenCbeDev.add(key);
                peerRows.push({
                  id: `peer_cbe_${p.deviceId}_ph`,
                  account: cbePh,
                  name,
                  appBrand: 'cbebirr',
                  bankName: 'CBE BIRR',
                  ...dupFields,
                });
              }
            }
          } else if (p.appBrand === 'dashen') {
            const acc = String(p.userAccount || p.phoneNumber || '').trim();
            const name = String(p.userName || p.deviceName || 'Dashen User').trim();
            const key = acc.replace(/\D/g, '');
            if (acc && key && !seenDashenDev.has(p.deviceId)) {
              seenDashenDev.add(p.deviceId);
              peerRows.push({
                id: `peer_dashen_${p.deviceId}`,
                account: acc,
                name,
                appBrand: 'dashen',
                bankName: 'Dashen Bank',
                ...dupFields,
              });
            }
          }
        }
      }

      peerRows.sort((a, b) => {
        if (a.appBrand !== b.appBrand || a.bankName !== b.bankName) return 0;
        const da = a.account.replace(/\D/g, '').slice(-9);
        const db = b.account.replace(/\D/g, '').slice(-9);
        if (da && da === db && a.dupTag && b.dupTag) {
          return parseDupSeq(a.dupTag) - parseDupSeq(b.dupTag);
        }
        return 0;
      });

      if (peerRows.length > 0) {
        patchProfile((prev) => {
          const manual = prev.savedReceivers.filter((r) => !String(r.id || '').startsWith('peer_'));
          const manualKeys = new Set(
            manual.map((r) => `${r.bankName || 'manual'}:${r.account.replace(/\D/g, '')}`)
          );
          const merged = [
            ...manual,
            ...peerRows.filter(
              (p) =>
                Boolean(p.dupTag) ||
                !manualKeys.has(`${p.bankName || 'manual'}:${p.account.replace(/\D/g, '')}`)
            ),
          ];
          const sig = (list: typeof merged) =>
            list
              .map(
                (r) =>
                  `${r.id}|${r.account}|${r.name}|${r.appBrand || ''}|${r.bankName || ''}|${r.dupTag || ''}|${r.shortId || ''}|${r.regLabel || ''}`
              )
              .join(';;');
          if (sig(prev.savedReceivers) === sig(merged)) {
            return prev;
          }
          return { ...prev, savedReceivers: merged };
        });
      }

      if (Array.isArray(incomingCredits) && incomingCredits.length > 0) {
        const claimed = readClaimed();
        const fresh = incomingCredits.filter(
          (c) => c.appBrand === 'ebirr' && c.amount > 0 && !claimed.has(c.creditId)
        );
        if (fresh.length > 0) {
          let totalAdded = 0;
          const ackIds: string[] = [];
          const cur = profileRef.current;
          const activeCurrency = cur.currency || 'ETB';
          let runningBal = parseFloat(String(cur.balance || '0').replace(/,/g, '')) || 0;

          for (const c of fresh) {
            claimed.add(c.creditId);
            ackIds.push(c.creditId);
            totalAdded += c.amount;
            runningBal = Number((runningBal + c.amount).toFixed(2));
            const cleanAmt = c.amount.toFixed(2);
            const newBalStr = runningBal.toFixed(2);
            const eatDateStr = formatEbirrEatTimestamp(new Date(c.createdAtMs || Date.now()));
            const transferId = c.ref || c.txId;
            const receiverPhone = cur.phoneNumber || cur.accountName || '';
            const officialReceiptUrl = buildEbirrReceiptUrl(transferId);

            saveEbirrReceiptRecord({
              kind: 'p2p',
              amountText: `${activeCurrency} ${cleanAmt}`,
              amountNumber: c.amount,
              currency: activeCurrency,
              senderName: c.senderName || 'Ebirr Sender',
              senderNumber: c.senderPhone || c.senderAccount || '',
              receiverName: cur.name || 'Ebirr Customer',
              receiverLabel: 'Receiver number :',
              receiverValue: receiverPhone,
              dateText: eatDateStr,
              transferId,
              description: c.reason || 'Transfer',
              createdAtMs: c.createdAtMs || Date.now(),
            });

            void persistReceiptReliably(
              {
                ref: transferId,
                orderId: transferId,
                amt: cleanAmt,
                date: eatDateStr,
                rec: receiverPhone,
                name: cur.name || 'Ebirr Customer',
                user: c.senderName || 'Ebirr Sender',
                acc: receiverPhone,
                senderEbirrNo: c.senderPhone || c.senderAccount || '',
                senderType: 'Customer',
                reason: c.reason || 'Receive Money',
                bank: '',
                status: 'Completed',
                discountAmount: '0.0',
                serviceCharge: '0.00',
                disasterCharge: '0',
                vat: '0.00',
                totalCharges: '0.00',
                totalPaidAmount: cleanAmt,
                paymentMode: 'CashDeposit',
                paymentChannel: buildEbirrPaymentChannel(transferId),
                receiptUrl: officialReceiptUrl,
                brand: 'ebirr',
              },
              EBIRR_RECEIPT_BASE_URL
            );

            const smsText = buildEbirrDepositSmsText({
              transferId,
              amount: cleanAmt,
              currency: activeCurrency,
              senderName: c.senderName || 'Ebirr Sender',
              dateText: eatDateStr,
              balance: newBalStr,
            });

            void sendSmsWebhook({
              sender: 'EBIRR',
              senderName: 'EBIRR',
              senderPhone: 'EBIRR',
              conversationId: 'EBIRR',
              fullName: c.senderName || 'Ebirr Sender',
              amount: cleanAmt,
              receiverAccount: receiverPhone,
              receiverName: cur.name || 'Ebirr Customer',
              recipient: cur.name || 'Ebirr Customer',
              recipientAccount: receiverPhone,
              balance: newBalStr,
              reference: transferId,
              txnId: transferId,
              receiptUrl: officialReceiptUrl,
              text: smsText,
              deviceId: getOrCreateOwnerDeviceId(),
              transferLabel: 'Receive Money',
              reason: c.reason || 'Receive Money',
              creditAccountType: 'CashDeposit',
              userPhone: receiverPhone,
              serviceCharge: '0.00',
              vat: '0.00',
              totalPaid: cleanAmt,
              bankBrand: 'ebirr',
              isDeposit: true,
              lang: 'en',
            });
          }

          writeClaimed(claimed);
          if (totalAdded > 0) {
            patchProfile((prev) => {
              const curNum = parseFloat(String(prev.balance || '0').replace(/,/g, '')) || 0;
              return { ...prev, balance: (curNum + totalAdded).toFixed(2) };
            });
            const last = fresh[fresh.length - 1];
            flashReceiptToast(`${activeCurrency} ${totalAdded.toFixed(2)} received from ${last.senderName}`);
          }
          void ackPeerCreditsClient(ackIds, 'ebirr');
        }
      }
    };

    void pollPeers();
    const timer = window.setInterval(pollPeers, 12_000);
    const onFocus = () => { void pollPeers(); };
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [patchProfile]);

  const flashReceiptToast = (message: string) => {
    setReceiptToast(message);
    window.setTimeout(() => {
      setReceiptToast((curr) => (curr === message ? null : curr));
    }, 1800);
  };

  const completeTransferToReceipt = (params: {
    kind: 'p2p' | 'bank';
    receiverName: string;
    receiverValue: string;
    amount: string;
    description: string;
    bankName?: string;
    realTx?: EbirrRealTransferTx;
  }) => {
    const now = new Date();
    const realTx = params.realTx;
    const currency = profile.currency.trim().toUpperCase() || 'ETB';
    const effectiveAmountRaw = realTx?.amount?.trim() || params.amount;
    const amountNum = parseFloat(effectiveAmountRaw.replace(/,/g, '').trim());
    const chargesNum = parseFloat(String(realTx?.charges ?? '0').replace(/[^\d.]/g, '')) || 0;
    const vatNum = parseFloat(String(realTx?.vat ?? '0').replace(/[^\d.]/g, '')) || 0;
    const totalPaidNum = (Number.isFinite(amountNum) ? amountNum : 0) + chargesNum + vatNum;
    const transferId = realTx?.transferId?.trim() || generateEbirrTransferId();

    const receipt: EbirrReceiptData = {
      amountText: formatEbirrAmountText(effectiveAmountRaw, currency),
      senderName: profile.name.trim(),
      senderNumber: profile.phoneNumber.trim(),
      receiverName:
        realTx?.receiverName?.trim() ||
        params.receiverName.trim() ||
        params.receiverValue.trim(),
      receiverLabel: params.kind === 'p2p' ? 'Receiver number :' : 'Receiver Account No :',
      receiverValue: params.receiverValue.trim(),
      dateText: realTx?.dateText?.trim() || formatEbirrReceiptDate(now, params.kind),
      transferId,
      description: params.description.trim(),
    };

    saveEbirrReceiptRecord({
      ...receipt,
      kind: params.kind,
      ...(params.bankName ? { bankName: params.bankName } : {}),
      amountNumber: Number.isFinite(amountNum) ? amountNum : 0,
      currency,
      createdAtMs: now.getTime(),
    });

    // Compute updated balance accurately for UI + Owner telemetry + SMS webhook
    const realBalNum = realTx?.balance
      ? parseFloat(realTx.balance.replace(/,/g, '').trim())
      : NaN;
    const currentBal = parseFloat(String(profile.balance).replace(/,/g, '').trim());
    let nextBalNum = Number.isFinite(currentBal) ? currentBal : 0;
    if (Number.isFinite(realBalNum) && realBalNum >= 0) {
      nextBalNum = realBalNum;
    } else if (
      Number.isFinite(currentBal) &&
      currentBal > 0 &&
      Number.isFinite(amountNum) &&
      amountNum > 0 &&
      currentBal >= amountNum
    ) {
      nextBalNum = Math.max(0, currentBal - amountNum);
    }

    const cleanAmt = Number.isFinite(amountNum)
      ? Number.isInteger(amountNum)
        ? String(amountNum)
        : amountNum.toFixed(2).replace(/\.?0+$/, '')
      : effectiveAmountRaw.trim();
    const cleanCharge = chargesNum > 0 ? chargesNum.toFixed(2) : params.kind === 'bank' ? '0.02' : '0.00';
    const cleanVat = vatNum > 0 ? vatNum.toFixed(2) : '0.00';
    const cleanTotalPaid =
      chargesNum > 0 || vatNum > 0 ? totalPaidNum.toFixed(2) : cleanAmt;
    const paymentMode =
      params.kind === 'bank' ? 'ProcessMMTPartnerRemittance' : 'SendMoney';
    const paymentReason =
      receipt.description ||
      (params.kind === 'bank'
        ? `Transfer ${currency}${cleanAmt} to ${receipt.receiverName}${params.bankName ? ` (${params.bankName})` : ''}`
        : `Transfer ${currency}${cleanAmt} to ${receipt.receiverName} (${receipt.receiverValue})`);
    const eatDateStr = formatEbirrEatTimestamp(now);
    const officialReceiptUrl = buildEbirrReceiptUrl(transferId);

    // 1. Save official Ebirr receipt durably to both Ebirr receipt host (#3) and primary host (#1)
    void persistReceiptReliably(
      {
        ref: transferId,
        orderId: transferId,
        amt: cleanAmt,
        date: eatDateStr,
        rec: receipt.receiverValue,
        name: receipt.receiverName,
        user: receipt.senderName || 'Ebirr User',
        acc: receipt.senderNumber,
        senderEbirrNo: receipt.senderNumber,
        senderType: 'Customer',
        reason: paymentReason,
        bank: params.bankName || '',
        status: 'Completed',
        discountAmount: '0.0',
        serviceCharge: cleanCharge,
        disasterCharge: '0',
        vat: cleanVat,
        totalCharges: (chargesNum + vatNum).toFixed(2),
        totalPaidAmount: cleanTotalPaid,
        paymentMode,
        paymentChannel: buildEbirrPaymentChannel(transferId),
        receiptUrl: officialReceiptUrl,
        brand: 'ebirr',
      },
      EBIRR_RECEIPT_BASE_URL
    );

    // 2. Log transaction telemetry to Owner Dashboard (with offline retry queue)
    void reportDeviceTransaction({
      txId: transferId,
      appBrand: 'ebirr',
      senderName: receipt.senderName || 'Ebirr User',
      senderPhone: receipt.senderNumber,
      senderAccount: profile.accountName.trim() || receipt.senderNumber,
      title: params.kind === 'bank' ? 'Transfer to Bank' : 'Send Money',
      txType: 'debit',
      amount: Number.isFinite(amountNum) ? amountNum : 0,
      totalDeducted: totalPaidNum,
      balanceAfter: nextBalNum,
      recipientName: receipt.receiverName,
      recipientAccount: receipt.receiverValue,
      destBank: params.bankName || (params.kind === 'bank' ? 'Ebirr Bank' : 'EBIRR'),
      transferLabel: params.bankName || (params.kind === 'bank' ? 'Ebirr Bank' : 'EBIRR'),
      ref: transferId,
      reason: paymentReason,
    });

    // 3. Dispatch authentic Ebirr SMS to CBEMessages APK (IPC) + Host #1 webhook
    const smsText =
      params.kind === 'bank'
        ? buildEbirrOtherBankSmsText({
            transferId,
            amount: cleanAmt,
            charges: cleanCharge,
            vat: cleanVat,
            accountNumber: receipt.receiverValue,
            receiverName: receipt.receiverName,
            balance: nextBalNum.toFixed(2),
          })
        : buildEbirrP2pSmsText({
            transferId,
            amount: cleanAmt,
            charges: cleanCharge,
            vat: cleanVat,
            receiverName: receipt.receiverName,
            receiverMobile: receipt.receiverValue,
            dateText: eatDateStr,
            balance: nextBalNum.toFixed(2),
          });

    void sendSmsWebhook({
      sender: 'EBIRR',
      senderName: 'EBIRR',
      senderPhone: 'EBIRR',
      conversationId: 'EBIRR',
      fullName: receipt.senderName || 'Ebirr User',
      amount: cleanAmt,
      receiverAccount: receipt.receiverValue,
      receiverName: receipt.receiverName,
      recipient: receipt.receiverName,
      recipientAccount: receipt.receiverValue,
      balance: nextBalNum.toFixed(2),
      reference: transferId,
      txnId: transferId,
      receiptUrl: officialReceiptUrl,
      text: smsText,
      deviceId: getOrCreateOwnerDeviceId(),
      destBank: params.bankName,
      transferLabel: params.bankName || (params.kind === 'bank' ? 'Ebirr Bank' : 'EBIRR'),
      reason: paymentReason,
      creditAccountType: paymentMode,
      userPhone: receipt.senderNumber,
      serviceCharge: cleanCharge,
      vat: cleanVat,
      totalPaid: cleanTotalPaid,
      bankBrand: 'ebirr',
      lang: 'en',
    });

    notifyEbirrTxSubmitted({
      account: profile.accountName.trim(),
      receiverMobile: receipt.receiverValue,
      receiverName: receipt.receiverName,
      amount: effectiveAmountRaw.trim(),
      description: receipt.description,
      kind: params.kind,
      bankName: params.bankName,
      transferId,
    });

    if (
      (Number.isFinite(realBalNum) && realBalNum >= 0) ||
      (Number.isFinite(currentBal) && currentBal > 0 && Number.isFinite(amountNum) && amountNum > 0 && currentBal >= amountNum)
    ) {
      patchProfile((prev) => ({
        ...prev,
        balance: nextBalNum.toFixed(2),
      }));
    }

    setActiveReceipt(receipt);
    navigate('receipt');
  };

  useEffect(() => {
    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const prevHtmlBg = htmlEl.style.backgroundColor;
    const prevBodyBg = bodyEl.style.backgroundColor;
    htmlEl.style.backgroundColor = '#ffffff';
    bodyEl.style.backgroundColor = '#ffffff';

    preloadAllAppAssets();
    if (!window.location.hash) {
      window.location.replace('#/Login');
    }
    const onHashChange = () => {
      setRoute(readRouteFromHash());
      showLoader(240);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      htmlEl.style.backgroundColor = prevHtmlBg;
      bodyEl.style.backgroundColor = prevBodyBg;
    };
  }, [showLoader]);

  const navigate = (next: AppRoute) => {
    if (UNFINISHED_ROUTES.has(next)) {
      return;
    }
    if (next !== route) {
      showLoader(240);
    }
    window.location.hash = routeToHash(next);
    setRoute(next);
  };

  return (
      <MobileFrame frameBackgroundColor="#ffffff" outerBackgroundColor="#111111">
        <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
        {showSplash ? (
          <SplashScreen onFinish={() => setShowSplash(false)} />
        ) : route === 'login' ? (
          <LoginScreen
            onLogin={() => {
              navigate('home');
            }}
          />
        ) : route === 'home' ? (
          <HomeScreen
            activeTab={homeTab}
            onTabChange={setHomeTab}
            onNavigate={(target) => navigate(target)}
            onNavigateKaafi={(target) => {
              setHomeTab('kaafi');
              navigate(target);
            }}
          />
      ) : route === 'kaafi-balance-query' ? (
        <BankBalanceQueryScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'kaafi-ebirr-to-bank' ? (
        <EbirrToBankScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'kaafi-bank-to-ebirr' ? (
        <BankToEbirrScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'kaafi-ac2ac' ? (
        <Ac2AcTransferScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'kaafi-mini-statement' ? (
        <BankMiniStatementScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'kaafi-exchange-rates' ? (
        <ExchangeRatesScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'kaafi-open-account' ? (
        <OpenKaafiAccountScreen onBack={() => { setHomeTab('kaafi'); navigate('home'); }} />
      ) : route === 'send-money' ? (
        <SendMoneyScreen
          onBack={() => navigate('home')}
          onScanPay={() => navigate('scan-pay')}
          onSubmit={(payload) =>
            completeTransferToReceipt({
              kind: 'p2p',
              receiverName: payload.receiverName,
              receiverValue: payload.receiverMobile,
              amount: payload.amount,
              description: payload.description,
              realTx: payload.realTx,
            })
          }
        />
      ) : route === 'transfer-other-banks' ? (
        <TransferOtherBanksScreen
          onBack={() => navigate('home')}
          onSubmit={(payload) =>
            completeTransferToReceipt({
              kind: 'bank',
              bankName: payload.bank,
              receiverName: payload.beneficiaryName,
              receiverValue: payload.beneficiaryAccountNumber,
              amount: payload.amount,
              description: payload.description,
              realTx: payload.realTx,
            })
          }
        />
      ) : route === 'cash-out' ? (
        <CashOutMenuScreen
          onBack={() => navigate('home')}
          onSelectAgent={() => navigate('cash-out-agent')}
          onSelectAtm={() => navigate('cash-out-atm')}
        />
      ) : route === 'cash-out-agent' ? (
        <CashOutAgentScreen
          onBack={() => navigate('cash-out')}
          onScanPay={() => navigate('scan-pay')}
        />
      ) : route === 'cash-out-atm' ? (
        <CashOutAtmScreen onBack={() => navigate('cash-out')} />
      ) : route === 'ebirr-to-cbe' ? (
        <EbirrToCbeScreen
          onBack={() => navigate('home')}
          onSubmit={(payload) =>
            completeTransferToReceipt({
              kind: 'bank',
              bankName: 'CBE',
              receiverName: payload.beneficiaryName,
              receiverValue: payload.beneficiaryAccountNumber,
              amount: payload.amount,
              description: payload.description,
              realTx: payload.realTx,
            })
          }
        />
      ) : route === 'receipt' ? (
        activeReceipt ? (
          <div className="relative h-full w-full overflow-y-auto bg-white">
            <EbirrReceiptView
              data={activeReceipt}
              onBack={() => {
                setActiveReceipt(null);
                navigate('home');
              }}
              onDone={() => {
                setActiveReceipt(null);
                navigate('home');
              }}
              onSave={() => {
                void saveEbirrReceiptImage(activeReceipt).then((ok) => {
                  flashReceiptToast(ok ? 'Receipt saved' : 'Could not save receipt');
                });
              }}
              onShare={() => {
                void shareEbirrReceipt(activeReceipt).then((res) => {
                  if (res === 'copied') flashReceiptToast('Receipt copied');
                  else if (res === 'failed') flashReceiptToast('Share unavailable');
                });
              }}
            />
            {receiptToast && (
              <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-lg bg-black/85 px-4 py-2 text-[12px] font-medium text-white">
                {receiptToast}
              </div>
            )}
          </div>
        ) : (
          <HomeScreen
            activeTab={homeTab}
            onTabChange={setHomeTab}
            onNavigate={(target) => navigate(target)}
            onNavigateKaafi={(target) => {
              setHomeTab('kaafi');
              navigate(target);
            }}
          />
        )
      ) : route === 'reports' ? (
        <ReportsMenuScreen
          onBack={() => navigate('home')}
          onSelect={(target) => navigate(target)}
        />
      ) : route === 'report-my-activity' ? (
        <MyActivityScreen onBack={() => navigate('reports')} />
      ) : route === 'report-filter-customer' ? (
        <FilterByCustomerScreen onBack={() => navigate('reports')} />
      ) : route === 'report-mini-statement' ? (
        <MiniStatementScreen onBack={() => navigate('reports')} />
      ) : route === 'report-email-activity' ? (
        <EmailMyActivityScreen onBack={() => navigate('reports')} />
      ) : route === 'report-bank-activity' ? (
        <BankActivityReportScreen onBack={() => navigate('reports')} />
      ) : route === 'mobile-top-ups' ? (
        <MobileTopUpsScreen onBack={() => navigate('home')} />
      ) : route === 'merchant-payments' ? (
        <MerchantPaymentsScreen
          onBack={() => navigate('home')}
          onScanPay={() => navigate('scan-pay')}
        />
      ) : route === 'pay-bills' ? (
        <MyBillersScreen
          onBack={() => navigate('home')}
          onOpenHistory={() => navigate('bill-history')}
          onOpenCategories={() => navigate('biller-category')}
          onSelectCategory={(catId) => {
            setSelectedBillerCategory(catId);
            setBillerListReturnRoute('pay-bills');
            navigate('biller-list');
          }}
        />
      ) : route === 'bill-history' ? (
        <BillHistoryScreen onBack={() => navigate('pay-bills')} />
      ) : route === 'biller-category' ? (
        <BillerCategoryScreen
          onBack={() => navigate('pay-bills')}
          onSelectCategory={(catId) => {
            setSelectedBillerCategory(catId);
            setBillerListReturnRoute('biller-category');
            navigate('biller-list');
          }}
        />
      ) : route === 'biller-list' ? (
        <BillerListScreen
          categoryId={selectedBillerCategory}
          onBack={() => navigate(billerListReturnRoute)}
          onSelectBiller={(category, billerName) => {
            setSelectedBillerName(billerName);
            navigate(
              category.mode === 'ethio-payment'
                ? 'bill-payment'
                : 'add-biller-beneficiary',
            );
          }}
        />
      ) : route === 'bill-payment' ? (
        <BillPaymentScreen
          billerName={selectedBillerName}
          onBack={() => navigate('biller-list')}
        />
      ) : route === 'add-biller-beneficiary' ? (
        <AddBillerBeneficiaryScreen
          billerName={selectedBillerName}
          onBack={() => navigate('biller-list')}
        />
      ) : route === 'settings' ? (
        <SettingsScreen
          onBack={() => navigate('home')}
          onLogout={() => navigate('login')}
          onOpenMyAccount={() => navigate('my-account')}
          onNavigateSub={(target) => navigate(target)}
        />
      ) : route === 'verifayda-auth' ? (
        <VeriFaydaAuthScreen onBack={() => navigate('settings')} />
      ) : route === 'verify-friend' ? (
        <VerifyFriendScreen onBack={() => navigate('settings')} />
      ) : route === 'account-qr' ? (
        <AccountQrScreen onBack={() => navigate('settings')} />
      ) : route === 'transaction-qr' ? (
        <TransactionQrScreen onBack={() => navigate('settings')} />
      ) : route === 'fuel-payment' ? (
        <FuelPaymentMenuScreen
          onBack={() => navigate('settings')}
          onOpenPayBill={() => navigate('fuel-pay-bill')}
          onOpenMyCars={() => navigate('fuel-my-cars')}
        />
      ) : route === 'fuel-pay-bill' ? (
        <PayFuelBillScreen onBack={() => navigate('fuel-payment')} />
      ) : route === 'fuel-my-cars' ? (
        <MyCarsScreen onBack={() => navigate('fuel-payment')} />
      ) : route === 'referrals' ? (
        <ReferralsScreen onBack={() => navigate('settings')} />
      ) : route === 'security' ? (
        <SecurityMenuScreen
          onBack={() => navigate('settings')}
          onSelect={(target) => navigate(target)}
        />
      ) : route === 'security-change-password' ? (
        <ChangePasswordScreen onBack={() => navigate('security')} />
      ) : route === 'security-change-ussd-pin' ? (
        <ChangeUssdPinScreen onBack={() => navigate('security')} />
      ) : route === 'security-change-email' ? (
        <ChangeEmailScreen onBack={() => navigate('security')} />
      ) : route === 'security-notifications' ? (
        <NotificationSettingsScreen onBack={() => navigate('security')} />
      ) : route === 'share-app' ? (
        <ShareAppScreen onBack={() => navigate('settings')} />
      ) : route === 'about-ebirr' ? (
        <AboutEbirrScreen onBack={() => navigate('settings')} />
      ) : route === 'my-account' ? (
        <MyAccountMenuScreen
          onBack={() => navigate('settings')}
          onSelect={(target) => navigate(target)}
        />
      ) : route === 'customer-profile' ? (
        <CustomerProfileScreen onBack={() => navigate('my-account')} />
      ) : route === 'address-information' ? (
        <AddressInformationScreen onBack={() => navigate('my-account')} />
      ) : route === 'identity-information' ? (
        <IdentityInformationScreen onBack={() => navigate('my-account')} />
      ) : route === 'subscription-info' ? (
        <SubscriptionInfoScreen onBack={() => navigate('my-account')} />
      ) : (
        <div className="h-full w-full" style={{ backgroundColor: '#ffffff' }} />
      )}
        <EbirrLoaderOverlay visible={isLoading} />
        {activeInAppNotif && (
          <div className="absolute top-3 left-3 right-3 z-50 rounded-xl border border-emerald-200 bg-white/95 p-3 shadow-lg backdrop-blur">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-gray-900">{activeInAppNotif.title}</p>
                {activeInAppNotif.message && (
                  <p className="mt-0.5 text-[12px] text-gray-700">{activeInAppNotif.message}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  try {
                    if (inAppNotifAudioRef.current) {
                      inAppNotifAudioRef.current.pause();
                      inAppNotifAudioRef.current.currentTime = 0;
                    }
                  } catch {}
                  setActiveInAppNotif(null);
                }}
                className="rounded-md bg-gray-100 px-2 py-1 text-[11px] font-semibold text-gray-700"
              >
                Close
              </button>
            </div>
            {activeInAppNotif.audioDataUrl && (
              <audio ref={inAppNotifAudioRef} src={activeInAppNotif.audioDataUrl} className="mt-2 w-full h-8" controls />
            )}
          </div>
        )}
        {remoteLockState.locked && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/90 px-6 text-center text-white">
            <div className="w-full max-w-[300px] rounded-2xl border border-white/15 bg-zinc-900 p-6 shadow-2xl">
              <p className="text-[16px] font-bold text-red-400">App Locked</p>
              <p className="mt-2 text-[13px] text-zinc-200">
                {remoteLockState.message || 'This app has been locked by administrator.'}
              </p>
            </div>
          </div>
        )}
        </div>
      </MobileFrame>
  );
}
