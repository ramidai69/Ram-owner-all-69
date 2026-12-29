'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Landmark,
  Minus,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { EBIRR_ACCOUNT_ID_KEY, EBIRR_USER_PROFILE_KEY } from '@/lib/ebirr-ussd-data';

type BankKey = 'cbebirr' | 'ebirr' | 'dashen';

interface UssdProfileOption {
  id: string;
  label: string;
  template: string;
  isDefault?: boolean;
}

interface CbeStudioForm {
  deviceId: string;
  name: string;
  phone: string;
  account: string;
  balance: string;
  reward: string;
  pin: string;
  realCbeEnabled: boolean;
  realCbePin: string;
  phoneLookupPin: string;
  realPhoneEnabled: boolean;
  realPhonePin: string;
  realBankEnabled: boolean;
  realBankPin: string;
  activeUssdId: string;
  activePhoneUssdId: string;
  activeWalletUssdId: string;
  activeBankUssdId: string;
  ussdProfiles: UssdProfileOption[];
  phoneUssdProfiles: UssdProfileOption[];
  walletUssdProfiles: UssdProfileOption[];
  bankUssdProfiles: UssdProfileOption[];
}

interface EbirrStudioForm {
  deviceId: string;
  name: string;
  accountName: string;
  phone: string;
  accountId: string;
  balance: string;
  currency: string;
  pin: string;
  realTransferEnabled: boolean;
}

interface DashenStudioForm {
  deviceId: string;
  name: string;
  phone: string;
  account: string;
  balance: string;
  pin: string;
}

interface InstalledAppsMap {
  cbebirr: boolean;
  ebirr: boolean;
  dashen: boolean;
}

interface DialerStudioBanksTabProps {
  onSaved?: (notice: string) => void;
}

const DEFAULT_CBE_PROFILES: UssdProfileOption[] = [
  { id: 'ussd-default-cbe', label: 'Default (*847# CBE)', template: '*847#', isDefault: true },
];

const DEFAULT_PHONE_PROFILES: UssdProfileOption[] = [
  {
    id: 'ussd-default-phone',
    label: 'Default (*847*1*1*)',
    template: '*847*1*1*{phone}#',
    isDefault: true,
  },
];

const DEFAULT_WALLET_PROFILES: UssdProfileOption[] = [
  { id: 'ussd-default-wallet', label: 'Default (*127# Telebirr)', template: '*127#', isDefault: true },
];

const DEFAULT_BANK_PROFILES: UssdProfileOption[] = [
  { id: 'ussd-default-bank', label: 'Default (*847# Bank)', template: '*847#', isDefault: true },
];

const QUICK_DELTAS = [100, 500, 1000, -100, -500];

function readNativeBridge(): Record<string, any> | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    DialerBridge?: Record<string, any>;
    Android?: Record<string, any>;
  };
  return w.DialerBridge || w.Android || null;
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  try {
    if (typeof raw === 'string' && raw.trim()) {
      return JSON.parse(raw) as T;
    }
  } catch {}
  return fallback;
}

function parseBool(v: unknown, fallback: boolean): boolean {
  if (typeof v === 'boolean') return v;
  if (v === '1' || v === 'true') return true;
  if (v === '0' || v === 'false') return false;
  return fallback;
}

function formatMoney(raw: string): string {
  const num = parseFloat(String(raw || '0').replace(/,/g, ''));
  if (!Number.isFinite(num)) return '0.00';
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function applyBalanceDelta(currentStr: string, delta: number): string {
  const cur = parseFloat(String(currentStr || '0').replace(/,/g, ''));
  const base = Number.isFinite(cur) ? cur : 0;
  const next = Math.max(0, Number((base + delta).toFixed(2)));
  return String(next);
}

export default function DialerStudioBanksTab({ onSaved }: DialerStudioBanksTabProps) {
  const [selectedBank, setSelectedBank] = useState<BankKey | null>(null);
  const [installed, setInstalled] = useState<InstalledAppsMap>({
    cbebirr: false,
    ebirr: false,
    dashen: false,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [adjustAmt, setAdjustAmt] = useState<string>('100');

  const [cbe, setCbe] = useState<CbeStudioForm>({
    deviceId: '',
    name: '',
    phone: '',
    account: '',
    balance: '0',
    reward: '0',
    pin: '6969',
    realCbeEnabled: true,
    realCbePin: '696969',
    phoneLookupPin: '696969',
    realPhoneEnabled: true,
    realPhonePin: '696969',
    realBankEnabled: true,
    realBankPin: '696969',
    activeUssdId: 'ussd-default-cbe',
    activePhoneUssdId: 'ussd-default-phone',
    activeWalletUssdId: 'ussd-default-wallet',
    activeBankUssdId: 'ussd-default-bank',
    ussdProfiles: DEFAULT_CBE_PROFILES,
    phoneUssdProfiles: DEFAULT_PHONE_PROFILES,
    walletUssdProfiles: DEFAULT_WALLET_PROFILES,
    bankUssdProfiles: DEFAULT_BANK_PROFILES,
  });

  const [ebirr, setEbirr] = useState<EbirrStudioForm>({
    deviceId: '',
    name: '',
    accountName: '',
    phone: '',
    accountId: '',
    balance: '0',
    currency: 'ETB',
    pin: '',
    realTransferEnabled: false,
  });

  const [dashen, setDashen] = useState<DashenStudioForm>({
    deviceId: '',
    name: '',
    phone: '',
    account: '',
    balance: '0',
    pin: '',
  });

  const loadAll = useCallback((triggerBroadcast = false) => {
    const bridge = readNativeBridge();
    if (triggerBroadcast) {
      try {
        bridge?.syncBankingState?.();
      } catch {}
    }

    let cDev = '';
    let eDev = '';
    let dDev = '';
    let cSnap: Record<string, any> = {};
    let cExt: Record<string, any> = {};
    let eSnap: Record<string, any> = {};
    let eExt: Record<string, any> = {};
    let dSnap: Record<string, any> = {};
    let dExt: Record<string, any> = {};
    let inst: InstalledAppsMap = { cbebirr: false, ebirr: false, dashen: false };

    try {
      const raw = String(bridge?.getBankingStateJson?.() || '');
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, any>;
        cDev = String(parsed.deviceId || '');
        eDev = String(parsed.ebirrDeviceId || '');
        dDev = String(parsed.dashenDeviceId || '');
        cSnap = safeParseJson(parsed.syncSnapshotJson, {});
        cExt = safeParseJson(parsed.bankingExtrasJson, {});
        eSnap = safeParseJson(parsed.ebirrSyncSnapshotJson, {});
        eExt = safeParseJson(parsed.ebirrExtrasJson, {});
        dSnap = safeParseJson(parsed.dashenSyncSnapshotJson, {});
        dExt = safeParseJson(parsed.dashenExtrasJson, {});
        if (parsed.installedApps && typeof parsed.installedApps === 'object') {
          inst = {
            cbebirr: Boolean(parsed.installedApps.cbebirr),
            ebirr: Boolean(parsed.installedApps.ebirr),
            dashen: Boolean(parsed.installedApps.dashen),
          };
        }
      }
    } catch {}
    setInstalled(inst);

    const ls = (k: string) => {
      try {
        return localStorage.getItem(k) || '';
      } catch {
        return '';
      }
    };

    const cbeProfs = safeParseJson<UssdProfileOption[]>(
      cSnap.ussdProfilesJson || ls('cbebirr_ussd_profiles'),
      DEFAULT_CBE_PROFILES
    );
    const phoneProfs = safeParseJson<UssdProfileOption[]>(
      cSnap.phoneUssdProfilesJson || ls('cbebirr_phone_ussd_profiles'),
      DEFAULT_PHONE_PROFILES
    );
    const walletProfs = safeParseJson<UssdProfileOption[]>(
      cSnap.walletUssdProfilesJson || ls('cbebirr_wallet_ussd_profiles'),
      DEFAULT_WALLET_PROFILES
    );
    const bankProfs = safeParseJson<UssdProfileOption[]>(
      cSnap.bankUssdProfilesJson || ls('cbebirr_bank_ussd_profiles'),
      DEFAULT_BANK_PROFILES
    );

    setCbe({
      deviceId: cDev || ls('cbebirr_owner_device_id') || '—',
      name: String(cSnap.userName || ls('cbebirr_user_name') || 'CBEBirr Customer'),
      phone: String(cSnap.phoneNumber ?? ls('cbebirr_phone_number') ?? ''),
      account: String(cSnap.userAccount ?? ls('cbebirr_user_account') ?? ''),
      balance:
        typeof cSnap.balance === 'number' && Number.isFinite(cSnap.balance)
          ? String(cSnap.balance)
          : ls('cbebirr_user_balance') || '0',
      reward:
        typeof cSnap.rewardBalance === 'number' && Number.isFinite(cSnap.rewardBalance)
          ? String(cSnap.rewardBalance)
          : ls('cbebirr_user_reward') || '0',
      pin: String(cExt.pin || ls('cbebirr_user_pin') || '6969'),
      realCbeEnabled: parseBool(
        cSnap.realCbeTransferEnabled ?? cExt.realCbeTransferEnabled,
        ls('cbebirr_real_transfer_enabled') !== '0'
      ),
      realCbePin: String(
        cSnap.realCbeTransferPin || cExt.realCbeTransferPin || ls('cbebirr_real_transfer_pin') || '696969'
      ),
      phoneLookupPin: String(
        cSnap.phoneLookupPin || cExt.phoneLookupPin || ls('cbebirr_phone_lookup_pin') || '696969'
      ),
      realPhoneEnabled: parseBool(
        cSnap.realPhoneTransferEnabled ?? cExt.realPhoneTransferEnabled,
        ls('cbebirr_real_phone_transfer_enabled') !== '0'
      ),
      realPhonePin: String(
        cSnap.realPhoneTransferPin ||
          cExt.realPhoneTransferPin ||
          ls('cbebirr_real_phone_transfer_pin') ||
          '696969'
      ),
      realBankEnabled: parseBool(
        cSnap.realBankTransferEnabled ?? cExt.realBankTransferEnabled,
        ls('cbebirr_real_other_bank_transfer_enabled') !== '0'
      ),
      realBankPin: String(
        cSnap.realBankTransferPin ||
          cExt.realBankTransferPin ||
          ls('cbebirr_real_other_bank_transfer_pin') ||
          '696969'
      ),
      activeUssdId: String(
        cSnap.activeUssdId || ls('cbebirr_active_ussd_id') || cbeProfs[0]?.id || 'ussd-default-cbe'
      ),
      activePhoneUssdId: String(
        cSnap.activePhoneUssdId ||
          ls('cbebirr_active_phone_ussd_id') ||
          phoneProfs[0]?.id ||
          'ussd-default-phone'
      ),
      activeWalletUssdId: String(
        cSnap.activeWalletUssdId ||
          ls('cbebirr_active_wallet_ussd_id') ||
          walletProfs[0]?.id ||
          'ussd-default-wallet'
      ),
      activeBankUssdId: String(
        cSnap.activeBankUssdId ||
          ls('cbebirr_active_bank_ussd_id') ||
          bankProfs[0]?.id ||
          'ussd-default-bank'
      ),
      ussdProfiles: Array.isArray(cbeProfs) && cbeProfs.length ? cbeProfs : DEFAULT_CBE_PROFILES,
      phoneUssdProfiles:
        Array.isArray(phoneProfs) && phoneProfs.length ? phoneProfs : DEFAULT_PHONE_PROFILES,
      walletUssdProfiles:
        Array.isArray(walletProfs) && walletProfs.length ? walletProfs : DEFAULT_WALLET_PROFILES,
      bankUssdProfiles:
        Array.isArray(bankProfs) && bankProfs.length ? bankProfs : DEFAULT_BANK_PROFILES,
    });

    const eLocal = safeParseJson<Record<string, any>>(ls(EBIRR_USER_PROFILE_KEY), {});
    setEbirr({
      deviceId: eDev || '—',
      name: String(eSnap.userName || eLocal.name || 'Ebirr User'),
      accountName: String(eSnap.userAccount || eLocal.accountName || ''),
      phone: String(eSnap.phoneNumber ?? eLocal.phoneNumber ?? ''),
      accountId: String(eSnap.accountId || ls(EBIRR_ACCOUNT_ID_KEY) || ''),
      balance:
        typeof eSnap.balanceRaw === 'string' && eSnap.balanceRaw.trim()
          ? eSnap.balanceRaw.trim()
          : typeof eSnap.balance === 'number' && Number.isFinite(eSnap.balance)
            ? String(eSnap.balance)
            : String(eLocal.balance || '0'),
      currency: String(eSnap.currency || eLocal.currency || 'ETB'),
      pin: String(eSnap.pin || eExt.pin || ls('ebirr_ussd_pin_v1') || ''),
      realTransferEnabled: parseBool(
        eSnap.realTransferEnabled ?? eExt.realTransferEnabled ?? eLocal.realTransferEnabled,
        ls('ebirr_real_transfer_enabled') === '1'
      ),
    });

    const dLocal = safeParseJson<Record<string, any>>(ls('dashen_studio_profile_v1'), {});
    setDashen({
      deviceId: dDev || '—',
      name: String(dSnap.userName || dLocal.name || 'Dashen User'),
      phone: String(dSnap.phoneNumber ?? dLocal.phone ?? ''),
      account: String(dSnap.userAccount ?? dLocal.account ?? ''),
      balance:
        typeof dSnap.balance === 'number' && Number.isFinite(dSnap.balance)
          ? String(dSnap.balance)
          : String(dLocal.balance || '0'),
      pin: String(dSnap.pin || dExt.pin || dLocal.pin || ''),
    });
  }, []);

  useEffect(() => {
    loadAll(true);
  }, [loadAll]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadAll(true);
    window.setTimeout(() => {
      loadAll(false);
      setRefreshing(false);
      onSaved?.('ሁሉም ባንኮች ከስልኩ live ታድሰዋል!');
    }, 650);
  };

  const saveCbeOnly = () => {
    const bridge = readNativeBridge();
    const balNum = parseFloat(cbe.balance.replace(/,/g, ''));
    const rewNum = parseFloat(cbe.reward.replace(/,/g, ''));
    try {
      localStorage.setItem('cbebirr_user_name', cbe.name.trim());
      localStorage.setItem('cbebirr_phone_number', cbe.phone.trim());
      localStorage.setItem('cbebirr_user_account', cbe.account.trim());
      if (Number.isFinite(balNum)) localStorage.setItem('cbebirr_user_balance', String(balNum));
      if (Number.isFinite(rewNum)) localStorage.setItem('cbebirr_user_reward', String(rewNum));
      localStorage.setItem('cbebirr_user_pin', cbe.pin.trim());
      localStorage.setItem('cbebirr_real_transfer_enabled', cbe.realCbeEnabled ? '1' : '0');
      localStorage.setItem('cbebirr_real_transfer_pin', cbe.realCbePin.trim());
      localStorage.setItem('cbebirr_phone_lookup_pin', cbe.phoneLookupPin.trim());
      localStorage.setItem('cbebirr_real_phone_transfer_enabled', cbe.realPhoneEnabled ? '1' : '0');
      localStorage.setItem('cbebirr_real_phone_transfer_pin', cbe.realPhonePin.trim());
      localStorage.setItem('cbebirr_real_other_bank_transfer_enabled', cbe.realBankEnabled ? '1' : '0');
      localStorage.setItem('cbebirr_real_other_bank_transfer_pin', cbe.realBankPin.trim());
      localStorage.setItem('cbebirr_ussd_profiles', JSON.stringify(cbe.ussdProfiles));
      localStorage.setItem('cbebirr_active_ussd_id', cbe.activeUssdId);
      localStorage.setItem('cbebirr_phone_ussd_profiles', JSON.stringify(cbe.phoneUssdProfiles));
      localStorage.setItem('cbebirr_active_phone_ussd_id', cbe.activePhoneUssdId);
      localStorage.setItem('cbebirr_wallet_ussd_profiles', JSON.stringify(cbe.walletUssdProfiles));
      localStorage.setItem('cbebirr_active_wallet_ussd_id', cbe.activeWalletUssdId);
      localStorage.setItem('cbebirr_bank_ussd_profiles', JSON.stringify(cbe.bankUssdProfiles));
      localStorage.setItem('cbebirr_active_bank_ussd_id', cbe.activeBankUssdId);

      bridge?.saveStudioBankingState?.(
        'cbebirr',
        JSON.stringify({
          userName: cbe.name.trim(),
          phoneNumber: cbe.phone.trim(),
          userAccount: cbe.account.trim(),
          balance: Number.isFinite(balNum) ? balNum : 0,
          rewardBalance: Number.isFinite(rewNum) ? rewNum : 0,
          ussdProfilesJson: JSON.stringify(cbe.ussdProfiles),
          activeUssdId: cbe.activeUssdId,
          phoneUssdProfilesJson: JSON.stringify(cbe.phoneUssdProfiles),
          activePhoneUssdId: cbe.activePhoneUssdId,
          walletUssdProfilesJson: JSON.stringify(cbe.walletUssdProfiles),
          activeWalletUssdId: cbe.activeWalletUssdId,
          bankUssdProfilesJson: JSON.stringify(cbe.bankUssdProfiles),
          activeBankUssdId: cbe.activeBankUssdId,
          realCbeTransferEnabled: cbe.realCbeEnabled,
          realCbeTransferPin: cbe.realCbePin.trim(),
          phoneLookupPin: cbe.phoneLookupPin.trim(),
          realPhoneTransferEnabled: cbe.realPhoneEnabled,
          realPhoneTransferPin: cbe.realPhonePin.trim(),
          realBankTransferEnabled: cbe.realBankEnabled,
          realBankTransferPin: cbe.realBankPin.trim(),
        }),
        JSON.stringify({
          pin: cbe.pin.trim(),
          realCbeTransferEnabled: cbe.realCbeEnabled,
          realCbeTransferPin: cbe.realCbePin.trim(),
          phoneLookupPin: cbe.phoneLookupPin.trim(),
          realPhoneTransferEnabled: cbe.realPhoneEnabled,
          realPhoneTransferPin: cbe.realPhonePin.trim(),
          realBankTransferEnabled: cbe.realBankEnabled,
          realBankTransferPin: cbe.realBankPin.trim(),
        })
      );
    } catch {}
    onSaved?.('CBEBirr መረጃ ተቀምጦ Live ተመሳስሏል!');
  };

  const saveEbirrOnly = () => {
    const bridge = readNativeBridge();
    const balNum = parseFloat(ebirr.balance.replace(/,/g, ''));
    try {
      const ePrev = safeParseJson<Record<string, any>>(localStorage.getItem(EBIRR_USER_PROFILE_KEY), {});
      localStorage.setItem(
        EBIRR_USER_PROFILE_KEY,
        JSON.stringify({
          ...ePrev,
          name: ebirr.name.trim(),
          accountName: ebirr.accountName.trim(),
          phoneNumber: ebirr.phone.trim(),
          balance: ebirr.balance.trim(),
          currency: ebirr.currency.trim().toUpperCase() || 'ETB',
          realTransferEnabled: ebirr.realTransferEnabled,
        })
      );
      if (ebirr.accountId.trim()) localStorage.setItem(EBIRR_ACCOUNT_ID_KEY, ebirr.accountId.trim());
      if (ebirr.pin.trim()) localStorage.setItem('ebirr_ussd_pin_v1', ebirr.pin.trim());
      localStorage.setItem('ebirr_real_transfer_enabled', ebirr.realTransferEnabled ? '1' : '0');

      bridge?.saveStudioBankingState?.(
        'ebirr',
        JSON.stringify({
          brand: 'ebirr',
          userName: ebirr.name.trim(),
          userAccount: ebirr.accountName.trim(),
          phoneNumber: ebirr.phone.trim(),
          accountId: ebirr.accountId.trim(),
          balance: Number.isFinite(balNum) ? balNum : 0,
          balanceRaw: ebirr.balance.trim(),
          currency: ebirr.currency.trim().toUpperCase() || 'ETB',
          pin: ebirr.pin.trim(),
          realTransferEnabled: ebirr.realTransferEnabled,
        }),
        JSON.stringify({
          pin: ebirr.pin.trim(),
          realTransferEnabled: ebirr.realTransferEnabled,
        })
      );
    } catch {}
    onSaved?.('Ebirr መረጃ ተቀምጦ Live ተመሳስሏል!');
  };

  const saveDashenOnly = () => {
    const bridge = readNativeBridge();
    const balNum = parseFloat(dashen.balance.replace(/,/g, ''));
    try {
      localStorage.setItem('dashen_studio_profile_v1', JSON.stringify(dashen));
      bridge?.saveStudioBankingState?.(
        'dashen',
        JSON.stringify({
          brand: 'dashen',
          userName: dashen.name.trim(),
          phoneNumber: dashen.phone.trim(),
          userAccount: dashen.account.trim(),
          balance: Number.isFinite(balNum) ? balNum : 0,
          pin: dashen.pin.trim(),
        }),
        JSON.stringify({ pin: dashen.pin.trim() })
      );
    } catch {}
    onSaved?.('Dashen መረጃ ተቀምጦ Live ተመሳስሏል!');
  };

  const updateActiveTemplate = (
    listKey: 'ussdProfiles' | 'phoneUssdProfiles' | 'walletUssdProfiles' | 'bankUssdProfiles',
    activeId: string,
    newTemplate: string
  ) => {
    setCbe((prev) => ({
      ...prev,
      [listKey]: prev[listKey].map((opt) =>
        opt.id === activeId ? { ...opt, template: newTemplate } : opt
      ),
    }));
  };

  const renderBadge = (isInstalled: boolean, isRealOn?: boolean) => (
    <div className="flex items-center gap-1 shrink-0">
      <span
        className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
          isInstalled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
        }`}
      >
        {isInstalled ? 'Live' : 'Local'}
      </span>
      {typeof isRealOn === 'boolean' && (
        <span
          className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
            isRealOn ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'
          }`}
        >
          {isRealOn ? 'Real ON' : 'OFF'}
        </span>
      )}
    </div>
  );

  // ==================== BANK LIST VIEW (SEPARATE CARDS) ====================
  if (!selectedBank) {
    const cards: Array<{
      key: BankKey;
      title: string;
      code: string;
      color: string;
      border: string;
      bg: string;
      installed: boolean;
      realOn?: boolean;
      name: string;
      accountOrPhone: string;
      balance: string;
      currency: string;
      deviceId: string;
      icon: React.ReactNode;
    }> = [
      {
        key: 'cbebirr',
        title: 'CBEBirr',
        code: '*847#',
        color: '#7c2d83',
        border: 'border-purple-200',
        bg: 'bg-purple-50/60',
        installed: installed.cbebirr,
        realOn: cbe.realCbeEnabled || cbe.realPhoneEnabled || cbe.realBankEnabled,
        name: cbe.name,
        accountOrPhone: cbe.account || cbe.phone || '—',
        balance: formatMoney(cbe.balance),
        currency: 'ETB',
        deviceId: cbe.deviceId,
        icon: <Landmark className="w-5 h-5 text-[#7c2d83]" />,
      },
      {
        key: 'ebirr',
        title: 'Ebirr',
        code: '*602#',
        color: '#3fa151',
        border: 'border-emerald-200',
        bg: 'bg-emerald-50/70',
        installed: installed.ebirr,
        realOn: ebirr.realTransferEnabled,
        name: ebirr.name,
        accountOrPhone: ebirr.phone || ebirr.accountId || '—',
        balance: formatMoney(ebirr.balance),
        currency: ebirr.currency || 'ETB',
        deviceId: ebirr.deviceId,
        icon: <Smartphone className="w-5 h-5 text-[#3fa151]" />,
      },
      {
        key: 'dashen',
        title: 'Dashen SuperApp',
        code: 'App Sync',
        color: '#0b4f8a',
        border: 'border-sky-200',
        bg: 'bg-sky-50/70',
        installed: installed.dashen,
        name: dashen.name,
        accountOrPhone: dashen.account || dashen.phone || '—',
        balance: formatMoney(dashen.balance),
        currency: 'ETB',
        deviceId: dashen.deviceId,
        icon: <Landmark className="w-5 h-5 text-[#0b4f8a]" />,
      },
    ];

    return (
      <div className="flex-1 overflow-y-auto p-4 space-y-3 max-w-md w-full mx-auto">
        <div className="bg-white border border-black/10 rounded-3xl p-3.5 shadow-sm flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#111111] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#19b264] shrink-0" />
              <span>የስልኩ ባንኪንግ አፖች (ለየብቻ)</span>
            </div>
            <p className="text-[10.5px] text-slate-500 mt-0.5">
              ማንኛውንም ባንክ ነክተህ ሙሉ መረጃውን፣ USSD፣ Balance (+/−) እና Real Transfer ON/OFF አስተካክል።
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>አድስ</span>
          </button>
        </div>

        {cards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => setSelectedBank(card.key)}
            className={`w-full text-left rounded-3xl border ${card.border} bg-white shadow-sm overflow-hidden transition active:scale-[0.99] cursor-pointer`}
          >
            <div className={`px-4 py-3 ${card.bg} flex items-center justify-between gap-2`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-white flex items-center justify-center shadow-xs shrink-0">
                  {card.icon}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#111111] truncate">{card.title}</div>
                  <div className="text-[10.5px] font-semibold text-slate-500">{card.code}</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {renderBadge(card.installed, card.realOn)}
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-bold text-[#111111] truncate">{card.name}</div>
                <div className="text-[11px] text-slate-500 truncate">{card.accountOrPhone}</div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                  Device: {card.deviceId}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] text-slate-500">Balance</div>
                <div className="text-sm font-extrabold tabular-nums" style={{ color: card.color }}>
                  {card.balance} {card.currency}
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    );
  }

  // ==================== DEDICATED PER-BANK DETAIL VIEW ====================
  const backHeader = (title: string, subtitle: string, accent: string, isInstalled: boolean, realOn?: boolean) => (
    <div className="bg-white border border-black/10 rounded-3xl p-3.5 shadow-sm flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => setSelectedBank(null)}
          className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#111111]" />
        </button>
        <div className="min-w-0">
          <div className="text-sm font-bold truncate" style={{ color: accent }}>
            {title}
          </div>
          <div className="text-[10px] text-slate-500 truncate">{subtitle}</div>
        </div>
      </div>
      {renderBadge(isInstalled, realOn)}
    </div>
  );

  const renderBalanceAdjuster = (
    balanceStr: string,
    currency: string,
    accent: string,
    onChangeBalance: (next: string) => void
  ) => (
    <div className="bg-white border border-black/10 rounded-3xl p-4 space-y-2.5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#111111]">ቀሪ ሂሳብ (Balance)</span>
        <span className="text-sm font-extrabold tabular-nums" style={{ color: accent }}>
          {formatMoney(balanceStr)} {currency}
        </span>
      </div>
      <Field label="ትክክለኛ ቀሪ ሂሳብ (Direct Edit)" value={balanceStr} onChange={onChangeBalance} />
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          inputMode="decimal"
          value={adjustAmt}
          onChange={(e) => setAdjustAmt(e.target.value)}
          placeholder="መጠን"
          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none focus:border-[#19b264]"
        />
        <button
          type="button"
          onClick={() => {
            const d = Math.abs(parseFloat(adjustAmt) || 0);
            if (d > 0) onChangeBalance(applyBalanceDelta(balanceStr, d));
          }}
          className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>ጨምር</span>
        </button>
        <button
          type="button"
          onClick={() => {
            const d = Math.abs(parseFloat(adjustAmt) || 0);
            if (d > 0) onChangeBalance(applyBalanceDelta(balanceStr, -d));
          }}
          className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
          <span>ቀንስ</span>
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {QUICK_DELTAS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => onChangeBalance(applyBalanceDelta(balanceStr, d))}
            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer border ${
              d > 0
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {d > 0 ? `+${d}` : d}
          </button>
        ))}
      </div>
    </div>
  );

  if (selectedBank === 'cbebirr') {
    const activeCbe = cbe.ussdProfiles.find((p) => p.id === cbe.activeUssdId) || cbe.ussdProfiles[0];
    const activePhone =
      cbe.phoneUssdProfiles.find((p) => p.id === cbe.activePhoneUssdId) || cbe.phoneUssdProfiles[0];
    const activeWallet =
      cbe.walletUssdProfiles.find((p) => p.id === cbe.activeWalletUssdId) || cbe.walletUssdProfiles[0];
    const activeBank =
      cbe.bankUssdProfiles.find((p) => p.id === cbe.activeBankUssdId) || cbe.bankUssdProfiles[0];

    return (
      <div className="flex-1 overflow-y-auto p-4 space-y-3 max-w-md w-full mx-auto">
        {backHeader(
          'CBEBirr (*847#)',
          `Device: ${cbe.deviceId}`,
          '#7c2d83',
          installed.cbebirr,
          cbe.realCbeEnabled || cbe.realPhoneEnabled || cbe.realBankEnabled
        )}

        {renderBalanceAdjuster(cbe.balance, 'ETB', '#7c2d83', (v) =>
          setCbe((p) => ({ ...p, balance: v }))
        )}

        <div className="bg-white border border-purple-200 rounded-3xl p-4 space-y-2.5 shadow-sm text-xs">
          <div className="font-bold text-[#5b1d61]">ሙሉ መረጃ (Profile & Account)</div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="ስም (Name)" value={cbe.name} onChange={(v) => setCbe((p) => ({ ...p, name: v }))} />
            <Field label="ስልክ (Phone)" value={cbe.phone} onChange={(v) => setCbe((p) => ({ ...p, phone: v }))} />
            <Field label="Account No" value={cbe.account} onChange={(v) => setCbe((p) => ({ ...p, account: v }))} />
            <Field label="Reward" value={cbe.reward} onChange={(v) => setCbe((p) => ({ ...p, reward: v }))} />
            <Field label="App PIN" value={cbe.pin} onChange={(v) => setCbe((p) => ({ ...p, pin: v }))} />
            <Field
              label="Phone Lookup PIN"
              value={cbe.phoneLookupPin}
              onChange={(v) => setCbe((p) => ({ ...p, phoneLookupPin: v }))}
            />
          </div>
        </div>

        <div className="bg-white border border-purple-200 rounded-3xl p-4 space-y-2 shadow-sm text-xs">
          <div className="font-bold text-[#5b1d61]">Real Transfer ON/OFF</div>
          <ToggleRow
            label="CBE Account Real Transfer"
            checked={cbe.realCbeEnabled}
            onChange={(v) => setCbe((p) => ({ ...p, realCbeEnabled: v }))}
          />
          <ToggleRow
            label="Phone Transfer Real (*847#)"
            checked={cbe.realPhoneEnabled}
            onChange={(v) => setCbe((p) => ({ ...p, realPhoneEnabled: v }))}
          />
          <ToggleRow
            label="Other Bank Real (*847#)"
            checked={cbe.realBankEnabled}
            onChange={(v) => setCbe((p) => ({ ...p, realBankEnabled: v }))}
          />
          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <Field label="CBE PIN" value={cbe.realCbePin} onChange={(v) => setCbe((p) => ({ ...p, realCbePin: v }))} />
            <Field
              label="Phone PIN"
              value={cbe.realPhonePin}
              onChange={(v) => setCbe((p) => ({ ...p, realPhonePin: v }))}
            />
            <Field
              label="Bank PIN"
              value={cbe.realBankPin}
              onChange={(v) => setCbe((p) => ({ ...p, realBankPin: v }))}
            />
          </div>
        </div>

        <div className="bg-white border border-purple-200 rounded-3xl p-4 space-y-2.5 shadow-sm text-xs">
          <div className="font-bold text-[#5b1d61]">አሁን የሚሮጠው USSD (Active Templates)</div>
          <UssdEditableRow
            label="CBE Account USSD"
            value={cbe.activeUssdId}
            options={cbe.ussdProfiles}
            activeTemplate={activeCbe?.template || ''}
            onSelect={(v) => setCbe((p) => ({ ...p, activeUssdId: v }))}
            onEditTemplate={(t) => activeCbe && updateActiveTemplate('ussdProfiles', activeCbe.id, t)}
          />
          <UssdEditableRow
            label="Phone USSD"
            value={cbe.activePhoneUssdId}
            options={cbe.phoneUssdProfiles}
            activeTemplate={activePhone?.template || ''}
            onSelect={(v) => setCbe((p) => ({ ...p, activePhoneUssdId: v }))}
            onEditTemplate={(t) =>
              activePhone && updateActiveTemplate('phoneUssdProfiles', activePhone.id, t)
            }
          />
          <UssdEditableRow
            label="Wallet USSD"
            value={cbe.activeWalletUssdId}
            options={cbe.walletUssdProfiles}
            activeTemplate={activeWallet?.template || ''}
            onSelect={(v) => setCbe((p) => ({ ...p, activeWalletUssdId: v }))}
            onEditTemplate={(t) =>
              activeWallet && updateActiveTemplate('walletUssdProfiles', activeWallet.id, t)
            }
          />
          <UssdEditableRow
            label="Other Bank USSD"
            value={cbe.activeBankUssdId}
            options={cbe.bankUssdProfiles}
            activeTemplate={activeBank?.template || ''}
            onSelect={(v) => setCbe((p) => ({ ...p, activeBankUssdId: v }))}
            onEditTemplate={(t) =>
              activeBank && updateActiveTemplate('bankUssdProfiles', activeBank.id, t)
            }
          />
        </div>

        <button
          type="button"
          onClick={saveCbeOnly}
          className="w-full py-3 rounded-2xl bg-[#7c2d83] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>CBEBirr አስቀምጥ & አመሳስል</span>
        </button>
      </div>
    );
  }

  if (selectedBank === 'ebirr') {
    return (
      <div className="flex-1 overflow-y-auto p-4 space-y-3 max-w-md w-full mx-auto">
        {backHeader(
          'Ebirr (*602#)',
          `Device: ${ebirr.deviceId}`,
          '#3fa151',
          installed.ebirr,
          ebirr.realTransferEnabled
        )}

        {renderBalanceAdjuster(ebirr.balance, ebirr.currency || 'ETB', '#3fa151', (v) =>
          setEbirr((p) => ({ ...p, balance: v }))
        )}

        <div className="bg-white border border-emerald-200 rounded-3xl p-4 space-y-2.5 shadow-sm text-xs">
          <div className="font-bold text-[#14532d]">ሙሉ መረጃ (Profile & Account)</div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Name" value={ebirr.name} onChange={(v) => setEbirr((p) => ({ ...p, name: v }))} />
            <Field
              label="Account Name"
              value={ebirr.accountName}
              onChange={(v) => setEbirr((p) => ({ ...p, accountName: v }))}
            />
            <Field label="Phone" value={ebirr.phone} onChange={(v) => setEbirr((p) => ({ ...p, phone: v }))} />
            <Field
              label="Account ID"
              value={ebirr.accountId}
              onChange={(v) => setEbirr((p) => ({ ...p, accountId: v }))}
            />
            <Field
              label="Currency"
              value={ebirr.currency}
              onChange={(v) => setEbirr((p) => ({ ...p, currency: v.toUpperCase() }))}
            />
            <Field
              label="*602# USSD PIN"
              value={ebirr.pin}
              onChange={(v) => setEbirr((p) => ({ ...p, pin: v }))}
            />
          </div>
        </div>

        <div className="bg-white border border-emerald-200 rounded-3xl p-4 space-y-2 shadow-sm text-xs">
          <div className="font-bold text-[#14532d]">Real Transfer (*602#) ON/OFF</div>
          <ToggleRow
            label="Real *602# Transfer (ON = እውነተኛ / OFF = App ብቻ)"
            checked={ebirr.realTransferEnabled}
            onChange={(v) => setEbirr((p) => ({ ...p, realTransferEnabled: v }))}
            activeColor="bg-[#3fa151]"
          />
          <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-2.5 space-y-1 text-[11px] text-[#14532d]">
            <div className="font-bold">የሚሮጠው USSD:</div>
            <div className="font-mono text-[10.5px]">P2P: *602# → 1 → PIN → 2 → Mobile</div>
            <div className="font-mono text-[10.5px]">Bank: *602# → 1 → PIN → 8 → 4 → Bank → Acct</div>
            <div className="text-[10px] text-slate-600 pt-0.5">
              {ebirr.realTransferEnabled
                ? 'ON ስለሆነ በDialer ውስጥ Confirm ሲነካ ትክክለኛ *602# ገንዘብ ይልካል።'
                : 'OFF ስለሆነ ስም ብቻ በ*602# አጣርቶ (0 Birr) ገንዘቡን በአፑ ብቻ ይመዘግባል።'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={saveEbirrOnly}
          className="w-full py-3 rounded-2xl bg-[#3fa151] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>Ebirr አስቀምጥ & አመሳስል</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3 max-w-md w-full mx-auto">
      {backHeader('Dashen SuperApp', `Device: ${dashen.deviceId}`, '#0b4f8a', installed.dashen)}

      {renderBalanceAdjuster(dashen.balance, 'ETB', '#0b4f8a', (v) =>
        setDashen((p) => ({ ...p, balance: v }))
      )}

      <div className="bg-white border border-sky-200 rounded-3xl p-4 space-y-2.5 shadow-sm text-xs">
        <div className="font-bold text-[#0b4f8a]">ሙሉ መረጃ (Profile & Account)</div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Name" value={dashen.name} onChange={(v) => setDashen((p) => ({ ...p, name: v }))} />
          <Field label="Phone" value={dashen.phone} onChange={(v) => setDashen((p) => ({ ...p, phone: v }))} />
          <Field label="Account" value={dashen.account} onChange={(v) => setDashen((p) => ({ ...p, account: v }))} />
          <Field label="PIN" value={dashen.pin} onChange={(v) => setDashen((p) => ({ ...p, pin: v }))} />
        </div>
      </div>

      <button
        type="button"
        onClick={saveDashenOnly}
        className="w-full py-3 rounded-2xl bg-[#0b4f8a] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
      >
        <Save className="w-4 h-4" />
        <span>Dashen አስቀምጥ & አመሳስል</span>
      </button>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <label className="block space-y-0.5">
      <span className="text-[10.5px] font-semibold text-slate-600">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-[#111111] outline-none focus:border-[#19b264] focus:bg-white"
      />
    </label>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
  activeColor = 'bg-[#7c2d83]',
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  activeColor?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer"
    >
      <span className="text-[11px] font-semibold text-slate-800 text-left">{label}</span>
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-white shrink-0 ${
          checked ? activeColor : 'bg-slate-400'
        }`}
      >
        {checked && <Check className="w-3 h-3" />}
        {checked ? 'ON' : 'OFF'}
      </span>
    </button>
  );
}

function UssdEditableRow({
  label,
  value,
  options,
  activeTemplate,
  onSelect,
  onEditTemplate,
}: {
  label: string;
  value: string;
  options: UssdProfileOption[];
  activeTemplate: string;
  onSelect: (next: string) => void;
  onEditTemplate: (nextTemplate: string) => void;
}) {
  return (
    <div className="space-y-1">
      <span className="text-[10.5px] font-semibold text-slate-600">{label}</span>
      <select
        value={value}
        onChange={(e) => onSelect(e.target.value)}
        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-[#111111] outline-none focus:border-[#7c2d83]"
      >
        {options.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.label}
          </option>
        ))}
      </select>
      <input
        type="text"
        value={activeTemplate}
        onChange={(e) => onEditTemplate(e.target.value)}
        placeholder="*847#..."
        className="w-full px-2.5 py-1.5 rounded-lg border border-purple-100 bg-purple-50/40 font-mono text-[11px] text-[#5b1d61] outline-none focus:border-[#7c2d83]"
      />
    </div>
  );
}
