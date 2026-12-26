'use client';
import QRCode from 'qrcode';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { EbirrLoaderOverlay } from '../components/EbirrLoader';
import { uCalc } from '../components/PngSlice';
import { useLanguage } from '../context/LanguageContext';
import { useUserProfile } from '../context/UserProfileContext';
import { getLoginPin, getUssdPin, setLoginPin, setUssdPin } from '../utils/pinStorage';

const BRAND_GREEN = '#3fa151';
const BUTTON_BLUE = '#1057a2';
const SHARE_CYAN = '#00aeef';

export type SettingsSubRouteId =
  | 'verifayda-auth'
  | 'verify-friend'
  | 'account-qr'
  | 'transaction-qr'
  | 'fuel-payment'
  | 'fuel-pay-bill'
  | 'fuel-my-cars'
  | 'referrals'
  | 'security'
  | 'security-change-password'
  | 'security-change-ussd-pin'
  | 'security-change-email'
  | 'security-notifications'
  | 'share-app'
  | 'about-ebirr';

// ---------------------------------------------------------------------------
// Shared Primitives
// ---------------------------------------------------------------------------
function SubHeader({
  title,
  onBack,
  backgroundColor = BRAND_GREEN,
  centered = false,
}: {
  title: string;
  onBack: () => void;
  backgroundColor?: string;
  centered?: boolean;
}) {
  return (
    <header
      className="relative flex shrink-0 items-center"
      style={{
        height: uCalc(13.61),
        backgroundColor,
        paddingLeft: uCalc(2.5),
        paddingRight: uCalc(2.5),
        zIndex: 10,
      }}
    >
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="flex shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-opacity active:opacity-60 focus:outline-none"
        style={{ width: uCalc(10), height: uCalc(10), zIndex: 2 }}
      >
        <svg
          viewBox="0 0 24 24"
          style={{ width: uCalc(6.2), height: uCalc(6.2) }}
          aria-hidden="true"
        >
          <path
            d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"
            fill="#ffffff"
          />
        </svg>
      </button>
      <h1
        className={
          centered
            ? 'pointer-events-none absolute inset-x-0 m-0 truncate text-center font-medium'
            : 'm-0 truncate font-bold'
        }
        style={{
          color: '#ffffff',
          fontSize: centered ? uCalc(4.2) : uCalc(4.6),
          lineHeight: 1.2,
          marginLeft: centered ? 0 : uCalc(4),
          paddingLeft: centered ? uCalc(14) : 0,
          paddingRight: centered ? uCalc(14) : 0,
        }}
      >
        {title}
      </h1>
    </header>
  );
}

function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 1800);
  };
  return { toast, showToast };
}

function ToastBar({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      className="pointer-events-none absolute inset-x-0 flex justify-center"
      style={{ bottom: uCalc(8), zIndex: 40 }}
    >
      <div
        className="rounded-lg px-4 py-2 font-medium"
        style={{
          backgroundColor: 'rgba(17, 24, 39, 0.88)',
          color: '#ffffff',
          fontSize: uCalc(3.2),
        }}
      >
        {message}
      </div>
    </div>
  );
}

function BlueSubmitButton({
  label,
  onClick,
  type = 'submit',
  backgroundColor = BUTTON_BLUE,
}: {
  label: string;
  onClick?: () => void;
  type?: 'submit' | 'button';
  backgroundColor?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      className="w-full cursor-pointer border-0 font-bold transition-opacity active:opacity-80 focus:outline-none"
      style={{
        height: uCalc(11.6),
        borderRadius: uCalc(1.6),
        backgroundColor,
        color: '#ffffff',
        fontSize: uCalc(3.6),
        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
      }}
    >
      {label}
    </button>
  );
}

function GreenUnderlineInput({
  placeholder,
  value,
  onChange,
  type = 'text',
  inputMode = 'text',
  rightSlot,
}: {
  placeholder: string;
  value: string;
  onChange: (next: string) => void;
  type?: 'text' | 'password' | 'tel' | 'email';
  inputMode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email';
  rightSlot?: ReactNode;
}) {
  return (
    <div
      className="flex w-full items-center"
      style={{
        borderBottom: `1.5px solid ${BRAND_GREEN}`,
        height: uCalc(10.5),
        gap: uCalc(2),
      }}
    >
      <input
        type={type}
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 border-0 bg-transparent p-0 font-normal outline-none placeholder:text-[#969696]"
        style={{
          color: '#111111',
          caretColor: BRAND_GREEN,
          fontSize: uCalc(3.8),
        }}
      />
      {rightSlot}
    </div>
  );
}

function AccountSelectBox({ label }: { label: string }) {
  const { t } = useLanguage();
  return (
    <div className="flex w-full flex-col" style={{ gap: uCalc(2.2) }}>
      <span
        className="font-bold"
        style={{ color: '#000000', fontSize: uCalc(3.45) }}
      >
        {t.ebirrAccount}
      </span>
      <div
        className="relative flex w-full items-center justify-between"
        style={{
          borderBottom: `1.5px solid ${BRAND_GREEN}`,
          height: uCalc(10.5),
          paddingLeft: uCalc(2.5),
          paddingRight: uCalc(3),
        }}
      >
        <span
          className="truncate font-bold"
          style={{ color: '#000000', fontSize: uCalc(3.35) }}
        >
          {label}
        </span>
        <svg
          viewBox="0 0 16 10"
          style={{ width: uCalc(2.8), height: uCalc(1.8) }}
          aria-hidden="true"
        >
          <path d="M2 2l6 6 6-6H2z" fill={BRAND_GREEN} />
        </svg>
      </div>
    </div>
  );
}

function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
  ariaLabel,
}: {
  checked: boolean;
  onChange?: (next: boolean) => void;
  disabled?: boolean;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => {
        if (!disabled && onChange) onChange(!checked);
      }}
      className="relative flex shrink-0 cursor-pointer items-center border-0 bg-transparent p-0 transition-opacity disabled:cursor-not-allowed focus:outline-none"
      style={{
        width: uCalc(11.6),
        height: uCalc(6.4),
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <span
        className="block w-full rounded-full transition-colors"
        style={{
          height: uCalc(4.2),
          backgroundColor: checked ? '#9fd3a8' : '#b8b8b8',
        }}
      />
      <span
        className="absolute rounded-full transition-all"
        style={{
          width: uCalc(6),
          height: uCalc(6),
          left: checked ? uCalc(5.6) : 0,
          backgroundColor: checked ? BRAND_GREEN : '#f3f4f6',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.28)',
        }}
      />
    </button>
  );
}

function QrCodeImage({ value, sizeU = 78 }: { value: string; sizeU?: number }) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value || 'ebirr', {
      width: 560,
      margin: 1,
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        // ignore QR errors
      });
    return () => {
      active = false;
    };
  }, [value]);

  return (
    <div
      className="flex items-center justify-center bg-white"
      style={{ width: uCalc(sizeU), height: uCalc(sizeU) }}
    >
      {dataUrl ? (
        <img
          src={dataUrl}
          alt="QR Code"
          className="h-full w-full object-contain"
          style={{ imageRendering: 'pixelated' }}
        />
      ) : null}
    </div>
  );
}

function QrScanIcon({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Scan QR"
      className="flex shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-opacity active:opacity-60 focus:outline-none"
      style={{ width: uCalc(9), height: uCalc(9) }}
    >
      <svg
        viewBox="0 0 24 24"
        style={{ width: uCalc(7.5), height: uCalc(7.5) }}
        aria-hidden="true"
      >
        <path
          d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm10-2h2v2h-2v-2zm2 2h2v2h-2v-2zm-2 2h2v2h-2v-2zm4-4h2v2h-2v-2zm0 4h2v4h-2v-4zm-4 2h2v2h-2v-2zm2-2h2v2h-2v-2z"
          fill={BUTTON_BLUE}
        />
      </svg>
    </button>
  );
}

// ---------------------------------------------------------------------------
// 1. VeriFayda 2.0 Screen (Screenshot_20261225-155039_Ebirr)
// ---------------------------------------------------------------------------
const FAYDA_LANGS = ['ENG', 'አማ', 'AFA', 'SOM'] as const;

export function VeriFaydaAuthScreen({ onBack }: { onBack: () => void }) {
  const [fan, setFan] = useState('');
  const [darkMode, setDarkMode] = useState(false);
  const [langIdx, setLangIdx] = useState(0);
  const [showInfo, setShowInfo] = useState(false);
  const { toast, showToast } = useToast();

  const formattedFan = fan.replace(/\D/g, '').slice(0, 16);
  const displayFan = formattedFan.replace(/(\d{4})(?=\d)/g, '$1 ');
  const ready = formattedFan.length >= 12;

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden"
      style={{
        background: darkMode
          ? 'linear-gradient(180deg, #071926 0%, #0d2b40 50%, #0a2233 100%)'
          : 'linear-gradient(180deg, #093d5d 0%, #175c81 48%, #21668d 100%)',
      }}
    >
      {/* Subtle curved arc lines */}
      <svg
        viewBox="0 0 720 1529"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <circle cx="140" cy="180" r="260" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="42" />
        <circle cx="580" cy="460" r="320" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="42" />
        <circle cx="240" cy="1080" r="360" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="42" />
        <circle cx="640" cy="1380" r="280" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="42" />
      </svg>

      {/* Top bar: back button (invisible-feel subtle) + ENG pill */}
      <div
        className="relative flex items-center justify-between"
        style={{ padding: uCalc(4), paddingTop: uCalc(5), zIndex: 2 }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="flex cursor-pointer items-center justify-center rounded-full border-0 bg-white/10 p-0 transition-opacity active:opacity-70 focus:outline-none"
          style={{ width: uCalc(9.5), height: uCalc(9.5) }}
        >
          <svg viewBox="0 0 24 24" style={{ width: uCalc(5.2), height: uCalc(5.2) }} aria-hidden="true">
            <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" fill="#ffffff" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => setLangIdx((i) => (i + 1) % FAYDA_LANGS.length)}
          className="flex cursor-pointer items-center rounded-xl border transition-opacity active:opacity-75 focus:outline-none"
          style={{
            gap: uCalc(2),
            paddingLeft: uCalc(3.2),
            paddingRight: uCalc(3.2),
            height: uCalc(9.2),
            backgroundColor: 'rgba(255,255,255,0.08)',
            borderColor: 'rgba(255,255,255,0.22)',
            color: '#ffffff',
            fontSize: uCalc(3.2),
          }}
        >
          <span style={{ color: '#f5b841', fontSize: uCalc(3.6) }}>文</span>
          <span className="font-semibold tracking-wide">{FAYDA_LANGS[langIdx]}</span>
          <span style={{ fontSize: uCalc(2.6), opacity: 0.85 }}>▾</span>
        </button>
      </div>

      {/* Center content */}
      <div
        className="relative flex flex-1 flex-col items-center justify-center"
        style={{
          paddingLeft: uCalc(6.5),
          paddingRight: uCalc(6.5),
          marginTop: uCalc(-10),
          zIndex: 2,
        }}
      >
        {/* Partner logos row */}
        <div className="flex items-center justify-center" style={{ gap: uCalc(4.5) }}>
          <div
            className="flex items-center justify-center rounded-2xl border"
            style={{
              width: uCalc(20),
              height: uCalc(20),
              backgroundColor: 'rgba(255,255,255,0.14)',
              borderColor: 'rgba(255,255,255,0.22)',
            }}
          >
            <div
              className="flex flex-col items-center justify-center rounded-md"
              style={{
                width: uCalc(11.6),
                height: uCalc(11.6),
                backgroundColor: '#049b39',
              }}
            >
              <span
                className="font-black leading-none text-white"
                style={{ fontSize: uCalc(6) }}
              >
                e
              </span>
              <span
                className="font-bold leading-none text-white"
                style={{ fontSize: uCalc(2.1) }}
              >
                ebirr
              </span>
            </div>
          </div>

          <div
            className="flex flex-col items-center justify-center font-bold tracking-widest text-white/80"
            style={{ fontSize: uCalc(3.8), lineHeight: 0.9 }}
          >
            <span>»»»»</span>
            <span>««««</span>
          </div>

          <div
            className="flex items-center justify-center rounded-2xl border"
            style={{
              width: uCalc(20),
              height: uCalc(20),
              backgroundColor: 'rgba(255,255,255,0.14)',
              borderColor: 'rgba(255,255,255,0.22)',
            }}
          >
            <svg viewBox="0 0 64 64" style={{ width: uCalc(12.8), height: uCalc(12.8) }} aria-hidden="true">
              <circle cx="28" cy="28" r="22" fill="#0d4f6b" />
              <path
                d="M18 26c0-5.5 4.5-10 10-10s10 4.5 10 10m-16 0c0-3.3 2.7-6 6-6s6 2.7 6 6m-10 0c0-1.1.9-2 2-2s2 .9 2 2"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="42" cy="40" r="12" fill="#ea7a2a" />
              <text
                x="42"
                y="45"
                textAnchor="middle"
                fill="#0d4f6b"
                fontWeight="900"
                fontSize="16"
                fontFamily="sans-serif"
              >
                e
              </text>
            </svg>
          </div>
        </div>

        <p
          className="m-0 font-semibold"
          style={{
            marginTop: uCalc(5.5),
            color: '#f2b749',
            fontSize: uCalc(2.9),
          }}
        >
          Service Authentication Request
        </p>
        <h1
          className="m-0 text-center font-extrabold text-white"
          style={{
            marginTop: uCalc(2.4),
            fontSize: uCalc(4.2),
            lineHeight: 1.25,
          }}
        >
          Kaafi Micro Finance Institution Share Company
        </h1>

        {/* Frosted input card */}
        <div
          className="w-full rounded-3xl border"
          style={{
            marginTop: uCalc(9.5),
            padding: uCalc(5.2),
            backgroundColor: darkMode
              ? 'rgba(255, 255, 255, 0.14)'
              : 'rgba(218, 236, 248, 0.78)',
            borderColor: 'rgba(255, 255, 255, 0.65)',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.18)',
          }}
        >
          <div className="flex items-center justify-between" style={{ gap: uCalc(2) }}>
            <span
              className="font-bold"
              style={{
                color: darkMode ? '#ffffff' : '#0b1721',
                fontSize: uCalc(3.35),
              }}
            >
              Enter Identification Number
            </span>
            <span
              className="flex shrink-0 items-center rounded-full bg-white font-semibold"
              style={{
                gap: uCalc(1.2),
                paddingLeft: uCalc(2.6),
                paddingRight: uCalc(2.6),
                height: uCalc(6.4),
                color: '#1f2937',
                fontSize: uCalc(2.4),
              }}
            >
              <span style={{ color: '#2b82b8' }}>💬</span>
              Code (OTP)
            </span>
          </div>

          <div
            className="flex items-center"
            style={{ marginTop: uCalc(4.5), gap: uCalc(2) }}
          >
            <span
              className="font-bold"
              style={{
                color: darkMode ? '#e5e7eb' : '#111827',
                fontSize: uCalc(2.9),
              }}
            >
              FAN/FCN
            </span>
            <button
              type="button"
              onClick={() => setShowInfo((p) => !p)}
              aria-label="FAN/FCN info"
              className="flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border-0 p-0 text-[10px] font-bold text-white focus:outline-none"
              style={{ backgroundColor: '#9ca3af' }}
            >
              i
            </button>
          </div>
          {showInfo && (
            <p
              className="m-0"
              style={{
                marginTop: uCalc(1),
                color: darkMode ? '#cbd5e1' : '#334155',
                fontSize: uCalc(2.45),
              }}
            >
              Enter your 16-digit Fayda Alias Number (FAN) or FCN.
            </p>
          )}

          {/* Input + Scan QR row */}
          <div
            className="flex w-full overflow-hidden rounded-xl"
            style={{
              marginTop: uCalc(2.2),
              height: uCalc(12.2),
            }}
          >
            <input
              type="text"
              inputMode="numeric"
              value={displayFan}
              onChange={(e) => setFan(e.target.value)}
              placeholder="1234 1234 1234 1234"
              className="min-w-0 flex-1 border-0 bg-white font-medium outline-none placeholder:text-[#9ca3af]"
              style={{
                paddingLeft: uCalc(3.6),
                paddingRight: uCalc(2.4),
                color: '#111827',
                fontSize: uCalc(3.35),
                letterSpacing: '0.04em',
              }}
            />
            <button
              type="button"
              onClick={() => showToast('Scan Fayda QR')}
              className="flex shrink-0 cursor-pointer items-center justify-center border-0 font-bold transition-opacity active:opacity-75 focus:outline-none"
              style={{
                width: uCalc(22.5),
                gap: uCalc(1.5),
                backgroundColor: '#e5f1f8',
                color: '#1875a8',
                fontSize: uCalc(2.85),
              }}
            >
              <svg viewBox="0 0 24 24" style={{ width: uCalc(4), height: uCalc(4) }} aria-hidden="true">
                <path
                  d="M3 3h7v7H3V3zm2 2v3h3V5H5zm9-2h7v7h-7V3zm2 2v3h3V5h-3zM3 14h7v7H3v-7zm2 2v3h3v-3H5zm9-2h2v2h-2v-2zm3 0h4v4h-2v-2h-2v-2zm-3 4h4v3h-4v-3zm5 1h2v2h-2v-2z"
                  fill="#1875a8"
                />
              </svg>
              Scan QR
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!ready) {
                showToast('Enter valid FAN/FCN');
              } else {
                showToast('OTP requested');
              }
            }}
            className="w-full cursor-pointer rounded-xl border-0 font-bold transition-opacity active:opacity-80 focus:outline-none"
            style={{
              marginTop: uCalc(4.8),
              height: uCalc(11.4),
              backgroundColor: ready ? '#e6a825' : '#cfc58d',
              color: ready ? '#111827' : '#57534e',
              fontSize: uCalc(3.25),
            }}
          >
            Get One-Time Code (OTP) →
          </button>
        </div>
      </div>

      {/* Footer */}
      <div
        className="relative flex items-center justify-center"
        style={{
          paddingBottom: uCalc(4.8),
          paddingLeft: uCalc(4),
          paddingRight: uCalc(4),
          zIndex: 2,
        }}
      >
        <div className="flex items-center" style={{ gap: uCalc(1.6) }}>
          <span
            className="font-normal text-white/80"
            style={{ fontSize: uCalc(2.75) }}
          >
            Powered by
          </span>
          <span
            className="font-extrabold text-white"
            style={{ fontSize: uCalc(2.9) }}
          >
            Veri<span style={{ color: '#ea7a2a' }}>Fayda</span>{' '}
            <span className="font-semibold text-white/90">2.0</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setDarkMode((d) => !d)}
          className="absolute right-4 cursor-pointer rounded-full border font-bold text-white transition-opacity active:opacity-75 focus:outline-none"
          style={{
            bottom: uCalc(3.2),
            paddingLeft: uCalc(4),
            paddingRight: uCalc(4),
            height: uCalc(8),
            backgroundColor: 'rgba(255,255,255,0.22)',
            borderColor: 'rgba(255,255,255,0.35)',
            fontSize: uCalc(2.65),
          }}
        >
          {darkMode ? 'Light mode' : 'Dark mode'}
        </button>
      </div>

      <ToastBar message={toast} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Verify a Friend Screen (Screenshot_20261225-154959_Ebirr)
// ---------------------------------------------------------------------------
export function VerifyFriendScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const [mobile, setMobile] = useState('');
  const { toast, showToast } = useToast();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!mobile.trim()) {
      showToast(t.friendMobilePlaceholder);
      return;
    }
    showToast(`${t.submitted}: ${mobile.trim()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden bg-white"
      noValidate
    >
      <SubHeader title={t.verifyFriend} onBack={onBack} />
      <div
        className="flex flex-col"
        style={{
          paddingLeft: uCalc(4.2),
          paddingRight: uCalc(4.2),
          paddingTop: uCalc(9.5),
          gap: uCalc(8.5),
        }}
      >
        <GreenUnderlineInput
          placeholder={t.friendMobilePlaceholder}
          type="tel"
          inputMode="tel"
          value={mobile}
          onChange={(v) => setMobile(v.replace(/[^\d+]/g, ''))}
        />
        <BlueSubmitButton label={t.continueBtn} />
      </div>
      <ToastBar message={toast} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// 3. Account QR Code Screen (Screenshot_20261225-154427_Ebirr)
// ---------------------------------------------------------------------------
export function AccountQrScreen({ onBack }: { onBack: () => void }) {
  const { profile, accountLabel } = useUserProfile();
  const { t } = useLanguage();
  const payload = JSON.stringify({
    type: 'ebirr-account',
    account: accountLabel,
    phone: profile.phoneNumber || '',
  });

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
      <SubHeader title={t.accountQrCode} onBack={onBack} />
      <div className="flex flex-1 items-center justify-center">
        <QrCodeImage value={payload} sizeU={82} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Transaction QR Code Screen (Screenshot_20261225-154422_Ebirr)
// ---------------------------------------------------------------------------
export function TransactionQrScreen({ onBack }: { onBack: () => void }) {
  const { accountLabel, profile } = useUserProfile();
  const { t } = useLanguage();
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [generatedValue, setGeneratedValue] = useState<string | null>(null);
  const { toast, showToast } = useToast();

  const handleGenerate = (e: FormEvent) => {
    e.preventDefault();
    if (!amount.trim()) {
      showToast(t.enterAmount);
      return;
    }
    setGeneratedValue(
      JSON.stringify({
        type: 'ebirr-tx',
        account: accountLabel,
        phone: profile.phoneNumber || '',
        currency: profile.currency || 'ETB',
        amount: amount.trim(),
        description: description.trim(),
      }),
    );
  };

  return (
    <form
      onSubmit={handleGenerate}
      className="relative flex h-full w-full flex-col overflow-hidden bg-white"
      noValidate
    >
      <SubHeader title={t.transactionQrCode} onBack={onBack} />
      <div
        className="app-scroll-region no-scrollbar flex flex-1 flex-col"
        style={{
          paddingLeft: uCalc(3),
          paddingRight: uCalc(3),
          paddingTop: uCalc(3.2),
          paddingBottom: uCalc(8),
          gap: uCalc(5.5),
        }}
      >
        <AccountSelectBox label={accountLabel} />
        <GreenUnderlineInput
          placeholder={t.amount}
          inputMode="decimal"
          value={amount}
          onChange={(v) => setAmount(v.replace(/[^\d.]/g, ''))}
        />
        <GreenUnderlineInput
          placeholder={t.invoiceDescLabel}
          value={description}
          onChange={setDescription}
        />
        <div style={{ marginTop: uCalc(2) }}>
          <BlueSubmitButton label={t.generateBtn} />
        </div>

        {generatedValue && (
          <div
            className="flex flex-col items-center justify-center"
            style={{ marginTop: uCalc(6), gap: uCalc(2) }}
          >
            <QrCodeImage value={generatedValue} sizeU={64} />
            <span
              className="font-semibold"
              style={{ color: '#374151', fontSize: uCalc(3.2) }}
            >
              {profile.currency} {amount.trim()}
            </span>
          </div>
        )}
      </div>
      <ToastBar message={toast} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// 5. Fuel Payment Menu (Screenshot_20261225-154433_Ebirr)
// ---------------------------------------------------------------------------
export function FuelPaymentMenuScreen({
  onBack,
  onOpenPayBill,
  onOpenMyCars,
}: {
  onBack: () => void;
  onOpenPayBill: () => void;
  onOpenMyCars: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
      <SubHeader title={t.fuelPayment} onBack={onBack} />
      <div
        className="flex flex-col"
        style={{
          padding: uCalc(3),
          gap: uCalc(2.5),
        }}
      >
        <button
          type="button"
          onClick={onOpenPayBill}
          className="flex w-full cursor-pointer items-center rounded-xl border bg-white text-left transition-opacity active:opacity-70 focus:outline-none"
          style={{
            padding: uCalc(3.4),
            gap: uCalc(3.6),
            borderColor: '#e5e7eb',
          }}
        >
          <svg viewBox="0 0 24 24" style={{ width: uCalc(9.2), height: uCalc(9.2), flexShrink: 0 }} aria-hidden="true">
            <path
              d="M19.77 7.23l.01-.01-3.72-3.72L15 4.56l2.11 2.11c-.94.36-1.61 1.26-1.61 2.33a2.5 2.5 0 0 0 2.5 2.5c.36 0 .69-.08 1-.21v7.21c0 .55-.45 1-1 1s-1-.45-1-1V14a2 2 0 0 0-2-2h-1V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v16h10v-7.5h1.5v5a2.5 2.5 0 0 0 5 0V9c0-.69-.28-1.32-.73-1.77zM12 10H6V5h6v5zm6 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"
              fill={BUTTON_BLUE}
            />
          </svg>
          <div className="min-w-0 flex-1">
            <div className="font-bold" style={{ color: '#000000', fontSize: uCalc(3.3) }}>
              {t.fuelPayment}
            </div>
            <div
              className="font-semibold"
              style={{ color: '#111111', fontSize: uCalc(2.75), lineHeight: 1.3 }}
            >
              Pay your fuel bill by scanning a QR code or entering the bill ID
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenMyCars}
          className="flex w-full cursor-pointer items-center rounded-xl border bg-white text-left transition-opacity active:opacity-70 focus:outline-none"
          style={{
            padding: uCalc(3.4),
            gap: uCalc(3.6),
            borderColor: '#e5e7eb',
          }}
        >
          <svg viewBox="0 0 24 24" style={{ width: uCalc(9.2), height: uCalc(9.2), flexShrink: 0 }} aria-hidden="true">
            <path
              d="M14.5 2.5l-3.4 3.4-1.5-1.5-1.4 1.4 2.9 2.9 4.8-4.8-1.4-1.4zM18.92 10.01C18.72 9.42 18.16 9 17.5 9h-11c-.66 0-1.21.42-1.42 1.01L3 16v6c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-6l-2.08-5.99zM6.5 16a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm11 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM5 13l1.2-3.5h11.6L19 13H5z"
              fill={BUTTON_BLUE}
            />
          </svg>
          <div className="min-w-0 flex-1">
            <div className="font-bold" style={{ color: '#000000', fontSize: uCalc(3.3) }}>
              {t.myCars}
            </div>
            <div
              className="font-semibold"
              style={{ color: '#111111', fontSize: uCalc(2.75), lineHeight: 1.3 }}
            >
              View registered cars or add a new car to pay for fuel
            </div>
          </div>
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. Pay Fuel Bill Screen (Screenshot_20261225-154434_Ebirr)
// ---------------------------------------------------------------------------
export function PayFuelBillScreen({ onBack }: { onBack: () => void }) {
  const { accountLabel } = useUserProfile();
  const { t } = useLanguage();
  const [billId, setBillId] = useState('');
  const { toast, showToast } = useToast();

  const handlePay = (e: FormEvent) => {
    e.preventDefault();
    if (!billId.trim()) {
      showToast(t.billId);
      return;
    }
    showToast(`${t.submitted}: ${billId.trim()}`);
  };

  return (
    <form
      onSubmit={handlePay}
      className="relative flex h-full w-full flex-col overflow-hidden bg-white"
      noValidate
    >
      <SubHeader title={t.payFuelBill} onBack={onBack} />
      <div
        className="flex flex-col"
        style={{
          paddingLeft: uCalc(3),
          paddingRight: uCalc(3),
          paddingTop: uCalc(3.2),
          gap: uCalc(6.8),
        }}
      >
        <AccountSelectBox label={accountLabel} />
        <div className="flex items-center" style={{ gap: uCalc(2) }}>
          <div className="min-w-0 flex-1">
            <GreenUnderlineInput
              placeholder={t.billId}
              value={billId}
              onChange={setBillId}
            />
          </div>
          <QrScanIcon onClick={() => showToast(t.scanPay)} />
        </div>
        <div style={{ paddingLeft: uCalc(2), paddingRight: uCalc(2) }}>
          <BlueSubmitButton label={t.payBtn} />
        </div>
      </div>
      <ToastBar message={toast} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// 7. My Cars / Registered Cars Screen (Screenshot_20261225-154445_Ebirr)
// ---------------------------------------------------------------------------
interface RegisteredCar {
  id: string;
  plate: string;
  region: string;
  code: string;
}

const CARS_STORAGE_KEY = 'ebirr_registered_cars_v1';

export function MyCarsScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const [cars, setCars] = useState<RegisteredCar[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(CARS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as RegisteredCar[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [showAdd, setShowAdd] = useState(false);
  const [plate, setPlate] = useState('');
  const [region, setRegion] = useState('AA');
  const [code, setCode] = useState('2');

  const saveCars = (next: RegisteredCar[]) => {
    setCars(next);
    try {
      window.localStorage.setItem(CARS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleAddCar = (e: FormEvent) => {
    e.preventDefault();
    if (!plate.trim()) return;
    saveCars([
      ...cars,
      { id: `${Date.now()}`, plate: plate.trim(), region: region.trim() || '0', code: code.trim() || '0' },
    ]);
    setPlate('');
    setShowAdd(false);
  };

  const displayCars: RegisteredCar[] =
    cars.length > 0 ? cars : [{ id: 'empty', plate: '0', region: '0', code: '0' }];

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
      <SubHeader title={t.fuelPayment} onBack={onBack} />
      <div
        className="app-scroll-region no-scrollbar flex flex-1 flex-col"
        style={{
          paddingLeft: uCalc(3.8),
          paddingRight: uCalc(3.8),
          paddingTop: uCalc(6.8),
          paddingBottom: uCalc(20),
        }}
      >
        <h2
          className="m-0 font-bold"
          style={{ color: '#6b7280', fontSize: uCalc(4.8) }}
        >
          Registered Cars
        </h2>
        <p
          className="m-0 font-semibold"
          style={{
            marginTop: uCalc(2.4),
            color: '#6b7280',
            fontSize: uCalc(2.95),
          }}
        >
          Your eBirr account is connected to the following cars.
        </p>

        <div className="flex flex-col" style={{ marginTop: uCalc(3.5), gap: uCalc(3) }}>
          {displayCars.map((car) => (
            <div
              key={car.id}
              className="rounded-lg border bg-white"
              style={{
                paddingLeft: uCalc(8),
                paddingRight: uCalc(6),
                paddingTop: uCalc(4.5),
                paddingBottom: uCalc(4.5),
                borderColor: '#ececec',
                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.08)',
              }}
            >
              <div
                className="font-bold"
                style={{ color: '#6b7280', fontSize: uCalc(6.4), lineHeight: 1.2 }}
              >
                {car.plate}
              </div>
              <div
                className="flex items-center font-bold"
                style={{
                  marginTop: uCalc(4),
                  gap: uCalc(6.5),
                  color: '#6b7280',
                  fontSize: uCalc(3.3),
                }}
              >
                <span>{car.plate === '0' ? '0' : 'AA'}</span>
                <span>{car.region}</span>
                <span>{car.code}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Green Floating + Button */}
      <button
        type="button"
        onClick={() => setShowAdd(true)}
        aria-label="Add car"
        className="absolute flex cursor-pointer items-center justify-center rounded-full border-0 text-white transition-opacity active:opacity-80 focus:outline-none"
        style={{
          right: uCalc(6.5),
          bottom: uCalc(10),
          width: uCalc(13.6),
          height: uCalc(13.6),
          backgroundColor: '#2d843e',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.28)',
          fontSize: uCalc(7),
          lineHeight: 1,
        }}
      >
        +
      </button>

      {showAdd && (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{ zIndex: 40, backgroundColor: 'rgba(0,0,0,0.48)', padding: uCalc(5) }}
          onClick={() => setShowAdd(false)}
        >
          <form
            onSubmit={handleAddCar}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full flex-col rounded-xl bg-white"
            style={{ padding: uCalc(5), gap: uCalc(4) }}
          >
            <h3 className="m-0 font-bold" style={{ color: '#111827', fontSize: uCalc(4) }}>
              Add Car
            </h3>
            <GreenUnderlineInput placeholder={t.plateNumber} value={plate} onChange={setPlate} />
            <div className="grid grid-cols-2" style={{ gap: uCalc(3) }}>
              <GreenUnderlineInput placeholder="Region (e.g. AA)" value={region} onChange={setRegion} />
              <GreenUnderlineInput placeholder="Code (e.g. 2)" value={code} onChange={setCode} />
            </div>
            <div className="flex justify-end" style={{ gap: uCalc(4), marginTop: uCalc(2) }}>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="cursor-pointer border-0 bg-transparent font-bold"
                style={{ color: '#6b7280', fontSize: uCalc(3.4) }}
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="cursor-pointer border-0 bg-transparent font-bold"
                style={{ color: BRAND_GREEN, fontSize: uCalc(3.4) }}
              >
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 8. Security Menu Screen (Screenshot_20261225-154344_Ebirr)
// ---------------------------------------------------------------------------
const TWO_FA_KEY = 'ebirr_two_factor_v1';

export function SecurityMenuScreen({
  onBack,
  onSelect,
}: {
  onBack: () => void;
  onSelect: (
    target:
      | 'security-change-password'
      | 'security-change-ussd-pin'
      | 'security-change-email'
      | 'security-notifications',
  ) => void;
}) {
  const { t } = useLanguage();
  const [twoFactor, setTwoFactor] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(TWO_FA_KEY) === '1';
    } catch {
      return false;
    }
  });

  const handleToggle2FA = (next: boolean) => {
    setTwoFactor(next);
    try {
      window.localStorage.setItem(TWO_FA_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const rows: ReadonlyArray<{
    id:
      | 'security-change-password'
      | 'security-change-ussd-pin'
      | 'security-change-email'
      | 'security-notifications';
    label: string;
    bg: string;
    icon: ReactNode;
  }> = [
    {
      id: 'security-change-password',
      label: t.changePassword,
      bg: '#008c84',
      icon: (
        <svg viewBox="0 0 24 24" style={{ width: uCalc(5.2), height: uCalc(5.2) }} aria-hidden="true">
          <path
            d="M18 8h-1V6a5 5 0 0 0-10 0v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zm-6 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm3-9H9V6a3 3 0 0 1 6 0v2z"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
          />
        </svg>
      ),
    },
    {
      id: 'security-change-ussd-pin',
      label: t.changeUssdPin,
      bg: '#6d0091',
      icon: (
        <svg viewBox="0 0 24 24" style={{ width: uCalc(5.4), height: uCalc(5.4) }} aria-hidden="true">
          <circle cx="7" cy="6" r="1.6" fill="#fff" />
          <circle cx="12" cy="6" r="1.6" fill="#fff" />
          <circle cx="17" cy="6" r="1.6" fill="#fff" />
          <circle cx="7" cy="11" r="1.6" fill="#fff" />
          <circle cx="12" cy="11" r="1.6" fill="#fff" />
          <circle cx="17" cy="11" r="1.6" fill="#fff" />
          <circle cx="7" cy="16" r="1.6" fill="#fff" />
          <circle cx="12" cy="16" r="1.6" fill="#fff" />
          <circle cx="17" cy="16" r="1.6" fill="#fff" />
          <circle cx="12" cy="20.2" r="1.5" fill="#fff" />
        </svg>
      ),
    },
    {
      id: 'security-change-email',
      label: t.changeEmail,
      bg: '#2c2738',
      icon: (
        <svg viewBox="0 0 24 24" style={{ width: uCalc(5.4), height: uCalc(5.4) }} aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="#fff" strokeWidth="2" />
          <path d="M4 7l8 6 8-6" fill="none" stroke="#fff" strokeWidth="2" />
        </svg>
      ),
    },
    {
      id: 'security-notifications',
      label: t.notificationSettings,
      bg: '#f28738',
      icon: (
        <svg viewBox="0 0 24 24" style={{ width: uCalc(5.4), height: uCalc(5.4) }} aria-hidden="true">
          <path
            d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5a6 6 0 0 0-5-5.91V4a1 1 0 1 0-2 0v1.09A6 6 0 0 0 6 11v5l-2 2v1h16v-1l-2-2z"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
  ];

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
      <SubHeader title={t.security} onBack={onBack} />
      <div className="app-scroll-region no-scrollbar flex flex-1 flex-col">
        {rows.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => onSelect(row.id)}
            className="flex w-full cursor-pointer items-center justify-between border-0 border-b bg-white text-left transition-colors active:bg-gray-50 focus:outline-none"
            style={{
              height: uCalc(18.6),
              paddingLeft: uCalc(4.2),
              paddingRight: uCalc(5.4),
              borderColor: '#ececec',
            }}
          >
            <div className="flex items-center" style={{ gap: uCalc(4.8) }}>
              <span
                className="flex shrink-0 items-center justify-center rounded-md"
                style={{
                  width: uCalc(8.8),
                  height: uCalc(8.8),
                  backgroundColor: row.bg,
                }}
              >
                {row.icon}
              </span>
              <span
                className="font-bold"
                style={{ color: '#000000', fontSize: uCalc(3.55) }}
              >
                {row.label}
              </span>
            </div>
            <svg viewBox="0 0 24 24" style={{ width: uCalc(5.4), height: uCalc(5.4) }} aria-hidden="true">
              <path
                d="M9.29 6.71a1 1 0 0 0 0 1.41L13.17 12l-3.88 3.88a1 1 0 1 0 1.41 1.41l4.59-4.59a1 1 0 0 0 0-1.41L10.7 6.7a1 1 0 0 0-1.41.01z"
                fill="#b8b8b8"
              />
            </svg>
          </button>
        ))}

        {/* Two Factors Authentication */}
        <div
          className="flex w-full items-center justify-between border-b bg-white"
          style={{
            height: uCalc(18.6),
            paddingLeft: uCalc(4.2),
            paddingRight: uCalc(8.5),
            borderColor: '#ececec',
          }}
        >
          <div className="flex items-center" style={{ gap: uCalc(4.8) }}>
            <span
              className="flex shrink-0 items-center justify-center rounded-md"
              style={{
                width: uCalc(8.8),
                height: uCalc(8.8),
                backgroundColor: '#f7d84e',
              }}
            >
              <svg viewBox="0 0 24 24" style={{ width: uCalc(5.6), height: uCalc(5.6) }} aria-hidden="true">
                <rect x="3" y="6" width="16" height="10" rx="1.5" fill="none" stroke="#fff" strokeWidth="1.8" />
                <circle cx="7.5" cy="11" r="1.2" fill="#fff" />
                <circle cx="11" cy="11" r="1.2" fill="#fff" />
                <circle cx="17.5" cy="16.5" r="3.5" fill="#f7d84e" stroke="#fff" strokeWidth="1.6" />
                <path d="M16 16.5l1 1 2-2" fill="none" stroke="#fff" strokeWidth="1.4" />
              </svg>
            </span>
            <span
              className="font-semibold"
              style={{ color: '#000000', fontSize: uCalc(3.55) }}
            >
              Two Factors Authentication
            </span>
          </div>
          <ToggleSwitch
            checked={twoFactor}
            onChange={handleToggle2FA}
            ariaLabel="Two Factors Authentication"
          />
        </div>

        {/* Enable Finger Print Auth. (disabled) */}
        <div
          className="flex w-full flex-col justify-center border-b bg-white"
          style={{
            paddingTop: uCalc(4.8),
            paddingBottom: uCalc(3.6),
            paddingLeft: uCalc(4.2),
            paddingRight: uCalc(8.5),
            borderColor: '#ececec',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center" style={{ gap: uCalc(4.8) }}>
              <span
                className="flex shrink-0 items-center justify-center rounded-md"
                style={{
                  width: uCalc(8.8),
                  height: uCalc(8.8),
                  backgroundColor: '#98eb9e',
                }}
              >
                <svg viewBox="0 0 24 24" style={{ width: uCalc(5.8), height: uCalc(5.8) }} aria-hidden="true">
                  <path
                    d="M12 3a7 7 0 0 0-7 7m14 0a7 7 0 0 0-2-4.9M7.5 10a4.5 4.5 0 0 1 9 0v3m-6-3a1.5 1.5 0 0 1 3 0v5m-6-2c0 3 1.5 5.5 3.5 7m3-2c1.2-1 2-2.6 2-4.5"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span
                className="font-semibold"
                style={{ color: '#8f8f8f', fontSize: uCalc(3.55) }}
              >
                Enable Finger Print Auth.
              </span>
            </div>
            <ToggleSwitch
              checked={false}
              disabled
              ariaLabel="Enable Finger Print Auth."
            />
          </div>
          <span
            className="font-semibold"
            style={{
              marginTop: uCalc(3.4),
              color: '#dc2626',
              fontSize: uCalc(2.75),
            }}
          >
            No finger enrolled.
          </span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 9. Change Password Screen (Screenshot_20261225-154348_Ebirr)
// ---------------------------------------------------------------------------
function EyeToggleButton({ visible, onClick }: { visible: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={visible ? 'Hide password' : 'Show password'}
      className="flex shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 focus:outline-none"
      style={{ width: uCalc(8), height: uCalc(8) }}
    >
      <svg viewBox="0 0 24 24" style={{ width: uCalc(5.8), height: uCalc(5.8) }} aria-hidden="true">
        <path
          d="M12 5C6.5 5 2 10 2 12s4.5 7 10 7 10-5 10-7-4.5-7-10-7zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8z"
          fill="#2d923a"
        />
        <circle cx="12" cy="12" r="2.2" fill="#ffffff" />
        {!visible && (
          <circle cx="12" cy="12" r="1.2" fill="#2d923a" />
        )}
      </svg>
    </button>
  );
}

export function ChangePasswordScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { toast, showToast } = useToast();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!oldPw.trim() || !newPw.trim() || !confirmPw.trim()) {
      showToast(t.fillAllFields);
      return;
    }
    if (oldPw.trim() !== getLoginPin()) {
      showToast(t.incorrectOldPassword);
      return;
    }
    if (newPw.trim().length < 4) {
      showToast('PIN/Password must be at least 4 characters');
      return;
    }
    if (newPw.trim() !== confirmPw.trim()) {
      showToast(t.passwordsDoNotMatch);
      return;
    }
    setIsSaving(true);
    window.setTimeout(() => {
      setLoginPin(newPw.trim());
      setIsSaving(false);
      setOldPw('');
      setNewPw('');
      setConfirmPw('');
      showToast(t.passwordUpdated);
    }, 520);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden bg-white"
      noValidate
    >
      <SubHeader title={t.changePassword} onBack={onBack} backgroundColor={BUTTON_BLUE} centered />
      <div
        className="flex flex-col"
        style={{
          paddingLeft: uCalc(3.2),
          paddingRight: uCalc(3.2),
          paddingTop: uCalc(9),
          gap: uCalc(5),
        }}
      >
        <GreenUnderlineInput
          placeholder={t.oldPassword}
          type={showOld ? 'text' : 'password'}
          value={oldPw}
          onChange={setOldPw}
          rightSlot={<EyeToggleButton visible={showOld} onClick={() => setShowOld((v) => !v)} />}
        />
        <GreenUnderlineInput
          placeholder={t.newPassword}
          type={showNew ? 'text' : 'password'}
          value={newPw}
          onChange={setNewPw}
          rightSlot={<EyeToggleButton visible={showNew} onClick={() => setShowNew((v) => !v)} />}
        />
        <GreenUnderlineInput
          placeholder={t.confirmPassword}
          type={showConfirm ? 'text' : 'password'}
          value={confirmPw}
          onChange={setConfirmPw}
          rightSlot={<EyeToggleButton visible={showConfirm} onClick={() => setShowConfirm((v) => !v)} />}
        />
        <div style={{ marginTop: uCalc(2.6) }}>
          <BlueSubmitButton label={t.submit} />
        </div>
      </div>
      <EbirrLoaderOverlay visible={isSaving} />
      <ToastBar message={toast} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// 10. Change USSD PIN Screen (Screenshot_20261225-154351_Ebirr)
// ---------------------------------------------------------------------------
export function ChangeUssdPinScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const { toast, showToast } = useToast();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!oldPin.trim() || !newPin.trim() || !confirmPin.trim()) {
      showToast(t.fillAllFields);
      return;
    }
    if (oldPin.trim() !== getUssdPin()) {
      showToast(t.incorrectOldPin);
      return;
    }
    if (newPin.trim().length < 4) {
      showToast('PIN must be at least 4 digits');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      showToast(t.pinsDoNotMatch);
      return;
    }
    setIsSaving(true);
    window.setTimeout(() => {
      setUssdPin(newPin.trim());
      setIsSaving(false);
      setOldPin('');
      setNewPin('');
      setConfirmPin('');
      showToast(t.ussdPinUpdated);
    }, 520);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden bg-white"
      noValidate
    >
      <SubHeader title={t.changeUssdPin} onBack={onBack} backgroundColor={BUTTON_BLUE} centered />
      <div
        className="flex flex-col"
        style={{
          paddingLeft: uCalc(3.2),
          paddingRight: uCalc(3.2),
          paddingTop: uCalc(9),
          gap: uCalc(5),
        }}
      >
        <GreenUnderlineInput
          placeholder={t.oldPin}
          type="password"
          inputMode="numeric"
          value={oldPin}
          onChange={(v) => setOldPin(v.replace(/\D/g, '').slice(0, 6))}
        />
        <GreenUnderlineInput
          placeholder={t.newPin}
          type="password"
          inputMode="numeric"
          value={newPin}
          onChange={(v) => setNewPin(v.replace(/\D/g, '').slice(0, 6))}
        />
        <GreenUnderlineInput
          placeholder={t.confirmNewPin}
          type="password"
          inputMode="numeric"
          value={confirmPin}
          onChange={(v) => setConfirmPin(v.replace(/\D/g, '').slice(0, 6))}
        />
        <div style={{ marginTop: uCalc(2.6) }}>
          <BlueSubmitButton label={t.submit} />
        </div>
      </div>
      <EbirrLoaderOverlay visible={isSaving} />
      <ToastBar message={toast} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// 11. Change Email Screen (Screenshot_20261225-154355_Ebirr)
// Uses ONLY app-saved profile.email (never hardcoded personal email!)
// ---------------------------------------------------------------------------
export function ChangeEmailScreen({ onBack }: { onBack: () => void }) {
  const { profile, updateEmail } = useUserProfile();
  const { t } = useLanguage();
  const [newEmail, setNewEmail] = useState('');
  const { toast, showToast } = useToast();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newEmail.trim();
    if (!cleaned || !cleaned.includes('@')) {
      showToast('Enter a valid email');
      return;
    }
    updateEmail(cleaned);
    setNewEmail('');
    showToast(t.emailUpdated);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden bg-white"
      noValidate
    >
      <SubHeader title={t.changeEmail} onBack={onBack} backgroundColor={BUTTON_BLUE} centered />
      <div
        className="flex flex-col"
        style={{
          paddingLeft: uCalc(3.2),
          paddingRight: uCalc(3.2),
          paddingTop: uCalc(4.5),
          gap: uCalc(4.2),
        }}
      >
        <span
          className="font-bold"
          style={{ color: '#000000', fontSize: uCalc(3.6) }}
        >
          Current Email
        </span>
        <span
          className="font-medium"
          style={{
            color: profile.email ? '#111111' : '#9ca3af',
            fontSize: uCalc(2.75),
          }}
        >
          {profile.email || 'Not set'}
        </span>
        <span
          className="font-normal"
          style={{ color: '#111111', fontSize: uCalc(3.6) }}
        >
          New Email
        </span>
        <div style={{ marginTop: uCalc(1.5) }}>
          <GreenUnderlineInput
            placeholder={t.changeEmail}
            type="email"
            inputMode="email"
            value={newEmail}
            onChange={setNewEmail}
          />
        </div>
        <div style={{ marginTop: uCalc(1) }}>
          <BlueSubmitButton label={t.submit} />
        </div>
      </div>
      <ToastBar message={toast} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// 12. Notification Settings Screen (Screenshot_20261225-154400_Ebirr)
// Uses ONLY app-saved profile.phoneNumber & profile.email!
// ---------------------------------------------------------------------------
const NOTIF_PREFS_KEY = 'ebirr_notif_prefs_v1';

interface NotifPrefs {
  subscribed: boolean;
  contact: boolean;
  email: boolean;
}

export function NotificationSettingsScreen({ onBack }: { onBack: () => void }) {
  const { profile } = useUserProfile();
  const { t } = useLanguage();
  const [prefs, setPrefs] = useState<NotifPrefs>(() => {
    const defaults: NotifPrefs = { subscribed: true, contact: false, email: false };
    if (typeof window === 'undefined') return defaults;
    try {
      const raw = window.localStorage.getItem(NOTIF_PREFS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<NotifPrefs>;
      return {
        subscribed: typeof parsed.subscribed === 'boolean' ? parsed.subscribed : true,
        contact: typeof parsed.contact === 'boolean' ? parsed.contact : false,
        email: typeof parsed.email === 'boolean' ? parsed.email : false,
      };
    } catch {
      return defaults;
    }
  });

  const updatePref = (key: keyof NotifPrefs, next: boolean) => {
    setPrefs((prev) => {
      const updated = { ...prev, [key]: next };
      try {
        window.localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  const rows: ReadonlyArray<{
    key: keyof NotifPrefs;
    label: string;
    value: string;
    bg: string;
    icon: ReactNode;
  }> = [
    {
      key: 'subscribed',
      label: 'Subscribed Number',
      value: profile.phoneNumber || '—',
      bg: '#6d0091',
      icon: (
        <svg viewBox="0 0 24 24" style={{ width: uCalc(5.4), height: uCalc(5.4) }} aria-hidden="true">
          <circle cx="7" cy="6" r="1.6" fill="#fff" />
          <circle cx="12" cy="6" r="1.6" fill="#fff" />
          <circle cx="17" cy="6" r="1.6" fill="#fff" />
          <circle cx="7" cy="11" r="1.6" fill="#fff" />
          <circle cx="12" cy="11" r="1.6" fill="#fff" />
          <circle cx="17" cy="11" r="1.6" fill="#fff" />
          <circle cx="7" cy="16" r="1.6" fill="#fff" />
          <circle cx="12" cy="16" r="1.6" fill="#fff" />
          <circle cx="17" cy="16" r="1.6" fill="#fff" />
          <circle cx="12" cy="20.2" r="1.5" fill="#fff" />
        </svg>
      ),
    },
    {
      key: 'contact',
      label: 'Contact Number',
      value: profile.phoneNumber || '—',
      bg: '#6d0091',
      icon: (
        <svg viewBox="0 0 24 24" style={{ width: uCalc(5.4), height: uCalc(5.4) }} aria-hidden="true">
          <circle cx="7" cy="6" r="1.6" fill="#fff" />
          <circle cx="12" cy="6" r="1.6" fill="#fff" />
          <circle cx="17" cy="6" r="1.6" fill="#fff" />
          <circle cx="7" cy="11" r="1.6" fill="#fff" />
          <circle cx="12" cy="11" r="1.6" fill="#fff" />
          <circle cx="17" cy="11" r="1.6" fill="#fff" />
          <circle cx="7" cy="16" r="1.6" fill="#fff" />
          <circle cx="12" cy="16" r="1.6" fill="#fff" />
          <circle cx="17" cy="16" r="1.6" fill="#fff" />
          <circle cx="12" cy="20.2" r="1.5" fill="#fff" />
        </svg>
      ),
    },
    {
      key: 'email',
      label: 'Email',
      value: profile.email || '—',
      bg: '#2c2738',
      icon: (
        <svg viewBox="0 0 24 24" style={{ width: uCalc(5.4), height: uCalc(5.4) }} aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="#fff" strokeWidth="2" />
          <path d="M4 7l8 6 8-6" fill="none" stroke="#fff" strokeWidth="2" />
        </svg>
      ),
    },
  ];

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
      <SubHeader title={t.notificationSettings} onBack={onBack} centered />
      <div
        className="flex flex-col"
        style={{
          paddingLeft: uCalc(3.2),
          paddingRight: uCalc(3.2),
          paddingTop: uCalc(3.8),
        }}
      >
        <h2
          className="m-0 font-bold"
          style={{
            color: '#000000',
            fontSize: uCalc(3.6),
            marginBottom: uCalc(3),
          }}
        >
          Send OTP Notification To
        </h2>

        {rows.map((row) => (
          <div
            key={row.key}
            className="flex w-full items-center justify-between border-b"
            style={{
              height: uCalc(20.6),
              paddingLeft: uCalc(3),
              paddingRight: uCalc(3.8),
              borderColor: '#d1d5db',
            }}
          >
            <div className="flex min-w-0 items-center" style={{ gap: uCalc(4.2) }}>
              <span
                className="flex shrink-0 items-center justify-center rounded-md"
                style={{
                  width: uCalc(9),
                  height: uCalc(9),
                  backgroundColor: row.bg,
                }}
              >
                {row.icon}
              </span>
              <div className="min-w-0">
                <div
                  className="font-medium"
                  style={{ color: BRAND_GREEN, fontSize: uCalc(3.65) }}
                >
                  {row.label}
                </div>
                <div
                  className="truncate font-bold"
                  style={{
                    color: '#000000',
                    fontSize: uCalc(3.25),
                    marginTop: uCalc(1.6),
                  }}
                >
                  {row.value}
                </div>
              </div>
            </div>
            <ToggleSwitch
              checked={prefs[row.key]}
              onChange={(next) => updatePref(row.key, next)}
              ariaLabel={row.label}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 13. Share App Screen (Screenshot_20261225-154512 & 154514)
// ---------------------------------------------------------------------------
export function ShareAppScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const [mode, setMode] = useState<'apk' | 'link'>('link');
  const { toast, showToast } = useToast();

  const handleShare = async () => {
    const shareText =
      mode === 'link'
        ? 'https://ebirr.com'
        : 'Ebirr APK (Version 2.15.6)';
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Ebirr', text: shareText });
        return;
      }
      await navigator.clipboard.writeText(shareText);
      showToast(mode === 'link' ? 'Link copied' : 'APK share ready');
    } catch {
      showToast(mode === 'link' ? 'Share link ready' : 'Share APK ready');
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
      <SubHeader title={t.shareApp} onBack={onBack} />
      <div
        className="flex items-center justify-center"
        style={{ marginTop: uCalc(4.6), gap: uCalc(16) }}
      >
        {(['apk', 'link'] as const).map((opt) => {
          const selected = mode === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => setMode(opt)}
              className="flex cursor-pointer items-center border-0 bg-transparent p-0 focus:outline-none"
              style={{ gap: uCalc(2.4) }}
            >
              <span
                className="flex items-center justify-center rounded-full"
                style={{
                  width: uCalc(5.2),
                  height: uCalc(5.2),
                  border: `2px solid ${selected ? BRAND_GREEN : '#6b7280'}`,
                }}
              >
                {selected && (
                  <span
                    className="rounded-full"
                    style={{
                      width: uCalc(2.6),
                      height: uCalc(2.6),
                      backgroundColor: BRAND_GREEN,
                    }}
                  />
                )}
              </span>
              <span
                className="font-bold"
                style={{ color: '#000000', fontSize: uCalc(3.2) }}
              >
                {opt === 'apk' ? 'Apk' : 'Link'}
              </span>
            </button>
          );
        })}
      </div>

      <div
        style={{
          marginTop: uCalc(76),
          paddingLeft: uCalc(5),
          paddingRight: uCalc(5),
        }}
      >
        <BlueSubmitButton
          type="button"
          label={t.shareApp}
          onClick={handleShare}
          backgroundColor={SHARE_CYAN}
        />
      </div>
      <ToastBar message={toast} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 14. About Ebirr Screen (Screenshot_20261225-154522_Ebirr)
// ---------------------------------------------------------------------------
export function AboutEbirrScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
      <SubHeader title={t.aboutEbirr} onBack={onBack} />
      <div
        className="flex flex-1 flex-col justify-between"
        style={{
          paddingLeft: uCalc(4.6),
          paddingRight: uCalc(4.6),
          paddingTop: uCalc(10),
          paddingBottom: uCalc(4.2),
        }}
      >
        <div className="flex flex-col" style={{ gap: uCalc(6.4) }}>
          <p
            className="m-0 font-bold"
            style={{ color: '#000000', fontSize: uCalc(3.35), lineHeight: 1.45 }}
          >
            Ebirr is a forward-looking value-added digital payment solution provider that aspires to create inclusive financial eco-system.
          </p>
          <p
            className="m-0 font-bold"
            style={{ color: '#000000', fontSize: uCalc(3.35), lineHeight: 1.45 }}
          >
            E-BIRR provides a range of financial services including mobile money transfer, utility payments, merchant payments, air-time recharge and local remittance services. Currently E-BIRR is working with seven major banks.
          </p>
        </div>

        <div
          className="flex flex-col items-center text-center"
          style={{ gap: uCalc(10) }}
        >
          <span
            className="font-medium"
            style={{ color: BRAND_GREEN, fontSize: uCalc(3.35) }}
          >
            Version: 2.15.6
          </span>
          <span
            className="font-bold"
            style={{
              color: BRAND_GREEN,
              fontSize: uCalc(3.35),
              lineHeight: 1.25,
            }}
          >
            Powered by
            <br />
            Ebirr
          </span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 15. Referrals Screen (image_4fa5a2b4.png)
// ---------------------------------------------------------------------------
export function ReferralsScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const completed = 0;
  const total = 0;
  const percentLeft = 0;
  const balance = 0;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
      <SubHeader title={t.referrals} onBack={onBack} />
      <div
        className="w-full shrink-0 bg-white"
        style={{
          paddingLeft: uCalc(6.9),
          paddingRight: uCalc(6.2),
          paddingTop: uCalc(3.8),
          paddingBottom: uCalc(5.2),
          borderBottom: '1px solid #e6e7eb',
          boxShadow: '0 2px 5px rgba(0, 0, 0, 0.06)',
        }}
      >
        <div className="flex items-start justify-between">
          <div style={{ paddingTop: uCalc(3.8) }}>
            <div
              className="font-bold"
              style={{
                color: '#0b539e',
                fontSize: uCalc(4.65),
                lineHeight: 1.15,
              }}
            >
              {t.referrals}
            </div>
            <div
              className="flex items-baseline font-bold"
              style={{
                marginTop: uCalc(2.4),
                gap: uCalc(1.2),
                lineHeight: 1,
              }}
            >
              <span style={{ color: '#7d7f9c', fontSize: uCalc(4.6) }}>
                {completed}
              </span>
              <span style={{ color: '#111111', fontSize: uCalc(3.55) }}>
                / {total}
              </span>
            </div>
          </div>

          {/* Muted slate-purple circular progress ring */}
          <div
            className="relative flex shrink-0 items-center justify-center"
            style={{ width: uCalc(19.6), height: uCalc(19.6), marginRight: uCalc(2.8) }}
          >
            <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke="#7d7f9c"
                strokeWidth="12.5"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                className="font-bold"
                style={{
                  color: '#000000',
                  fontSize: uCalc(3.35),
                  lineHeight: 1.15,
                }}
              >
                {percentLeft}%
              </span>
              <span
                className="font-bold"
                style={{
                  color: '#000000',
                  fontSize: uCalc(2.65),
                  lineHeight: 1.2,
                  marginTop: uCalc(0.5),
                }}
              >
                {t.leftLabel}
              </span>
            </div>
          </div>
        </div>

        <div
          className="flex items-center justify-between"
          style={{ marginTop: uCalc(4.8) }}
        >
          <span
            className="font-bold"
            style={{
              color: '#f8ba80',
              fontSize: uCalc(3.05),
              paddingLeft: uCalc(0),
            }}
          >
            {t.referralBalance}
          </span>
          <span
            className="font-bold"
            style={{
              color: '#7d7f9c',
              fontSize: uCalc(5.9),
              lineHeight: 1,
            }}
          >
            {balance}
          </span>
        </div>
      </div>

      <div className="flex-1 bg-white" />
    </div>
  );
}
