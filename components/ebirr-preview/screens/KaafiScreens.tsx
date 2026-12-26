'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BankConfirmDialog } from '../components/BankConfirmDialog';
import { EbirrLoaderOverlay } from '../components/EbirrLoader';
import { EbirrStatusModal, type EbirrStatusVariant } from '../components/EbirrStatusModal';
import { uCalc } from '../components/PngSlice';
import { useLanguage, type TranslationDict } from '../context/LanguageContext';
import { useUserProfile } from '../context/UserProfileContext';

export type KaafiRouteId =
  | 'kaafi-balance-query'
  | 'kaafi-ebirr-to-bank'
  | 'kaafi-bank-to-ebirr'
  | 'kaafi-ac2ac'
  | 'kaafi-mini-statement'
  | 'kaafi-exchange-rates'
  | 'kaafi-open-account';

const KAAFI_GREEN = '#3fa151';
const KAAFI_BLUE = '#0b539e';
const KAAFI_MINT = '#06b57c';
const KAAFI_PEACH = '#f5bd87';
const KAAFI_RED = '#e51c23';
const KAAFI_SAVED_KEY = 'ebirr_kaafi_beneficiaries_v1';

interface KaafiBeneficiary {
  id: string;
  name: string;
  account: string;
  bank: string;
}

function loadKaafiBeneficiaries(): KaafiBeneficiary[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(KAAFI_SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is Partial<KaafiBeneficiary> => Boolean(x && typeof x === 'object'))
      .map((x, idx) => ({
        id: typeof x.id === 'string' && x.id ? x.id : `kb-${Date.now()}-${idx}`,
        name: typeof x.name === 'string' ? x.name.trim() : '',
        account: typeof x.account === 'string' ? x.account.trim() : '',
        bank: typeof x.bank === 'string' && x.bank.trim() ? x.bank.trim() : 'KAAFIMF BANK',
      }))
      .filter((x) => x.name && x.account);
  } catch {
    return [];
  }
}

function saveKaafiBeneficiaries(list: KaafiBeneficiary[]) {
  try {
    window.localStorage.setItem(KAAFI_SAVED_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const showToast = (msg: string, ms = 2100) => {
    setToast(msg);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, ms);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return { toast, showToast };
}

function ToastOverlay({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      className="pointer-events-none absolute inset-x-0 flex justify-center px-4"
      style={{ bottom: uCalc(8), zIndex: 80 }}
    >
      <div
        className="max-w-[92%] rounded-lg text-center font-medium"
        style={{
          backgroundColor: 'rgba(17, 24, 39, 0.9)',
          color: '#ffffff',
          fontSize: uCalc(3.1),
          padding: `${uCalc(2.1)} ${uCalc(4.2)}`,
        }}
      >
        {message}
      </div>
    </div>
  );
}

function KaafiHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div
      className="flex shrink-0 items-center"
      style={{
        height: uCalc(13.8),
        backgroundColor: KAAFI_GREEN,
        paddingLeft: uCalc(1.8),
        paddingRight: uCalc(3.5),
      }}
    >
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="flex cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 active:bg-white/15 focus:outline-none"
        style={{ width: uCalc(10.5), height: uCalc(10.5) }}
      >
        <svg viewBox="0 0 24 24" style={{ width: uCalc(6.2), height: uCalc(6.2) }}>
          <path
            d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"
            fill="#ffffff"
          />
        </svg>
      </button>
      <h1
        className="m-0 truncate font-bold"
        style={{
          marginLeft: uCalc(4.2),
          color: '#ffffff',
          fontSize: uCalc(4.5),
          letterSpacing: '-0.01em',
        }}
      >
        {title}
      </h1>
    </div>
  );
}

function GreenChevron() {
  return (
    <svg
      viewBox="0 0 12 8"
      className="pointer-events-none shrink-0"
      style={{ width: uCalc(2.4), height: uCalc(1.6) }}
    >
      <path d="M1 1.5L6 6.5L11 1.5Z" fill={KAAFI_GREEN} />
    </svg>
  );
}

function RedChevron() {
  return (
    <svg
      viewBox="0 0 12 8"
      className="pointer-events-none shrink-0"
      style={{ width: uCalc(2.4), height: uCalc(1.6) }}
    >
      <path d="M1 1.5L6 6.5L11 1.5Z" fill={KAAFI_RED} />
    </svg>
  );
}

function ContactsIcon() {
  return (
    <svg
      viewBox="0 0 36 28"
      className="shrink-0"
      style={{ width: uCalc(7.5), height: uCalc(5.8) }}
    >
      <rect x="1" y="2" width="34" height="24" rx="2.5" fill={KAAFI_BLUE} />
      <circle cx="11.5" cy="11" r="3.4" fill="#ffffff" />
      <path
        d="M5.5 21.5c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5z"
        fill="#ffffff"
      />
      <rect x="21" y="7.5" width="9.5" height="2.4" rx="1" fill="#ffffff" />
      <rect x="21" y="13" width="9.5" height="2.4" rx="1" fill="#ffffff" />
      <rect x="21" y="18.5" width="7" height="2.4" rx="1" fill="#ffffff" />
    </svg>
  );
}

function KaafiPhoneFrame({ children }: { children: ReactNode }) {
  return (
    <g>
      <rect
        x="18"
        y="8"
        width="54"
        height="86"
        rx="7"
        fill="#ffffff"
        stroke={KAAFI_BLUE}
        strokeWidth="3.2"
      />
      <rect
        x="23"
        y="16"
        width="44"
        height="64"
        rx="1.5"
        fill="none"
        stroke={KAAFI_BLUE}
        strokeWidth="2.4"
      />
      <line
        x1="40"
        y1="86.5"
        x2="50"
        y2="86.5"
        stroke={KAAFI_BLUE}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {children}
    </g>
  );
}

function PeachBankTemple({
  x,
  y,
  scale = 1,
  label,
}: {
  x: number;
  y: number;
  scale?: number;
  label?: string;
}) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Roof triangle */}
      <polygon
        points="26,2 2,18 50,18"
        fill="#f1f1f1"
        stroke={KAAFI_PEACH}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      {/* White inner cutout behind badge */}
      {label && (
        <text
          x="26"
          y="15.2"
          textAnchor="middle"
          fill={KAAFI_PEACH}
          fontSize="9.5"
          fontWeight="700"
          fontFamily="sans-serif"
        >
          {label}
        </text>
      )}
      {/* Pillars */}
      <rect x="7" y="22" width="5" height="16" rx="1.8" fill={KAAFI_PEACH} />
      <rect x="18" y="22" width="5" height="16" rx="1.8" fill={KAAFI_PEACH} />
      <rect x="29" y="22" width="5" height="16" rx="1.8" fill={KAAFI_PEACH} />
      <rect x="40" y="22" width="5" height="16" rx="1.8" fill={KAAFI_PEACH} />
      {/* Base bars */}
      <rect x="2" y="40" width="48" height="3.8" rx="1.5" fill={KAAFI_PEACH} />
      <rect x="0" y="46" width="52" height="3.8" rx="1.5" fill={KAAFI_PEACH} />
    </g>
  );
}

function HandWithCashIcon({ x = 44, y = 26, scale = 1 }: { x?: number; y?: number; scale?: number }) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Clear background under note */}
      <rect x="-1" y="0" width="42" height="24" rx="2" fill="#f1f1f1" />
      <rect
        x="1"
        y="2"
        width="38"
        height="21"
        rx="2"
        fill="#f1f1f1"
        stroke={KAAFI_PEACH}
        strokeWidth="2.4"
      />
      <rect x="5" y="6" width="30" height="13" rx="1" fill="none" stroke={KAAFI_PEACH} strokeWidth="1.6" />
      <circle cx="20" cy="12.5" r="4.2" fill="none" stroke={KAAFI_PEACH} strokeWidth="2" />
      <circle cx="9.5" cy="12.5" r="1.4" fill={KAAFI_PEACH} />
      <circle cx="30.5" cy="12.5" r="1.4" fill={KAAFI_PEACH} />
      {/* Hand below cash */}
      <path
        d="M1 31c3.5-4.5 8-5.5 13-3.5l10 3.2c1.8.6 1.5 3.1-.5 3.1H14.5"
        fill="#f1f1f1"
        stroke={KAAFI_PEACH}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M1 37h26l11-4.8c1.6-.7 3.1.8 2.2 2.4L34 40.5c-1.8 1.5-4.2 2.2-6.8 2.2H6"
        fill="#f1f1f1"
        stroke={KAAFI_PEACH}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="33" y="34.5" width="9" height="9" rx="1" fill="#f1f1f1" stroke={KAAFI_PEACH} strokeWidth="2.2" />
    </g>
  );
}

function KaafiCardIcon({ id }: { id: KaafiRouteId }) {
  if (id === 'kaafi-open-account') {
    return (
      <svg viewBox="0 0 110 100" style={{ width: uCalc(25), height: uCalc(22) }}>
        <PeachBankTemple x={16} y={12} scale={1.52} label="ብር" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 110 100" style={{ width: uCalc(26.5), height: uCalc(24) }}>
      <KaafiPhoneFrame>
        {id === 'kaafi-balance-query' && (
          <g>
            <rect x="44" y="23" width="46" height="44" rx="2" fill="#f1f1f1" />
            <PeachBankTemple x={42} y={22} scale={0.86} label="?" />
          </g>
        )}
        {id === 'kaafi-ebirr-to-bank' && (
          <g>
            <rect x="42" y="22" width="50" height="46" rx="2" fill="#f1f1f1" />
            <PeachBankTemple x={40} y={22} scale={0.94} label="ብር" />
          </g>
        )}
        {id === 'kaafi-bank-to-ebirr' && <HandWithCashIcon x={44} y={27} scale={0.98} />}
        {id === 'kaafi-ac2ac' && (
          <g>
            <rect x="42" y="24" width="48" height="46" rx="2" fill="#f1f1f1" />
            <PeachBankTemple x={60} y={21} scale={0.56} />
            <PeachBankTemple x={41} y={34} scale={0.58} />
          </g>
        )}
        {id === 'kaafi-mini-statement' && (
          <g transform="translate(36, 24)">
            <path
              d="M6 0h44l-4 5 4 5-4 5 4 5-4 5 4 5-4 5 4 5H6a5 5 0 0 1-5-5V5a5 5 0 0 1 5-5z"
              fill="#f1f1f1"
              stroke={KAAFI_PEACH}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <line x1="12" y1="6" x2="12" y2="34" stroke={KAAFI_PEACH} strokeWidth="2.2" />
            <PeachBankTemple x={24} y={5} scale={0.42} />
            <line x1="17" y1="27" x2="41" y2="27" stroke={KAAFI_PEACH} strokeWidth="2.4" strokeLinecap="round" />
            <line x1="17" y1="33" x2="36" y2="33" stroke={KAAFI_PEACH} strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}
        {id === 'kaafi-exchange-rates' && <HandWithCashIcon x={44} y={27} scale={0.98} />}
      </KaafiPhoneFrame>
    </svg>
  );
}

const KAAFI_CARDS: ReadonlyArray<{ id: KaafiRouteId; labelKey: keyof TranslationDict }> = [
  { id: 'kaafi-balance-query', labelKey: 'kaafiBalanceQuery' },
  { id: 'kaafi-ebirr-to-bank', labelKey: 'kaafiEbirrToBank' },
  { id: 'kaafi-bank-to-ebirr', labelKey: 'kaafiBankToEbirr' },
  { id: 'kaafi-ac2ac', labelKey: 'kaafiActToAct' },
  { id: 'kaafi-mini-statement', labelKey: 'kaafiMiniStatement' },
  { id: 'kaafi-exchange-rates', labelKey: 'kaafiExchangeRate' },
  { id: 'kaafi-open-account', labelKey: 'kaafiOpenBankAccount' },
];

export function KaafiDashboardView({
  onSelect,
}: {
  onSelect: (target: KaafiRouteId) => void;
}) {
  const { t } = useLanguage();
  return (
    <div
      className="grid w-full grid-cols-2"
      style={{
        backgroundColor: '#ffffff',
        padding: `${uCalc(2.4)} ${uCalc(1.8)} ${uCalc(4.2)}`,
        columnGap: uCalc(2.2),
        rowGap: uCalc(3.1),
      }}
    >
      {KAAFI_CARDS.map((card) => (
        <button
          key={card.id}
          type="button"
          onClick={() => onSelect(card.id)}
          className="flex cursor-pointer flex-col overflow-hidden border-0 p-0 text-left transition-transform active:scale-[0.98] focus:outline-none"
          style={{
            backgroundColor: '#f1f1f1',
            borderRadius: uCalc(1.5),
            height: uCalc(35.3),
            boxShadow: '0 2px 5px rgba(0, 0, 0, 0.17)',
          }}
        >
          <div className="flex flex-1 items-center justify-center">
            <KaafiCardIcon id={card.id} />
          </div>
          <div
            className="flex w-full shrink-0 items-center justify-center px-1.5 text-center font-bold"
            style={{
              height: uCalc(6.35),
              backgroundColor: KAAFI_GREEN,
              color: '#ffffff',
              fontSize: uCalc(2.95),
              lineHeight: 1.1,
            }}
          >
            <span className="truncate">{t[card.labelKey] as string}</span>
          </div>
        </button>
      ))}
    </div>
  );
}

function KaafiAccountDropdown({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange?: (val: string) => void;
}) {
  return (
    <div>
      <label
        className="block font-medium"
        style={{
          color: '#111111',
          fontSize: uCalc(3.75),
          marginBottom: uCalc(3.2),
        }}
      >
        {label}
      </label>
      <div
        className="relative flex items-center justify-between"
        style={{
          borderBottom: `1.5px solid ${KAAFI_GREEN}`,
          paddingBottom: uCalc(2.2),
          paddingLeft: uCalc(1.4),
          paddingRight: uCalc(2.1),
        }}
      >
        <select
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          className="w-full cursor-pointer appearance-none border-0 bg-transparent font-bold focus:outline-none"
          style={{
            color: '#111111',
            fontSize: uCalc(3.35),
          }}
        >
          <option value={value}>{value}</option>
        </select>
        <GreenChevron />
      </div>
    </div>
  );
}

function BankAccountRedDropdown({
  value,
  onSelect,
}: {
  value: string;
  onSelect: (val: string) => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative" style={{ marginTop: uCalc(4.2) }}>
      <label
        className="block font-medium"
        style={{
          color: '#111111',
          fontSize: uCalc(3.75),
          marginBottom: uCalc(2.4),
        }}
      >
        {t.bankAccount}
      </label>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="flex w-full cursor-pointer items-center justify-between bg-white text-left font-bold focus:outline-none"
        style={{
          border: `1.5px solid ${KAAFI_RED}`,
          padding: `${uCalc(3.4)} ${uCalc(2.5)} ${uCalc(3.4)} ${uCalc(2.8)}`,
          color: '#111111',
          fontSize: uCalc(3.35),
        }}
      >
        <span>{value === 'No account' ? t.noAccount : value}</span>
        <RedChevron />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0"
            style={{ zIndex: 30 }}
            onClick={() => setOpen(false)}
          />
          <div
            className="absolute inset-x-0"
            style={{
              top: uCalc(7.5),
              zIndex: 40,
              backgroundColor: '#f5f5f5',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.22)',
              borderRadius: uCalc(0.6),
            }}
          >
            <button
              type="button"
              onClick={() => {
                onSelect('No account');
                setOpen(false);
              }}
              className="block w-full cursor-pointer border-0 bg-transparent text-left font-bold active:bg-black/5 focus:outline-none"
              style={{
                padding: `${uCalc(3.8)} ${uCalc(3.2)}`,
                color: '#111111',
                fontSize: uCalc(3.35),
              }}
            >
              {t.noAccount}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function KaafiSubmitButton({
  label,
  onClick,
  width = '86%',
  marginTopU = 10,
}: {
  label: string;
  onClick: () => void;
  width?: string;
  marginTopU?: number;
}) {
  return (
    <div className="flex justify-center" style={{ marginTop: uCalc(marginTopU) }}>
      <button
        type="button"
        onClick={onClick}
        className="cursor-pointer rounded-lg border-0 font-bold text-white transition-opacity active:opacity-85 focus:outline-none"
        style={{
          width,
          height: uCalc(11.6),
          backgroundColor: KAAFI_BLUE,
          fontSize: uCalc(3.6),
          boxShadow: '0 2px 5px rgba(11, 83, 158, 0.28)',
        }}
      >
        {label}
      </button>
    </div>
  );
}

function KaafiErrorModal({
  visible,
  message,
  onClose,
}: {
  visible: boolean;
  message: string;
  onClose: () => void;
}) {
  return (
    <EbirrStatusModal
      visible={visible}
      variant="error"
      message={message}
      onClose={onClose}
    />
  );
}

export function BankBalanceQueryScreen({ onBack }: { onBack: () => void }) {
  const { accountLabel } = useUserProfile();
  const { t } = useLanguage();
  const [bankAccount, setBankAccount] = useState('No account');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setErrorMsg(t.serverErrorMsg);
      return;
    }
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      setErrorMsg('No linked KAAFI bank account found. Please open or link an account first.');
    }, 450);
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-white">
      <KaafiHeader title={t.kaafiBalanceQuery} onBack={onBack} />
      <div
        className="app-scroll-region"
        style={{ padding: `${uCalc(4.8)} ${uCalc(3)} ${uCalc(8)}` }}
      >
        <KaafiAccountDropdown label={t.ebirrAccount} value={accountLabel} />
        <BankAccountRedDropdown value={bankAccount} onSelect={setBankAccount} />
        <KaafiSubmitButton label={t.submit} onClick={handleSubmit} width="92%" marginTopU={9} />
      </div>
      <EbirrLoaderOverlay visible={loading} />
      <KaafiErrorModal
        visible={Boolean(errorMsg)}
        message={errorMsg ?? ''}
        onClose={() => setErrorMsg(null)}
      />
    </div>
  );
}

function KaafiBankTransferScreen({
  title,
  onBack,
}: {
  title: string;
  onBack: () => void;
}) {
  const { accountLabel } = useUserProfile();
  const { t } = useLanguage();
  const [bankAccount, setBankAccount] = useState('No account');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setErrorMsg(t.serverErrorMsg);
      return;
    }
    if (!amount.trim()) {
      setErrorMsg(t.enterAmount);
      return;
    }
    const numAmount = parseFloat(amount.trim());
    if (!Number.isFinite(numAmount) || numAmount <= 5) {
      setErrorMsg(t.minAmountAlert);
      return;
    }
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      setErrorMsg('No linked KAAFI bank account found. Please link a bank account first.');
    }, 480);
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-white">
      <KaafiHeader title={title} onBack={onBack} />
      <div
        className="app-scroll-region"
        style={{ padding: `${uCalc(4.8)} ${uCalc(3)} ${uCalc(8)}` }}
      >
        <KaafiAccountDropdown label={t.ebirrAccount} value={accountLabel} />
        <BankAccountRedDropdown value={bankAccount} onSelect={setBankAccount} />

        <div style={{ marginTop: uCalc(6.8) }}>
          <input
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={t.amount}
            className="w-full border-0 bg-transparent outline-none"
            style={{
              borderBottom: `1.5px solid ${KAAFI_GREEN}`,
              paddingBottom: uCalc(2.1),
              color: '#111111',
              fontSize: uCalc(3.85),
            }}
          />
        </div>

        <div style={{ marginTop: uCalc(12) }}>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.description}
            className="w-full border-0 bg-transparent outline-none"
            style={{
              borderBottom: `1.5px solid ${KAAFI_GREEN}`,
              paddingBottom: uCalc(2.1),
              color: '#111111',
              fontSize: uCalc(3.85),
            }}
          />
        </div>

        <KaafiSubmitButton label={t.submit} onClick={handleSubmit} width="92%" marginTopU={12} />
      </div>
      <EbirrLoaderOverlay visible={loading} />
      <KaafiErrorModal
        visible={Boolean(errorMsg)}
        message={errorMsg ?? ''}
        onClose={() => setErrorMsg(null)}
      />
    </div>
  );
}

export function EbirrToBankScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  return <KaafiBankTransferScreen title={t.kaafiEbirrToBank} onBack={onBack} />;
}

export function BankToEbirrScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  return <KaafiBankTransferScreen title={t.kaafiBankToEbirr} onBack={onBack} />;
}

export function BankMiniStatementScreen({ onBack }: { onBack: () => void }) {
  const { accountLabel } = useUserProfile();
  const { t } = useLanguage();
  const [bankAccount, setBankAccount] = useState('No account');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setErrorMsg(t.serverErrorMsg);
      return;
    }
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      setErrorMsg('No linked KAAFI bank account found to retrieve a mini statement.');
    }, 480);
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-white">
      <KaafiHeader title={t.kaafiMiniStatement} onBack={onBack} />
      <div
        className="app-scroll-region"
        style={{ padding: `${uCalc(4.8)} ${uCalc(3)} ${uCalc(8)}` }}
      >
        <KaafiAccountDropdown label={t.ebirrAccount} value={accountLabel} />
        <BankAccountRedDropdown value={bankAccount} onSelect={setBankAccount} />

        <div style={{ marginTop: uCalc(9.2) }}>
          <input
            type="text"
            inputMode="numeric"
            value={bankAccountNumber}
            onChange={(e) => setBankAccountNumber(e.target.value)}
            placeholder={t.bankAccountNumber}
            className="w-full border-0 bg-transparent outline-none"
            style={{
              borderBottom: `1.5px solid ${KAAFI_GREEN}`,
              paddingBottom: uCalc(2.1),
              color: '#111111',
              fontSize: uCalc(3.65),
            }}
          />
        </div>

        <KaafiSubmitButton label={t.submit} onClick={handleSubmit} width="92%" marginTopU={6.5} />
      </div>
      <EbirrLoaderOverlay visible={loading} />
      <KaafiErrorModal
        visible={Boolean(errorMsg)}
        message={errorMsg ?? ''}
        onClose={() => setErrorMsg(null)}
      />
    </div>
  );
}

export function Ac2AcTransferScreen({ onBack }: { onBack: () => void }) {
  const { profile, findReceiverByAccount } = useUserProfile();
  const { t } = useLanguage();
  const { toast, showToast } = useToast();
  const [tab, setTab] = useState<'saved' | 'new'>('saved');
  const [beneficiaries, setBeneficiaries] = useState<KaafiBeneficiary[]>(() =>
    loadKaafiBeneficiaries(),
  );

  // NEW form state
  const [bank, setBank] = useState('KAAFIMF BANK');
  const [verifyAccount, setVerifyAccount] = useState('');
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [beneficiaryAccount, setBeneficiaryAccount] = useState('');
  const [sourceAccount, setSourceAccount] = useState('No account');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [descError, setDescError] = useState(false);
  const [saveBeneficiary, setSaveBeneficiary] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusModal, setStatusModal] = useState<{
    variant: EbirrStatusVariant;
    message: string;
  } | null>(null);

  const isOffline = () => typeof navigator !== 'undefined' && !navigator.onLine;

  const handleVerify = () => {
    if (isOffline()) {
      setStatusModal({ variant: 'error', message: t.serverErrorMsg });
      return;
    }
    const acct = verifyAccount.trim();
    if (!acct) {
      showToast(t.beneficiaryAccountNumber);
      return;
    }
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      const found = findReceiverByAccount(acct);
      const savedLocal = beneficiaries.find(
        (b) => b.account.trim().toLowerCase() === acct.toLowerCase(),
      );
      if (found) {
        setBeneficiaryName(found.name);
        setBeneficiaryAccount(found.account);
      } else if (savedLocal) {
        setBeneficiaryName(savedLocal.name);
        setBeneficiaryAccount(savedLocal.account);
      } else {
        setBeneficiaryName('');
        setBeneficiaryAccount(acct);
        showToast(t.receiverNotFound);
      }
    }, 580);
  };

  const handleSubmit = () => {
    if (isOffline()) {
      setStatusModal({ variant: 'error', message: t.serverErrorMsg });
      return;
    }
    const finalAcct = beneficiaryAccount.trim() || verifyAccount.trim();
    if (!finalAcct) {
      setStatusModal({ variant: 'error', message: t.beneficiaryAccountNumber });
      return;
    }
    if (!amount.trim()) {
      setStatusModal({ variant: 'error', message: t.enterAmount });
      return;
    }
    if (!description.trim()) {
      setDescError(true);
      return;
    }
    setDescError(false);
    const numAmount = parseFloat(amount.trim());
    if (!Number.isFinite(numAmount) || numAmount <= 5) {
      setStatusModal({ variant: 'alert', message: t.minAmountAlert });
      return;
    }
    setShowConfirm(true);
  };

  const handleConfirmSend = () => {
    if (isOffline()) {
      setShowConfirm(false);
      setStatusModal({ variant: 'error', message: t.serverErrorMsg });
      return;
    }
    const finalAcct = beneficiaryAccount.trim() || verifyAccount.trim();
    setShowConfirm(false);
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      setDescError(false);
      if (saveBeneficiary && beneficiaryName.trim()) {
        const exists = beneficiaries.some(
          (b) => b.account.toLowerCase() === finalAcct.toLowerCase(),
        );
        if (!exists) {
          const updated = [
            ...beneficiaries,
            {
              id: `kb-${Date.now()}`,
              name: beneficiaryName.trim(),
              account: finalAcct,
              bank,
            },
          ];
          setBeneficiaries(updated);
          saveKaafiBeneficiaries(updated);
        }
      }
      setAmount('');
      setDescription('');
      showToast(t.submitted);
    }, 1100);
  };

  const displayCurrency = profile.currency.trim() || 'ETB';
  const displayReceiver =
    beneficiaryName.trim() || beneficiaryAccount.trim() || verifyAccount.trim();

  return (
    <div className="relative flex h-full w-full flex-col bg-white">
      <KaafiHeader title={t.ac2acTransfer} onBack={onBack} />

      {/* SAVED / NEW tab bar */}
      <div
        className="flex shrink-0"
        style={{ height: uCalc(11.6), backgroundColor: '#f6f6f6' }}
      >
        <button
          type="button"
          onClick={() => setTab('saved')}
          className="flex-1 cursor-pointer border-0 bg-transparent font-bold uppercase focus:outline-none"
          style={{
            fontSize: uCalc(3.15),
            color: tab === 'saved' ? '#111111' : '#737373',
            borderBottom:
              tab === 'saved'
                ? `${uCalc(0.55)} solid ${KAAFI_GREEN}`
                : `${uCalc(0.55)} solid transparent`,
          }}
        >
          {t.savedTab}
        </button>
        <button
          type="button"
          onClick={() => setTab('new')}
          className="flex-1 cursor-pointer border-0 bg-transparent font-bold uppercase focus:outline-none"
          style={{
            fontSize: uCalc(3.15),
            color: tab === 'new' ? '#111111' : '#737373',
            borderBottom:
              tab === 'new'
                ? `${uCalc(0.55)} solid ${KAAFI_GREEN}`
                : `${uCalc(0.55)} solid transparent`,
          }}
        >
          {t.newTab}
        </button>
      </div>

      {tab === 'saved' ? (
        <div className="app-scroll-region no-scrollbar">
          <div
            className="text-center font-bold"
            style={{
              marginTop: uCalc(8.8),
              backgroundColor: '#f2f2f2',
              padding: `${uCalc(2.2)} ${uCalc(3)}`,
              color: '#111111',
              fontSize: uCalc(3.75),
            }}
          >
            {t.beneficiariesList}
          </div>
          <div
            className="grid font-bold"
            style={{
              gridTemplateColumns: '42% 58%',
              padding: `${uCalc(2.2)} ${uCalc(4.5)}`,
              color: '#111111',
              fontSize: uCalc(3.4),
            }}
          >
            <span>{t.nameLabel}</span>
            <span>{t.numberLabel}</span>
          </div>

          {beneficiaries.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setBank(item.bank);
                setVerifyAccount(item.account);
                setBeneficiaryAccount(item.account);
                setBeneficiaryName(item.name);
                setTab('new');
              }}
              className="grid w-full cursor-pointer border-0 border-t border-gray-200 bg-white text-left active:bg-gray-50 focus:outline-none"
              style={{
                gridTemplateColumns: '42% 58%',
                padding: `${uCalc(3.2)} ${uCalc(4.5)}`,
                color: '#1f2937',
                fontSize: uCalc(3.25),
              }}
            >
              <span className="truncate font-semibold">{item.name}</span>
              <span className="truncate">{item.account}</span>
            </button>
          ))}
        </div>
      ) : (
        <div
          className="app-scroll-region no-scrollbar"
          style={{ padding: `${uCalc(4.2)} ${uCalc(3.6)} ${uCalc(8)}` }}
        >
          {/* Select Bank */}
          <label
            className="block font-bold"
            style={{
              color: '#111111',
              fontSize: uCalc(3.65),
              marginBottom: uCalc(4.5),
            }}
          >
            {t.selectBank}
          </label>
          <div
            className="relative flex items-center justify-between"
            style={{
              borderBottom: `1.5px solid ${KAAFI_GREEN}`,
              paddingBottom: uCalc(2.4),
              paddingLeft: uCalc(1.6),
              paddingRight: uCalc(2.2),
            }}
          >
            <select
              value={bank}
              onChange={(e) => setBank(e.target.value)}
              className="w-full cursor-pointer appearance-none border-0 bg-transparent font-bold focus:outline-none"
              style={{ color: '#111111', fontSize: uCalc(3.35) }}
            >
              <option value="KAAFIMF BANK">KAAFIMF BANK</option>
            </select>
            <GreenChevron />
          </div>

          {/* Beneficiary Account Number + Contacts icon */}
          <div
            className="flex items-end"
            style={{
              marginTop: uCalc(4.5),
              gap: uCalc(3),
              borderBottom: `1.5px solid ${KAAFI_GREEN}`,
              paddingBottom: uCalc(1.6),
            }}
          >
            <input
              type="text"
              inputMode="numeric"
              value={verifyAccount}
              onChange={(e) => setVerifyAccount(e.target.value)}
              placeholder={t.beneficiaryAccountNumber}
              className="flex-1 border-0 bg-transparent outline-none"
              style={{ color: '#111111', fontSize: uCalc(3.6) }}
            />
            <button
              type="button"
              onClick={() => showToast(t.beneficiaryAccountNumber)}
              aria-label="Contacts"
              className="cursor-pointer border-0 bg-transparent p-0 focus:outline-none"
            >
              <ContactsIcon />
            </button>
          </div>

          {/* Verify Receiver */}
          <KaafiSubmitButton
            label={t.verifyReceiver}
            onClick={handleVerify}
            width="68%"
            marginTopU={6.8}
          />

          {/* Beneficiary Name */}
          <div style={{ marginTop: uCalc(9.2) }}>
            <input
              type="text"
              value={beneficiaryName}
              onChange={(e) => setBeneficiaryName(e.target.value)}
              placeholder={t.beneficiaryName}
              className="w-full border-0 bg-transparent outline-none"
              style={{
                borderBottom: `1.5px solid ${KAAFI_GREEN}`,
                paddingBottom: uCalc(2.1),
                color: '#111111',
                fontSize: uCalc(3.8),
              }}
            />
          </div>

          {/* Beneficiary Account Number (second field) */}
          <div style={{ marginTop: uCalc(8.6) }}>
            <input
              type="text"
              inputMode="numeric"
              value={beneficiaryAccount}
              onChange={(e) => setBeneficiaryAccount(e.target.value)}
              placeholder={t.beneficiaryAccountNumber}
              className="w-full border-0 bg-transparent outline-none"
              style={{
                borderBottom: `1.5px solid ${KAAFI_GREEN}`,
                paddingBottom: uCalc(2.1),
                color: '#111111',
                fontSize: uCalc(3.8),
              }}
            />
          </div>

          {/* Source account dropdown (No account) */}
          <div
            className="relative flex items-center justify-between"
            style={{
              marginTop: uCalc(6.5),
              borderBottom: `1.5px solid ${KAAFI_GREEN}`,
              paddingBottom: uCalc(2.8),
              paddingLeft: uCalc(1.6),
              paddingRight: uCalc(2.2),
            }}
          >
            <select
              value={sourceAccount}
              onChange={(e) => setSourceAccount(e.target.value)}
              className="w-full cursor-pointer appearance-none border-0 bg-transparent font-bold focus:outline-none"
              style={{ color: '#111111', fontSize: uCalc(3.3) }}
            >
              <option value="No account">{t.noAccount}</option>
            </select>
            <GreenChevron />
          </div>

          {/* Amount */}
          <div style={{ marginTop: uCalc(8.5) }}>
            <input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={t.amount}
              className="w-full border-0 bg-transparent outline-none"
              style={{
                borderBottom: `1.5px solid ${KAAFI_GREEN}`,
                paddingBottom: uCalc(2.1),
                color: '#111111',
                fontSize: uCalc(3.8),
              }}
            />
          </div>

          {/* Description */}
          <div style={{ marginTop: uCalc(9.2) }}>
            {descError && (
              <div
                className="font-normal"
                style={{
                  color: '#dc3516',
                  fontSize: uCalc(2.7),
                  marginBottom: uCalc(0.6),
                }}
              >
                {t.description}
              </div>
            )}
            <input
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (descError && e.target.value.trim().length > 0) {
                  setDescError(false);
                }
              }}
              placeholder={t.description}
              className="w-full border-0 bg-transparent outline-none"
              style={{
                borderBottom: `1.5px solid ${descError ? '#dc3516' : KAAFI_GREEN}`,
                paddingBottom: uCalc(2.1),
                color: '#111111',
                fontSize: uCalc(3.8),
              }}
            />
            {descError && (
              <div
                className="font-bold"
                style={{
                  marginTop: uCalc(1.1),
                  color: '#dc3516',
                  fontSize: uCalc(2.6),
                }}
              >
                {t.fieldRequired}
              </div>
            )}
          </div>

          {/* save beneficiary checkbox */}
          <label
            className="flex cursor-pointer items-center select-none"
            style={{ marginTop: uCalc(6.4), gap: uCalc(2.4) }}
          >
            <input
              type="checkbox"
              checked={saveBeneficiary}
              onChange={(e) => setSaveBeneficiary(e.target.checked)}
              className="cursor-pointer accent-[#3fa151]"
              style={{ width: uCalc(4.4), height: uCalc(4.4) }}
            />
            <span className="font-bold" style={{ color: '#111111', fontSize: uCalc(3.3) }}>
              {t.saveBeneficiary}
            </span>
          </label>

          {/* Submit */}
          <KaafiSubmitButton label={t.submit} onClick={handleSubmit} width="68%" marginTopU={6.5} />
        </div>
      )}

      <BankConfirmDialog
        visible={showConfirm}
        currency={displayCurrency}
        amount={amount.trim()}
        receiverName={displayReceiver}
        accountNumber={beneficiaryAccount.trim() || verifyAccount.trim()}
        bankName={bank}
        onCancel={() => setShowConfirm(false)}
        onConfirm={handleConfirmSend}
      />
      <EbirrLoaderOverlay visible={loading} />
      <EbirrStatusModal
        visible={Boolean(statusModal)}
        variant={statusModal?.variant ?? 'alert'}
        message={statusModal?.message ?? ''}
        onClose={() => setStatusModal(null)}
      />
      <ToastOverlay message={toast} />
    </div>
  );
}

const EXCHANGE_RATES_LIST: ReadonlyArray<{ code: string; name: string }> = [
  { code: 'USD', name: 'USD' },
  { code: 'NOK', name: 'NORWAY-Norwegian Krone' },
  { code: 'DKK', name: 'DENMARK-Danish Krone' },
  { code: 'DJF', name: 'DJIBOUTI-Djibouti Franc' },
  { code: 'CAD', name: 'CANADA-Canadian Dollar' },
  { code: 'KES', name: 'KENYA-Kenyan Shilling' },
  { code: 'JPY', name: 'JAPAN-Yen' },
  { code: 'INR', name: 'INDIA-Indian Rupee' },
  { code: 'ZAR', name: 'SOUTH AFRICA-Rand' },
  { code: 'AED', name: 'UNITED ARAB EMIRATES-UAE Dirham' },
  { code: 'EUR', name: 'EUROPEAN UNION-Euro' },
  { code: 'SAR', name: 'SAUDI ARABIA-Saudi Riyal' },
  { code: 'CNY', name: 'CHINA-Yuan Renminbi' },
  { code: 'GBP', name: 'JERSEY-Pound Sterling' },
];

export function ExchangeRatesScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [enquireLoading, setEnquireLoading] = useState(false);
  const { toast, showToast } = useToast();

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 450);
    return () => window.clearTimeout(timer);
  }, []);

  const handleEnquire = (code: string) => {
    setEnquireLoading(true);
    window.setTimeout(() => {
      setEnquireLoading(false);
      showToast(`${code} ${t.submitted}`);
    }, 450);
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-white">
      <KaafiHeader title={t.kaafiExchangeRates} onBack={onBack} />

      {/* Column headers */}
      <div
        className="flex shrink-0 items-center font-bold"
        style={{
          padding: `${uCalc(2.5)} ${uCalc(3.8)} ${uCalc(1.6)}`,
          color: '#111111',
          fontSize: uCalc(3.25),
        }}
      >
        <span style={{ width: uCalc(14.5) }}>{t.codeLabel}</span>
        <span className="flex-1">{t.nameLabel}</span>
      </div>

      <div className="app-scroll-region no-scrollbar">
        {!loading &&
          EXCHANGE_RATES_LIST.map((row) => (
            <div
              key={row.code}
              className="flex items-center"
              style={{
                padding: `${uCalc(1.75)} ${uCalc(3.8)}`,
                minHeight: uCalc(15.2),
              }}
            >
              <span
                className="shrink-0 font-bold"
                style={{
                  width: uCalc(14),
                  color: '#111111',
                  fontSize: uCalc(3.35),
                }}
              >
                {row.code}
              </span>
              <span
                className="flex-1 pr-2 font-bold leading-snug"
                style={{
                  color: '#111111',
                  fontSize: uCalc(3.2),
                }}
              >
                {row.name}
              </span>
              <button
                type="button"
                onClick={() => handleEnquire(row.code)}
                className="shrink-0 cursor-pointer border-0 font-bold text-white transition-opacity active:opacity-80 focus:outline-none"
                style={{
                  width: uCalc(21.4),
                  height: uCalc(11.4),
                  backgroundColor: KAAFI_GREEN,
                  fontSize: uCalc(3.4),
                  borderRadius: uCalc(0.6),
                  boxShadow: '0 2px 4px rgba(0, 0, 0, 0.18)',
                }}
              >
                {t.enquire}
              </button>
            </div>
          ))}
      </div>

      {/* Matches screenshot 161427 green orbiting dots loader */}
      <EbirrLoaderOverlay visible={loading || enquireLoading} color={KAAFI_GREEN} />
      <ToastOverlay message={toast} />
    </div>
  );
}

interface OpenAccountFormState {
  fullName: string;
  motherName: string;
  dob: string;
  pob: string;
  sex: string;
  maritalStatus: string;
  jobStatus: string;
  employerName: string;
  jobLocation: string;
  jobType: string;
  jobTitle: string;
  purpose: string;
  incomeSource: string;
  taxCountry: string;
  taxNumber: string;
}

const EMPTY_OPEN_FORM: OpenAccountFormState = {
  fullName: '',
  motherName: '',
  dob: '',
  pob: '',
  sex: '',
  maritalStatus: '',
  jobStatus: '',
  employerName: '',
  jobLocation: '',
  jobType: '',
  jobTitle: '',
  purpose: '',
  incomeSource: '',
  taxCountry: '',
  taxNumber: '',
};

function MintTextField({
  label,
  value,
  onChange,
  helper,
  helperColor = '#555555',
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  helper?: string;
  helperColor?: string;
}) {
  return (
    <div style={{ marginBottom: uCalc(3.2) }}>
      <label
        className="block"
        style={{
          color: '#737373',
          fontSize: uCalc(3.15),
          marginBottom: uCalc(0.9),
        }}
      >
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded bg-white outline-none"
        style={{
          height: uCalc(7.5),
          border: `1px solid ${KAAFI_MINT}`,
          padding: `0 ${uCalc(2.4)}`,
          color: '#222222',
          fontSize: uCalc(3.15),
        }}
      />
      {helper && (
        <div
          style={{
            marginTop: uCalc(0.6),
            color: helperColor,
            fontSize: uCalc(2.55),
          }}
        >
          {helper}
        </div>
      )}
    </div>
  );
}

function MintSelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: ReadonlyArray<string>;
}) {
  const { t } = useLanguage();
  return (
    <div style={{ marginBottom: uCalc(3.2) }}>
      <label
        className="block"
        style={{
          color: '#737373',
          fontSize: uCalc(3.15),
          marginBottom: uCalc(0.9),
        }}
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full cursor-pointer appearance-none rounded bg-white outline-none"
          style={{
            height: uCalc(7.5),
            border: `1px solid ${KAAFI_MINT}`,
            paddingLeft: uCalc(2.4),
            paddingRight: uCalc(7),
            color: value ? '#222222' : '#7a7a7a',
            fontSize: uCalc(3.15),
          }}
        >
          <option value="">{t.selectOption}</option>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
        <svg
          viewBox="0 0 12 8"
          className="pointer-events-none absolute"
          style={{
            right: uCalc(2.2),
            width: uCalc(2.4),
            height: uCalc(1.6),
          }}
        >
          <path
            d="M1.5 1.5L6 6L10.5 1.5"
            fill="none"
            stroke="#555555"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}

export function OpenKaafiAccountScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<OpenAccountFormState>(EMPTY_OPEN_FORM);
  const { toast, showToast } = useToast();

  const update = (key: keyof OpenAccountFormState) => (val: string) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleNext = () => {
    if (!form.fullName.trim()) {
      showToast(t.fillAllFields);
      return;
    }
    showToast(t.submitted);
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-[#f9fafb]">
      <KaafiHeader title={t.openKaafiTitle} onBack={onBack} />

      <div className="app-scroll-region no-scrollbar flex flex-col">
        {/* Emerald Hero Banner */}
        <div
          className="shrink-0"
          style={{
            backgroundColor: KAAFI_MINT,
            padding: `${uCalc(12.5)} ${uCalc(3.6)} ${uCalc(12)}`,
          }}
        >
          <h2
            className="m-0 font-bold text-white"
            style={{ fontSize: uCalc(5.2), lineHeight: 1.25 }}
          >
            {step === 1 ? t.openKaafiHero : t.openNewAccountHero}
          </h2>
        </div>

        {/* Overlapping White Card */}
        <div
          className="relative flex-1"
          style={{
            marginTop: uCalc(-6.4),
            padding: `0 ${uCalc(3.6)} ${uCalc(6)}`,
          }}
        >
          <div
            className="rounded-lg bg-white"
            style={{
              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.12)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                padding: `${uCalc(4.6)} ${uCalc(3.8)} ${uCalc(3.6)}`,
                borderBottom: '1px solid #eceff1',
                color: '#5c6670',
                fontSize: uCalc(3.9),
              }}
            >
              {step === 1 ? t.instructions : t.personalDetails}
            </div>

            {step === 1 ? (
              <div
                style={{
                  padding: `${uCalc(8.5)} ${uCalc(8.8)} ${uCalc(10)}`,
                  color: '#5f6368',
                  fontSize: uCalc(3.25),
                  lineHeight: 1.48,
                }}
              >
                <p className="m-0" style={{ marginBottom: uCalc(5.5) }}>
                  {t.kaafiInstr1}
                </p>
                <p className="m-0" style={{ marginBottom: uCalc(5.5) }}>
                  {t.kaafiInstr2}
                </p>
                <p className="m-0" style={{ marginBottom: uCalc(28) }}>
                  {t.kaafiInstr3}
                </p>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="cursor-pointer rounded-full border-0 font-semibold text-white transition-opacity active:opacity-85 focus:outline-none"
                    style={{
                      width: uCalc(24.2),
                      height: uCalc(9.8),
                      backgroundColor: KAAFI_MINT,
                      fontSize: uCalc(3.35),
                    }}
                  >
                    {t.startBtn}
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ padding: `${uCalc(5.2)} ${uCalc(8.8)} ${uCalc(8.5)}` }}>
                <MintTextField
                  label={t.fullNameLabel}
                  value={form.fullName}
                  onChange={update('fullName')}
                  helper={t.fullNameHint}
                  helperColor="#e51c23"
                />
                <MintTextField
                  label={t.motherNameLabel}
                  value={form.motherName}
                  onChange={update('motherName')}
                />
                <MintTextField
                  label={t.dobLabel}
                  value={form.dob}
                  onChange={update('dob')}
                  helper={t.dobHint}
                />
                <MintTextField
                  label={t.pobLabel}
                  value={form.pob}
                  onChange={update('pob')}
                />
                <MintSelectField
                  label={t.sexLabel}
                  value={form.sex}
                  onChange={update('sex')}
                  options={[t.male, t.female]}
                />
                <MintSelectField
                  label={t.maritalStatusLabel}
                  value={form.maritalStatus}
                  onChange={update('maritalStatus')}
                  options={['Single', 'Married', 'Divorced', 'Widowed']}
                />

                <div style={{ height: uCalc(8.5) }} />

                <MintSelectField
                  label={t.jobStatusLabel}
                  value={form.jobStatus}
                  onChange={update('jobStatus')}
                  options={['Employed', 'Self-Employed', 'Student', 'Unemployed']}
                />
                <MintTextField
                  label={t.employerNameLabel}
                  value={form.employerName}
                  onChange={update('employerName')}
                />
                <MintTextField
                  label={t.jobLocationLabel}
                  value={form.jobLocation}
                  onChange={update('jobLocation')}
                />
                <MintTextField
                  label={t.jobTypeLabel}
                  value={form.jobType}
                  onChange={update('jobType')}
                />
                <MintTextField
                  label={t.jobTitleLabel}
                  value={form.jobTitle}
                  onChange={update('jobTitle')}
                />
                <MintTextField
                  label={t.purposeLabel}
                  value={form.purpose}
                  onChange={update('purpose')}
                />
                <MintTextField
                  label={t.sourceIncomeLabel}
                  value={form.incomeSource}
                  onChange={update('incomeSource')}
                />
                <MintTextField
                  label={t.taxCountryLabel}
                  value={form.taxCountry}
                  onChange={update('taxCountry')}
                />
                <MintTextField
                  label={t.taxNumberLabel}
                  value={form.taxNumber}
                  onChange={update('taxNumber')}
                />

                <div
                  className="flex items-center justify-between"
                  style={{ marginTop: uCalc(5.2) }}
                >
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="cursor-pointer rounded-full border-0 font-semibold text-white transition-opacity active:opacity-85 focus:outline-none"
                    style={{
                      width: uCalc(24.2),
                      height: uCalc(9.8),
                      backgroundColor: KAAFI_MINT,
                      fontSize: uCalc(3.35),
                    }}
                  >
                    {t.backBtn}
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="cursor-pointer rounded-full border-0 font-semibold text-white transition-opacity active:opacity-85 focus:outline-none"
                    style={{
                      width: uCalc(24.2),
                      height: uCalc(9.8),
                      backgroundColor: KAAFI_MINT,
                      fontSize: uCalc(3.35),
                    }}
                  >
                    {t.next}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom footer */}
        <div
          className="mt-auto shrink-0 bg-white text-center"
          style={{
            borderTop: '1px solid #eef0f2',
            padding: `${uCalc(5.2)} ${uCalc(3)} ${uCalc(6.4)}`,
            color: '#555555',
            fontSize: uCalc(2.95),
          }}
        >
          2024, By{' '}
          <span style={{ color: '#1a73e8' }}>Kaafi Micro Finance</span>
        </div>
      </div>

      <ToastOverlay message={toast} />
    </div>
  );
}
