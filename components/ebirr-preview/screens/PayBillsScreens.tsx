'use client';
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { HeaderTitleMask, TextLabelMask } from '../components/LiveTextMasks';
import {
  HotspotButton,
  PngSlice,
  uCalc,
  type SliceRect,
} from '../components/PngSlice';
import { useLanguage } from '../context/LanguageContext';
import { useUserProfile } from '../context/UserProfileContext';
import { EbirrAlertModal } from './ReportScreens';

const MY_BILLERS_PNG = '/ebirr-assets/aistudio/Screenshot_20261224-173341_Ebirr_f8abbf13.png';
const NATURAL_W = 720;
const NATURAL_H = 1529;
const HEADER_SLICE_TOP = 0;
const HEADER_SLICE_HEIGHT = 98;
const BODY_SLICE_TOP = 98;
const BODY_SLICE_HEIGHT = 1280; // 98..1378 covers all 10 cards + shadow margin

const BRAND_GREEN = '#3fa151';
const BUTTON_BLUE = '#1057a2';
const TABLE_HEADER_BG = '#b5c5d2';

export type BillerCategoryId =
  | 'ethio-telecom'
  | 'tax-government'
  | 'education'
  | 'electric-utility'
  | 'entertainment'
  | 'water-supply'
  | 'airline-tickets'
  | 'haji-payments'
  | 'associations-memberships'
  | 'clean-city';

export interface BillerCategoryItem {
  id: BillerCategoryId;
  label: string;
  rowRect: SliceRect;
  plusRect: SliceRect;
  billers: readonly string[];
  mode?: 'ethio-payment' | 'add-beneficiary';
}

export const BILLER_CATEGORIES: readonly BillerCategoryItem[] = [
  {
    id: 'ethio-telecom',
    label: 'Pay Ethio Telecom Bill',
    rowRect: { x: 43, y: 144, w: 633, h: 78 },
    plusRect: { x: 598, y: 144, w: 78, h: 78 },
    mode: 'ethio-payment',
    billers: ['Ethio Telecom Postpaid Bills'],
  },
  {
    id: 'tax-government',
    label: 'Tax and Goverment Services',
    rowRect: { x: 43, y: 265, w: 633, h: 78 },
    plusRect: { x: 598, y: 265, w: 78, h: 78 },
    billers: [
      'Somali revenue',
      'Diredawa revenue',
      'Jigjiga City Administration Tax',
      'Marmaarsa  City Administration Tax',
      'Kabribayah City Administration Tax',
      'Tog-wajaale  City Administration Tax',
      'Fiik administration  city tax',
      'Harari Region Revenue Authority',
      'Kabridahar City Administration tax',
      'XAFIISKA Dakhliga MMM',
      'Xafiiska Dakhliga Degmada Gursum',
      'Xafiiska Maamulka Degmada Shinile',
    ],
  },
  {
    id: 'education',
    label: 'Education',
    rowRect: { x: 43, y: 386, w: 633, h: 78 },
    plusRect: { x: 598, y: 386, w: 78, h: 78 },
    billers: [
      'Gibson Youth Academy',
      'Alfalah primary Joiner and secondary Islamic school',
      'American International School Of Ethiopia',
      'Gibso  Supplementary Classes',
      'KAAFI TEST',
      'American International School Of Ethiopia',
      'Gibson school system diredawa',
      'AA Advanced Information Technology',
      'Burka Gudina school',
      'Jan School No 3',
      'Quba School',
    ],
  },
  {
    id: 'electric-utility',
    label: 'Electric Utility',
    rowRect: { x: 43, y: 507, w: 633, h: 78 },
    plusRect: { x: 598, y: 507, w: 78, h: 78 },
    billers: ['EEU Postpiad', 'EEU prepaid'],
  },
  {
    id: 'entertainment',
    label: 'Entertainment',
    rowRect: { x: 43, y: 628, w: 633, h: 78 },
    plusRect: { x: 598, y: 628, w: 78, h: 78 },
    billers: ['DSTV', 'CANAL+', 'FIk WOREDA ADMINISTRATION CITY TAX'],
  },
  {
    id: 'water-supply',
    label: 'Water supply',
    rowRect: { x: 43, y: 749, w: 633, h: 78 },
    plusRect: { x: 598, y: 749, w: 78, h: 78 },
    billers: [
      'Gode Water Utility',
      'Dhagaxbuur water utility',
      'kabribayah water utility',
      'Wajaale Water Utility',
      'Jigjiga Water Utility',
      'Harari Water Supply and Sewerage Authority',
      'Qabridahar Water Utility',
      'Dire Dawa Water and Sewerage Authority',
    ],
  },
  {
    id: 'airline-tickets',
    label: 'Airline Tickets',
    rowRect: { x: 43, y: 870, w: 633, h: 78 },
    plusRect: { x: 598, y: 870, w: 78, h: 78 },
    billers: ['Ethiopian Airline tickets'],
  },
  {
    id: 'haji-payments',
    label: 'Haji Instance Payments',
    rowRect: { x: 43, y: 991, w: 633, h: 78 },
    plusRect: { x: 598, y: 991, w: 78, h: 78 },
    billers: ['Ethiopian Islamic Affairs Supreme Council'],
  },
  {
    id: 'associations-memberships',
    label: 'Associations AND Memberships',
    rowRect: { x: 43, y: 1112, w: 633, h: 78 },
    plusRect: { x: 598, y: 1112, w: 78, h: 78 },
    billers: ['Dire Tena Sport Association', 'SEKETE TAXI ASSOCIATION'],
  },
  {
    id: 'clean-city',
    label: 'Clean City',
    rowRect: { x: 43, y: 1232, w: 633, h: 79 },
    plusRect: { x: 598, y: 1232, w: 78, h: 79 },
    billers: ['Harar municipality'],
  },
];

export function getBillerCategory(id: BillerCategoryId): BillerCategoryItem {
  return BILLER_CATEGORIES.find((c) => c.id === id) ?? BILLER_CATEGORIES[0];
}

// ---------------------------------------------------------------------------
// Shared Green Header + Overlapping Rounded White Card Layout
// Matches y=98 header height, green band ending at y=553 (455px = 63.2u below header),
// white card margin 18px (2.5u) on left/right and top 18px (2.5u) below header.
// ---------------------------------------------------------------------------
interface PayBillsShellProps {
  title: string;
  onBack: () => void;
  rightSlot?: ReactNode;
  children: ReactNode;
}

function PayBillsShell({ title, onBack, rightSlot, children }: PayBillsShellProps) {
  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      {/* Green Header */}
      <header
        className="flex shrink-0 items-center justify-between"
        style={{
          height: uCalc(13.61),
          backgroundColor: BRAND_GREEN,
          paddingLeft: uCalc(2.5),
          paddingRight: uCalc(2.5),
          zIndex: 10,
        }}
      >
        <div className="flex min-w-0 items-center" style={{ gap: uCalc(4.5) }}>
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
        </div>
        {rightSlot ? <div className="flex shrink-0 items-center">{rightSlot}</div> : null}
      </header>

      {/* Body area with green top band + overlapping full-height rounded white card */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0"
          style={{
            height: uCalc(63.19), // (553 - 98) / 720 * 100
            backgroundColor: BRAND_GREEN,
            zIndex: 0,
          }}
        />
        <div
          className="relative flex min-h-0 flex-1 flex-col overflow-hidden"
          style={{
            zIndex: 1,
            marginLeft: uCalc(2.5),
            marginRight: uCalc(2.5),
            marginTop: uCalc(2.5),
            marginBottom: uCalc(2.2),
            borderRadius: uCalc(2.5),
            backgroundColor: '#ffffff',
            boxShadow: '0 2px 10px rgba(0, 0, 0, 0.14)',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared Floating Underline Input matching Bill Payment & Add Biller Beneficiary
// ---------------------------------------------------------------------------
interface UnderlineFieldProps {
  label: string;
  value: string;
  onChange?: (val: string) => void;
  readOnly?: boolean;
  inputMode?: 'text' | 'numeric' | 'tel';
}

function UnderlineField({
  label,
  value,
  onChange,
  readOnly = false,
  inputMode = 'text',
}: UnderlineFieldProps) {
  const hasValue = value.length > 0 || readOnly;
  return (
    <div
      className="relative w-full"
      style={{
        paddingTop: uCalc(4.2),
        borderBottom: '1.5px solid #3fa151',
      }}
    >
      <label
        className="pointer-events-none absolute left-0 transition-all"
        style={{
          top: hasValue ? 0 : uCalc(4.2),
          color: '#9e9e9e',
          fontSize: hasValue ? uCalc(2.7) : uCalc(3.9),
          lineHeight: 1.2,
          fontWeight: 400,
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
          height: uCalc(8.2),
          color: '#111111',
          caretColor: BRAND_GREEN,
          fontSize: uCalc(3.8),
        }}
      />
    </div>
  );
}

// Small subtle toast helper
function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 1900);
  };

  return { toast, showToast };
}

function ToastOverlay({ message }: { message: string | null }) {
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

// ---------------------------------------------------------------------------
// 1. My Billers Screen (uses exact PNG slice of 173341 for crisp category icons)
// ---------------------------------------------------------------------------
interface MyBillersScreenProps {
  onBack: () => void;
  onOpenHistory: () => void;
  onOpenCategories: () => void;
  onSelectCategory: (categoryId: BillerCategoryId) => void;
}

export function MyBillersScreen({
  onBack,
  onOpenHistory,
  onOpenCategories,
  onSelectCategory,
}: MyBillersScreenProps) {
  const { t } = useLanguage();
  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      <PngSlice
        src={MY_BILLERS_PNG}
        alt="My Billers Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor={BRAND_GREEN}
      >
        <HeaderTitleMask title={t.myBillers} maxX={535} />
        <HotspotButton
          rect={{ x: 0, y: 0, w: 112, h: 98 }}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Back to Home"
          onClick={onBack}
        />
        <HotspotButton
          rect={{ x: 545, y: 0, w: 92, h: 98 }}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label={t.billHistory}
          onClick={onOpenHistory}
        />
        <HotspotButton
          rect={{ x: 637, y: 0, w: 83, h: 98 }}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label={t.billerCategory}
          onClick={onOpenCategories}
        />
      </PngSlice>

      <div
        className="app-scroll-region no-scrollbar w-full"
        style={{ backgroundColor: '#ffffff' }}
      >
        <PngSlice
          src={MY_BILLERS_PNG}
          alt="My Billers List"
          naturalWidth={NATURAL_W}
          naturalHeight={NATURAL_H}
          sliceTop={BODY_SLICE_TOP}
          sliceHeight={BODY_SLICE_HEIGHT}
          backgroundColor="#ffffff"
        >
          {BILLER_CATEGORIES.map((cat) => {
            const label = t.billerCats[cat.id];
            return (
              <div key={cat.id}>
                <TextLabelMask
                  text={label}
                  rect={{ x: 120, y: cat.rowRect.y + 12, w: 465, h: 52 }}
                  sliceTop={BODY_SLICE_TOP}
                  sliceHeight={BODY_SLICE_HEIGHT}
                  color="#000000"
                  fontSizeU={3.15}
                  fontWeight={700}
                  paddingLeftU={0.6}
                />
                <HotspotButton
                  rect={cat.rowRect}
                  naturalWidth={NATURAL_W}
                  sliceTop={BODY_SLICE_TOP}
                  sliceHeight={BODY_SLICE_HEIGHT}
                  aria-label={label}
                  onClick={() => onSelectCategory(cat.id)}
                  style={{ borderRadius: uCalc(2.2) }}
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
// 2. Biller Category Screen (2×5 card grid matching 173417)
// ---------------------------------------------------------------------------
interface BillerCategoryScreenProps {
  onBack: () => void;
  onSelectCategory: (categoryId: BillerCategoryId) => void;
}

export function BillerCategoryScreen({
  onBack,
  onSelectCategory,
}: BillerCategoryScreenProps) {
  const { t } = useLanguage();
  return (
    <PayBillsShell title={t.billerCategory} onBack={onBack}>
      <div
        className="app-scroll-region no-scrollbar grid h-full w-full grid-cols-2"
        style={{
          paddingLeft: uCalc(4.2),
          paddingRight: uCalc(4.2),
          paddingTop: uCalc(4.8),
          paddingBottom: uCalc(5),
          columnGap: uCalc(3.2),
          rowGap: uCalc(3.2),
          alignContent: 'start',
        }}
      >
        {BILLER_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelectCategory(cat.id)}
            className="flex cursor-pointer items-center justify-center border bg-white text-center font-bold transition-opacity active:opacity-65 focus:outline-none"
            style={{
              height: uCalc(31.2),
              paddingLeft: uCalc(3),
              paddingRight: uCalc(3),
              borderColor: '#efefef',
              borderRadius: uCalc(2),
              color: '#000000',
              fontSize: uCalc(3.45),
              lineHeight: 1.25,
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.08)',
            }}
          >
            {t.billerCats[cat.id]}
          </button>
        ))}
      </div>
    </PayBillsShell>
  );
}

// ---------------------------------------------------------------------------
// 3. Biller List Screen (searchable card list matching 173427..173530)
// ---------------------------------------------------------------------------
interface BillerListScreenProps {
  categoryId: BillerCategoryId;
  onBack: () => void;
  onSelectBiller: (category: BillerCategoryItem, billerName: string) => void;
}

export function BillerListScreen({
  categoryId,
  onBack,
  onSelectBiller,
}: BillerListScreenProps) {
  const { t } = useLanguage();
  const category = getBillerCategory(categoryId);
  const [query, setQuery] = useState('');

  const filteredBillers = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return category.billers;
    return category.billers.filter((name) => name.toLowerCase().includes(trimmed));
  }, [category.billers, query]);

  return (
    <PayBillsShell title={t.billerList} onBack={onBack}>
      <div
        className="flex min-h-0 flex-1 flex-col"
        style={{
          paddingLeft: uCalc(4.5),
          paddingRight: uCalc(4.5),
          paddingTop: uCalc(4.2),
        }}
      >
        {/* Search Input */}
        <div
          className="flex shrink-0 items-center"
          style={{
            height: uCalc(12.2),
            border: '1px solid #9e9e9e',
            borderRadius: uCalc(1.4),
            paddingLeft: uCalc(3.8),
            paddingRight: uCalc(3.4),
            backgroundColor: '#ffffff',
          }}
        >
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search}
            aria-label={t.search}
            className="min-w-0 flex-1 border-0 bg-transparent p-0 font-normal outline-none placeholder:text-[#666666]"
            style={{
              color: '#111111',
              caretColor: BRAND_GREEN,
              fontSize: uCalc(3.45),
            }}
          />
          <svg
            viewBox="0 0 24 24"
            style={{ width: uCalc(5.2), height: uCalc(5.2) }}
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"
              fill="#555555"
            />
          </svg>
        </div>

        {/* Scrollable biller cards */}
        <div
          className="app-scroll-region no-scrollbar flex min-h-0 flex-1 flex-col"
          style={{
            paddingTop: uCalc(4.6),
            paddingBottom: uCalc(4.5),
            gap: uCalc(3),
          }}
        >
          {filteredBillers.length === 0 ? (
            <p
              className="m-0 py-6 text-center"
              style={{ color: '#6b7280', fontSize: uCalc(3.3) }}
            >
              No matching billers
            </p>
          ) : (
            filteredBillers.map((biller, idx) => (
              <button
                key={`${biller}-${idx}`}
                type="button"
                onClick={() => onSelectBiller(category, biller)}
                className="flex shrink-0 cursor-pointer items-center justify-between border bg-white text-left font-bold transition-opacity active:opacity-65 focus:outline-none"
                style={{
                  minHeight: uCalc(14.8),
                  paddingLeft: uCalc(4.8),
                  paddingRight: uCalc(4.2),
                  paddingTop: uCalc(3.4),
                  paddingBottom: uCalc(3.4),
                  borderColor: '#efefef',
                  borderRadius: uCalc(1.8),
                  color: '#000000',
                  fontSize: uCalc(3.55),
                  lineHeight: 1.25,
                  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.08)',
                }}
              >
                <span className="min-w-0 flex-1 pr-3">{biller}</span>
                <svg
                  viewBox="0 0 24 24"
                  style={{ width: uCalc(5), height: uCalc(5) }}
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    d="M9.29 6.71a1 1 0 0 0 0 1.41L13.17 12l-3.88 3.88a1 1 0 1 0 1.41 1.41l4.59-4.59a1 1 0 0 0 0-1.41L10.7 6.7a1 1 0 0 0-1.41.01z"
                    fill="#3fa151"
                  />
                </svg>
              </button>
            ))
          )}
        </div>
      </div>
    </PayBillsShell>
  );
}

// ---------------------------------------------------------------------------
// 4. Bill History Screen (matching 173356, 173414, 173405 Alert)
// ---------------------------------------------------------------------------
export function BillHistoryScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  const [alertOpen, setAlertOpen] = useState(true);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <PayBillsShell title={t.billHistory} onBack={onBack}>
        <div
          className="flex h-full w-full flex-col"
          style={{
            paddingLeft: uCalc(1.6),
            paddingRight: uCalc(1.6),
            paddingTop: uCalc(4.8),
          }}
        >
          <div className="no-scrollbar w-full overflow-x-auto">
            <div
              className="grid shrink-0 items-center font-bold"
              style={{
                minWidth: uCalc(132),
                height: uCalc(12),
                backgroundColor: TABLE_HEADER_BG,
                color: '#222222',
                fontSize: uCalc(3.15),
                gridTemplateColumns: '0.8fr 1.35fr 0.9fr 1.25fr 0.9fr 0.85fr',
                paddingLeft: uCalc(3),
                paddingRight: uCalc(3),
              }}
            >
              <span>Bill Id</span>
              <span>TransactionId</span>
              <span>Date</span>
              <span>{t.description}</span>
              <span>{t.amount}</span>
              <span>Status</span>
            </div>
          </div>
          <div className="w-full flex-1" style={{ backgroundColor: '#ffffff' }} />
        </div>
      </PayBillsShell>

      <EbirrAlertModal
        visible={alertOpen}
        message={t.historyNotFound}
        okButtonColor={BUTTON_BLUE}
        onOk={() => setAlertOpen(false)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Bill Payment Screen (Ethio Telecom Postpaid Bills — matching 173430)
// ---------------------------------------------------------------------------
interface BillPaymentScreenProps {
  billerName: string;
  onBack: () => void;
}

export function BillPaymentScreen({ billerName, onBack }: BillPaymentScreenProps) {
  const { profile } = useUserProfile();
  const { t } = useLanguage();
  const [mode, setMode] = useState<'self' | 'other'>('self');
  const [serviceNumber, setServiceNumber] = useState(profile.phoneNumber);
  const { toast, showToast } = useToast();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!serviceNumber.trim()) {
      showToast(t.serviceNumber);
      return;
    }
    showToast(`${billerName} (${mode === 'self' ? t.forSelf : t.forOther})`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative h-full w-full overflow-hidden"
      noValidate
    >
      <PayBillsShell title={t.billPayment} onBack={onBack}>
        <div
          className="flex flex-col"
          style={{
            paddingLeft: uCalc(3.5),
            paddingRight: uCalc(3.5),
            paddingTop: uCalc(6.4),
          }}
        >
          {/* Radio Toggle: For Self / For Other */}
          <div className="flex items-center" style={{ gap: uCalc(16) }}>
            {(
              [
                { id: 'self', label: t.forSelf },
                { id: 'other', label: t.forOther },
              ] as const
            ).map((opt) => {
              const selected = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setMode(opt.id)}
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
                    {selected ? (
                      <span
                        className="rounded-full"
                        style={{
                          width: uCalc(2.7),
                          height: uCalc(2.7),
                          backgroundColor: BRAND_GREEN,
                        }}
                      />
                    ) : null}
                  </span>
                  <span
                    className="font-bold"
                    style={{ color: '#000000', fontSize: uCalc(3.25) }}
                  >
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col" style={{ marginTop: uCalc(6.8), gap: uCalc(7.2) }}>
            <UnderlineField label={t.billingCompany} value={billerName} readOnly />
            <UnderlineField
              label={t.serviceNumber}
              value={serviceNumber}
              onChange={(val) => setServiceNumber(val.replace(/[^\dA-Za-z-]/g, ''))}
              inputMode="tel"
            />
          </div>

          <button
            type="submit"
            className="w-full cursor-pointer border-0 font-bold transition-opacity active:opacity-80 focus:outline-none"
            style={{
              marginTop: uCalc(34),
              height: uCalc(11.6),
              borderRadius: uCalc(2),
              backgroundColor: BUTTON_BLUE,
              color: '#ffffff',
              fontSize: uCalc(3.6),
              boxShadow: '0 3px 8px rgba(16, 87, 162, 0.3)',
            }}
          >
            {t.next}
          </button>
        </div>
      </PayBillsShell>

      <ToastOverlay message={toast} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// 6. Add Biller Beneficiary Screen (matching 173533, 173539, 173548)
// ---------------------------------------------------------------------------
interface AddBillerBeneficiaryScreenProps {
  billerName: string;
  onBack: () => void;
}

export function AddBillerBeneficiaryScreen({
  billerName,
  onBack,
}: AddBillerBeneficiaryScreenProps) {
  const { t } = useLanguage();
  const [consumerNumber, setConsumerNumber] = useState('');
  const [nickName, setNickName] = useState('');
  const { toast, showToast } = useToast();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!consumerNumber.trim()) {
      showToast(t.consumerNumber);
      return;
    }
    showToast(`${t.save}: ${nickName.trim() || billerName}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="relative h-full w-full overflow-hidden"
      noValidate
    >
      <PayBillsShell
        title={t.addBillerBeneficiary}
        onBack={onBack}
        rightSlot={
          <svg
            viewBox="0 0 48 42"
            style={{ width: uCalc(10.5), height: uCalc(9.2), opacity: 0.72 }}
            aria-hidden="true"
          >
            <rect
              x="4"
              y="4"
              width="40"
              height="24"
              rx="12"
              fill="none"
              stroke="#0a5f5f"
              strokeWidth="3.2"
            />
            <text
              x="24"
              y="20.5"
              textAnchor="middle"
              fill="#0a5f5f"
              fontSize="13.5"
              fontWeight="800"
              fontFamily="system-ui, sans-serif"
            >
              PAY
            </text>
            <path d="M16 24l11 4-5 3-1 6-5-13z" fill="#63e05c" />
          </svg>
        }
      >
        <div
          className="flex flex-col"
          style={{
            paddingLeft: uCalc(3.5),
            paddingRight: uCalc(3.5),
            paddingTop: uCalc(5.2),
          }}
        >
          <div className="flex flex-col" style={{ gap: uCalc(7.2) }}>
            <UnderlineField label={t.billingCompany} value={billerName} readOnly />
            <UnderlineField
              label={t.consumerNumber}
              value={consumerNumber}
              onChange={setConsumerNumber}
              inputMode="text"
            />
            <UnderlineField
              label={t.nickShortName}
              value={nickName}
              onChange={setNickName}
              inputMode="text"
            />
          </div>

          <button
            type="submit"
            className="w-full cursor-pointer border-0 font-bold transition-opacity active:opacity-80 focus:outline-none"
            style={{
              marginTop: uCalc(34),
              height: uCalc(11.6),
              borderRadius: uCalc(2),
              backgroundColor: BUTTON_BLUE,
              color: '#ffffff',
              fontSize: uCalc(3.6),
              boxShadow: '0 3px 8px rgba(16, 87, 162, 0.3)',
            }}
          >
            {t.next}
          </button>
        </div>
      </PayBillsShell>

      <ToastOverlay message={toast} />
    </form>
  );
}
