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

const MERCHANT_PNG = '/ebirr-assets/aistudio/image_0493d421.png';
const NATURAL_W = 720;
const NATURAL_H = 1529;

const HEADER_SLICE_TOP = 0;
const HEADER_SLICE_HEIGHT = 98;
const FORM_SLICE_TOP = 98;
const FORM_SLICE_HEIGHT = 1040; // 98..1138

const BACK_BUTTON_RECT: SliceRect = { x: 0, y: 0, w: 112, h: 98 };
const ACCOUNT_TRIGGER_RECT: SliceRect = { x: 21, y: 170, w: 677, h: 86 };
const ACCOUNT_POPUP_RECT: SliceRect = { x: 21, y: 174, w: 677, h: 88 };

const QR_HOTSPOT_RECT: SliceRect = { x: 636, y: 267, w: 74, h: 72 };
const VERIFY_BTN_RECT: SliceRect = { x: 52, y: 421, w: 615, h: 83 };
const SUBMIT_BTN_RECT: SliceRect = { x: 52, y: 1010, w: 615, h: 83 };

interface FloatingFieldProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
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
          ...toSliceRectStyle(coverRect, NATURAL_W, FORM_SLICE_TOP, FORM_SLICE_HEIGHT),
          backgroundColor: '#ffffff',
        }}
      />
      {showFloating && (
        <span
          className="pointer-events-none flex items-center whitespace-nowrap font-normal leading-none"
          style={{
            ...toSliceRectStyle(labelRect, NATURAL_W, FORM_SLICE_TOP, FORM_SLICE_HEIGHT),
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
          ...toSliceRectStyle(inputRect, NATURAL_W, FORM_SLICE_TOP, FORM_SLICE_HEIGHT),
          color: '#111111',
          caretColor: '#3fa151',
          fontSize: uCalc(3.8),
          lineHeight: 1.2,
        }}
      />
    </>
  );
}

interface MerchantPaymentsScreenProps {
  onBack: () => void;
  onScanPay?: () => void;
}

export function MerchantPaymentsScreen({
  onBack,
  onScanPay,
}: MerchantPaymentsScreenProps) {
  const { accountLabel, profile, findReceiverByAccount } = useUserProfile();
  const { t } = useLanguage();
  const accounts = [accountLabel];
  const selectedAccount = accountLabel;
  const [accountOpen, setAccountOpen] = useState(false);
  const [merchantId, setMerchantId] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [invoice, setInvoice] = useState('');
  const [amount, setAmount] = useState('');
  const [tipAmount, setTipAmount] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [serverError, setServerError] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const sendTimerRef = useRef<number | null>(null);

  const isOffline = () => typeof navigator !== 'undefined' && !navigator.onLine;

  const triggerToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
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
    const query = merchantId.trim();
    if (!query) {
      triggerToast(t.merchantId);
      return;
    }
    setIsSending(true);
    if (sendTimerRef.current !== null) window.clearTimeout(sendTimerRef.current);
    sendTimerRef.current = window.setTimeout(() => {
      setIsSending(false);
      sendTimerRef.current = null;
      const matched = findReceiverByAccount(query);
      if (matched) {
        setMerchantName(matched.name);
      } else {
        setMerchantName('');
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
    if (!merchantId.trim()) {
      triggerToast(t.merchantId);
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
    if (sendTimerRef.current !== null) window.clearTimeout(sendTimerRef.current);
    sendTimerRef.current = window.setTimeout(() => {
      setIsSending(false);
      sendTimerRef.current = null;
      setAmount('');
      setInvoice('');
      setTipAmount('');
      triggerToast(t.submitted);
    }, 1100);
  };

  const displayCurrency = profile.currency.trim() || 'ETB';
  const displayReceiver = merchantName.trim() || merchantId.trim();

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
      noValidate
    >
      <PngSlice
        src={MERCHANT_PNG}
        alt="Merchant Payments Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#3fa151"
      >
        <HeaderTitleMask title={t.merchantPayments} />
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
        className="app-scroll-region no-scrollbar relative w-full"
        style={{ backgroundColor: '#ffffff' }}
      >
        <PngSlice
          src={MERCHANT_PNG}
          alt="Merchant Payments Form"
          naturalWidth={NATURAL_W}
          naturalHeight={NATURAL_H}
          sliceTop={FORM_SLICE_TOP}
          sliceHeight={FORM_SLICE_HEIGHT}
          backgroundColor="#ffffff"
        >
          <TextLabelMask
            text={t.ebirrAccount}
            rect={{ x: 18, y: 128, w: 380, h: 36 }}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            color="#000000"
            fontSizeU={3.15}
            fontWeight={700}
            paddingLeftU={0.5}
          />
          <AccountLabelMask
            rect={{ x: 30, y: 192, w: 600, h: 48 }}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
          />
          <HotspotButton
            rect={ACCOUNT_TRIGGER_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            aria-label={`Selected account ${selectedAccount}`}
            aria-expanded={accountOpen}
            onClick={() => setAccountOpen((prev) => !prev)}
          />

          <FloatingField
            label={t.merchantId}
            type="tel"
            inputMode="numeric"
            value={merchantId}
            onChange={setMerchantId}
            coverRect={{ x: 21, y: 277, w: 615, h: 63 }}
            labelRect={{ x: 23, y: 275, w: 280, h: 24 }}
            inputRect={{ x: 23, y: 301, w: 610, h: 39 }}
          />

          <HotspotButton
            rect={QR_HOTSPOT_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            aria-label="Scan Merchant QR"
            onClick={() => {
              if (onScanPay) onScanPay();
              else triggerToast('Scan QR');
            }}
          />

          <ButtonLabelMask
            label={t.verifyMerchant}
            rect={{ x: 66, y: 430, w: 587, h: 65 }}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
          />
          <HotspotButton
            rect={VERIFY_BTN_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            aria-label={t.verifyMerchant}
            onClick={handleVerify}
            style={{ borderRadius: uCalc(1.6) }}
          />

          <FloatingField
            label={t.merchantName}
            value={merchantName}
            onChange={setMerchantName}
            coverRect={{ x: 21, y: 564, w: 675, h: 63 }}
            labelRect={{ x: 23, y: 562, w: 320, h: 24 }}
            inputRect={{ x: 23, y: 588, w: 671, h: 39 }}
          />

          <FloatingField
            label={t.invoiceDescriptionOptional}
            value={invoice}
            onChange={setInvoice}
            coverRect={{ x: 21, y: 656, w: 675, h: 63 }}
            labelRect={{ x: 23, y: 654, w: 460, h: 24 }}
            inputRect={{ x: 23, y: 680, w: 671, h: 39 }}
          />

          <FloatingField
            label={t.amount}
            inputMode="decimal"
            value={amount}
            onChange={(val) => setAmount(val.replace(/[^\d.]/g, ''))}
            coverRect={{ x: 21, y: 775, w: 675, h: 63 }}
            labelRect={{ x: 23, y: 773, w: 280, h: 24 }}
            inputRect={{ x: 23, y: 799, w: 671, h: 39 }}
          />

          <FloatingField
            label={t.tipAmountOptional}
            inputMode="decimal"
            value={tipAmount}
            onChange={(val) => setTipAmount(val.replace(/[^\d.]/g, ''))}
            coverRect={{ x: 21, y: 894, w: 675, h: 63 }}
            labelRect={{ x: 23, y: 892, w: 280, h: 24 }}
            inputRect={{ x: 23, y: 918, w: 671, h: 39 }}
          />

          <ButtonLabelMask
            label={t.submit}
            rect={{ x: 66, y: 1019, w: 587, h: 65 }}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
          />
          <HotspotButton
            type="submit"
            rect={SUBMIT_BTN_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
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
                    ACCOUNT_POPUP_RECT,
                    NATURAL_W,
                    FORM_SLICE_TOP,
                    FORM_SLICE_HEIGHT,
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
