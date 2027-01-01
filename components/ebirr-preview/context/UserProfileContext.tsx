'use client';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export interface SavedReceiver {
  id: string;
  account: string;
  name: string;
  appBrand?: 'ebirr' | 'cbebirr' | 'dashen';
  bankName?: string;
  dupTag?: string;
  shortId?: string;
  regLabel?: string;
}

export interface UserProfile {
  name: string;
  accountName: string;
  currency: string;
  phoneNumber: string;
  email: string;
  balance: string;
  shadowBalance: string;
  savedReceivers: SavedReceiver[];
  realTransferEnabled?: boolean;
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: 'Ayimen',
  accountName: 'Yimam',
  currency: 'ETB',
  phoneNumber: '',
  email: '',
  balance: '0.00',
  shadowBalance: '0',
  savedReceivers: [],
  realTransferEnabled: false,
};

const STORAGE_KEY = 'ebirr_user_profile_v1';

function normalizeReceivers(raw: unknown): SavedReceiver[] {
  if (!Array.isArray(raw)) return [];
  const list: SavedReceiver[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<SavedReceiver>;
    const account = typeof obj.account === 'string' ? obj.account.trim() : '';
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    if (!account || !name) continue;
    list.push({
      id: typeof obj.id === 'string' && obj.id ? obj.id : `${Date.now()}-${list.length}`,
      account,
      name,
      ...(obj.appBrand === 'ebirr' || obj.appBrand === 'cbebirr' || obj.appBrand === 'dashen'
        ? { appBrand: obj.appBrand }
        : {}),
      ...(typeof obj.bankName === 'string' && obj.bankName.trim()
        ? { bankName: obj.bankName.trim() }
        : {}),
      ...(typeof obj.dupTag === 'string' && obj.dupTag.trim()
        ? { dupTag: obj.dupTag.trim() }
        : {}),
      ...(typeof obj.shortId === 'string' && obj.shortId.trim()
        ? { shortId: obj.shortId.trim() }
        : {}),
      ...(typeof obj.regLabel === 'string' && obj.regLabel.trim()
        ? { regLabel: obj.regLabel.trim() }
        : {}),
    });
  }
  return list;
}

function normalizePhoneOrAccountKey(input: string): string {
  const cleaned = input.replace(/[\s\-()]/g, '');
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length >= 9) {
    return digits.slice(-9);
  }
  return cleaned.toLowerCase();
}

function loadSavedProfile(): UserProfile {
  if (typeof window === 'undefined') return DEFAULT_USER_PROFILE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_USER_PROFILE;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      name:
        typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name
          : DEFAULT_USER_PROFILE.name,
      accountName:
        typeof parsed.accountName === 'string' && parsed.accountName.trim()
          ? parsed.accountName
          : DEFAULT_USER_PROFILE.accountName,
      currency:
        typeof parsed.currency === 'string' && parsed.currency.trim()
          ? parsed.currency.trim().toUpperCase()
          : DEFAULT_USER_PROFILE.currency,
      phoneNumber:
        typeof parsed.phoneNumber === 'string' ? parsed.phoneNumber : '',
      email:
        typeof parsed.email === 'string' ? parsed.email : '',
      balance:
        typeof parsed.balance === 'string' && parsed.balance.trim()
          ? parsed.balance.trim()
          : DEFAULT_USER_PROFILE.balance,
      shadowBalance:
        typeof parsed.shadowBalance === 'string' && parsed.shadowBalance.trim()
          ? parsed.shadowBalance.trim()
          : DEFAULT_USER_PROFILE.shadowBalance,
      savedReceivers: normalizeReceivers(parsed.savedReceivers),
      realTransferEnabled: parsed.realTransferEnabled === true,
    };
  } catch {
    return DEFAULT_USER_PROFILE;
  }
}

export function formatAccountLabel(profile: UserProfile): string {
  const acct = profile.accountName.trim() || DEFAULT_USER_PROFILE.accountName;
  const curr = profile.currency.trim() || DEFAULT_USER_PROFILE.currency;
  if (acct.includes('(') && acct.includes(')')) {
    return acct;
  }
  return `${acct} (${curr})`;
}

interface UserProfileContextValue {
  profile: UserProfile;
  accountLabel: string;
  isAccountCustomized: boolean;
  updateProfile: (next: UserProfile) => void;
  patchProfile: (updater: Partial<UserProfile> | ((prev: UserProfile) => UserProfile)) => void;
  updateEmail: (email: string) => void;
  findReceiverByAccount: (
    accountOrPhone: string,
    preferredBrand?: 'ebirr' | 'cbebirr' | 'dashen'
  ) => SavedReceiver | undefined;
  resetProfile: () => void;
}

const UserProfileContext = createContext<UserProfileContextValue | null>(null);

export function UserProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<UserProfile>(() => loadSavedProfile());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [profile]);

  const value = useMemo<UserProfileContextValue>(() => {
    const accountLabel = formatAccountLabel(profile);
    const isAccountCustomized =
      accountLabel !== `${DEFAULT_USER_PROFILE.accountName} (${DEFAULT_USER_PROFILE.currency})`;

    return {
      profile,
      accountLabel,
      isAccountCustomized,
      updateProfile: (next: UserProfile) => {
        setProfile((prev) => ({
          name: next.name.trim() || DEFAULT_USER_PROFILE.name,
          accountName: next.accountName.trim() || DEFAULT_USER_PROFILE.accountName,
          currency: (next.currency.trim() || DEFAULT_USER_PROFILE.currency).toUpperCase(),
          phoneNumber: next.phoneNumber.trim(),
          email: next.email.trim(),
          balance: next.balance.trim() || DEFAULT_USER_PROFILE.balance,
          shadowBalance: next.shadowBalance.trim() || DEFAULT_USER_PROFILE.shadowBalance,
          savedReceivers: normalizeReceivers(next.savedReceivers),
          realTransferEnabled:
            typeof next.realTransferEnabled === 'boolean'
              ? next.realTransferEnabled
              : prev.realTransferEnabled === true,
        }));
      },
      patchProfile: (updater) => {
        setProfile((prev) => {
          const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
          if (next === prev) return prev;
          return {
            name: (next.name ?? prev.name).trim() || DEFAULT_USER_PROFILE.name,
            accountName: (next.accountName ?? prev.accountName).trim() || DEFAULT_USER_PROFILE.accountName,
            currency: ((next.currency ?? prev.currency).trim() || DEFAULT_USER_PROFILE.currency).toUpperCase(),
            phoneNumber: (next.phoneNumber ?? prev.phoneNumber).trim(),
            email: (next.email ?? prev.email).trim(),
            balance: (next.balance ?? prev.balance).trim() || DEFAULT_USER_PROFILE.balance,
            shadowBalance: (next.shadowBalance ?? prev.shadowBalance).trim() || DEFAULT_USER_PROFILE.shadowBalance,
            savedReceivers: normalizeReceivers(next.savedReceivers ?? prev.savedReceivers),
            realTransferEnabled:
              typeof next.realTransferEnabled === 'boolean'
                ? next.realTransferEnabled
                : prev.realTransferEnabled === true,
          };
        });
      },
      updateEmail: (email: string) => {
        setProfile((prev) => ({ ...prev, email: email.trim() }));
      },
      findReceiverByAccount: (
        accountOrPhone: string,
        preferredBrand?: 'ebirr' | 'cbebirr' | 'dashen'
      ) => {
        const queryRaw = accountOrPhone.trim();
        if (!queryRaw) return undefined;
        const clean = (s: string) => s.replace(/[\s\-()]/g, '').toLowerCase();
        const digitsOnly = (s: string) => s.replace(/\D/g, '');
        const isEthioPhone = (d: string) =>
          (d.length === 9 && (d.startsWith('9') || d.startsWith('7'))) ||
          (d.length === 10 && (d.startsWith('09') || d.startsWith('07'))) ||
          (d.length === 12 && (d.startsWith('2519') || d.startsWith('2517')));

        const searchPool = (pool: SavedReceiver[]): SavedReceiver | undefined => {
          const queryClean = clean(queryRaw);
          const exact = pool.find((r) => clean(r.account) === queryClean);
          if (exact) return exact;

          const queryDigits = digitsOnly(queryRaw);
          if (isEthioPhone(queryDigits)) {
            const queryTail = normalizePhoneOrAccountKey(queryDigits);
            return pool.find((r) => {
              const entryDigits = digitsOnly(r.account);
              return isEthioPhone(entryDigits) && normalizePhoneOrAccountKey(entryDigits) === queryTail;
            });
          }
          return undefined;
        };

        if (preferredBrand) {
          const matchingBrand = profile.savedReceivers.filter(
            (r) => r.appBrand === preferredBrand
          );
          const hit = searchPool(matchingBrand);
          if (hit) return hit;

          const manualOnly = profile.savedReceivers.filter((r) => !r.appBrand);
          return searchPool(manualOnly);
        }

        return searchPool(profile.savedReceivers);
      },
      resetProfile: () => {
        setProfile(DEFAULT_USER_PROFILE);
      },
    };
  }, [profile]);

  return (
    <UserProfileContext.Provider value={value}>
      {children}
    </UserProfileContext.Provider>
  );
}

export function useUserProfile(): UserProfileContextValue {
  const ctx = useContext(UserProfileContext);
  if (!ctx) {
    throw new Error('useUserProfile must be used inside UserProfileProvider');
  }
  return ctx;
}
