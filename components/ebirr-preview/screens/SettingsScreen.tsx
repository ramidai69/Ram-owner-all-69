'use client';
import { useRef, useState } from 'react';
import { HeaderTitleMask, TextLabelMask } from '../components/LiveTextMasks';
import {
  HotspotButton,
  PngSlice,
  uCalc,
  type SliceRect,
} from '../components/PngSlice';
import { useLanguage } from '../context/LanguageContext';

const SETTINGS_PNG = '/ebirr-assets/aistudio/image_069d19bb.png';
const NATURAL_W = 720;
const NATURAL_H = 1529;
const HEADER_SLICE_TOP = 0;
const HEADER_SLICE_HEIGHT = 98;
const BODY_SLICE_TOP = 98;
const BODY_SLICE_HEIGHT = NATURAL_H - HEADER_SLICE_HEIGHT; // 1431

export type SettingsItemId =
  | 'verify-fayda'
  | 'my-account'
  | 'generate-qr'
  | 'fuel-payment'
  | 'referrals'
  | 'security'
  | 'appearance'
  | 'share-app'
  | 'switch-bank'
  | 'logout'
  | 'about-ebirr';

const SETTINGS_ITEMS: ReadonlyArray<{
  id: SettingsItemId;
  labelKey:
    | 'verifyFayda'
    | 'myAccount'
    | 'generateQr'
    | 'fuelPayment'
    | 'referrals'
    | 'security'
    | 'appearance'
    | 'shareApp'
    | 'switchBank'
    | 'logout'
    | 'aboutEbirr';
  rect: SliceRect;
  textRect: SliceRect;
}> = [
  { id: 'verify-fayda', labelKey: 'verifyFayda', rect: { x: 0, y: 98, w: 720, h: 101 }, textRect: { x: 120, y: 108, w: 500, h: 52 } },
  { id: 'my-account', labelKey: 'myAccount', rect: { x: 0, y: 199, w: 720, h: 133 }, textRect: { x: 120, y: 242, w: 500, h: 52 } },
  { id: 'generate-qr', labelKey: 'generateQr', rect: { x: 0, y: 332, w: 720, h: 133 }, textRect: { x: 120, y: 374, w: 500, h: 52 } },
  { id: 'fuel-payment', labelKey: 'fuelPayment', rect: { x: 0, y: 465, w: 720, h: 133 }, textRect: { x: 120, y: 508, w: 500, h: 52 } },
  { id: 'referrals', labelKey: 'referrals', rect: { x: 0, y: 598, w: 720, h: 133 }, textRect: { x: 120, y: 640, w: 500, h: 52 } },
  { id: 'security', labelKey: 'security', rect: { x: 0, y: 731, w: 720, h: 133 }, textRect: { x: 120, y: 774, w: 500, h: 52 } },
  { id: 'appearance', labelKey: 'appearance', rect: { x: 0, y: 864, w: 720, h: 133 }, textRect: { x: 120, y: 907, w: 500, h: 52 } },
  { id: 'share-app', labelKey: 'shareApp', rect: { x: 0, y: 997, w: 720, h: 133 }, textRect: { x: 120, y: 1040, w: 500, h: 52 } },
  { id: 'switch-bank', labelKey: 'switchBank', rect: { x: 0, y: 1130, w: 720, h: 133 }, textRect: { x: 120, y: 1172, w: 500, h: 52 } },
  { id: 'logout', labelKey: 'logout', rect: { x: 0, y: 1263, w: 720, h: 133 }, textRect: { x: 120, y: 1306, w: 500, h: 52 } },
  { id: 'about-ebirr', labelKey: 'aboutEbirr', rect: { x: 0, y: 1396, w: 720, h: 133 }, textRect: { x: 120, y: 1438, w: 500, h: 52 } },
];

const APPEARANCE_KEY = 'ebirr_appearance_v1';
type AppearanceMode = 'system' | 'light' | 'dark';

interface SettingsScreenProps {
  onBack: () => void;
  onLogout: () => void;
  onOpenMyAccount?: () => void;
  onNavigateSub?: (
    target:
      | 'verifayda-auth'
      | 'verify-friend'
      | 'account-qr'
      | 'transaction-qr'
      | 'fuel-payment'
      | 'referrals'
      | 'security'
      | 'share-app'
      | 'about-ebirr',
  ) => void;
}

export function SettingsScreen({
  onBack,
  onLogout,
  onOpenMyAccount,
  onNavigateSub,
}: SettingsScreenProps) {
  const { t } = useLanguage();
  const [toast, setToast] = useState<string | null>(null);
  const [activeOverlay, setActiveOverlay] = useState<
    'none' | 'fayda' | 'qr' | 'appearance' | 'switch-bank'
  >('none');
  const [appearance, setAppearance] = useState<AppearanceMode>(() => {
    if (typeof window === 'undefined') return 'system';
    try {
      const saved = window.localStorage.getItem(APPEARANCE_KEY);
      if (saved === 'system' || saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'system';
  });
  const timerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 1800);
  };

  const handleSelectAppearance = (mode: AppearanceMode) => {
    setAppearance(mode);
    try {
      window.localStorage.setItem(APPEARANCE_KEY, mode);
    } catch {
      // ignore
    }
    setActiveOverlay('none');
  };

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      {/* Fixed green header */}
      <PngSlice
        src={SETTINGS_PNG}
        alt="Settings Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#3fa151"
      >
        <HeaderTitleMask title={t.settings} />
        <HotspotButton
          rect={{ x: 0, y: 0, w: 112, h: 98 }}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Back to Home"
          onClick={onBack}
        />
      </PngSlice>

      {/* Scrollable list preserving exact crisp icons and row proportions */}
      <div
        className="app-scroll-region no-scrollbar w-full"
        style={{ backgroundColor: '#ffffff' }}
      >
        <PngSlice
          src={SETTINGS_PNG}
          alt="Settings Options"
          naturalWidth={NATURAL_W}
          naturalHeight={NATURAL_H}
          sliceTop={BODY_SLICE_TOP}
          sliceHeight={BODY_SLICE_HEIGHT}
          backgroundColor="#ffffff"
        >
          {SETTINGS_ITEMS.map((item) => {
            const label = t[item.labelKey];
            return (
              <div key={item.id}>
                <TextLabelMask
                  text={label}
                  rect={item.textRect}
                  sliceTop={BODY_SLICE_TOP}
                  sliceHeight={BODY_SLICE_HEIGHT}
                  color="#000000"
                  fontSizeU={3.45}
                  fontWeight={700}
                  paddingLeftU={0.8}
                />
                <HotspotButton
                  rect={item.rect}
                  naturalWidth={NATURAL_W}
                  sliceTop={BODY_SLICE_TOP}
                  sliceHeight={BODY_SLICE_HEIGHT}
                  aria-label={label}
                  onClick={() => {
                    if (item.id === 'logout') {
                      onLogout();
                    } else if (item.id === 'my-account' && onOpenMyAccount) {
                      onOpenMyAccount();
                    } else if (item.id === 'verify-fayda') {
                      setActiveOverlay('fayda');
                    } else if (item.id === 'generate-qr') {
                      setActiveOverlay('qr');
                    } else if (item.id === 'appearance') {
                      setActiveOverlay('appearance');
                    } else if (item.id === 'switch-bank') {
                      setActiveOverlay('switch-bank');
                    } else if (item.id === 'fuel-payment' && onNavigateSub) {
                      onNavigateSub('fuel-payment');
                    } else if (item.id === 'referrals' && onNavigateSub) {
                      onNavigateSub('referrals');
                    } else if (item.id === 'security' && onNavigateSub) {
                      onNavigateSub('security');
                    } else if (item.id === 'share-app' && onNavigateSub) {
                      onNavigateSub('share-app');
                    } else if (item.id === 'about-ebirr' && onNavigateSub) {
                      onNavigateSub('about-ebirr');
                    } else {
                      showToast(label);
                    }
                  }}
                />
              </div>
            );
          })}
        </PngSlice>
        {/* Subtle bottom scroll clearance so Settings scrolls smoothly on tall phones (matches 192421) */}
        <div
          className="w-full shrink-0"
          style={{ height: uCalc(12), backgroundColor: '#ffffff' }}
        />
      </div>

      {/* Generate QR Code floating popup menu (Screenshot_20261225-154415_Ebirr) */}
      {activeOverlay === 'qr' && (
        <div
          className="absolute inset-0"
          style={{ zIndex: 35, backgroundColor: 'transparent' }}
          onClick={() => setActiveOverlay('none')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-0 overflow-hidden bg-white"
            style={{
              top: uCalc(64.6),
              width: uCalc(47.8),
              borderRadius: uCalc(0.8),
              boxShadow: '0 6px 18px rgba(0, 0, 0, 0.22)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setActiveOverlay('none');
                onNavigateSub?.('account-qr');
              }}
              className="flex w-full cursor-pointer items-center border-0 bg-white text-left font-bold transition-colors active:bg-gray-100 focus:outline-none"
              style={{
                height: uCalc(11.6),
                paddingLeft: uCalc(3.8),
                color: '#000000',
                fontSize: uCalc(3.25),
              }}
            >
              Account QR Code
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveOverlay('none');
                onNavigateSub?.('transaction-qr');
              }}
              className="flex w-full cursor-pointer items-center border-0 bg-white text-left font-bold transition-colors active:bg-gray-100 focus:outline-none"
              style={{
                height: uCalc(11.6),
                paddingLeft: uCalc(3.8),
                color: '#000000',
                fontSize: uCalc(3.25),
              }}
            >
              Transaction QR Code
            </button>
          </div>
        </div>
      )}

      {/* Verify with Fayda (NID) bottom sheet (Screenshot_20261225-154941_Ebirr) */}
      {activeOverlay === 'fayda' && (
        <div
          className="absolute inset-0 flex items-end"
          style={{ zIndex: 40, backgroundColor: 'rgba(0, 0, 0, 0.48)' }}
          onClick={() => setActiveOverlay('none')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl bg-white"
            style={{
              paddingLeft: uCalc(3.4),
              paddingRight: uCalc(3.4),
              paddingTop: uCalc(4.2),
              paddingBottom: uCalc(4.8),
            }}
          >
            <h2
              className="m-0 text-center font-bold"
              style={{ color: '#000000', fontSize: uCalc(4.15), marginBottom: uCalc(3.8) }}
            >
              {t.verifyFayda}
            </h2>

            <div className="flex flex-col" style={{ gap: uCalc(3.2) }}>
              <button
                type="button"
                onClick={() => {
                  setActiveOverlay('none');
                  onNavigateSub?.('verifayda-auth');
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border bg-white text-left transition-colors active:bg-gray-50 focus:outline-none"
                style={{
                  padding: uCalc(4.2),
                  gap: uCalc(3.2),
                  borderColor: '#e5e7eb',
                }}
              >
                <div className="flex min-w-0 items-center" style={{ gap: uCalc(3.8) }}>
                  <svg viewBox="0 0 24 24" style={{ width: uCalc(7.8), height: uCalc(7.8), flexShrink: 0 }} aria-hidden="true">
                    <path d="M8 2h8v2H8V2zm0 18h8v2H8v-2zM6 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm6 3a2.2 2.2 0 1 0 0 4.4A2.2 2.2 0 0 0 12 8zm-4 8h8v-.8c0-1.5-2.6-2.4-4-2.4s-4 .9-4 2.4v.8z" fill="#2ea843" />
                  </svg>
                  <div className="min-w-0">
                    <div className="font-bold" style={{ color: '#000000', fontSize: uCalc(3.6) }}>
                      Verify myself
                    </div>
                    <div
                      className="font-semibold"
                      style={{ color: '#8f8f8f', fontSize: uCalc(2.9), lineHeight: 1.3 }}
                    >
                      Use your own Fayda National ID to verify this account
                    </div>
                  </div>
                </div>
                <svg viewBox="0 0 24 24" style={{ width: uCalc(5.6), height: uCalc(5.6), flexShrink: 0 }} aria-hidden="true">
                  <path d="M9.29 6.71a1 1 0 0 0 0 1.41L13.17 12l-3.88 3.88a1 1 0 1 0 1.41 1.41l4.59-4.59a1 1 0 0 0 0-1.41L10.7 6.7a1 1 0 0 0-1.41.01z" fill="#b8b8b8" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveOverlay('none');
                  onNavigateSub?.('verify-friend');
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border bg-white text-left transition-colors active:bg-gray-50 focus:outline-none"
                style={{
                  padding: uCalc(4.2),
                  gap: uCalc(3.2),
                  borderColor: '#e5e7eb',
                }}
              >
                <div className="flex min-w-0 items-center" style={{ gap: uCalc(3.8) }}>
                  <svg viewBox="0 0 24 24" style={{ width: uCalc(7.8), height: uCalc(7.8), flexShrink: 0 }} aria-hidden="true">
                    <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" fill="#2ea843" />
                  </svg>
                  <div className="min-w-0">
                    <div className="font-bold" style={{ color: '#000000', fontSize: uCalc(3.6) }}>
                      Verify a friend
                    </div>
                    <div
                      className="font-semibold"
                      style={{ color: '#8f8f8f', fontSize: uCalc(2.9), lineHeight: 1.3 }}
                    >
                      Help someone else verify their account with their Fayda National ID
                    </div>
                  </div>
                </div>
                <svg viewBox="0 0 24 24" style={{ width: uCalc(5.6), height: uCalc(5.6), flexShrink: 0 }} aria-hidden="true">
                  <path d="M9.29 6.71a1 1 0 0 0 0 1.41L13.17 12l-3.88 3.88a1 1 0 1 0 1.41 1.41l4.59-4.59a1 1 0 0 0 0-1.41L10.7 6.7a1 1 0 0 0-1.41.01z" fill="#b8b8b8" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Appearance Dialog (Screenshot_20261225-154459_Ebirr) */}
      {activeOverlay === 'appearance' && (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            zIndex: 40,
            backgroundColor: 'rgba(0, 0, 0, 0.48)',
            paddingLeft: uCalc(6.2),
            paddingRight: uCalc(6.2),
          }}
          onClick={() => setActiveOverlay('none')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-sm bg-white"
            style={{
              padding: uCalc(6),
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.28)',
            }}
          >
            <h2
              className="m-0 font-bold"
              style={{ color: '#000000', fontSize: uCalc(4.15), marginBottom: uCalc(5) }}
            >
              {t.appearance}
            </h2>
            <div className="flex flex-col" style={{ gap: uCalc(5.6) }}>
              {(
                [
                  { id: 'system', label: 'Use device theme' },
                  { id: 'light', label: 'Light theme' },
                  { id: 'dark', label: 'Dark theme' },
                ] as const
              ).map((opt) => {
                const selected = appearance === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectAppearance(opt.id)}
                    className="flex w-full cursor-pointer items-center border-0 bg-transparent p-0 text-left focus:outline-none"
                    style={{ gap: uCalc(6) }}
                  >
                    <span
                      className="flex shrink-0 items-center justify-center rounded-full"
                      style={{
                        width: uCalc(5.4),
                        height: uCalc(5.4),
                        border: `2px solid ${selected ? '#3fa151' : '#757575'}`,
                      }}
                    >
                      {selected && (
                        <span
                          className="rounded-full"
                          style={{
                            width: uCalc(2.7),
                            height: uCalc(2.7),
                            backgroundColor: '#3fa151',
                          }}
                        />
                      )}
                    </span>
                    <span
                      className="font-bold"
                      style={{ color: '#000000', fontSize: uCalc(3.45) }}
                    >
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end" style={{ marginTop: uCalc(8.5) }}>
              <button
                type="button"
                onClick={() => setActiveOverlay('none')}
                className="cursor-pointer border-0 bg-transparent p-0 font-bold tracking-wide focus:outline-none"
                style={{ color: '#3fa151', fontSize: uCalc(3.1) }}
              >
                CANCEL
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Switch Bank Confirmation Dialog (Screenshot_20261225-154518_Ebirr) */}
      {activeOverlay === 'switch-bank' && (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            zIndex: 40,
            backgroundColor: 'rgba(0, 0, 0, 0.48)',
            paddingLeft: uCalc(6.2),
            paddingRight: uCalc(6.2),
          }}
          onClick={() => setActiveOverlay('none')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-sm bg-white"
            style={{
              padding: uCalc(6),
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.28)',
            }}
          >
            <h2
              className="m-0 font-bold"
              style={{ color: '#000000', fontSize: uCalc(4.15) }}
            >
              Confirmation
            </h2>
            <p
              className="m-0 font-bold"
              style={{
                marginTop: uCalc(3.8),
                color: '#000000',
                fontSize: uCalc(3.25),
                lineHeight: 1.4,
              }}
            >
              Are you sure you want to switch from KAAFI to another Bank?
            </p>
            <div
              className="flex justify-end"
              style={{ marginTop: uCalc(10.5), gap: uCalc(6.5) }}
            >
              <button
                type="button"
                onClick={() => setActiveOverlay('none')}
                className="cursor-pointer border-0 bg-transparent p-0 font-bold tracking-wide focus:outline-none"
                style={{ color: '#3fa151', fontSize: uCalc(3.1) }}
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveOverlay('none');
                  onLogout();
                }}
                className="cursor-pointer border-0 bg-transparent p-0 font-bold tracking-wide focus:outline-none"
                style={{ color: '#3fa151', fontSize: uCalc(3.1) }}
              >
                CONFIRM
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className="pointer-events-none absolute inset-x-0 flex justify-center"
          style={{ bottom: uCalc(8), zIndex: 50 }}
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
    </div>
  );
}
