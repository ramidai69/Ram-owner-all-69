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
import { useLongPressAction } from '../hooks/useLongPressAction';
import {
  isEbirrNativeApk,
  isEbirrRealTransferNativeSupported,
  notifyEbirrTxSubmitted,
  pickEbirrDeviceContact,
  requestEbirrRealTransfer,
  requestEbirrVerifyReceiver,
  type EbirrRealTransferTx,
} from '../../ebirr/ebirr-bridge';
import { getUssdPin } from '../utils/pinStorage';

const SEND_MONEY_PNG = '/ebirr-assets/aistudio/Screenshot_20261224-165851_Ebirr_5ad2708b.png';
const NATURAL_W = 720;
const NATURAL_H = 1529;

const HEADER_SLICE_TOP = 0;
const HEADER_SLICE_HEIGHT = 98;
const FORM_SLICE_TOP = 98;
const FORM_SLICE_HEIGHT = 820; // 98..918 (covers all form fields + Submit button + bottom spacing)

const BACK_BUTTON_RECT: SliceRect = { x: 0, y: 0, w: 112, h: 98 };
const ACCOUNT_TRIGGER_RECT: SliceRect = { x: 21, y: 155, w: 677, h: 86 };
const ACCOUNT_POPUP_RECT: SliceRect = { x: 21, y: 158, w: 677, h: 90 };

const CONTACT_HOTSPOT_RECT: SliceRect = { x: 566, y: 262, w: 72, h: 68 };
const QR_HOTSPOT_RECT: SliceRect = { x: 642, y: 262, w: 68, h: 68 };
const VERIFY_BTN_RECT: SliceRect = { x: 132, y: 371, w: 454, h: 79 };
const SUBMIT_BTN_RECT: SliceRect = { x: 132, y: 798, w: 454, h: 79 };

interface FloatingFieldProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  coverRect: SliceRect;
  labelRect: SliceRect;
  inputRect: SliceRect;
  type?: 'text' | 'tel';
  inputMode?: 'text' | 'numeric' | 'decimal';
  ariaLabel?: string;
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
  ariaLabel,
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
        aria-label={ariaLabel ?? label}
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

export interface SendMoneyPayload {
  account: string;
  receiverMobile: string;
  receiverName: string;
  amount: string;
  description: string;
  realTx?: EbirrRealTransferTx;
}

interface SendMoneyScreenProps {
  onBack: () => void;
  onScanPay?: () => void;
  onSubmit?: (payload: SendMoneyPayload) => void;
}

export function SendMoneyScreen({
  onBack,
  onScanPay,
  onSubmit,
}: SendMoneyScreenProps) {
  const { accountLabel, profile, findReceiverByAccount } = useUserProfile();
  const { t } = useLanguage();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const selectedAccount = accountLabel;
  const accounts = [accountLabel];
  const [receiverMobile, setReceiverMobile] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [serverError, setServerError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [contactsOpen, setContactsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const sendTimerRef = useRef<number | null>(null);
  const lastAutoFilledNameRef = useRef<string | null>(null);

  const ebirrContacts = profile.savedReceivers.filter(
    (r) => !r.appBrand || r.appBrand === 'ebirr'
  );

  const isOffline = () => typeof navigator !== 'undefined' && !navigator.onLine;

  const triggerToast = (message: string, durationMs = 2400) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  };

  const applyReceiverMobileWithAutoFill = (raw: string, fallbackContactName?: string) => {
    const sanitized = raw.replace(/[^\d+]/g, '');
    setReceiverMobile(sanitized);
    const trimmed = sanitized.trim();
    const matched = trimmed ? findReceiverByAccount(trimmed, 'ebirr') : undefined;
    if (matched) {
      setReceiverName(matched.name);
      lastAutoFilledNameRef.current = matched.name;
      return;
    }
    if (fallbackContactName) {
      setReceiverName(fallbackContactName);
      lastAutoFilledNameRef.current = fallbackContactName;
      return;
    }
    if (
      lastAutoFilledNameRef.current !== null &&
      receiverName === lastAutoFilledNameRef.current
    ) {
      setReceiverName('');
      lastAutoFilledNameRef.current = null;
    }
  };

  const handleOpenPhoneContacts = () => {
    void pickEbirrDeviceContact().then((res) => {
      if (res.ok && res.phone) {
        applyReceiverMobileWithAutoFill(res.phone, res.name);
        return;
      }
      if (res.reason === 'unsupported' || res.reason === 'unavailable') {
        triggerToast('Phone contacts unavailable');
      }
    });
  };

  const contactButtonHandlers = useLongPressAction({
    onClick: handleOpenPhoneContacts,
    onLongPress: () => setContactsOpen(true),
  });

  const handleVerifyReceiver = () => {
    if (isOffline()) {
      setServerError(true);
      return;
    }
    const query = receiverMobile.trim();
    if (!query) {
      triggerToast(t.receiverMobile);
      return;
    }
    setIsSending(true);
    if (sendTimerRef.current !== null) {
      window.clearTimeout(sendTimerRef.current);
      sendTimerRef.current = null;
    }

    if (isEbirrNativeApk()) {
      const pin = getUssdPin();
      // Let Ebirr's authentic blue orbiting dots loader paint before native snapshot capture
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          void requestEbirrVerifyReceiver(query, pin, 45000).then((res) => {
            setIsSending(false);
            if (res.ok && res.receiverName) {
              setReceiverName(res.receiverName);
              return;
            }
            if (res.reason === 'ussd_not_configured' || res.reason === 'not_native') {
              const matched = findReceiverByAccount(query, 'ebirr');
              if (matched) {
                setReceiverName(matched.name);
              } else {
                setReceiverName('');
                triggerToast(t.receiverNotFound);
              }
              return;
            }
            if (res.reason === 'cancelled') {
              triggerToast('Cancelled');
              return;
            }
            setReceiverName('');
            if (res.reason && res.reason !== 'timeout' && res.reason !== 'error') {
              triggerToast(res.reason, 4000);
            } else {
              setServerError(true);
            }
          });
        });
      });
      return;
    }

    sendTimerRef.current = window.setTimeout(() => {
      setIsSending(false);
      sendTimerRef.current = null;
      const matched = findReceiverByAccount(query, 'ebirr');
      if (matched) {
        setReceiverName(matched.name);
      } else {
        setReceiverName('');
        triggerToast(t.receiverNotFound);
      }
    }, 580);
  };

  const handleFormSubmit = (e?: FormEvent) => {
    if (e) {
      e.preventDefault();
    }
    if (isOffline()) {
      setServerError(true);
      return;
    }
    if (!receiverMobile.trim()) {
      triggerToast(t.receiverMobile);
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
      setErrorMessage(null);
      setServerError(true);
      return;
    }
    const payload: SendMoneyPayload = {
      account: selectedAccount,
      receiverMobile: receiverMobile.trim(),
      receiverName: receiverName.trim(),
      amount: amount.trim(),
      description: description.trim(),
    };

    if (profile.realTransferEnabled === true) {
      if (!isEbirrRealTransferNativeSupported()) {
        setErrorMessage('Real *602# transfer requires the updated Ebirr Android app.');
        setServerError(true);
        return;
      }
      setIsSending(true);
      const pin = getUssdPin();
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          void requestEbirrRealTransfer(payload.receiverMobile, payload.amount, pin, 65000).then((res) => {
            setIsSending(false);
            if (res.ok && res.tx) {
              const finalPayload: SendMoneyPayload = {
                ...payload,
                receiverName: res.tx.receiverName?.trim() || payload.receiverName,
                amount: res.tx.amount?.trim() || payload.amount,
                realTx: res.tx,
              };
              if (onSubmit) {
                onSubmit(finalPayload);
              } else {
                setAmount('');
                setDescription('');
                triggerToast(t.submitted);
              }
              return;
            }
            if (res.reason === 'cancelled') {
              setErrorMessage('Transfer cancelled.');
              setServerError(true);
              return;
            }
            if (res.reason && res.reason !== 'timeout' && res.reason !== 'error') {
              setErrorMessage(res.reason);
            } else {
              setErrorMessage(null);
            }
            setServerError(true);
          });
        });
      });
      return;
    }

    setIsSending(true);
    notifyEbirrTxSubmitted(payload);
    if (sendTimerRef.current !== null) {
      window.clearTimeout(sendTimerRef.current);
    }
    sendTimerRef.current = window.setTimeout(() => {
      setIsSending(false);
      sendTimerRef.current = null;
      if (onSubmit) {
        onSubmit(payload);
      } else {
        setAmount('');
        setDescription('');
        triggerToast(t.submitted);
      }
    }, 1100);
  };

  const displayCurrency = profile.currency.trim() || 'ETB';
  const displayReceiver = receiverName.trim() || receiverMobile.trim();

  return (
    <form
      onSubmit={handleFormSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
      noValidate
    >
      {/* Fixed green header slice with back arrow */}
      <PngSlice
        src={SEND_MONEY_PNG}
        alt="Send Money Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#3fa151"
      >
        <HeaderTitleMask title={t.sendMoney} />
        <HotspotButton
          rect={BACK_BUTTON_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Back to Home"
          onClick={onBack}
        />
      </PngSlice>

      {/* Scrollable form slice (aspect-safe) + white flex fill below */}
      <div
        className="app-scroll-region no-scrollbar relative w-full"
        style={{ backgroundColor: '#ffffff' }}
      >
        <PngSlice
          src={SEND_MONEY_PNG}
          alt="Send Money Form"
          naturalWidth={NATURAL_W}
          naturalHeight={NATURAL_H}
          sliceTop={FORM_SLICE_TOP}
          sliceHeight={FORM_SLICE_HEIGHT}
          backgroundColor="#ffffff"
        >
          <TextLabelMask
            text={t.selectAccount}
            rect={{ x: 18, y: 112, w: 380, h: 36 }}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            color="#000000"
            fontSizeU={3.15}
            fontWeight={700}
            paddingLeftU={0.5}
          />
          {/* Dynamic account label mask when customized */}
          <AccountLabelMask
            rect={{ x: 30, y: 176, w: 600, h: 48 }}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
          />

          {/* Account dropdown trigger */}
          <HotspotButton
            rect={ACCOUNT_TRIGGER_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            aria-label={`Selected account ${selectedAccount}`}
            aria-expanded={dropdownOpen}
            onClick={() => setDropdownOpen((prev) => !prev)}
          />

          {/* Receiver Mobile live input */}
          <FloatingField
            label={t.receiverMobile}
            type="tel"
            inputMode="numeric"
            value={receiverMobile}
            onChange={(val) => applyReceiverMobileWithAutoFill(val)}
            coverRect={{ x: 21, y: 266, w: 540, h: 65 }}
            labelRect={{ x: 23, y: 264, w: 320, h: 24 }}
            inputRect={{ x: 23, y: 291, w: 536, h: 40 }}
          />

          {/* Contacts & QR icon hotspots (1 tap: phone contacts, long press: saved accounts) */}
          <HotspotButton
            rect={CONTACT_HOTSPOT_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            aria-label="Select contact"
            {...contactButtonHandlers}
          />
          <HotspotButton
            rect={QR_HOTSPOT_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            aria-label="Scan QR"
            onClick={() => {
              if (onScanPay) {
                onScanPay();
              } else {
                triggerToast('Scan QR');
              }
            }}
          />

          {/* Verify Receiver button */}
          <ButtonLabelMask
            label={t.verifyReceiver}
            rect={{ x: 145, y: 380, w: 428, h: 61 }}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
          />
          <HotspotButton
            rect={VERIFY_BTN_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            aria-label={t.verifyReceiver}
            onClick={handleVerifyReceiver}
            style={{ borderRadius: uCalc(1.6) }}
          />

          {/* Receiver Name live input */}
          <FloatingField
            label={t.receiverName}
            value={receiverName}
            onChange={(val) => {
              lastAutoFilledNameRef.current = null;
              setReceiverName(val);
            }}
            coverRect={{ x: 21, y: 478, w: 677, h: 64 }}
            labelRect={{ x: 23, y: 476, w: 320, h: 24 }}
            inputRect={{ x: 23, y: 503, w: 672, h: 39 }}
          />

          {/* Amount live input */}
          <FloatingField
            label={t.amount}
            inputMode="decimal"
            value={amount}
            onChange={(val) => setAmount(val.replace(/[^\d.]/g, ''))}
            coverRect={{ x: 21, y: 586, w: 677, h: 64 }}
            labelRect={{ x: 23, y: 584, w: 280, h: 24 }}
            inputRect={{ x: 23, y: 611, w: 672, h: 39 }}
          />

          {/* Description live input */}
          <FloatingField
            label={t.description}
            value={description}
            onChange={setDescription}
            coverRect={{ x: 21, y: 694, w: 677, h: 64 }}
            labelRect={{ x: 23, y: 692, w: 280, h: 24 }}
            inputRect={{ x: 23, y: 719, w: 672, h: 39 }}
          />

          {/* Submit button */}
          <ButtonLabelMask
            label={t.submit}
            rect={{ x: 145, y: 807, w: 428, h: 61 }}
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

          {/* Elevated Account dropdown popup (matches 165854 screenshot) */}
          {dropdownOpen && (
            <>
              <div
                className="fixed inset-0"
                style={{ zIndex: 20, backgroundColor: 'transparent' }}
                onClick={() => setDropdownOpen(false)}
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
                      setDropdownOpen(false);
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

      {/* Amber Confirm dialog matching Screenshot_20261225-154041_Ebirr */}
      <ConfirmTransferDialog
        visible={showConfirm}
        currency={displayCurrency}
        amount={amount.trim()}
        receiver={displayReceiver}
        onCancel={() => setShowConfirm(false)}
        onConfirm={handleConfirmSend}
      />

      {/* Authentic Ebirr blue orbiting dots loader */}
      <EbirrLoaderOverlay visible={isSending} />

      <EbirrStatusModal
        visible={serverError}
        variant="error"
        message={errorMessage || t.serverErrorMsg}
        onClose={() => {
          setServerError(false);
          setErrorMessage(null);
        }}
      />

      {contactsOpen && (
        <div
          className="absolute inset-0 z-50 flex flex-col justify-end bg-black/50"
          onClick={() => setContactsOpen(false)}
        >
          <div
            className="max-h-[72%] w-full overflow-hidden rounded-t-2xl bg-white shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#3fa151] px-4 py-3 text-white">
              <span className="text-sm font-bold">Saved Ebirr Receivers ({ebirrContacts.length})</span>
              <button
                type="button"
                onClick={() => setContactsOpen(false)}
                className="border-0 bg-transparent px-2 text-lg font-bold text-white cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="overflow-y-auto p-3 space-y-2">
              {ebirrContacts.length === 0 ? (
                <div className="py-6 text-center text-xs text-gray-500">
                  No saved Ebirr accounts yet
                </div>
              ) : (
                ebirrContacts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setReceiverMobile(item.account);
                      setReceiverName(item.name);
                      setContactsOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-left active:bg-green-50 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate text-sm font-bold text-gray-900">{item.name}</span>
                        {item.dupTag && (
                          <span className="shrink-0 rounded bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800">
                            {item.dupTag}
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs font-mono text-gray-600">{item.account}</div>
                      {(item.shortId || item.regLabel) && (
                        <div className="truncate text-[9px] font-mono text-gray-400">
                          {item.shortId ? `ID ${item.shortId}` : ''}
                          {item.shortId && item.regLabel ? ' • ' : ''}
                          {item.regLabel || ''}
                        </div>
                      )}
                    </div>
                    <span className="ml-2 shrink-0 rounded bg-green-100 px-2 py-0.5 text-[10px] font-bold text-[#3fa151]">
                      Ebirr
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle in-app toast with solid/rgba fallback */}
      {toast && (
        <div
          className="pointer-events-none absolute inset-x-4 flex justify-center"
          style={{ bottom: uCalc(10), zIndex: 50 }}
        >
          <div
            className="max-w-full rounded-lg px-4 py-2 text-center font-medium leading-snug"
            style={{
              backgroundColor: 'rgba(17, 24, 39, 0.92)',
              color: '#ffffff',
              fontSize: uCalc(3.15),
            }}
          >
            {toast}
          </div>
        </div>
      )}
    </form>
  );
}
