'use client';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { HiddenProfileModal } from '../components/HiddenProfileModal';
import {
  HotspotButton,
  PngSlice,
  toSliceRectStyle,
  uCalc,
  type SliceRect,
} from '../components/PngSlice';
import { TextLabelMask } from '../components/LiveTextMasks';
import { useLanguage } from '../context/LanguageContext';
import { useUserProfile } from '../context/UserProfileContext';
import { KaafiDashboardView, type KaafiRouteId } from './KaafiScreens';

type GreetingPeriodKey = 'goodMorning' | 'goodAfternoon' | 'goodNight';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function getLiveGreetingPeriod(date: Date = new Date()): GreetingPeriodKey {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'goodMorning';
  if (hour >= 12 && hour < 18) return 'goodAfternoon';
  return 'goodNight';
}

function readGreetingPeriodForClient(): GreetingPeriodKey {
  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('greeting')?.trim().toLowerCase();
    if (param === 'morning') return 'goodMorning';
    if (param === 'afternoon') return 'goodAfternoon';
    if (param === 'night') return 'goodNight';
  }
  return getLiveGreetingPeriod(new Date());
}

const HOME_PNG = '/ebirr-assets/home-grid-clean.png';
const PAY_FAB_PNG = '/ebirr-assets/pay-fab.png';
const NATURAL_W = 720;
const NATURAL_H = 1529;

// Aspect-safe vertical slices
const HEADER_SLICE_TOP = 0;
const HEADER_SLICE_HEIGHT = 299; // logos + greeting + balance row + Ebirr/KAAFI tabs + active underline
const GRID_SLICE_TOP = 299;
const GRID_SLICE_HEIGHT = 1129; // 299..1428 (all 8 service tiles + floating PAY badge)
const NAV_SLICE_TOP = 1428;
const NAV_SLICE_HEIGHT = NATURAL_H - NAV_SLICE_TOP; // 101 (divider + Money / Scan & Pay / Feres)

// Measured header coordinates on 720x1529 PNG
const GEAR_HOTSPOT_RECT: SliceRect = { x: 646, y: 14, w: 66, h: 72 };
const GREETING_COVER_RECT: SliceRect = { x: 16, y: 98, w: 684, h: 42 };
const BALANCE_ROW_MASK_RECT: SliceRect = { x: 350, y: 144, w: 355, h: 58 };
const TAB_EBIRR_RECT: SliceRect = { x: 0, y: 215, w: 360, h: 82 };
const TAB_KAAFI_RECT: SliceRect = { x: 360, y: 215, w: 360, h: 82 };
const TAB_BAR_MASK_RECT: SliceRect = { x: 0, y: 215, w: 720, h: 84 };

// Measured 8 tile cards on 720x1529 PNG
export type HomeActionId =
  | 'settings'
  | 'send-money'
  | 'cash-out'
  | 'pay-bills'
  | 'merchant-payments'
  | 'mobile-top-ups'
  | 'ebirr-to-cbe'
  | 'reports'
  | 'transfer-other-banks'
  | 'pay'
  | 'scan-pay'
  | 'feres';

const SERVICE_TILES: ReadonlyArray<{
  id: HomeActionId;
  labelKey:
    | 'sendMoney'
    | 'cashOut'
    | 'payBills'
    | 'merchantPayments'
    | 'mobileTopUps'
    | 'ebirrToCbe'
    | 'reports'
    | 'transferOtherBanks';
  rect: SliceRect;
  footerRect: SliceRect;
}> = [
  { id: 'send-money', labelKey: 'sendMoney', rect: { x: 13, y: 314, w: 337, h: 254 }, footerRect: { x: 20, y: 517, w: 323, h: 45 } },
  { id: 'cash-out', labelKey: 'cashOut', rect: { x: 369, y: 314, w: 337, h: 254 }, footerRect: { x: 376, y: 517, w: 323, h: 45 } },
  { id: 'pay-bills', labelKey: 'payBills', rect: { x: 13, y: 591, w: 337, h: 254 }, footerRect: { x: 20, y: 794, w: 323, h: 45 } },
  { id: 'merchant-payments', labelKey: 'merchantPayments', rect: { x: 369, y: 591, w: 337, h: 254 }, footerRect: { x: 376, y: 794, w: 323, h: 45 } },
  { id: 'mobile-top-ups', labelKey: 'mobileTopUps', rect: { x: 13, y: 864, w: 337, h: 254 }, footerRect: { x: 20, y: 1066, w: 323, h: 45 } },
  { id: 'ebirr-to-cbe', labelKey: 'ebirrToCbe', rect: { x: 369, y: 864, w: 337, h: 254 }, footerRect: { x: 376, y: 1066, w: 323, h: 45 } },
  { id: 'reports', labelKey: 'reports', rect: { x: 13, y: 1136, w: 337, h: 255 }, footerRect: { x: 20, y: 1338, w: 323, h: 45 } },
  { id: 'transfer-other-banks', labelKey: 'transferOtherBanks', rect: { x: 369, y: 1136, w: 337, h: 255 }, footerRect: { x: 376, y: 1338, w: 323, h: 45 } },
];

const NAV_MONEY_RECT: SliceRect = { x: 0, y: 1428, w: 240, h: 101 };
const NAV_SCAN_RECT: SliceRect = { x: 240, y: 1428, w: 240, h: 101 };
const NAV_FERES_RECT: SliceRect = { x: 480, y: 1428, w: 240, h: 101 };

interface HomeScreenProps {
  accountBalance?: string;
  shadowBalance?: string;
  currency?: string;
  activeTab?: 'ebirr' | 'kaafi';
  onTabChange?: (tab: 'ebirr' | 'kaafi') => void;
  onNavigate: (target: HomeActionId) => void;
  onNavigateKaafi?: (target: KaafiRouteId) => void;
}

export function HomeScreen({
  activeTab: controlledTab,
  onTabChange,
  onNavigate,
  onNavigateKaafi,
}: HomeScreenProps) {
  const { profile } = useUserProfile();
  const { t, isTranslated } = useLanguage();
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [internalTab, setInternalTab] = useState<'ebirr' | 'kaafi'>('ebirr');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (next: 'ebirr' | 'kaafi') => {
    setInternalTab(next);
    onTabChange?.(next);
  };
  const [editorOpen, setEditorOpen] = useState(false);
  const [passwordGateOpen, setPasswordGateOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const settingsLongPressFiredRef = useRef(false);

  const accountBalance = profile.balance;
  const shadowBalance = profile.shadowBalance;
  const currency = profile.currency;
  const [greetingPeriod, setGreetingPeriod] = useState<GreetingPeriodKey | null>(null);

  useIsomorphicLayoutEffect(() => {
    const syncGreeting = () => {
      setGreetingPeriod(readGreetingPeriodForClient());
    };
    syncGreeting();
    const intervalId = window.setInterval(syncGreeting, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncGreeting();
      }
    };
    window.addEventListener('focus', syncGreeting);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncGreeting);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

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

  const startSettingsLongPress = () => {
    settingsLongPressFiredRef.current = false;
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      settingsLongPressFiredRef.current = true;
      setPasswordInput('');
      setPasswordError('');
      setPasswordGateOpen(true);
    }, 650);
  };

  const cancelSettingsLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleSettingsClick = () => {
    if (settingsLongPressFiredRef.current) {
      settingsLongPressFiredRef.current = false;
      return;
    }
    onNavigate('settings');
  };

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (passwordInput === '6ix9ine') {
      setPasswordGateOpen(false);
      setPasswordInput('');
      setPasswordError('');
      setEditorOpen(true);
      return;
    }
    setPasswordError('Incorrect password');
  };

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      {/* Fixed Top Header Slice: logos + greeting + balance row + Ebirr/KAAFI tabs */}
      <PngSlice
        src={HOME_PNG}
        alt="Ebirr Home Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#ffffff"
      >
        {/* Settings gear hotspot (long-press opens hidden password gate) */}
        <HotspotButton
          rect={GEAR_HOTSPOT_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Settings"
          onPointerDown={startSettingsLongPress}
          onPointerUp={cancelSettingsLongPress}
          onPointerLeave={cancelSettingsLongPress}
          onPointerCancel={cancelSettingsLongPress}
          onContextMenu={(e) => e.preventDefault()}
          onClick={handleSettingsClick}
          style={{
            touchAction: 'manipulation',
            WebkitUserSelect: 'none',
            WebkitTouchCallout: 'none',
          }}
        />

        {/* Always-active live time-of-day Greeting (replaces cleaned PNG greeting seamlessly) */}
        <div
          className="pointer-events-none flex items-center overflow-hidden"
          style={{
            ...toSliceRectStyle(
              GREETING_COVER_RECT,
              NATURAL_W,
              HEADER_SLICE_TOP,
              HEADER_SLICE_HEIGHT,
            ),
            backgroundColor: '#ffffff',
            paddingLeft: uCalc(1.11),
          }}
        >
          {greetingPeriod && (
            <span
              className="truncate font-bold"
              style={{
                color: '#3fa151',
                fontFamily: "'Roboto', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif",
                fontWeight: 700,
                fontSize: uCalc(3.72),
                lineHeight: 1.15,
                letterSpacing: '-0.005em',
              }}
            >
              {t[greetingPeriod]}, {profile.name}
            </span>
          )}
        </div>

        {/* Live translated Account Balance / Shadow Balance labels */}
        {isTranslated && (
          <div
            className="pointer-events-none flex flex-col justify-center overflow-hidden"
            style={{
              ...toSliceRectStyle(
                { x: 18, y: 148, w: 318, h: 52 },
                NATURAL_W,
                HEADER_SLICE_TOP,
                HEADER_SLICE_HEIGHT,
              ),
              backgroundColor: '#ffffff',
              paddingLeft: uCalc(0.6),
            }}
          >
            <span
              className="truncate font-semibold"
              style={{ color: '#3fa151', fontSize: uCalc(2.75), lineHeight: 1.25 }}
            >
              {t.accountBalance}
            </span>
            <span
              className="truncate font-semibold"
              style={{ color: '#cf0f16', fontSize: uCalc(2.75), lineHeight: 1.25 }}
            >
              {t.shadowBalance}
            </span>
          </div>
        )}


        {/* Crisp dynamic Account Balance / Shadow Balance / Eye / Currency row */}
        <div
          className="flex items-center justify-end"
          style={{
            ...toSliceRectStyle(
              BALANCE_ROW_MASK_RECT,
              NATURAL_W,
              HEADER_SLICE_TOP,
              HEADER_SLICE_HEIGHT,
            ),
            backgroundColor: '#ffffff',
            paddingRight: uCalc(2),
            gap: uCalc(3.2),
          }}
        >
          {/* Balance values or hidden dotted bars */}
          {balanceVisible ? (
            <div
              className="flex select-none flex-col items-end justify-center leading-tight"
              style={{
                WebkitUserSelect: 'none',
                WebkitTouchCallout: 'none',
              }}
            >
              <span
                className="font-semibold whitespace-nowrap"
                style={{
                  color: '#3fa151',
                  fontSize: uCalc(2.9),
                  lineHeight: 1.25,
                }}
              >
                {currency}
                {accountBalance}
              </span>
              <span
                className="font-semibold whitespace-nowrap"
                style={{
                  color: '#cf0f16',
                  fontSize: uCalc(2.9),
                  lineHeight: 1.25,
                }}
              >
                {currency}
                {shadowBalance}
              </span>
            </div>
          ) : (
            <div
              className="flex select-none flex-col items-end justify-center"
              style={{
                gap: uCalc(2.6),
                paddingRight: uCalc(0.8),
                WebkitUserSelect: 'none',
                WebkitTouchCallout: 'none',
              }}
              aria-label="Balance hidden"
            >
              <div className="flex items-center" style={{ gap: uCalc(0.55) }}>
                {[0, 1, 2, 3, 4].map((dot) => (
                  <span
                    key={`g-${dot}`}
                    className="block rounded-full"
                    style={{
                      width: uCalc(0.72),
                      height: uCalc(0.72),
                      backgroundColor: '#3fa151',
                    }}
                  />
                ))}
              </div>
              <div className="flex items-center" style={{ gap: uCalc(0.55) }}>
                {[0, 1, 2, 3, 4].map((dot) => (
                  <span
                    key={`r-${dot}`}
                    className="block rounded-full"
                    style={{
                      width: uCalc(0.72),
                      height: uCalc(0.72),
                      backgroundColor: '#cf0f16',
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Eye visibility toggle */}
          <button
            type="button"
            aria-label={balanceVisible ? 'Hide balance' : 'Show balance'}
            onClick={() => setBalanceVisible((prev) => !prev)}
            className="flex cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-opacity active:opacity-60 focus:outline-none"
            style={{
              width: uCalc(6.4),
              height: uCalc(6.4),
            }}
          >
            {balanceVisible ? (
              <svg
                viewBox="0 0 36 24"
                style={{ width: uCalc(5.2), height: uCalc(3.5) }}
                aria-hidden="true"
              >
                <path
                  d="M18 3C10.5 3 4.3 7.6 2 12c2.3 4.4 8.5 9 16 9s13.7-4.6 16-9c-2.3-4.4-8.5-9-16-9zm0 14.5a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11zm0-8.6a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2z"
                  fill="#3fa151"
                />
              </svg>
            ) : (
              <svg
                viewBox="0 0 36 30"
                style={{ width: uCalc(5.2), height: uCalc(4.3) }}
                aria-hidden="true"
              >
                <path
                  d="M18 6C10.5 6 4.3 10.6 2 15c2.3 4.4 8.5 9 16 9s13.7-4.6 16-9c-2.3-4.4-8.5-9-16-9zm0 14.5a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11zm0-8.6a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2z"
                  fill="#3fa151"
                />
                <line
                  x1="6"
                  y1="3"
                  x2="30"
                  y2="27"
                  stroke="#ffffff"
                  strokeWidth="5.2"
                  strokeLinecap="round"
                />
                <line
                  x1="6"
                  y1="3"
                  x2="30"
                  y2="27"
                  stroke="#3fa151"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </button>

          {/* Currency pill (matches 164919 expanded & 164917 collapsed) */}
          <button
            type="button"
            aria-label={`Currency ${currency}`}
            onClick={() => triggerToast(`${currency}`)}
            className="flex cursor-pointer items-center justify-center rounded-full border-0 transition-opacity active:opacity-60 focus:outline-none"
            style={{
              backgroundColor: '#e7f8ea',
              height: uCalc(6.4),
              paddingLeft: balanceVisible ? uCalc(2.7) : uCalc(2.9),
              paddingRight: balanceVisible ? uCalc(2.4) : uCalc(2.9),
              gap: balanceVisible ? uCalc(1.3) : 0,
            }}
          >
            {balanceVisible && (
              <span
                className="font-bold whitespace-nowrap"
                style={{
                  color: '#3fa151',
                  fontSize: uCalc(2.8),
                  lineHeight: 1,
                }}
              >
                {currency}
              </span>
            )}
            <svg
              viewBox="0 0 16 10"
              style={{ width: uCalc(2.2), height: uCalc(1.4) }}
              aria-hidden="true"
            >
              <path
                d="M2 2l6 6 6-6"
                fill="none"
                stroke="#3fa151"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        {/* Redraw tab bar only when switching to KAAFI so default Ebirr uses crisp PNG */}
        {activeTab === 'kaafi' && (
          <div
            className="pointer-events-none flex items-stretch"
            style={{
              ...toSliceRectStyle(
                TAB_BAR_MASK_RECT,
                NATURAL_W,
                HEADER_SLICE_TOP,
                HEADER_SLICE_HEIGHT,
              ),
              backgroundColor: '#3fa151',
            }}
          >
            <div
              className="flex flex-1 items-center justify-center font-bold"
              style={{
                color: '#111111',
                fontSize: uCalc(3.15),
              }}
            >
              Ebirr
            </div>
            <div
              className="flex flex-1 items-center justify-center font-bold"
              style={{
                color: '#ffffff',
                fontSize: uCalc(3.15),
                borderBottom: `${uCalc(0.75)} solid #f6bf8d`,
              }}
            >
              KAAFI
            </div>
          </div>
        )}

        {/* Ebirr & KAAFI tab hotspots */}
        <HotspotButton
          rect={TAB_EBIRR_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Ebirr tab"
          aria-pressed={activeTab === 'ebirr'}
          onClick={() => setActiveTab('ebirr')}
        />
        <HotspotButton
          rect={TAB_KAAFI_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="KAAFI tab"
          aria-pressed={activeTab === 'kaafi'}
          onClick={() => setActiveTab('kaafi')}
        />
      </PngSlice>

      {/* Scrollable Middle Area: Ebirr 2x4 Service Grid OR KAAFI 7-card dashboard */}
      <div
        className="app-scroll-region no-scrollbar relative w-full"
        style={{ backgroundColor: '#ffffff' }}
      >
        {activeTab === 'ebirr' ? (
          <PngSlice
            src={HOME_PNG}
            alt="Ebirr Services"
            naturalWidth={NATURAL_W}
            naturalHeight={NATURAL_H}
            sliceTop={GRID_SLICE_TOP}
            sliceHeight={GRID_SLICE_HEIGHT}
            backgroundColor="#ffffff"
          >
            {SERVICE_TILES.map((tile) => {
              const tileLabel = t[tile.labelKey];
              return (
                <div key={tile.id}>
                  <TextLabelMask
                    text={tileLabel}
                    rect={tile.footerRect}
                    sliceTop={GRID_SLICE_TOP}
                    sliceHeight={GRID_SLICE_HEIGHT}
                    backgroundColor="#3fa151"
                    color="#ffffff"
                    align="center"
                    fontSizeU={2.85}
                    fontWeight={700}
                    paddingLeftU={1.2}
                    paddingRightU={1.2}
                  />
                  <HotspotButton
                    rect={tile.rect}
                    naturalWidth={NATURAL_W}
                    sliceTop={GRID_SLICE_TOP}
                    sliceHeight={GRID_SLICE_HEIGHT}
                    aria-label={tileLabel}
                    onClick={() => onNavigate(tile.id)}
                    style={{ borderRadius: uCalc(2) }}
                  />
                </div>
              );
            })}
          </PngSlice>
        ) : (
          <KaafiDashboardView
            onSelect={(target) => onNavigateKaafi?.(target)}
          />
        )}
        {/* Bottom scroll clearance so cards scroll cleanly above the floating PAY badge even on tall screens */}
        <div
          className="w-full shrink-0"
          style={{
            height: activeTab === 'ebirr' ? uCalc(19.5) : uCalc(6),
            backgroundColor: '#ffffff',
          }}
        />
      </div>

      {/* Fixed Floating PAY Circular Badge (shown on Ebirr tab, matches screenshots 192404/192409/192418) */}
      {activeTab === 'ebirr' && (
        <button
          type="button"
          aria-label="PAY"
          onClick={() => onNavigate('pay-bills')}
          className="absolute flex cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 transition-transform active:scale-95 active:opacity-85 focus:outline-none"
          style={{
            right: uCalc(5.07),
            bottom: uCalc(20.6),
            width: uCalc(13.61),
            height: uCalc(13.61),
            zIndex: 8,
            boxShadow:
              '0 4px 10px rgba(0, 0, 0, 0.24), 0 1px 3px rgba(0, 0, 0, 0.14)',
          }}
        >
          <img
            src={PAY_FAB_PNG}
            alt="PAY"
            draggable={false}
            className="pointer-events-none block select-none"
            style={{
              width: '106.12%',
              height: '106.12%',
              maxWidth: 'none',
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
          />
        </button>
      )}

      {/* Fixed Bottom Navigation Slice: Money / Scan & Pay / Feres */}
      <PngSlice
        src={HOME_PNG}
        alt="Bottom Navigation"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={NAV_SLICE_TOP}
        sliceHeight={NAV_SLICE_HEIGHT}
        backgroundColor="#ffffff"
        className="z-[9]"
      >
        <TextLabelMask
          text={t.money}
          rect={{ x: 20, y: 1490, w: 200, h: 32 }}
          sliceTop={NAV_SLICE_TOP}
          sliceHeight={NAV_SLICE_HEIGHT}
          align="center"
          color="#3fa151"
          fontSizeU={2.55}
          fontWeight={700}
        />
        <TextLabelMask
          text={t.scanPay}
          rect={{ x: 260, y: 1490, w: 200, h: 32 }}
          sliceTop={NAV_SLICE_TOP}
          sliceHeight={NAV_SLICE_HEIGHT}
          align="center"
          color="#757575"
          fontSizeU={2.55}
          fontWeight={600}
        />
        <TextLabelMask
          text={t.feres}
          rect={{ x: 500, y: 1490, w: 200, h: 32 }}
          sliceTop={NAV_SLICE_TOP}
          sliceHeight={NAV_SLICE_HEIGHT}
          align="center"
          color="#757575"
          fontSizeU={2.55}
          fontWeight={600}
        />
        <HotspotButton
          rect={NAV_MONEY_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={NAV_SLICE_TOP}
          sliceHeight={NAV_SLICE_HEIGHT}
          aria-label={t.money}
          onClick={() => {
            /* already on /home Money tab */
          }}
        />
        <HotspotButton
          rect={NAV_SCAN_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={NAV_SLICE_TOP}
          sliceHeight={NAV_SLICE_HEIGHT}
          aria-label={t.scanPay}
          onClick={() => onNavigate('scan-pay')}
        />
        <HotspotButton
          rect={NAV_FERES_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={NAV_SLICE_TOP}
          sliceHeight={NAV_SLICE_HEIGHT}
          aria-label={t.feres}
          onClick={() => onNavigate('feres')}
        />
      </PngSlice>

      {/* Subtle in-app toast with solid/rgba fallback */}
      {toast && (
        <div
          className="pointer-events-none absolute inset-x-0 flex justify-center"
          style={{ bottom: uCalc(20), zIndex: 10 }}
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
      {passwordGateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Password Required"
          className="absolute inset-0 flex items-center justify-center"
          style={{
            zIndex: 60,
            backgroundColor: 'rgba(0, 0, 0, 0.56)',
            paddingLeft: uCalc(7),
            paddingRight: uCalc(7),
          }}
          onClick={() => {
            setPasswordGateOpen(false);
            setPasswordInput('');
            setPasswordError('');
          }}
        >
          <form
            onSubmit={handlePasswordSubmit}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full flex-col overflow-hidden rounded-xl"
            style={{
              backgroundColor: '#ffffff',
              boxShadow: '0 14px 36px rgba(0, 0, 0, 0.32)',
            }}
          >
            <div
              className="flex items-center justify-between"
              style={{
                backgroundColor: '#3fa151',
                paddingLeft: uCalc(4.5),
                paddingRight: uCalc(4.5),
                height: uCalc(11.5),
              }}
            >
              <span
                className="font-bold"
                style={{ color: '#ffffff', fontSize: uCalc(3.8) }}
              >
                Enter Password
              </span>
            </div>
            <div
              className="flex flex-col"
              style={{ padding: uCalc(4.5), gap: uCalc(3) }}
            >
              <input
                type="password"
                autoFocus
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  if (passwordError) setPasswordError('');
                }}
                placeholder="Password"
                className="w-full rounded-lg border bg-white outline-none focus:border-[#3fa151]"
                style={{
                  height: uCalc(10.2),
                  paddingLeft: uCalc(3.2),
                  paddingRight: uCalc(3.2),
                  borderColor: passwordError ? '#dc2626' : '#d1d5db',
                  color: '#111111',
                  caretColor: '#3fa151',
                  fontSize: uCalc(3.5),
                }}
              />
              {passwordError && (
                <span
                  className="font-medium"
                  style={{ color: '#dc2626', fontSize: uCalc(2.75) }}
                >
                  {passwordError}
                </span>
              )}
              <div
                className="flex items-center justify-end"
                style={{ gap: uCalc(2.6), marginTop: uCalc(0.5) }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setPasswordGateOpen(false);
                    setPasswordInput('');
                    setPasswordError('');
                  }}
                  className="cursor-pointer rounded-lg border bg-white font-semibold transition-opacity active:opacity-70 focus:outline-none"
                  style={{
                    height: uCalc(9.6),
                    paddingLeft: uCalc(4.2),
                    paddingRight: uCalc(4.2),
                    borderColor: '#d1d5db',
                    color: '#374151',
                    fontSize: uCalc(3.2),
                  }}
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-lg border-0 font-bold transition-opacity active:opacity-80 focus:outline-none"
                  style={{
                    height: uCalc(9.6),
                    paddingLeft: uCalc(5.2),
                    paddingRight: uCalc(5.2),
                    backgroundColor: '#3fa151',
                    color: '#ffffff',
                    fontSize: uCalc(3.2),
                  }}
                >
                  Unlock
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      <HiddenProfileModal
        visible={editorOpen}
        onClose={() => setEditorOpen(false)}
        onSaved={(msg) => triggerToast(msg || 'Saved')}
      />
    </div>
  );
}
