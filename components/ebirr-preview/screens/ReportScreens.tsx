'use client';
import { useRef, useState, type FormEvent } from 'react';
import { AccountLabelMask } from '../components/AccountLabelMask';
import {
  ButtonLabelMask,
  HeaderTitleMask,
  TextLabelMask,
} from '../components/LiveTextMasks';
import {
  HotspotButton,
  PngSlice,
  toSliceRectStyle,
  uCalc,
  type SliceRect,
} from '../components/PngSlice';
import { useLanguage } from '../context/LanguageContext';
import { useUserProfile } from '../context/UserProfileContext';

const REPORTS_MENU_PNG = '/ebirr-assets/aistudio/Screenshot_20261224-171736_Ebirr_862c607f.png';
const MY_ACTIVITY_PNG = '/ebirr-assets/aistudio/Screenshot_20261224-171739_Ebirr_83fd019c.png';
const FILTER_CUSTOMER_PNG = '/ebirr-assets/aistudio/Screenshot_20261224-171748_Ebirr_ab731113.png';
const EMAIL_ACTIVITY_PNG = '/ebirr-assets/email-my-activity-clean.png';
const BANK_ACTIVITY_PNG = '/ebirr-assets/aistudio/Screenshot_20261224-171809_Ebirr_e1fad152.png';

const NATURAL_W = 720;
const NATURAL_H = 1529;
const HEADER_SLICE_TOP = 0;
const HEADER_SLICE_HEIGHT = 98;
const BACK_BUTTON_RECT: SliceRect = { x: 0, y: 0, w: 112, h: 98 };

// ---------------------------------------------------------------------------
// Shared Authentic Ebirr Alert Modal (matches 171755 screenshot)
// ---------------------------------------------------------------------------
interface EbirrAlertModalProps {
  visible: boolean;
  title?: string;
  message: string;
  okButtonColor?: string;
  onOk: () => void;
}

export function EbirrAlertModal({
  visible,
  title,
  message,
  okButtonColor = '#00aeef',
  onOk,
}: EbirrAlertModalProps) {
  const { t } = useLanguage();
  if (!visible) return null;
  const displayTitle = title ?? t.alert;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="ebirr-alert-title"
      className="absolute inset-0 flex items-center justify-center"
      style={{
        zIndex: 50,
        backgroundColor: 'rgba(0, 0, 0, 0.52)',
        paddingLeft: uCalc(11.1),
        paddingRight: uCalc(11.1),
      }}
      onClick={onOk}
    >
      <div
        className="w-full overflow-hidden rounded-lg"
        style={{
          backgroundColor: '#ffffff',
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.28)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Yellow Alert Header with stylized white 'e' mark */}
        <div
          className="flex items-center"
          style={{
            backgroundColor: '#fabb18',
            height: uCalc(11.6),
            paddingLeft: uCalc(5.5),
            paddingRight: uCalc(5.5),
          }}
        >
          <svg
            viewBox="0 0 36 44"
            style={{ width: uCalc(5), height: uCalc(6.1) }}
            aria-hidden="true"
          >
            <path
              d="M27 3v12.5a11.5 11.5 0 1 0 3.2 8V3H27zm-9 30.5a6.8 6.8 0 0 1-6.5-4.7h13.2a6.8 6.8 0 0 1-6.7 4.7zm0-14.2a6.8 6.8 0 0 1 6.5 4.7H11.5a6.8 6.8 0 0 1 6.5-4.7z"
              fill="#ffffff"
            />
          </svg>
        </div>

        {/* Body */}
        <div
          className="flex flex-col items-center text-center"
          style={{
            paddingTop: uCalc(6.8),
            paddingBottom: uCalc(6),
            paddingLeft: uCalc(7),
            paddingRight: uCalc(7),
          }}
        >
          <h2
            id="ebirr-alert-title"
            className="m-0 font-bold"
            style={{
              color: '#fabb18',
              fontSize: uCalc(4.6),
              lineHeight: 1.2,
            }}
          >
            {displayTitle}
          </h2>
          <p
            className="m-0 font-normal"
            style={{
              marginTop: uCalc(6.8),
              color: '#111111',
              fontSize: uCalc(3.6),
              lineHeight: 1.35,
            }}
          >
            {message}
          </p>
          <button
            type="button"
            onClick={onOk}
            className="w-full cursor-pointer rounded-lg border-0 font-bold transition-opacity active:opacity-80 focus:outline-none"
            style={{
              marginTop: uCalc(7.5),
              height: uCalc(11.1),
              backgroundColor: okButtonColor,
              color: '#ffffff',
              fontSize: uCalc(3.6),
              boxShadow: `0 2px 6px ${okButtonColor === '#00aeef' ? 'rgba(0, 174, 239, 0.35)' : 'rgba(16, 87, 162, 0.35)'}`,
            }}
          >
            {t.ok}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared Date Box overlay inside PngSlice
// ---------------------------------------------------------------------------
interface DateBoxOverlayProps {
  placeholder: string;
  value: string;
  onChange: (next: string) => void;
  rect: SliceRect;
  sliceTop: number;
  sliceHeight: number;
}

function DateBoxOverlay({
  placeholder,
  value,
  onChange,
  rect,
  sliceTop,
  sliceHeight,
}: DateBoxOverlayProps) {
  return (
    <div
      className="relative flex items-center overflow-hidden"
      style={{
        ...toSliceRectStyle(rect, NATURAL_W, sliceTop, sliceHeight),
        backgroundColor: '#ffffff',
        paddingLeft: uCalc(3.6),
        paddingRight: uCalc(2.4),
      }}
    >
      <span
        className="pointer-events-none truncate font-normal"
        style={{
          color: value ? '#111111' : '#555555',
          fontSize: uCalc(3.2),
        }}
      >
        {value || placeholder}
      </span>
      <input
        type="date"
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer border-0 bg-transparent opacity-0"
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared Account Dropdown Popup
// ---------------------------------------------------------------------------
interface AccountPopupProps {
  open: boolean;
  onClose: () => void;
  onSelect: (acct: string) => void;
  rect: SliceRect;
  sliceTop: number;
  sliceHeight: number;
}

function AccountPopup({
  open,
  onClose,
  onSelect,
  rect,
  sliceTop,
  sliceHeight,
}: AccountPopupProps) {
  const { accountLabel } = useUserProfile();
  if (!open) return null;
  const accounts = [accountLabel];
  return (
    <>
      <div
        className="fixed inset-0"
        style={{ zIndex: 20, backgroundColor: 'transparent' }}
        onClick={onClose}
      />
      <div
        className="overflow-hidden rounded-sm"
        style={{
          ...toSliceRectStyle(rect, NATURAL_W, sliceTop, sliceHeight),
          zIndex: 21,
          backgroundColor: '#fafafa',
          boxShadow:
            '0 4px 12px rgba(0, 0, 0, 0.16), 0 1px 4px rgba(0, 0, 0, 0.1)',
        }}
      >
        {accounts.map((acct) => (
          <button
            key={acct}
            type="button"
            onClick={() => {
              onSelect(acct);
              onClose();
            }}
            className="flex h-full w-full cursor-pointer items-center border-0 bg-transparent text-left font-bold transition-colors active:bg-gray-200 focus:outline-none"
            style={{
              paddingLeft: uCalc(3.2),
              paddingRight: uCalc(3.2),
              color: '#000000',
              fontSize: uCalc(3.4),
            }}
          >
            {acct}
          </button>
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// 1. Reports Menu Screen
// ---------------------------------------------------------------------------
export type ReportRouteId =
  | 'report-my-activity'
  | 'report-filter-customer'
  | 'report-mini-statement'
  | 'report-email-activity'
  | 'report-bank-activity';

const REPORTS_MENU_ITEMS: ReadonlyArray<{
  id: ReportRouteId;
  labelKey:
    | 'myActivity'
    | 'filterByCustomer'
    | 'miniStatement'
    | 'emailMyActivity'
    | 'bankActivityReport';
  rect: SliceRect;
  textRect: SliceRect;
}> = [
  { id: 'report-my-activity', labelKey: 'myActivity', rect: { x: 24, y: 112, w: 672, h: 112 }, textRect: { x: 138, y: 142, w: 460, h: 52 } },
  { id: 'report-filter-customer', labelKey: 'filterByCustomer', rect: { x: 24, y: 238, w: 672, h: 112 }, textRect: { x: 138, y: 268, w: 460, h: 52 } },
  { id: 'report-mini-statement', labelKey: 'miniStatement', rect: { x: 24, y: 364, w: 672, h: 112 }, textRect: { x: 138, y: 394, w: 460, h: 52 } },
  { id: 'report-email-activity', labelKey: 'emailMyActivity', rect: { x: 24, y: 490, w: 672, h: 112 }, textRect: { x: 138, y: 520, w: 460, h: 52 } },
  { id: 'report-bank-activity', labelKey: 'bankActivityReport', rect: { x: 24, y: 616, w: 672, h: 112 }, textRect: { x: 138, y: 646, w: 460, h: 52 } },
];

const REPORTS_MENU_SLICE_TOP = 98;
const REPORTS_MENU_SLICE_HEIGHT = 656; // 98..754

interface ReportsMenuScreenProps {
  onBack: () => void;
  onSelect: (target: ReportRouteId) => void;
}

export function ReportsMenuScreen({ onBack, onSelect }: ReportsMenuScreenProps) {
  const { t } = useLanguage();
  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      <PngSlice
        src={REPORTS_MENU_PNG}
        alt="Reports Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#3fa151"
      >
        <HeaderTitleMask title={t.reports} />
        <HotspotButton
          rect={BACK_BUTTON_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Back to Home"
          onClick={onBack}
        />
      </PngSlice>

      <div
        className="app-scroll-region no-scrollbar w-full"
        style={{ backgroundColor: '#ffffff' }}
      >
        <PngSlice
          src={REPORTS_MENU_PNG}
          alt="Reports Options"
          naturalWidth={NATURAL_W}
          naturalHeight={NATURAL_H}
          sliceTop={REPORTS_MENU_SLICE_TOP}
          sliceHeight={REPORTS_MENU_SLICE_HEIGHT}
          backgroundColor="#ffffff"
        >
          {REPORTS_MENU_ITEMS.map((item) => {
            const label = t[item.labelKey];
            return (
              <div key={item.id}>
                <TextLabelMask
                  text={label}
                  rect={item.textRect}
                  sliceTop={REPORTS_MENU_SLICE_TOP}
                  sliceHeight={REPORTS_MENU_SLICE_HEIGHT}
                  color="#000000"
                  fontSizeU={3.45}
                  fontWeight={700}
                  paddingLeftU={0.6}
                />
                <HotspotButton
                  rect={item.rect}
                  naturalWidth={NATURAL_W}
                  sliceTop={REPORTS_MENU_SLICE_TOP}
                  sliceHeight={REPORTS_MENU_SLICE_HEIGHT}
                  aria-label={label}
                  onClick={() => onSelect(item.id)}
                  style={{ borderRadius: uCalc(3) }}
                />
              </div>
            );
          })}
        </PngSlice>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. My Activity Screen
// ---------------------------------------------------------------------------
const MY_ACT_SLICE_TOP = 98;
const MY_ACT_SLICE_HEIGHT = 440; // 98..538

export function MyActivityScreen({ onBack }: { onBack: () => void }) {
  const { accountLabel } = useUserProfile();
  const { t } = useLanguage();
  const [accountOpen, setAccountOpen] = useState(false);
  const account = accountLabel;
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [alertOpen, setAlertOpen] = useState(false);

  const handleSubmit = (e?: FormEvent) => {
    if (e) e.preventDefault();
    setAlertOpen(true);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
      noValidate
    >
      <PngSlice
        src={MY_ACTIVITY_PNG}
        alt="My Activity Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#3fa151"
      >
        <HeaderTitleMask title={t.myActivity} />
        <HotspotButton
          rect={BACK_BUTTON_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Back to Reports"
          onClick={onBack}
        />
      </PngSlice>

      <PngSlice
        src={MY_ACTIVITY_PNG}
        alt="My Activity Form"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={MY_ACT_SLICE_TOP}
        sliceHeight={MY_ACT_SLICE_HEIGHT}
        backgroundColor="#ffffff"
      >
        <TextLabelMask
          text={t.selectAccount}
          rect={{ x: 52, y: 120, w: 280, h: 28 }}
          sliceTop={MY_ACT_SLICE_TOP}
          sliceHeight={MY_ACT_SLICE_HEIGHT}
          color="#555555"
          fontSizeU={2.5}
          fontWeight={400}
          paddingLeftU={0.8}
        />
        <AccountLabelMask
          rect={{ x: 60, y: 156, w: 540, h: 48 }}
          sliceTop={MY_ACT_SLICE_TOP}
          sliceHeight={MY_ACT_SLICE_HEIGHT}
        />
        <HotspotButton
          rect={{ x: 42, y: 132, w: 636, h: 90 }}
          naturalWidth={NATURAL_W}
          sliceTop={MY_ACT_SLICE_TOP}
          sliceHeight={MY_ACT_SLICE_HEIGHT}
          aria-label={`Select account ${account}`}
          onClick={() => setAccountOpen((prev) => !prev)}
        />
        <DateBoxOverlay
          placeholder={t.startDate}
          value={startDate}
          onChange={setStartDate}
          rect={{ x: 52, y: 280, w: 282, h: 74 }}
          sliceTop={MY_ACT_SLICE_TOP}
          sliceHeight={MY_ACT_SLICE_HEIGHT}
        />
        <DateBoxOverlay
          placeholder={t.endDate}
          value={endDate}
          onChange={setEndDate}
          rect={{ x: 384, y: 280, w: 282, h: 74 }}
          sliceTop={MY_ACT_SLICE_TOP}
          sliceHeight={MY_ACT_SLICE_HEIGHT}
        />
        <ButtonLabelMask
          label={t.submit}
          rect={{ x: 56, y: 421, w: 608, h: 65 }}
          sliceTop={MY_ACT_SLICE_TOP}
          sliceHeight={MY_ACT_SLICE_HEIGHT}
          backgroundColor="#258342"
        />
        <HotspotButton
          type="submit"
          rect={{ x: 42, y: 412, w: 636, h: 83 }}
          naturalWidth={NATURAL_W}
          sliceTop={MY_ACT_SLICE_TOP}
          sliceHeight={MY_ACT_SLICE_HEIGHT}
          aria-label={t.submit}
        />
        <AccountPopup
          open={accountOpen}
          onClose={() => setAccountOpen(false)}
          onSelect={() => setAccountOpen(false)}
          rect={{ x: 42, y: 136, w: 636, h: 88 }}
          sliceTop={MY_ACT_SLICE_TOP}
          sliceHeight={MY_ACT_SLICE_HEIGHT}
        />
      </PngSlice>

      <div className="w-full flex-1" style={{ backgroundColor: '#ffffff' }} />

      <EbirrAlertModal
        visible={alertOpen}
        message={t.noReportsToShow}
        onOk={() => setAlertOpen(false)}
      />
    </form>
  );
}

// ---------------------------------------------------------------------------
// 3. Filter by Customer Screen
// ---------------------------------------------------------------------------
const FILTER_SLICE_TOP = 98;
const FILTER_SLICE_HEIGHT = 580; // 98..678

export function FilterByCustomerScreen({ onBack }: { onBack: () => void }) {
  const { accountLabel } = useUserProfile();
  const { t } = useLanguage();
  const account = accountLabel;
  const [accountOpen, setAccountOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [alertOpen, setAlertOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const triggerToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1800);
  };

  const handleSubmit = (e?: FormEvent) => {
    if (e) e.preventDefault();
    setAlertOpen(true);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
      noValidate
    >
      <PngSlice
        src={FILTER_CUSTOMER_PNG}
        alt="Filter by Customer Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#3fa151"
      >
        <HeaderTitleMask title={t.filterByCustomer} />
        <HotspotButton
          rect={BACK_BUTTON_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Back to Reports"
          onClick={onBack}
        />
      </PngSlice>

      <PngSlice
        src={FILTER_CUSTOMER_PNG}
        alt="Filter by Customer Form"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={FILTER_SLICE_TOP}
        sliceHeight={FILTER_SLICE_HEIGHT}
        backgroundColor="#ffffff"
      >
        <TextLabelMask
          text={t.selectAccount}
          rect={{ x: 52, y: 120, w: 280, h: 28 }}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
          color="#555555"
          fontSizeU={2.5}
          fontWeight={400}
          paddingLeftU={0.8}
        />
        <AccountLabelMask
          rect={{ x: 60, y: 156, w: 540, h: 48 }}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
        />
        <HotspotButton
          rect={{ x: 42, y: 132, w: 636, h: 90 }}
          naturalWidth={NATURAL_W}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
          aria-label={`Select account ${account}`}
          onClick={() => setAccountOpen((prev) => !prev)}
        />

        {/* Phone number cover + live input (stops before contact icon at x=619) */}
        <div
          className="pointer-events-none"
          style={{
            ...toSliceRectStyle(
              { x: 54, y: 282, w: 548, h: 70 },
              NATURAL_W,
              FILTER_SLICE_TOP,
              FILTER_SLICE_HEIGHT,
            ),
            backgroundColor: '#ffffff',
          }}
        />
        <input
          type="tel"
          inputMode="numeric"
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, ''))}
          placeholder={t.phoneNumber}
          aria-label={t.phoneNumber}
          className="border-0 bg-transparent p-0 font-normal outline-none placeholder:text-[#555555]"
          style={{
            ...toSliceRectStyle(
              { x: 64, y: 286, w: 534, h: 62 },
              NATURAL_W,
              FILTER_SLICE_TOP,
              FILTER_SLICE_HEIGHT,
            ),
            color: '#111111',
            caretColor: '#3fa151',
            fontSize: uCalc(3.35),
          }}
        />
        <HotspotButton
          rect={{ x: 604, y: 278, w: 68, h: 78 }}
          naturalWidth={NATURAL_W}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
          aria-label="Select contact"
          onClick={() => triggerToast('Contacts')}
        />

        <DateBoxOverlay
          placeholder={t.startDate}
          value={startDate}
          onChange={setStartDate}
          rect={{ x: 52, y: 419, w: 282, h: 74 }}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
        />
        <DateBoxOverlay
          placeholder={t.endDate}
          value={endDate}
          onChange={setEndDate}
          rect={{ x: 384, y: 419, w: 282, h: 74 }}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
        />

        <ButtonLabelMask
          label={t.submit}
          rect={{ x: 56, y: 560, w: 608, h: 65 }}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
          backgroundColor="#258342"
        />
        <HotspotButton
          type="submit"
          rect={{ x: 42, y: 551, w: 636, h: 83 }}
          naturalWidth={NATURAL_W}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
          aria-label={t.submit}
        />
        <AccountPopup
          open={accountOpen}
          onClose={() => setAccountOpen(false)}
          onSelect={() => setAccountOpen(false)}
          rect={{ x: 42, y: 136, w: 636, h: 88 }}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
        />
      </PngSlice>

      <div className="w-full flex-1" style={{ backgroundColor: '#ffffff' }} />

      <EbirrAlertModal
        visible={alertOpen}
        message={t.noReportsToShow}
        onOk={() => setAlertOpen(false)}
      />

      {toast && (
        <div
          className="pointer-events-none absolute inset-x-0 flex justify-center"
          style={{ bottom: uCalc(10), zIndex: 30 }}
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

// ---------------------------------------------------------------------------
// 4. Mini Statement Screen (clean header + account card + Alert modal on load)
// ---------------------------------------------------------------------------
export function MiniStatementScreen({ onBack }: { onBack: () => void }) {
  const { accountLabel } = useUserProfile();
  const { t } = useLanguage();
  const accounts = [accountLabel];
  const account = accountLabel;
  const [accountOpen, setAccountOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(true);

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      {/* Clean un-dimmed green header matching exact Ebirr header specs */}
      <div
        className="flex shrink-0 items-center"
        style={{
          height: uCalc(13.61), // 98 / 720 * 100
          backgroundColor: '#3fa151',
          paddingLeft: uCalc(3.5),
          paddingRight: uCalc(4),
          gap: uCalc(6.5),
        }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Reports"
          className="flex cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-opacity active:opacity-60 focus:outline-none"
          style={{ width: uCalc(9), height: uCalc(9) }}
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
        <span
          className="truncate font-bold"
          style={{
            color: '#ffffff',
            fontSize: uCalc(4.8),
            lineHeight: 1.2,
          }}
        >
          {t.miniStatement}
        </span>
      </div>

      {/* Clean account selector card matching 171755 background */}
      <div
        className="relative"
        style={{
          paddingLeft: uCalc(3.4),
          paddingRight: uCalc(3.4),
          paddingTop: uCalc(2.6),
        }}
      >
        <div
          className="rounded-lg"
          style={{
            border: '1px solid #e5e7eb',
            padding: uCalc(2.8),
            backgroundColor: '#ffffff',
          }}
        >
          <div className="relative">
            <span
              className="absolute px-1"
              style={{
                top: uCalc(-1.9),
                left: uCalc(2.8),
                backgroundColor: '#ffffff',
                color: '#555555',
                fontSize: uCalc(2.5),
                lineHeight: 1,
              }}
            >
              {t.selectAccount}
            </span>
            <button
              type="button"
              onClick={() => setAccountOpen((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between rounded border bg-transparent text-left font-bold transition-opacity active:opacity-70 focus:outline-none"
              style={{
                height: uCalc(12),
                paddingLeft: uCalc(3.6),
                paddingRight: uCalc(3.6),
                borderColor: '#7c7c7c',
                color: '#000000',
                fontSize: uCalc(3.4),
              }}
            >
              <span>{account}</span>
              <svg
                viewBox="0 0 16 10"
                style={{ width: uCalc(2.4), height: uCalc(1.5) }}
                aria-hidden="true"
              >
                <path d="M2 2l6 6 6-6H2z" fill="#555555" />
              </svg>
            </button>
          </div>
        </div>

        {accountOpen && (
          <>
            <div
              className="fixed inset-0"
              style={{ zIndex: 20, backgroundColor: 'transparent' }}
              onClick={() => setAccountOpen(false)}
            />
            <div
              className="absolute overflow-hidden rounded-sm"
              style={{
                top: uCalc(5.5),
                left: uCalc(6.2),
                right: uCalc(6.2),
                zIndex: 21,
                backgroundColor: '#fafafa',
                boxShadow:
                  '0 4px 12px rgba(0, 0, 0, 0.16), 0 1px 4px rgba(0, 0, 0, 0.1)',
              }}
            >
              {accounts.map((acct) => (
                <button
                  key={acct}
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    setAlertOpen(true);
                  }}
                  className="flex w-full cursor-pointer items-center border-0 bg-transparent text-left font-bold transition-colors active:bg-gray-200 focus:outline-none"
                  style={{
                    height: uCalc(12),
                    paddingLeft: uCalc(3.4),
                    paddingRight: uCalc(3.4),
                    color: '#000000',
                    fontSize: uCalc(3.4),
                  }}
                >
                  {acct}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="w-full flex-1" style={{ backgroundColor: '#ffffff' }} />

      <EbirrAlertModal
        visible={alertOpen}
        message={t.noReportsToShow}
        onOk={() => setAlertOpen(false)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Email My Activity Screen (uses scrubbed PNG with personal email removed!)
// ---------------------------------------------------------------------------
export function EmailMyActivityScreen({ onBack }: { onBack: () => void }) {
  const { accountLabel } = useUserProfile();
  const { t } = useLanguage();
  const account = accountLabel;
  const [accountOpen, setAccountOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [alertOpen, setAlertOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const triggerToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1800);
  };

  const handleSubmit = (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!email.trim()) {
      triggerToast(t.emailAddress);
      return;
    }
    setAlertOpen(true);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
      noValidate
    >
      <PngSlice
        src={EMAIL_ACTIVITY_PNG}
        alt="Email My Activity Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#3fa151"
      >
        <HeaderTitleMask title={t.emailMyActivity} />
        <HotspotButton
          rect={BACK_BUTTON_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Back to Reports"
          onClick={onBack}
        />
      </PngSlice>

      <PngSlice
        src={EMAIL_ACTIVITY_PNG}
        alt="Email My Activity Form"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={FILTER_SLICE_TOP}
        sliceHeight={FILTER_SLICE_HEIGHT}
        backgroundColor="#ffffff"
      >
        <TextLabelMask
          text={t.selectAccount}
          rect={{ x: 52, y: 120, w: 280, h: 28 }}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
          color="#555555"
          fontSizeU={2.5}
          fontWeight={400}
          paddingLeftU={0.8}
        />
        <AccountLabelMask
          rect={{ x: 60, y: 156, w: 540, h: 48 }}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
        />
        <HotspotButton
          rect={{ x: 42, y: 132, w: 636, h: 90 }}
          naturalWidth={NATURAL_W}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
          aria-label={`Select account ${account}`}
          onClick={() => setAccountOpen((prev) => !prev)}
        />

        {/* Empty live Email Address input — personal email completely removed */}
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t.emailAddress}
          aria-label={t.emailAddress}
          className="border-0 bg-transparent p-0 font-normal outline-none placeholder:text-[#969696]"
          style={{
            ...toSliceRectStyle(
              { x: 64, y: 286, w: 590, h: 62 },
              NATURAL_W,
              FILTER_SLICE_TOP,
              FILTER_SLICE_HEIGHT,
            ),
            color: '#111111',
            caretColor: '#3fa151',
            fontSize: uCalc(3.35),
          }}
        />

        <DateBoxOverlay
          placeholder={t.startDate}
          value={startDate}
          onChange={setStartDate}
          rect={{ x: 52, y: 419, w: 282, h: 74 }}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
        />
        <DateBoxOverlay
          placeholder={t.endDate}
          value={endDate}
          onChange={setEndDate}
          rect={{ x: 384, y: 419, w: 282, h: 74 }}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
        />

        <ButtonLabelMask
          label={t.submit}
          rect={{ x: 56, y: 560, w: 608, h: 65 }}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
          backgroundColor="#258342"
        />
        <HotspotButton
          type="submit"
          rect={{ x: 42, y: 551, w: 636, h: 83 }}
          naturalWidth={NATURAL_W}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
          aria-label={t.submit}
        />
        <AccountPopup
          open={accountOpen}
          onClose={() => setAccountOpen(false)}
          onSelect={() => setAccountOpen(false)}
          rect={{ x: 42, y: 136, w: 636, h: 88 }}
          sliceTop={FILTER_SLICE_TOP}
          sliceHeight={FILTER_SLICE_HEIGHT}
        />
      </PngSlice>

      <div className="w-full flex-1" style={{ backgroundColor: '#ffffff' }} />

      <EbirrAlertModal
        visible={alertOpen}
        message={t.noReportsToShow}
        onOk={() => setAlertOpen(false)}
      />

      {toast && (
        <div
          className="pointer-events-none absolute inset-x-0 flex justify-center"
          style={{ bottom: uCalc(10), zIndex: 30 }}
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

// ---------------------------------------------------------------------------
// 6. Bank Activity Report Screen
// ---------------------------------------------------------------------------
const BANK_ACT_SLICE_TOP = 98;
const BANK_ACT_SLICE_HEIGHT = 602; // 98..700
export function BankActivityReportScreen({ onBack }: { onBack: () => void }) {
  const { accountLabel } = useUserProfile();
  const { t } = useLanguage();
  const account = accountLabel;
  const bankAccountOptions = [accountLabel];
  const [accountOpen, setAccountOpen] = useState(false);
  const [bankAccount, setBankAccount] = useState('');
  const [bankOpen, setBankOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [alertOpen, setAlertOpen] = useState(false);

  const handleSubmit = (e?: FormEvent) => {
    if (e) e.preventDefault();
    setAlertOpen(true);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
      noValidate
    >
      <PngSlice
        src={BANK_ACTIVITY_PNG}
        alt="Bank Activity Report Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#3fa151"
      >
        <HeaderTitleMask title={t.bankActivityReport} />
        <HotspotButton
          rect={BACK_BUTTON_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Back to Reports"
          onClick={onBack}
        />
      </PngSlice>

      <PngSlice
        src={BANK_ACTIVITY_PNG}
        alt="Bank Activity Report Form"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={BANK_ACT_SLICE_TOP}
        sliceHeight={BANK_ACT_SLICE_HEIGHT}
        backgroundColor="#ffffff"
      >
        <TextLabelMask
          text={t.ebirrAccount}
          rect={{ x: 18, y: 128, w: 380, h: 36 }}
          sliceTop={BANK_ACT_SLICE_TOP}
          sliceHeight={BANK_ACT_SLICE_HEIGHT}
          color="#000000"
          fontSizeU={3.15}
          fontWeight={700}
          paddingLeftU={0.5}
        />
        <AccountLabelMask
          rect={{ x: 30, y: 192, w: 600, h: 48 }}
          sliceTop={BANK_ACT_SLICE_TOP}
          sliceHeight={BANK_ACT_SLICE_HEIGHT}
        />
        <HotspotButton
          rect={{ x: 20, y: 170, w: 680, h: 86 }}
          naturalWidth={NATURAL_W}
          sliceTop={BANK_ACT_SLICE_TOP}
          sliceHeight={BANK_ACT_SLICE_HEIGHT}
          aria-label={`Ebirr Account ${account}`}
          onClick={() => {
            setBankOpen(false);
            setAccountOpen((prev) => !prev);
          }}
        />

        <TextLabelMask
          text={t.bankAccount}
          rect={{ x: 18, y: 269, w: 380, h: 36 }}
          sliceTop={BANK_ACT_SLICE_TOP}
          sliceHeight={BANK_ACT_SLICE_HEIGHT}
          color="#000000"
          fontSizeU={3.15}
          fontWeight={700}
          paddingLeftU={0.5}
        />
        {/* Selected bank account label inside Bank Account field */}
        {bankAccount && (
          <div
            className="pointer-events-none flex items-center"
            style={{
              ...toSliceRectStyle(
                { x: 32, y: 320, w: 590, h: 68 },
                NATURAL_W,
                BANK_ACT_SLICE_TOP,
                BANK_ACT_SLICE_HEIGHT,
              ),
              backgroundColor: '#ffffff',
            }}
          >
            <span
              className="truncate font-bold"
              style={{ color: '#000000', fontSize: uCalc(3.3) }}
            >
              {bankAccount}
            </span>
          </div>
        )}
        <HotspotButton
          rect={{ x: 20, y: 310, w: 680, h: 86 }}
          naturalWidth={NATURAL_W}
          sliceTop={BANK_ACT_SLICE_TOP}
          sliceHeight={BANK_ACT_SLICE_HEIGHT}
          aria-label={t.bankAccount}
          onClick={() => {
            setAccountOpen(false);
            setBankOpen((prev) => !prev);
          }}
        />

        <DateBoxOverlay
          placeholder={t.startDate}
          value={startDate}
          onChange={setStartDate}
          rect={{ x: 46, y: 443, w: 294, h: 74 }}
          sliceTop={BANK_ACT_SLICE_TOP}
          sliceHeight={BANK_ACT_SLICE_HEIGHT}
        />
        <DateBoxOverlay
          placeholder={t.endDate}
          value={endDate}
          onChange={setEndDate}
          rect={{ x: 380, y: 443, w: 294, h: 74 }}
          sliceTop={BANK_ACT_SLICE_TOP}
          sliceHeight={BANK_ACT_SLICE_HEIGHT}
        />

        <ButtonLabelMask
          label={t.submit}
          rect={{ x: 66, y: 584, w: 588, h: 65 }}
          sliceTop={BANK_ACT_SLICE_TOP}
          sliceHeight={BANK_ACT_SLICE_HEIGHT}
          backgroundColor="#00aeef"
        />
        <HotspotButton
          type="submit"
          rect={{ x: 52, y: 575, w: 616, h: 83 }}
          naturalWidth={NATURAL_W}
          sliceTop={BANK_ACT_SLICE_TOP}
          sliceHeight={BANK_ACT_SLICE_HEIGHT}
          aria-label={t.submit}
          style={{ borderRadius: uCalc(2) }}
        />

        <AccountPopup
          open={accountOpen}
          onClose={() => setAccountOpen(false)}
          onSelect={() => setAccountOpen(false)}
          rect={{ x: 20, y: 174, w: 680, h: 88 }}
          sliceTop={BANK_ACT_SLICE_TOP}
          sliceHeight={BANK_ACT_SLICE_HEIGHT}
        />

        {bankOpen && (
          <>
            <div
              className="fixed inset-0"
              style={{ zIndex: 20, backgroundColor: 'transparent' }}
              onClick={() => setBankOpen(false)}
            />
            <div
              className="overflow-hidden rounded-sm"
              style={{
                ...toSliceRectStyle(
                  { x: 20, y: 314, w: 680, h: 88 },
                  NATURAL_W,
                  BANK_ACT_SLICE_TOP,
                  BANK_ACT_SLICE_HEIGHT,
                ),
                zIndex: 21,
                backgroundColor: '#fafafa',
                boxShadow:
                  '0 4px 12px rgba(0, 0, 0, 0.16), 0 1px 4px rgba(0, 0, 0, 0.1)',
              }}
            >
              {bankAccountOptions.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => {
                    setBankAccount(b);
                    setBankOpen(false);
                  }}
                  className="flex h-full w-full cursor-pointer items-center border-0 bg-transparent text-left font-bold transition-colors active:bg-gray-200 focus:outline-none"
                  style={{
                    paddingLeft: uCalc(3.2),
                    paddingRight: uCalc(3.2),
                    color: '#000000',
                    fontSize: uCalc(3.4),
                  }}
                >
                  {b}
                </button>
              ))}
            </div>
          </>
        )}
      </PngSlice>

      <div className="w-full flex-1" style={{ backgroundColor: '#ffffff' }} />

      <EbirrAlertModal
        visible={alertOpen}
        message={t.noReportsToShow}
        onOk={() => setAlertOpen(false)}
      />
    </form>
  );
}
