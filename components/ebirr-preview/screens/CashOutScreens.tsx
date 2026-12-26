'use client';
import { useRef, useState, type FormEvent } from 'react';
import { AccountLabelMask } from '../components/AccountLabelMask';
import { ConfirmTransferDialog } from '../components/ConfirmTransferDialog';
import { EbirrLoaderOverlay } from '../components/EbirrLoader';
import { EbirrStatusModal } from '../components/EbirrStatusModal';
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

const CASH_OUT_MENU_PNG = '/ebirr-assets/aistudio/Screenshot_20261224-170846_Ebirr_894dfe73.png';
const CASH_OUT_AGENT_PNG = '/ebirr-assets/aistudio/Screenshot_20261224-170856_Ebirr_135d537a.png';
const CASH_OUT_ATM_PNG = '/ebirr-assets/aistudio/Screenshot_20261224-170849_Ebirr_8ae966d4.png';

const NATURAL_W = 720;
const NATURAL_H = 1529;
const HEADER_SLICE_TOP = 0;
const HEADER_SLICE_HEIGHT = 98;
const BACK_BUTTON_RECT: SliceRect = { x: 0, y: 0, w: 112, h: 98 };

// ---------------------------------------------------------------------------
// 1. Cash Out Menu Screen
// ---------------------------------------------------------------------------
const MENU_SLICE_TOP = 98;
const MENU_SLICE_HEIGHT = 320;
const AGENT_CARD_RECT: SliceRect = { x: 24, y: 110, w: 672, h: 118 };
const ATM_CARD_RECT: SliceRect = { x: 24, y: 240, w: 672, h: 118 };

interface CashOutMenuScreenProps {
  onBack: () => void;
  onSelectAgent: () => void;
  onSelectAtm: () => void;
}

export function CashOutMenuScreen({
  onBack,
  onSelectAgent,
  onSelectAtm,
}: CashOutMenuScreenProps) {
  const { t } = useLanguage();
  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
    >
      <PngSlice
        src={CASH_OUT_MENU_PNG}
        alt="Cash Out Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#3fa151"
      >
        <HeaderTitleMask title={t.cashOut} />
        <HotspotButton
          rect={BACK_BUTTON_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Back to Home"
          onClick={onBack}
        />
      </PngSlice>

      <PngSlice
        src={CASH_OUT_MENU_PNG}
        alt="Cash Out Options"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={MENU_SLICE_TOP}
        sliceHeight={MENU_SLICE_HEIGHT}
        backgroundColor="#ffffff"
      >
        <TextLabelMask
          text={t.cashOutAgent}
          rect={{ x: 145, y: 145, w: 485, h: 52 }}
          sliceTop={MENU_SLICE_TOP}
          sliceHeight={MENU_SLICE_HEIGHT}
          color="#000000"
          fontSizeU={3.4}
          fontWeight={700}
          paddingLeftU={1.4}
        />
        <TextLabelMask
          text={t.cashOutAtm}
          rect={{ x: 145, y: 274, w: 485, h: 52 }}
          sliceTop={MENU_SLICE_TOP}
          sliceHeight={MENU_SLICE_HEIGHT}
          color="#000000"
          fontSizeU={3.4}
          fontWeight={700}
          paddingLeftU={1.4}
        />
        <HotspotButton
          rect={AGENT_CARD_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={MENU_SLICE_TOP}
          sliceHeight={MENU_SLICE_HEIGHT}
          aria-label={t.cashOutAgent}
          onClick={onSelectAgent}
          style={{ borderRadius: uCalc(3) }}
        />
        <HotspotButton
          rect={ATM_CARD_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={MENU_SLICE_TOP}
          sliceHeight={MENU_SLICE_HEIGHT}
          aria-label={t.cashOutAtm}
          onClick={onSelectAtm}
          style={{ borderRadius: uCalc(3) }}
        />
      </PngSlice>

      <div className="w-full flex-1" style={{ backgroundColor: '#ffffff' }} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared floating input helper
// ---------------------------------------------------------------------------
interface FloatingFieldProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  sliceTop: number;
  sliceHeight: number;
  coverRect: SliceRect;
  labelRect: SliceRect;
  inputRect: SliceRect;
  type?: 'text' | 'tel';
  inputMode?: 'text' | 'numeric' | 'decimal';
}

function FloatingField({
  label,
  value,
  onChange,
  sliceTop,
  sliceHeight,
  coverRect,
  labelRect,
  inputRect,
  type = 'text',
  inputMode = 'text',
}: FloatingFieldProps) {
  const [focused, setFocused] = useState(false);
  const showFloating = focused || value.length > 0;

  return (
    <>
      <div
        className="pointer-events-none"
        style={{
          ...toSliceRectStyle(coverRect, NATURAL_W, sliceTop, sliceHeight),
          backgroundColor: '#ffffff',
        }}
      />
      {showFloating && (
        <span
          className="pointer-events-none flex items-center whitespace-nowrap font-normal leading-none"
          style={{
            ...toSliceRectStyle(labelRect, NATURAL_W, sliceTop, sliceHeight),
            color: focused ? '#3fa151' : '#969696',
            fontSize: uCalc(2.7),
          }}
        >
          {label}
        </span>
      )}
      <input
        type={type}
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={showFloating ? '' : label}
        aria-label={label}
        className="border-0 bg-transparent p-0 font-normal outline-none placeholder:text-[#969696]"
        style={{
          ...toSliceRectStyle(inputRect, NATURAL_W, sliceTop, sliceHeight),
          color: '#111111',
          caretColor: '#3fa151',
          fontSize: uCalc(3.8),
          lineHeight: 1.2,
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// 2. Cash out via agent Screen
// ---------------------------------------------------------------------------
const AGENT_SLICE_TOP = 98;
const AGENT_SLICE_HEIGHT = 842; // 98..940
const AGENT_ACCOUNT_TRIGGER: SliceRect = { x: 21, y: 155, w: 677, h: 86 };
const AGENT_ACCOUNT_POPUP: SliceRect = { x: 21, y: 158, w: 677, h: 88 };
const AGENT_QR_RECT: SliceRect = { x: 636, y: 252, w: 74, h: 72 };
const AGENT_VERIFY_RECT: SliceRect = { x: 52, y: 406, w: 615, h: 83 };
const AGENT_SUBMIT_RECT: SliceRect = { x: 36, y: 801, w: 647, h: 83 };

interface CashOutAgentScreenProps {
  onBack: () => void;
  onScanPay?: () => void;
}

export function CashOutAgentScreen({ onBack, onScanPay }: CashOutAgentScreenProps) {
  const { accountLabel, profile, findReceiverByAccount } = useUserProfile();
  const { t } = useLanguage();
  const accounts = [accountLabel];
  const selectedAccount = accountLabel;
  const [accountOpen, setAccountOpen] = useState(false);
  const [agentId, setAgentId] = useState('');
  const [agentName, setAgentName] = useState('');
  const [amount, setAmount] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [serverError, setServerError] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const sendTimerRef = useRef<number | null>(null);

  const isOffline = () => typeof navigator !== 'undefined' && !navigator.onLine;

  const triggerToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2000);
  };

  const handleVerify = () => {
    if (isOffline()) {
      setServerError(true);
      return;
    }
    const query = agentId.trim();
    if (!query) {
      triggerToast(t.agentId);
      return;
    }
    setIsSending(true);
    if (sendTimerRef.current !== null) {
      window.clearTimeout(sendTimerRef.current);
    }
    sendTimerRef.current = window.setTimeout(() => {
      setIsSending(false);
      sendTimerRef.current = null;
      const matched = findReceiverByAccount(query);
      if (matched) {
        setAgentName(matched.name);
      } else {
        setAgentName('');
        triggerToast(t.receiverNotFound);
      }
    }, 580);
  };

  const handleSubmit = (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (isOffline()) {
      setServerError(true);
      return;
    }
    if (!agentId.trim()) {
      triggerToast(t.agentId);
      return;
    }
    if (!amount.trim()) {
      triggerToast(t.enterAmount);
      return;
    }
    setShowConfirm(true);
  };

  const handleConfirmSend = () => {
    setShowConfirm(false);
    if (isOffline()) {
      setServerError(true);
      return;
    }
    setIsSending(true);
    if (sendTimerRef.current !== null) {
      window.clearTimeout(sendTimerRef.current);
    }
    sendTimerRef.current = window.setTimeout(() => {
      setIsSending(false);
      sendTimerRef.current = null;
      setAmount('');
      triggerToast(t.submitted);
    }, 1100);
  };

  const displayCurrency = profile.currency.trim() || 'ETB';
  const displayReceiver = agentName.trim() || agentId.trim();

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
      noValidate
    >
      <PngSlice
        src={CASH_OUT_AGENT_PNG}
        alt="Cash out via agent Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#3fa151"
      >
        <HeaderTitleMask title={t.cashOutAgent} />
        <HotspotButton
          rect={BACK_BUTTON_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Back to Cash Out"
          onClick={onBack}
        />
      </PngSlice>

      <div
        className="app-scroll-region no-scrollbar relative w-full"
        style={{ backgroundColor: '#ffffff' }}
      >
        <PngSlice
          src={CASH_OUT_AGENT_PNG}
          alt="Cash out via agent Form"
          naturalWidth={NATURAL_W}
          naturalHeight={NATURAL_H}
          sliceTop={AGENT_SLICE_TOP}
          sliceHeight={AGENT_SLICE_HEIGHT}
          backgroundColor="#ffffff"
        >
          <TextLabelMask
            text={t.selectAccount}
            rect={{ x: 18, y: 112, w: 380, h: 36 }}
            sliceTop={AGENT_SLICE_TOP}
            sliceHeight={AGENT_SLICE_HEIGHT}
            color="#000000"
            fontSizeU={3.15}
            fontWeight={700}
            paddingLeftU={0.5}
          />
          <AccountLabelMask
            rect={{ x: 30, y: 176, w: 600, h: 48 }}
            sliceTop={AGENT_SLICE_TOP}
            sliceHeight={AGENT_SLICE_HEIGHT}
          />
          <HotspotButton
            rect={AGENT_ACCOUNT_TRIGGER}
            naturalWidth={NATURAL_W}
            sliceTop={AGENT_SLICE_TOP}
            sliceHeight={AGENT_SLICE_HEIGHT}
            aria-label={`Selected account ${selectedAccount}`}
            aria-expanded={accountOpen}
            onClick={() => setAccountOpen((prev) => !prev)}
          />

          <FloatingField
            label={t.agentId}
            type="tel"
            inputMode="numeric"
            value={agentId}
            onChange={setAgentId}
            sliceTop={AGENT_SLICE_TOP}
            sliceHeight={AGENT_SLICE_HEIGHT}
            coverRect={{ x: 21, y: 262, w: 615, h: 63 }}
            labelRect={{ x: 23, y: 260, w: 260, h: 24 }}
            inputRect={{ x: 23, y: 286, w: 610, h: 39 }}
          />

          <HotspotButton
            rect={AGENT_QR_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={AGENT_SLICE_TOP}
            sliceHeight={AGENT_SLICE_HEIGHT}
            aria-label="Scan Agent QR"
            onClick={() => {
              if (onScanPay) onScanPay();
              else triggerToast('Scan QR');
            }}
          />

          <ButtonLabelMask
            label={t.verifyAgent}
            rect={{ x: 66, y: 415, w: 587, h: 65 }}
            sliceTop={AGENT_SLICE_TOP}
            sliceHeight={AGENT_SLICE_HEIGHT}
          />
          <HotspotButton
            rect={AGENT_VERIFY_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={AGENT_SLICE_TOP}
            sliceHeight={AGENT_SLICE_HEIGHT}
            aria-label={t.verifyAgent}
            onClick={handleVerify}
            style={{ borderRadius: uCalc(1.6) }}
          />

          <FloatingField
            label={t.agentName}
            value={agentName}
            onChange={setAgentName}
            sliceTop={AGENT_SLICE_TOP}
            sliceHeight={AGENT_SLICE_HEIGHT}
            coverRect={{ x: 21, y: 549, w: 675, h: 63 }}
            labelRect={{ x: 23, y: 547, w: 280, h: 24 }}
            inputRect={{ x: 23, y: 573, w: 671, h: 39 }}
          />

          <FloatingField
            label={t.amount}
            inputMode="decimal"
            value={amount}
            onChange={(val) => setAmount(val.replace(/[^\d.]/g, ''))}
            sliceTop={AGENT_SLICE_TOP}
            sliceHeight={AGENT_SLICE_HEIGHT}
            coverRect={{ x: 21, y: 641, w: 675, h: 63 }}
            labelRect={{ x: 23, y: 639, w: 260, h: 24 }}
            inputRect={{ x: 23, y: 665, w: 671, h: 39 }}
          />

          <ButtonLabelMask
            label={t.submit}
            rect={{ x: 50, y: 810, w: 619, h: 65 }}
            sliceTop={AGENT_SLICE_TOP}
            sliceHeight={AGENT_SLICE_HEIGHT}
          />
          <HotspotButton
            type="submit"
            rect={AGENT_SUBMIT_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={AGENT_SLICE_TOP}
            sliceHeight={AGENT_SLICE_HEIGHT}
            aria-label={t.submit}
            style={{ borderRadius: uCalc(1.6) }}
          />

          {accountOpen && (
            <>
              <div
                className="fixed inset-0"
                style={{ zIndex: 20, backgroundColor: 'transparent' }}
                onClick={() => setAccountOpen(false)}
              />
              <div
                className="overflow-hidden rounded-sm"
                style={{
                  ...toSliceRectStyle(
                    AGENT_ACCOUNT_POPUP,
                    NATURAL_W,
                    AGENT_SLICE_TOP,
                    AGENT_SLICE_HEIGHT,
                  ),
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
          )}
        </PngSlice>
      </div>

      <ConfirmTransferDialog
        visible={showConfirm}
        currency={displayCurrency}
        amount={amount.trim()}
        receiver={displayReceiver}
        onCancel={() => setShowConfirm(false)}
        onConfirm={handleConfirmSend}
      />

      <EbirrLoaderOverlay visible={isSending} />

      <EbirrStatusModal
        visible={serverError}
        variant="error"
        message={t.serverErrorMsg}
        onClose={() => setServerError(false)}
      />

      {toast && (
        <div
          className="pointer-events-none absolute inset-x-0 flex justify-center"
          style={{ bottom: uCalc(10), zIndex: 50 }}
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
// 3. Cash out via ATM Screen
// ---------------------------------------------------------------------------
const ATM_SLICE_TOP = 98;
const ATM_SLICE_HEIGHT = 1092; // 98..1190
const ATM_BANK_TRIGGER: SliceRect = { x: 33, y: 802, w: 653, h: 86 };
const ATM_BANK_COVER: SliceRect = { x: 33, y: 822, w: 590, h: 62 };
const ATM_BANK_POPUP: SliceRect = { x: 33, y: 805, w: 653, h: 170 };
const ATM_WITHDRAW_RECT: SliceRect = { x: 11, y: 1048, w: 697, h: 83 };

const ATM_BANKS = ['KAAFIMF BANK', 'Cooperative Bank of Oromia'] as const;

interface CashOutAtmScreenProps {
  onBack: () => void;
}

export function CashOutAtmScreen({ onBack }: CashOutAtmScreenProps) {
  const { t } = useLanguage();
  const [selectedBank, setSelectedBank] = useState<string>(ATM_BANKS[0]);
  const [bankOpen, setBankOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [serverError, setServerError] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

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

  const handleWithdraw = (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setServerError(true);
      return;
    }
    if (!amount.trim()) {
      triggerToast(t.enterAmount);
      return;
    }
    triggerToast(`${t.withdraw}: ${amount.trim()} (${selectedBank})`);
  };

  return (
    <form
      onSubmit={handleWithdraw}
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
      noValidate
    >
      <PngSlice
        src={CASH_OUT_ATM_PNG}
        alt="Cash out via ATM Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#3fa151"
      >
        <HeaderTitleMask title={t.cashOutAtm} />
        <HotspotButton
          rect={BACK_BUTTON_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Back to Cash Out"
          onClick={onBack}
        />
      </PngSlice>

      <div
        className="app-scroll-region no-scrollbar relative w-full"
        style={{ backgroundColor: '#ffffff' }}
      >
        <PngSlice
          src={CASH_OUT_ATM_PNG}
          alt="Cash out via ATM"
          naturalWidth={NATURAL_W}
          naturalHeight={NATURAL_H}
          sliceTop={ATM_SLICE_TOP}
          sliceHeight={ATM_SLICE_HEIGHT}
          backgroundColor="#ffffff"
        >
          <TextLabelMask
            text={t.selectBank}
            rect={{ x: 28, y: 760, w: 380, h: 36 }}
            sliceTop={ATM_SLICE_TOP}
            sliceHeight={ATM_SLICE_HEIGHT}
            color="#000000"
            fontSizeU={3.15}
            fontWeight={700}
            paddingLeftU={0.5}
          />
          {selectedBank !== ATM_BANKS[0] && (
            <div
              className="pointer-events-none flex items-center overflow-hidden"
              style={{
                ...toSliceRectStyle(
                  ATM_BANK_COVER,
                  NATURAL_W,
                  ATM_SLICE_TOP,
                  ATM_SLICE_HEIGHT,
                ),
                backgroundColor: '#ffffff',
                paddingLeft: uCalc(1.6),
              }}
            >
              <span
                className="truncate font-bold"
                style={{
                  color: '#000000',
                  fontSize: uCalc(3.25),
                  lineHeight: 1.2,
                }}
              >
                {selectedBank}
              </span>
            </div>
          )}

          <HotspotButton
            rect={ATM_BANK_TRIGGER}
            naturalWidth={NATURAL_W}
            sliceTop={ATM_SLICE_TOP}
            sliceHeight={ATM_SLICE_HEIGHT}
            aria-label={`Select bank, currently ${selectedBank}`}
            aria-expanded={bankOpen}
            onClick={() => setBankOpen((prev) => !prev)}
          />

          <FloatingField
            label={t.amount}
            inputMode="decimal"
            value={amount}
            onChange={(val) => setAmount(val.replace(/[^\d.]/g, ''))}
            sliceTop={ATM_SLICE_TOP}
            sliceHeight={ATM_SLICE_HEIGHT}
            coverRect={{ x: 33, y: 902, w: 651, h: 60 }}
            labelRect={{ x: 35, y: 900, w: 260, h: 22 }}
            inputRect={{ x: 35, y: 924, w: 647, h: 38 }}
          />

          <ButtonLabelMask
            label={t.withdraw}
            rect={{ x: 25, y: 1057, w: 669, h: 65 }}
            sliceTop={ATM_SLICE_TOP}
            sliceHeight={ATM_SLICE_HEIGHT}
          />
          <HotspotButton
            type="submit"
            rect={ATM_WITHDRAW_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={ATM_SLICE_TOP}
            sliceHeight={ATM_SLICE_HEIGHT}
            aria-label={t.withdraw}
            style={{ borderRadius: uCalc(1.6) }}
          />

          {/* Select Bank popup matching 170852 screenshot */}
          {bankOpen && (
            <>
              <div
                className="fixed inset-0"
                style={{ zIndex: 20, backgroundColor: 'transparent' }}
                onClick={() => setBankOpen(false)}
              />
              <div
                role="listbox"
                aria-label="Select Bank"
                className="flex flex-col overflow-hidden rounded-sm"
                style={{
                  ...toSliceRectStyle(
                    ATM_BANK_POPUP,
                    NATURAL_W,
                    ATM_SLICE_TOP,
                    ATM_SLICE_HEIGHT,
                  ),
                  zIndex: 21,
                  backgroundColor: '#fafafa',
                  boxShadow:
                    '0 6px 16px rgba(0, 0, 0, 0.16), 0 2px 5px rgba(0, 0, 0, 0.1)',
                }}
              >
                {ATM_BANKS.map((bank) => {
                  const isSelected = bank === selectedBank;
                  return (
                    <button
                      key={bank}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setSelectedBank(bank);
                        setBankOpen(false);
                      }}
                      className="flex flex-1 w-full cursor-pointer items-center border-0 text-left font-bold transition-colors active:bg-gray-200 focus:outline-none"
                      style={{
                        paddingLeft: uCalc(2.4),
                        paddingRight: uCalc(2.4),
                        backgroundColor: isSelected ? '#eef7f0' : 'transparent',
                        color: '#000000',
                        fontSize: uCalc(3.25),
                      }}
                    >
                      {bank}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </PngSlice>
      </div>

      <EbirrStatusModal
        visible={serverError}
        variant="error"
        message={t.serverErrorMsg}
        onClose={() => setServerError(false)}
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
