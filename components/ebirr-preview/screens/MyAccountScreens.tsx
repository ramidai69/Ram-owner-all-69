'use client';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { uCalc } from '../components/PngSlice';
import { DEFAULT_USER_PROFILE, useUserProfile } from '../context/UserProfileContext';
import { useLanguage, type AppLanguage } from '../context/LanguageContext';

const LANGUAGE_DISPLAY_NAMES: Record<AppLanguage, string> = {
  english: 'English',
  amharic: 'Amharic',
  afaan_oromo: 'Afaan Oromo',
  somali: 'Somali',
};

const BRAND_GREEN = '#3fa151';
const BUTTON_BLUE = '#1057a2';
const BANNER_BLUE = '#246bf0';
const BANNER_WAVE_BLUE = '#1b5edb';

export type MyAccountRouteId =
  | 'my-account'
  | 'customer-profile'
  | 'address-information'
  | 'identity-information'
  | 'subscription-info';

// ---------------------------------------------------------------------------
// Shared Green Header Shell
// ---------------------------------------------------------------------------
function AccountHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header
      className="flex shrink-0 items-center"
      style={{
        height: uCalc(13.61),
        backgroundColor: BRAND_GREEN,
        paddingLeft: uCalc(2.5),
        paddingRight: uCalc(4),
        gap: uCalc(4.5),
        zIndex: 10,
      }}
    >
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="flex shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-opacity active:opacity-60 focus:outline-none"
        style={{ width: uCalc(10), height: uCalc(10) }}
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
        className="m-0 truncate font-bold"
        style={{
          color: '#ffffff',
          fontSize: uCalc(4.8),
          lineHeight: 1.2,
        }}
      >
        {title}
      </h1>
    </header>
  );
}

// Reusable "NO IMAGE AVAILABLE" graphic matching screenshots 230753 & 230816
function NoImageGraphic({ compact = false }: { compact?: boolean }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center text-center">
      <svg
        viewBox="0 0 80 64"
        style={{
          width: compact ? uCalc(14) : uCalc(22),
          height: compact ? uCalc(11.2) : uCalc(17.6),
        }}
        aria-hidden="true"
      >
        <rect
          x="6"
          y="16"
          width="48"
          height="38"
          rx="4"
          fill="#dcdcdc"
          transform="rotate(-10 30 35)"
        />
        <rect
          x="22"
          y="8"
          width="50"
          height="38"
          rx="4"
          fill="#b8b8b8"
        />
        <rect x="27" y="13" width="40" height="28" rx="1.5" fill="#ffffff" />
        <path d="M29 39l10-12 8 9 7-6 11 9H29z" fill="#b8b8b8" />
        <circle cx="57" cy="21" r="3.5" fill="#b8b8b8" />
      </svg>
      <span
        className="whitespace-pre-line font-bold tracking-wide"
        style={{
          color: '#757575',
          fontSize: compact ? uCalc(3.15) : uCalc(4.6),
          lineHeight: 1.15,
          marginTop: uCalc(1.2),
        }}
      >
        {t.noImageAvailable}
      </span>
    </div>
  );
}

// Reusable green-underlined field matching Customer Profile / Address / Subscription Info
interface GreenUnderlineFieldProps {
  label: string;
  value: string;
  onChange?: (next: string) => void;
  readOnly?: boolean;
  inputMode?: 'text' | 'tel' | 'email';
}

function GreenUnderlineField({
  label,
  value,
  onChange,
  readOnly = false,
  inputMode = 'text',
}: GreenUnderlineFieldProps) {
  const hasValue = value.length > 0;
  return (
    <div
      className="relative w-full"
      style={{
        paddingTop: uCalc(4),
        borderBottom: '1.5px solid #3fa151',
      }}
    >
      <label
        className="pointer-events-none absolute left-0 transition-all"
        style={{
          top: hasValue ? 0 : uCalc(4.2),
          color: '#9e9e9e',
          fontSize: hasValue ? uCalc(2.7) : uCalc(3.7),
          lineHeight: 1.2,
        }}
      >
        {label}
      </label>
      <input
        type="text"
        inputMode={inputMode}
        readOnly={readOnly}
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        aria-label={label}
        className="w-full border-0 bg-transparent p-0 font-normal outline-none"
        style={{
          height: uCalc(7.8),
          color: '#111111',
          caretColor: BRAND_GREEN,
          fontSize: uCalc(3.6),
        }}
      />
    </div>
  );
}

type SelectOption = string | { value: string; label: string };

interface GreenSelectFieldProps {
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (next: string) => void;
  placeholder?: string;
}

function GreenSelectField({
  label,
  value,
  options,
  onChange,
  placeholder,
}: GreenSelectFieldProps) {
  return (
    <div className="flex w-full flex-col" style={{ gap: uCalc(2.2) }}>
      <span
        className="font-bold"
        style={{
          color: '#000000',
          fontSize: uCalc(3.2),
          lineHeight: 1.2,
        }}
      >
        {label}
      </span>
      <div
        className="relative flex w-full items-center"
        style={{
          borderBottom: '1.5px solid #3fa151',
          height: uCalc(9.2),
        }}
      >
        <select
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-full w-full cursor-pointer appearance-none border-0 bg-transparent font-bold outline-none"
          style={{
            color: '#000000',
            fontSize: uCalc(3.35),
            paddingLeft: uCalc(2),
            paddingRight: uCalc(8),
          }}
        >
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options.map((opt) => {
            const optValue = typeof opt === 'string' ? opt : opt.value;
            const optLabel = typeof opt === 'string' ? opt : opt.label;
            return (
              <option key={optValue} value={optValue}>
                {optLabel}
              </option>
            );
          })}
        </select>
        <svg
          viewBox="0 0 16 10"
          className="pointer-events-none absolute right-2"
          style={{ width: uCalc(2.7), height: uCalc(1.7) }}
          aria-hidden="true"
        >
          <path d="M2 2l6 6 6-6H2z" fill="#3fa151" />
        </svg>
      </div>
    </div>
  );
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

function useSimpleToast() {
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

// ---------------------------------------------------------------------------
// 1. My Account Menu Screen (connects Settings -> My Account to all 4 sub-pages)
// ---------------------------------------------------------------------------
const MENU_ITEMS: ReadonlyArray<{
  id: Exclude<MyAccountRouteId, 'my-account'>;
  labelKey: 'customerProfile' | 'addressInformation' | 'identityInformation' | 'subscriptionInfo';
  icon: ReactNode;
}> = [
  {
    id: 'customer-profile',
    labelKey: 'customerProfile',
    icon: (
      <svg viewBox="0 0 24 24" style={{ width: uCalc(6.5), height: uCalc(6.5) }} aria-hidden="true">
        <path
          d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"
          fill="#2196f3"
        />
      </svg>
    ),
  },
  {
    id: 'address-information',
    labelKey: 'addressInformation',
    icon: (
      <svg viewBox="0 0 24 24" style={{ width: uCalc(6.5), height: uCalc(6.5) }} aria-hidden="true">
        <path
          d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"
          fill="#3fa151"
        />
      </svg>
    ),
  },
  {
    id: 'identity-information',
    labelKey: 'identityInformation',
    icon: (
      <svg viewBox="0 0 24 24" style={{ width: uCalc(6.5), height: uCalc(6.5) }} aria-hidden="true">
        <path
          d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zM9 8c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2zm4 8H5v-1c0-1.33 2.67-2 4-2s4 .67 4 2v1zm6-1h-4v-1.5h4V15zm0-3h-4v-1.5h4V12zm0-3h-4V7.5h4V9z"
          fill="#1057a2"
        />
      </svg>
    ),
  },
  {
    id: 'subscription-info',
    labelKey: 'subscriptionInfo',
    icon: (
      <svg viewBox="0 0 24 24" style={{ width: uCalc(6.5), height: uCalc(6.5) }} aria-hidden="true">
        <path
          d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"
          fill="#f0821f"
        />
      </svg>
    ),
  },
];

export function MyAccountMenuScreen({
  onBack,
  onSelect,
}: {
  onBack: () => void;
  onSelect: (target: Exclude<MyAccountRouteId, 'my-account'>) => void;
}) {
  const { t } = useLanguage();
  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      <AccountHeader title={t.myAccount} onBack={onBack} />
      <div
        className="app-scroll-region no-scrollbar flex w-full flex-col"
        style={{
          padding: uCalc(3.5),
          gap: uCalc(3),
        }}
      >
        {MENU_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl border bg-white text-left transition-opacity active:opacity-70 focus:outline-none"
            style={{
              height: uCalc(15.6),
              paddingLeft: uCalc(4),
              paddingRight: uCalc(3.6),
              borderColor: '#ececec',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.06)',
            }}
          >
            <div className="flex items-center" style={{ gap: uCalc(3.8) }}>
              {item.icon}
              <span
                className="font-bold"
                style={{ color: '#000000', fontSize: uCalc(3.65) }}
              >
                {t[item.labelKey]}
              </span>
            </div>
            <svg
              viewBox="0 0 24 24"
              style={{ width: uCalc(5.2), height: uCalc(5.2) }}
              aria-hidden="true"
            >
              <path
                d="M9.29 6.71a1 1 0 0 0 0 1.41L13.17 12l-3.88 3.88a1 1 0 1 0 1.41 1.41l4.59-4.59a1 1 0 0 0 0-1.41L10.7 6.7a1 1 0 0 0-1.41.01z"
                fill="#9e9e9e"
              />
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Customer Profile Screen (uses ONLY app-saved UserProfile details!)
// ---------------------------------------------------------------------------
export function CustomerProfileScreen({ onBack }: { onBack: () => void }) {
  const { profile } = useUserProfile();
  const { language, t } = useLanguage();
  const [gender, setGender] = useState('Male');

  // Show only values saved in the app — NEVER hardcoded personal screenshot values
  const hasCustomName = profile.name !== DEFAULT_USER_PROFILE.name;
  const hasCustomAccount = profile.accountName !== DEFAULT_USER_PROFILE.accountName;
  const firstName = hasCustomName ? profile.name : '';
  const middleName = '';
  const lastName = hasCustomAccount ? profile.accountName : '';
  const contactNumber = profile.phoneNumber;
  const emailAddress = profile.email;

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      <AccountHeader title={t.customerProfile} onBack={onBack} />

      <div className="app-scroll-region no-scrollbar w-full">
        {/* Blue wavy hero banner matching 230753 */}
        <div
          className="relative flex w-full items-center justify-center overflow-hidden"
          style={{
            height: uCalc(48.6),
            backgroundColor: BANNER_BLUE,
          }}
        >
          <svg
            viewBox="0 0 720 350"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <path
              d="M0 155 C120 120 220 245 360 190 C500 135 610 250 720 195 L720 350 L0 350 Z"
              fill={BANNER_WAVE_BLUE}
            />
          </svg>
          <div
            className="relative flex items-center justify-center rounded-full"
            style={{
              width: uCalc(42.5),
              height: uCalc(42.5),
              backgroundColor: 'rgba(255, 255, 255, 0.25)',
            }}
          >
            <div
              className="flex items-center justify-center rounded-full"
              style={{
                width: uCalc(34.5),
                height: uCalc(34.5),
                backgroundColor: 'rgba(255, 255, 255, 0.45)',
              }}
            >
              <div
                className="flex items-center justify-center rounded-full bg-white"
                style={{
                  width: uCalc(28),
                  height: uCalc(28),
                }}
              >
                <NoImageGraphic compact />
              </div>
            </div>
          </div>
        </div>

        {/* Form fields — strictly synced to app's saved details */}
        <div
          className="flex w-full flex-col"
          style={{
            paddingLeft: uCalc(3.8),
            paddingRight: uCalc(3.8),
            paddingTop: uCalc(8),
            paddingBottom: uCalc(10),
            gap: uCalc(5.8),
          }}
        >
          <GreenUnderlineField label={t.firstName} value={firstName} readOnly />
          <GreenUnderlineField label={t.middleName} value={middleName} readOnly />
          <GreenUnderlineField label={t.lastName} value={lastName} readOnly />
          <GreenSelectField
            label={t.gender}
            value={gender}
            options={[
              { value: 'Male', label: t.male },
              { value: 'Female', label: t.female },
            ]}
            onChange={setGender}
          />
          <GreenUnderlineField
            label={t.contactNumber}
            value={contactNumber}
            readOnly
            inputMode="tel"
          />
          <GreenUnderlineField
            label={t.emailAddress}
            value={emailAddress}
            readOnly
            inputMode="email"
          />
          <GreenUnderlineField label={t.passportNumber} value="" readOnly />
          <GreenUnderlineField label={t.idNumberSsn} value="" readOnly />
          <GreenUnderlineField
            label={t.languageLabel}
            value={LANGUAGE_DISPLAY_NAMES[language]}
            readOnly
          />
          <GreenUnderlineField
            label={t.customerClass}
            value="Level 1 Customers"
            readOnly
          />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Address Information Screen (matching 230824)
// ---------------------------------------------------------------------------
const COUNTRIES = ['Ethiopia'] as const;
const STATES = ['Addis Ababa', 'Oromia', 'Amhara', 'Somali', 'Harari', 'Dire Dawa'] as const;
const CITIES = ['Addis Ababa', 'Dire Dawa', 'Harar', 'Jigjiga', 'Adama', 'Bahir Dar'] as const;

export function AddressInformationScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const [house, setHouse] = useState('');
  const [street, setStreet] = useState('');
  const [zip, setZip] = useState('');
  const [country, setCountry] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [city, setCity] = useState('');
  const { toast, showToast } = useSimpleToast();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    showToast(t.submitted);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
      noValidate
    >
      <AccountHeader title={t.addressInformation} onBack={onBack} />

      <div
        className="app-scroll-region no-scrollbar flex w-full flex-col"
        style={{
          paddingLeft: uCalc(3.8),
          paddingRight: uCalc(3.8),
          paddingTop: uCalc(8),
          paddingBottom: uCalc(10),
          gap: uCalc(6.2),
        }}
      >
        <GreenUnderlineField label={t.houseApartment} value={house} onChange={setHouse} />
        <GreenUnderlineField label={t.street} value={street} onChange={setStreet} />
        <GreenUnderlineField label={t.zipPostalCode} value={zip} onChange={setZip} />
        <GreenSelectField
          label={t.country}
          value={country}
          placeholder={t.selectCountry}
          options={COUNTRIES}
          onChange={setCountry}
        />
        <GreenSelectField
          label={t.state}
          value={stateVal}
          placeholder={t.selectState}
          options={STATES}
          onChange={setStateVal}
        />
        <GreenSelectField
          label={t.city}
          value={city}
          placeholder={t.selectCity}
          options={CITIES}
          onChange={setCity}
        />

        <button
          type="submit"
          className="cursor-pointer border-0 font-bold transition-opacity active:opacity-80 focus:outline-none"
          style={{
            marginTop: uCalc(3.2),
            marginLeft: uCalc(4),
            marginRight: uCalc(4),
            height: uCalc(12.2),
            borderRadius: uCalc(2),
            backgroundColor: BUTTON_BLUE,
            color: '#ffffff',
            fontSize: uCalc(3.6),
            boxShadow: '0 3px 8px rgba(16, 87, 162, 0.3)',
          }}
        >
          {t.update}
        </button>
      </div>

      <ToastBar message={toast} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// 4. Identity Information Screen (matching 230816)
// ---------------------------------------------------------------------------
export function IdentityInformationScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const { toast, showToast } = useSimpleToast();

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      <AccountHeader title={t.identityInformation} onBack={onBack} />

      <div
        className="app-scroll-region no-scrollbar flex w-full flex-col"
        style={{
          paddingLeft: uCalc(3.2),
          paddingRight: uCalc(3.2),
          paddingTop: uCalc(6.8),
          paddingBottom: uCalc(8),
          gap: uCalc(6.2),
        }}
      >
        {[
          { key: 'front', label: t.frontCaptureScan },
          { key: 'back', label: t.backCaptureScan },
        ].map(({ key, label }) => (
          <div key={key} className="flex flex-col" style={{ gap: uCalc(2) }}>
            <span
              className="font-bold"
              style={{ color: '#000000', fontSize: uCalc(3.45) }}
            >
              {label}
            </span>
            <button
              type="button"
              onClick={() => showToast(label)}
              className="flex w-full cursor-pointer items-center justify-center rounded-md bg-white transition-opacity active:opacity-75 focus:outline-none"
              style={{
                height: uCalc(48.5),
                border: `1.5px solid ${BUTTON_BLUE}`,
                padding: uCalc(4.5),
              }}
            >
              <div
                className="flex h-full w-full items-center justify-center rounded"
                style={{
                  border: `1.5px solid ${BUTTON_BLUE}`,
                  maxWidth: uCalc(62),
                }}
              >
                <NoImageGraphic />
              </div>
            </button>
          </div>
        ))}
      </div>

      <ToastBar message={toast} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Subscription Info Screen (uses ONLY app-saved UserProfile details!)
// ---------------------------------------------------------------------------
export function SubscriptionInfoScreen({ onBack }: { onBack: () => void }) {
  const { profile } = useUserProfile();
  const { t } = useLanguage();
  const hasCustomAccount = profile.accountName !== DEFAULT_USER_PROFILE.accountName;

  const subscriptionPhone = profile.phoneNumber;
  const accountTitle = hasCustomAccount ? profile.accountName : '';
  const accountCurrency = hasCustomAccount ? profile.currency : '';

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      <AccountHeader title={t.subscriptionInfo} onBack={onBack} />

      <div
        className="app-scroll-region no-scrollbar flex w-full flex-col"
        style={{
          paddingLeft: uCalc(3.2),
          paddingRight: uCalc(3.2),
          paddingTop: uCalc(4.6),
          paddingBottom: uCalc(10),
          gap: uCalc(4.6),
        }}
      >
        <GreenUnderlineField
          label={t.subscriptionIdMobile}
          value={subscriptionPhone}
          readOnly
        />
        <GreenUnderlineField label={t.subscriberId} value="" readOnly />
        <GreenUnderlineField label={t.payMode} value="Prepaid" readOnly />
        <GreenUnderlineField label={t.productBrand} value="" readOnly />
        <GreenUnderlineField label={t.username} value={subscriptionPhone} readOnly />
        <GreenUnderlineField label={t.deviceId} value="" readOnly />
        <GreenUnderlineField
          label={t.accountTitleDefault}
          value={accountTitle}
          readOnly
        />
        <GreenUnderlineField
          label={t.accountCurrencyDefault}
          value={accountCurrency}
          readOnly
        />
      </div>
    </div>
  );
}
