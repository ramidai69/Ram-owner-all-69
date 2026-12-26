'use client';
import { useRef, useState, type FormEvent } from 'react';
import {
  HotspotButton,
  PngSlice,
  uCalc,
  type SliceRect,
} from '../components/PngSlice';
import { TextLabelMask } from '../components/LiveTextMasks';
import { useLanguage, type AppLanguage } from '../context/LanguageContext';
import { getLoginPin } from '../utils/pinStorage';

export type { AppLanguage };

const LOGIN_LOGO_PNG = '/ebirr-assets/ebirr-login-logo.png';
const BOTTOM_NAV_PNG = '/ebirr-assets/aistudio/Screenshot_20261224-231736_Ebirr_b4e97450.png';
const NATURAL_W = 720;
const NATURAL_H = 1529;

const BOTTOM_SLICE_TOP = 1215;
const BOTTOM_SLICE_HEIGHT = NATURAL_H - BOTTOM_SLICE_TOP; // 314

const SCAN_PAY_RECT: SliceRect = { x: 295, y: 1225, w: 130, h: 150 };
const NAV_OFFLINE_RECT: SliceRect = { x: 0, y: 1430, w: 240, h: 99 };
const NAV_MONEY_RECT: SliceRect = { x: 240, y: 1430, w: 240, h: 99 };
const NAV_FERES_RECT: SliceRect = { x: 480, y: 1430, w: 240, h: 99 };

const BANNER_GREEN = '#06882f';
const ACCENT_GREEN = '#3fa151';
const BUTTON_BLUE = '#1057a2';

interface LoginCopy {
  banner: string;
  selectLang: string;
  labels: Record<AppLanguage, string>;
  placeholder: string;
  loginBtn: string;
  forgot: string;
  wrongPin: string;
}

const LOGIN_I18N: Record<AppLanguage, LoginCopy> = {
  amharic: {
    banner: 'እባክዎ የይለፍ ቃል ስገቡ',
    selectLang: 'የመተግበሪያ ቋንቋን ይምረጡ',
    labels: {
      amharic: 'Amharic',
      afaan_oromo: 'Afaan Oromo',
      somali: 'Somali',
      english: 'English',
    },
    placeholder: 'ፒን ያስገቡ',
    loginBtn: 'ይግቡ',
    forgot: 'የይለፍ ቃል ረስተዋል??',
    wrongPin: 'የተሳሳተ ፒን/የይለፍ ቃል',
  },
  afaan_oromo: {
    banner: 'Jecha darbii/ lakkoofsa iccitii galchaa',
    selectLang: 'afaan app filadhaa',
    labels: {
      amharic: 'Amharic',
      afaan_oromo: 'Afaan Oromo',
      somali: 'Somali',
      english: 'English',
    },
    placeholder: 'lakkoofsa iccitii galchaa',
    loginBtn: 'Seeni',
    forgot: 'Jecha Darbii irraanfadhe?',
    wrongPin: 'Jecha darbii dogoggoraa',
  },
  somali: {
    banner: 'Fadlan Gali PIN/Password',
    selectLang: 'Fadlan dooro luuqada',
    labels: {
      amharic: 'Amharic',
      afaan_oromo: 'Afaan Oromo',
      somali: 'Somali',
      english: 'English',
    },
    placeholder: 'Fadlan gali PIN/Password',
    loginBtn: 'Gal',
    forgot: 'Ma ilowday Password ka?',
    wrongPin: 'PIN/Password khaldan',
  },
  english: {
    banner: 'Please enter your PIN/Password',
    selectLang: 'Select App language',
    labels: {
      amharic: 'Amharic',
      afaan_oromo: 'Afaan Oromo',
      somali: 'Somali',
      english: 'English',
    },
    placeholder: 'Enter PIN/Password',
    loginBtn: 'Login',
    forgot: 'Forgot PIN/Password?',
    wrongPin: 'Incorrect PIN/Password',
  },
};

const LANGUAGE_ORDER: readonly AppLanguage[] = [
  'amharic',
  'afaan_oromo',
  'somali',
  'english',
];

interface LoginScreenProps {
  onLogin: (pin: string, language: AppLanguage) => void;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const { language, setLanguage, t } = useLanguage();
  const [pin, setPin] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const copy = LOGIN_I18N[language];
  const showFloatingLabel = isFocused || pin.length > 0;

  const handleLanguageChange = (next: AppLanguage) => {
    setLanguage(next);
  };

  const triggerToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1800);
  };

  const handleSubmit = (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (pin.trim() !== getLoginPin()) {
      triggerToast(copy.wrongPin);
      return;
    }
    onLogin(pin.trim(), language);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
      noValidate
    >
      {/* Top logo + curved green banner with live translated prompt */}
      <div className="relative w-full shrink-0" style={{ backgroundColor: '#ffffff' }}>
        <div
          className="relative w-full"
          style={{
            height: uCalc(15.5),
            backgroundColor: '#ffffff',
          }}
        >
          <img
            src={LOGIN_LOGO_PNG}
            alt="Ebirr"
            draggable={false}
            className="absolute block select-none"
            style={{
              left: uCalc(13.6),
              top: uCalc(2.6),
              width: uCalc(13.3),
              height: uCalc(13.3),
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
          />
        </div>

        {/* Exact green wave SVG matching the Ebirr Login header */}
        <div className="relative w-full" style={{ height: uCalc(29.2) }}>
          <svg
            viewBox="0 0 720 210"
            preserveAspectRatio="none"
            className="block h-full w-full"
            aria-hidden="true"
          >
            <path
              d="M0 15 C90 22 155 110 245 96 C335 82 375 -10 475 18 C565 44 625 112 720 92 L720 210 L0 210 Z"
              fill={BANNER_GREEN}
            />
          </svg>
          <p
            className="m-0 absolute inset-x-0 flex items-center justify-center text-center font-bold"
            style={{
              bottom: uCalc(3.8),
              height: uCalc(8.2),
              paddingLeft: uCalc(4),
              paddingRight: uCalc(4),
              color: '#ffffff',
              fontSize: uCalc(3.55),
              lineHeight: 1.2,
            }}
          >
            {copy.banner}
          </p>
        </div>
      </div>

      {/* Live Form Section: Language Selector + PIN Input + Login Button + Forgot */}
      <div
        className="flex w-full shrink-0 flex-col"
        style={{
          paddingLeft: uCalc(4.2),
          paddingRight: uCalc(7.8),
          paddingTop: uCalc(3.4),
        }}
      >
        {/* Select App language live label (fixed height so layout never shifts) */}
        <p
          className="m-0 flex items-center font-bold"
          style={{
            color: '#6b7280',
            fontSize: uCalc(3.05),
            lineHeight: 1.2,
            height: uCalc(4.4),
            marginBottom: uCalc(2.0),
          }}
        >
          {copy.selectLang}
        </p>

        {/* Live 4-language radio row (fixed height, labels always stay in English) */}
        <div
          className="grid grid-cols-4 items-center"
          style={{
            gap: uCalc(1.2),
            height: uCalc(9.2),
            marginBottom: uCalc(4.2),
          }}
          role="radiogroup"
          aria-label={copy.selectLang}
        >
          {LANGUAGE_ORDER.map((langId) => {
            const isSelected = language === langId;
            return (
              <button
                key={langId}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleLanguageChange(langId)}
                className="flex min-w-0 cursor-pointer items-center border-0 bg-transparent p-0 text-left transition-opacity active:opacity-70 focus:outline-none"
                style={{ gap: uCalc(1.6) }}
              >
                <span
                  className="flex shrink-0 items-center justify-center rounded-full"
                  style={{
                    width: uCalc(4.8),
                    height: uCalc(4.8),
                    border: `2px solid ${isSelected ? ACCENT_GREEN : '#6b7280'}`,
                    backgroundColor: '#ffffff',
                  }}
                >
                  {isSelected && (
                    <span
                      className="rounded-full"
                      style={{
                        width: uCalc(2.5),
                        height: uCalc(2.5),
                        backgroundColor: ACCENT_GREEN,
                      }}
                    />
                  )}
                </span>
                <span
                  className="font-bold leading-tight"
                  style={{
                    color: '#000000',
                    fontSize: uCalc(3.0),
                  }}
                >
                  {copy.labels[langId]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live PIN/Password input with green underline + eye toggle */}
        <div
          className="relative flex w-full items-end"
          style={{
            paddingTop: uCalc(3.2),
            paddingBottom: uCalc(1.6),
            borderBottom: `1.6px solid ${ACCENT_GREEN}`,
          }}
        >
          {showFloatingLabel && (
            <span
              className="pointer-events-none absolute left-0 whitespace-nowrap leading-none"
              style={{
                top: 0,
                color: ACCENT_GREEN,
                fontSize: uCalc(2.85),
              }}
            >
              {copy.placeholder}
            </span>
          )}
          <input
            type={showPin ? 'text' : 'password'}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={showFloatingLabel ? '' : copy.placeholder}
            autoComplete="current-password"
            aria-label={copy.placeholder}
            className="min-w-0 flex-1 border-0 bg-transparent p-0 font-normal outline-none placeholder:text-[#969696]"
            style={{
              height: uCalc(7),
              color: '#111111',
              caretColor: ACCENT_GREEN,
              fontSize: uCalc(4.0),
              lineHeight: 1.2,
              letterSpacing: !showPin && pin.length > 0 ? '0.08em' : 'normal',
            }}
          />
          <button
            type="button"
            aria-label={showPin ? 'Hide PIN/Password' : 'Show PIN/Password'}
            onClick={() => setShowPin((prev) => !prev)}
            className="flex shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-opacity active:opacity-65 focus:outline-none"
            style={{
              width: uCalc(8),
              height: uCalc(6.4),
            }}
          >
            <svg
              viewBox="0 0 36 24"
              style={{ width: uCalc(5.4), height: uCalc(3.6) }}
              aria-hidden="true"
            >
              <path
                d="M18 3C10.5 3 4.3 7.6 2 12c2.3 4.4 8.5 9 16 9s13.7-4.6 16-9c-2.3-4.4-8.5-9-16-9zm0 14.5a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11zm0-8.6a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2z"
                fill={BUTTON_BLUE}
              />
              {showPin && (
                <>
                  <line
                    x1="5"
                    y1="21"
                    x2="31"
                    y2="3"
                    stroke="#ffffff"
                    strokeWidth="4.6"
                    strokeLinecap="round"
                  />
                  <line
                    x1="5"
                    y1="21"
                    x2="31"
                    y2="3"
                    stroke={BUTTON_BLUE}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                </>
              )}
            </svg>
          </button>
        </div>

        {/* Live Blue Login Button */}
        <button
          type="submit"
          className="w-full cursor-pointer border-0 font-bold transition-opacity active:opacity-80 focus:outline-none"
          style={{
            marginTop: uCalc(6.8),
            height: uCalc(11.6),
            borderRadius: uCalc(1.6),
            backgroundColor: BUTTON_BLUE,
            color: '#ffffff',
            fontSize: uCalc(3.9),
            boxShadow: '0 3px 8px rgba(16, 87, 162, 0.3)',
          }}
        >
          {copy.loginBtn}
        </button>

        {/* Live Forgot PIN/Password link */}
        <div className="flex w-full justify-end" style={{ marginTop: uCalc(2.4) }}>
          <button
            type="button"
            onClick={() => triggerToast(copy.forgot)}
            className="cursor-pointer border-0 bg-transparent p-0 font-normal transition-opacity active:opacity-65 focus:outline-none"
            style={{
              color: '#8c929a',
              fontSize: uCalc(3.35),
            }}
          >
            {copy.forgot}
          </button>
        </div>
      </div>

      {/* Flexible white middle spacer absorbs all aspect ratios cleanly */}
      <div className="w-full flex-1" style={{ backgroundColor: '#ffffff' }} />

      {/* Bottom fixed slice: Scan & Pay + divider + Offline / Money / Feres */}
      <PngSlice
        src={BOTTOM_NAV_PNG}
        alt="Scan & Pay and navigation"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={BOTTOM_SLICE_TOP}
        sliceHeight={BOTTOM_SLICE_HEIGHT}
        backgroundColor="#ffffff"
      >
        {/* Live translated bottom labels when non-English */}
        <TextLabelMask
          text={t.scanPay}
          rect={{ x: 245, y: 1335, w: 230, h: 42 }}
          sliceTop={BOTTOM_SLICE_TOP}
          sliceHeight={BOTTOM_SLICE_HEIGHT}
          align="center"
          color="#111111"
          fontSizeU={2.95}
          fontWeight={700}
        />
        <TextLabelMask
          text={t.money}
          rect={{ x: 265, y: 1490, w: 190, h: 32 }}
          sliceTop={BOTTOM_SLICE_TOP}
          sliceHeight={BOTTOM_SLICE_HEIGHT}
          align="center"
          color="#3fa151"
          fontSizeU={2.6}
          fontWeight={700}
        />
        <TextLabelMask
          text={t.feres}
          rect={{ x: 505, y: 1490, w: 190, h: 32 }}
          sliceTop={BOTTOM_SLICE_TOP}
          sliceHeight={BOTTOM_SLICE_HEIGHT}
          align="center"
          color="#757575"
          fontSizeU={2.6}
          fontWeight={600}
        />
        <HotspotButton
          rect={SCAN_PAY_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={BOTTOM_SLICE_TOP}
          sliceHeight={BOTTOM_SLICE_HEIGHT}
          aria-label={t.scanPay}
          onClick={() => {}}
        />
        <HotspotButton
          rect={NAV_OFFLINE_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={BOTTOM_SLICE_TOP}
          sliceHeight={BOTTOM_SLICE_HEIGHT}
          aria-label="Offline"
          onClick={() => {}}
        />
        <HotspotButton
          rect={NAV_MONEY_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={BOTTOM_SLICE_TOP}
          sliceHeight={BOTTOM_SLICE_HEIGHT}
          aria-label={t.money}
          onClick={() => {}}
        />
        <HotspotButton
          rect={NAV_FERES_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={BOTTOM_SLICE_TOP}
          sliceHeight={BOTTOM_SLICE_HEIGHT}
          aria-label={t.feres}
          onClick={() => {}}
        />
      </PngSlice>

      {toast && (
        <div
          className="pointer-events-none absolute inset-x-0 flex justify-center"
          style={{ bottom: uCalc(26) }}
        >
          <div
            className="rounded-lg px-4 py-2 font-medium"
            style={{
              backgroundColor: 'rgba(17, 24, 39, 0.88)',
              color: '#ffffff',
              fontSize: uCalc(3.2),
            }}
          >
            {toast}
          </div>
        </div>
      )}
    </form>
  );
}
