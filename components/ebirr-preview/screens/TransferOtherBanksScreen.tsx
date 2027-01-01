'use client';
import { useRef, useState, type FormEvent } from 'react';
import { AccountLabelMask } from '../components/AccountLabelMask';
import { BankConfirmDialog } from '../components/BankConfirmDialog';
import { EbirrLoaderOverlay } from '../components/EbirrLoader';
import { EbirrStatusModal, type EbirrStatusVariant } from '../components/EbirrStatusModal';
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
  isEbirrOtherBankNativeSupported,
  isEbirrOtherBankRealTransferNativeSupported,
  pickEbirrDeviceContact,
  requestEbirrOtherBankRealTransfer,
  requestEbirrVerifyOtherBank,
  type EbirrRealTransferTx,
} from '../../ebirr/ebirr-bridge';
import { getUssdPin } from '../utils/pinStorage';

const OTHER_BANKS_PNG = '/ebirr-assets/aistudio/Screenshot_20261224-170420_Ebirr_9058cf5b.png';
const NATURAL_W = 720;
const NATURAL_H = 1529;

const HEADER_SLICE_TOP = 0;
const HEADER_SLICE_HEIGHT = 98;
const FORM_SLICE_TOP = 98;
const FORM_SLICE_HEIGHT = 1030; // 98..1128 (covers full form + Submit + white buffer)

const BACK_BUTTON_RECT: SliceRect = { x: 0, y: 0, w: 112, h: 98 };
const ACCOUNT_TRIGGER_RECT: SliceRect = { x: 26, y: 158, w: 668, h: 86 };
const ACCOUNT_POPUP_RECT: SliceRect = { x: 26, y: 162, w: 668, h: 88 };

const BANK_TRIGGER_RECT: SliceRect = { x: 26, y: 306, w: 668, h: 86 };
const BANK_VALUE_COVER_RECT: SliceRect = { x: 26, y: 326, w: 600, h: 62 };

const CONTACT_HOTSPOT_RECT: SliceRect = { x: 618, y: 416, w: 78, h: 68 };
const VERIFY_BTN_RECT: SliceRect = { x: 57, y: 566, w: 605, h: 83 };
const SUBMIT_BTN_RECT: SliceRect = { x: 57, y: 1002, w: 605, h: 83 };

// Complete list of banks & wallets in exact order from the attached Ebirr screenshots
export const OTHER_BANKS_LIST: ReadonlyArray<string> = [
  'KAAFIMF BANK',
  'Cooperative Bank of Oromia',
  'Ebirr Wallet',
  'CBE',
  'CBE BIRR',
  'Nib Bank',
  'Awash International Bank',
  'Bank of Abyssinia',
  'Dashen Bank',
  'Berhan International Bank',
  'Abay Bank',
  'Zemen',
  'Wegagen Bank S.C',
  'Amhara Bank',
  'One Micro Finance',
  'Anbesa Int. Bank',
  'Siinqee Bank',
  'Kacha',
  'Gadaa Bank',
  'Bunna Bank',
  'Tsedey Bank',
  'Shabelle Bank Sc',
  'Sidama Bank',
  'Oromia bank',
  'Vision Fund Micro Finance',
  'YaYa PII',
  'Ahadu Bank',
  'DIRE MFI',
  'Rammis Bank',
  'Sahal MFI',
  'HALAL PAY',
  'Hibret Bank',
  'Rays MFI',
  'Nisir Micro Finance',
  'Dedebit MFI',
  'GOH betoch Bank',
  'Tsehay Bank',
  'Addis Bank',
  'Lion international bank',
  'Siket Bank',
  'Enat Bank',
  'M-Pesa',
  'RASMI BANK',
  'ZamZam Bank',
  'Omo Bank Sc',
  'Hijira Bank',
  'DECSI-Microfinance',
  'H-CASH',
  'SAHAY PAY',
  'VitaBirr Financial Services SC',
  'CBO IPs',
  'Metemamen Micro-finance S.C',
  'Siinqee wallet',
];

interface FloatingFieldProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  coverRect: SliceRect;
  labelRect: SliceRect;
  inputRect: SliceRect;
  type?: 'text' | 'tel';
  inputMode?: 'text' | 'numeric' | 'decimal';
  error?: string | null;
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
  error,
}: FloatingFieldProps) {
  const [focused, setFocused] = useState(false);
  const showFloating = focused || value.length > 0;
  const hasError = Boolean(error);
  const underlineColor = hasError ? '#dc3516' : focused ? '#3fa151' : undefined;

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
            color: hasError ? '#dc3516' : focused ? '#3fa151' : '#969696',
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
          caretColor: hasError ? '#dc3516' : '#3fa151',
          fontSize: uCalc(3.8),
          lineHeight: 1.2,
        }}
      />
      {underlineColor && (
        <div
          className="pointer-events-none"
          style={{
            ...toSliceRectStyle(
              { x: coverRect.x, y: inputRect.y + inputRect.h + 1, w: coverRect.w, h: 3 },
              NATURAL_W,
              FORM_SLICE_TOP,
              FORM_SLICE_HEIGHT,
            ),
            backgroundColor: underlineColor,
          }}
        />
      )}
      {hasError && (
        <span
          className="pointer-events-none flex items-center whitespace-nowrap font-bold leading-none"
          style={{
            ...toSliceRectStyle(
              { x: inputRect.x, y: inputRect.y + inputRect.h + 14, w: inputRect.w, h: 28 },
              NATURAL_W,
              FORM_SLICE_TOP,
              FORM_SLICE_HEIGHT,
            ),
            color: '#dc3516',
            fontSize: uCalc(2.55),
          }}
        >
          {error}
        </span>
      )}
    </>
  );
}

export interface OtherBankTransferPayload {
  account: string;
  bank: string;
  beneficiaryAccountNumber: string;
  beneficiaryName: string;
  amount: string;
  description: string;
  realTx?: EbirrRealTransferTx;
}

interface TransferOtherBanksScreenProps {
  onBack: () => void;
  onSubmit?: (payload: OtherBankTransferPayload) => void;
}

export function TransferOtherBanksScreen({
  onBack,
  onSubmit,
}: TransferOtherBanksScreenProps) {
  const { accountLabel, profile, findReceiverByAccount } = useUserProfile();
  const { t } = useLanguage();
  const selectedAccount = accountLabel;
  const accounts = [accountLabel];
  const [accountOpen, setAccountOpen] = useState(false);
  const [selectedBank, setSelectedBank] = useState<string>(OTHER_BANKS_LIST[0]);
  const [bankOpen, setBankOpen] = useState(false);
  const [accountNumber, setAccountNumber] = useState('');
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [descError, setDescError] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [statusModal, setStatusModal] = useState<{
    variant: EbirrStatusVariant;
    message: string;
  } | null>(null);
  const [contactsOpen, setContactsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const sendTimerRef = useRef<number | null>(null);
  const lastAutoFilledNameRef = useRef<string | null>(null);

  const resolveBrandForSelectedBank = (
    bankName: string
  ): 'cbebirr' | 'ebirr' | 'dashen' | undefined => {
    const low = bankName.toLowerCase();
    if (low === 'cbe' || low === 'cbe birr' || low.includes('cbebirr')) return 'cbebirr';
    if (low.includes('dashen')) return 'dashen';
    if (low.includes('ebirr') || low.includes('kaafi')) return 'ebirr';
    return undefined;
  };

  const isOffline = () => typeof navigator !== 'undefined' && !navigator.onLine;

  const triggerToast = (message: string, durationMs = 2000) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  };

  const applyAccountNumberWithAutoFill = (raw: string, fallbackContactName?: string) => {
    const sanitized = raw.replace(/[^\d]/g, '');
    setAccountNumber(sanitized);
    const trimmed = sanitized.trim();
    const preferredBrand = resolveBrandForSelectedBank(selectedBank);
    const matched = trimmed
      ? findReceiverByAccount(trimmed, preferredBrand) ?? findReceiverByAccount(trimmed)
      : undefined;
    if (matched) {
      setBeneficiaryName(matched.name);
      lastAutoFilledNameRef.current = matched.name;
      if (matched.bankName && OTHER_BANKS_LIST.includes(matched.bankName)) {
        setSelectedBank(matched.bankName);
      }
      return;
    }
    if (fallbackContactName) {
      setBeneficiaryName(fallbackContactName);
      lastAutoFilledNameRef.current = fallbackContactName;
      return;
    }
    if (
      lastAutoFilledNameRef.current !== null &&
      beneficiaryName === lastAutoFilledNameRef.current
    ) {
      setBeneficiaryName('');
      lastAutoFilledNameRef.current = null;
    }
  };

  const handleOpenPhoneContacts = () => {
    void pickEbirrDeviceContact().then((res) => {
      if (res.ok && res.phone) {
        applyAccountNumberWithAutoFill(res.phone, res.name);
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

  const handleVerify = () => {
    if (isOffline()) {
      setStatusModal({ variant: 'error', message: t.serverErrorMsg });
      return;
    }
    const query = accountNumber.trim();
    if (!query) {
      triggerToast(t.beneficiaryAccountNumber);
      return;
    }
    setIsSending(true);
    if (sendTimerRef.current !== null) {
      window.clearTimeout(sendTimerRef.current);
      sendTimerRef.current = null;
    }

    const preferredBrand = resolveBrandForSelectedBank(selectedBank);
    const bankIndex = OTHER_BANKS_LIST.indexOf(selectedBank);
    const bankNumber = bankIndex >= 0 ? bankIndex + 1 : 0;

    if (bankNumber > 0 && isEbirrOtherBankNativeSupported()) {
      const pin = getUssdPin();
      // Let Ebirr's authentic blue orbiting dots loader paint before native snapshot capture
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          void requestEbirrVerifyOtherBank(bankNumber, query, pin, 55000).then((res) => {
            setIsSending(false);
            if (res.ok && res.receiverName) {
              setBeneficiaryName(res.receiverName);
              return;
            }
            if (res.reason === 'ussd_not_configured' || res.reason === 'not_native') {
              const matched = findReceiverByAccount(query, preferredBrand);
              if (matched) {
                setBeneficiaryName(matched.name);
              } else {
                setBeneficiaryName('');
                triggerToast(t.receiverNotFound);
              }
              return;
            }
            if (res.reason === 'cancelled') {
              triggerToast('Cancelled');
              return;
            }
            setBeneficiaryName('');
            if (res.reason && res.reason !== 'timeout' && res.reason !== 'error') {
              triggerToast(res.reason, 4000);
            } else {
              setStatusModal({ variant: 'error', message: t.serverErrorMsg });
            }
          });
        });
      });
      return;
    }

    sendTimerRef.current = window.setTimeout(() => {
      setIsSending(false);
      sendTimerRef.current = null;
      const matched = findReceiverByAccount(query, preferredBrand);
      if (matched) {
        setBeneficiaryName(matched.name);
      } else {
        setBeneficiaryName('');
        triggerToast(t.receiverNotFound);
      }
    }, 580);
  };

  const handleFormSubmit = (e?: FormEvent) => {
    if (e) {
      e.preventDefault();
    }
    if (isOffline()) {
      setStatusModal({ variant: 'error', message: t.serverErrorMsg });
      return;
    }
    if (!accountNumber.trim()) {
      triggerToast(t.beneficiaryAccountNumber);
      return;
    }
    if (!amount.trim()) {
      triggerToast(t.enterAmount);
      return;
    }
    const hasDesc = description.trim().length > 0;
    if (!hasDesc) {
      setDescError(true);
      return;
    }
    setDescError(false);
    const numAmount = parseFloat(amount.trim());
    if (!Number.isFinite(numAmount) || numAmount <= 5) {
      setStatusModal({ variant: 'alert', message: t.minAmountAlert });
      return;
    }
    setShowConfirm(true);
  };

  const handleConfirmSend = () => {
    setShowConfirm(false);
    if (isOffline()) {
      setStatusModal({ variant: 'error', message: t.serverErrorMsg });
      return;
    }
    const payload: OtherBankTransferPayload = {
      account: selectedAccount,
      bank: selectedBank,
      beneficiaryAccountNumber: accountNumber.trim(),
      beneficiaryName: beneficiaryName.trim(),
      amount: amount.trim(),
      description: description.trim(),
    };

    if (profile.realTransferEnabled === true) {
      const bankIndex = OTHER_BANKS_LIST.indexOf(selectedBank);
      const bankNumber = bankIndex >= 0 ? bankIndex + 1 : 0;
      if (bankNumber <= 0) {
        setStatusModal({ variant: 'error', message: 'Invalid bank selection.' });
        return;
      }
      if (!isEbirrOtherBankRealTransferNativeSupported()) {
        setStatusModal({
          variant: 'error',
          message: 'Real *602# transfer requires the updated Ebirr Android app.',
        });
        return;
      }
      setIsSending(true);
      const pin = getUssdPin();
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          void requestEbirrOtherBankRealTransfer(
            bankNumber,
            payload.beneficiaryAccountNumber,
            payload.amount,
            payload.description || 'ok',
            pin,
            75000,
          ).then((res) => {
            setIsSending(false);
            if (res.ok && res.tx) {
              const finalPayload: OtherBankTransferPayload = {
                ...payload,
                beneficiaryName: res.tx.receiverName?.trim() || payload.beneficiaryName,
                amount: res.tx.amount?.trim() || payload.amount,
                realTx: res.tx,
              };
              if (onSubmit) {
                onSubmit(finalPayload);
              } else {
                setAmount('');
                setDescription('');
                setDescError(false);
                triggerToast(t.submitted);
              }
              return;
            }
            if (res.reason === 'cancelled') {
              setStatusModal({ variant: 'error', message: 'Transfer cancelled.' });
              return;
            }
            setStatusModal({
              variant: 'error',
              message:
                res.reason && res.reason !== 'timeout' && res.reason !== 'error'
                  ? res.reason
                  : t.serverErrorMsg,
            });
          });
        });
      });
      return;
    }

    setIsSending(true);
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
        setDescError(false);
        triggerToast(t.submitted);
      }
    }, 1100);
  };

  const displayCurrency = profile.currency.trim() || 'ETB';
  const displayReceiver = beneficiaryName.trim() || accountNumber.trim();

  return (
    <form
      onSubmit={handleFormSubmit}
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: '#ffffff' }}
      noValidate
    >
      {/* Fixed green header slice with back arrow */}
      <PngSlice
        src={OTHER_BANKS_PNG}
        alt="Ebirr To Other Banks Header"
        naturalWidth={NATURAL_W}
        naturalHeight={NATURAL_H}
        sliceTop={HEADER_SLICE_TOP}
        sliceHeight={HEADER_SLICE_HEIGHT}
        backgroundColor="#3fa151"
      >
        <HeaderTitleMask title={t.transferOtherBanksHeader} />
        <HotspotButton
          rect={BACK_BUTTON_RECT}
          naturalWidth={NATURAL_W}
          sliceTop={HEADER_SLICE_TOP}
          sliceHeight={HEADER_SLICE_HEIGHT}
          aria-label="Back to Home"
          onClick={onBack}
        />
      </PngSlice>

      {/* Scrollable form slice (aspect-safe) */}
      <div
        className="app-scroll-region no-scrollbar relative w-full"
        style={{ backgroundColor: '#ffffff' }}
      >
        <PngSlice
          src={OTHER_BANKS_PNG}
          alt="Ebirr To Other Banks Form"
          naturalWidth={NATURAL_W}
          naturalHeight={NATURAL_H}
          sliceTop={FORM_SLICE_TOP}
          sliceHeight={FORM_SLICE_HEIGHT}
          backgroundColor="#ffffff"
        >
          <TextLabelMask
            text={t.ebirrAccount}
            rect={{ x: 22, y: 116, w: 380, h: 36 }}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            color="#000000"
            fontSizeU={3.15}
            fontWeight={700}
            paddingLeftU={0.5}
          />
          <TextLabelMask
            text={t.selectBank}
            rect={{ x: 22, y: 266, w: 380, h: 36 }}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            color="#000000"
            fontSizeU={3.15}
            fontWeight={700}
            paddingLeftU={0.5}
          />
          {/* Ebirr Account dropdown trigger */}
          <AccountLabelMask
            rect={{ x: 35, y: 180, w: 600, h: 48 }}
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
            onClick={() => {
              setBankOpen(false);
              setAccountOpen((prev) => !prev);
            }}
          />

          {/* Selected bank overlay (only replaces PNG label when changed from default KAAFIMF BANK) */}
          {selectedBank !== OTHER_BANKS_LIST[0] && (
            <div
              className="pointer-events-none flex items-center overflow-hidden"
              style={{
                ...toSliceRectStyle(
                  BANK_VALUE_COVER_RECT,
                  NATURAL_W,
                  FORM_SLICE_TOP,
                  FORM_SLICE_HEIGHT,
                ),
                backgroundColor: '#ffffff',
                paddingLeft: uCalc(2),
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

          {/* Select Bank dropdown trigger */}
          <HotspotButton
            rect={BANK_TRIGGER_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            aria-label={`Select bank, currently ${selectedBank}`}
            aria-expanded={bankOpen}
            onClick={() => {
              setAccountOpen(false);
              setBankOpen(true);
            }}
          />

          {/* Beneficiary Account Number live input */}
          <FloatingField
            label={t.beneficiaryAccountNumber}
            type="tel"
            inputMode="numeric"
            value={accountNumber}
            onChange={(val) => applyAccountNumberWithAutoFill(val)}
            coverRect={{ x: 26, y: 422, w: 590, h: 63 }}
            labelRect={{ x: 28, y: 420, w: 460, h: 24 }}
            inputRect={{ x: 28, y: 446, w: 586, h: 39 }}
          />

          {/* Contacts icon hotspot (1 tap: phone contacts, long press: saved accounts) */}
          <HotspotButton
            rect={CONTACT_HOTSPOT_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            aria-label="Select beneficiary contact"
            {...contactButtonHandlers}
          />

          {/* Verify Beneficiary button */}
          <ButtonLabelMask
            label={t.verifyBeneficiary}
            rect={{ x: 70, y: 575, w: 579, h: 65 }}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
          />
          <HotspotButton
            rect={VERIFY_BTN_RECT}
            naturalWidth={NATURAL_W}
            sliceTop={FORM_SLICE_TOP}
            sliceHeight={FORM_SLICE_HEIGHT}
            aria-label={t.verifyBeneficiary}
            onClick={handleVerify}
            style={{ borderRadius: uCalc(1.6) }}
          />

          {/* Beneficiary Name live input */}
          <FloatingField
            label={t.beneficiaryName}
            value={beneficiaryName}
            onChange={(val) => {
              lastAutoFilledNameRef.current = null;
              setBeneficiaryName(val);
            }}
            coverRect={{ x: 26, y: 690, w: 666, h: 63 }}
            labelRect={{ x: 28, y: 688, w: 420, h: 24 }}
            inputRect={{ x: 28, y: 714, w: 662, h: 39 }}
          />

          {/* Amount live input */}
          <FloatingField
            label={t.amount}
            inputMode="decimal"
            value={amount}
            onChange={(val) => setAmount(val.replace(/[^\d.]/g, ''))}
            coverRect={{ x: 26, y: 774, w: 666, h: 63 }}
            labelRect={{ x: 28, y: 772, w: 320, h: 24 }}
            inputRect={{ x: 28, y: 798, w: 662, h: 39 }}
          />

          {/* Description live input */}
          <FloatingField
            label={t.description}
            value={description}
            onChange={(val) => {
              setDescription(val);
              if (descError && val.trim().length > 0) {
                setDescError(false);
              }
            }}
            coverRect={{ x: 26, y: 886, w: 666, h: 63 }}
            labelRect={{ x: 28, y: 884, w: 320, h: 24 }}
            inputRect={{ x: 28, y: 910, w: 662, h: 39 }}
            error={descError ? t.fieldRequired : null}
          />

          {/* Submit button */}
          <ButtonLabelMask
            label={t.submit}
            rect={{ x: 70, y: 1011, w: 579, h: 65 }}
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

          {/* Elevated Ebirr Account popup */}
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

      {/* Scrollable Select Bank elevated dropdown popup (matches 170426/44/49/52) */}
      {bankOpen && (
        <>
          <div
            className="absolute inset-0"
            style={{ zIndex: 25, backgroundColor: 'rgba(0, 0, 0, 0.02)' }}
            onClick={() => setBankOpen(false)}
          />
          <div
            role="listbox"
            aria-label="Select Bank"
            className="no-scrollbar absolute overflow-y-auto overflow-x-hidden rounded-sm"
            style={{
              zIndex: 26,
              top: uCalc(39.17), // y=282 / 720 * 100
              left: uCalc(3.47),
              right: uCalc(3.47),
              bottom: uCalc(1.2),
              backgroundColor: '#fafafa',
              boxShadow:
                '0 6px 18px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.1)',
              WebkitOverflowScrolling: 'touch',
              overscrollBehaviorY: 'contain',
            }}
          >
            {OTHER_BANKS_LIST.map((bank) => {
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
                  className="flex w-full cursor-pointer items-center border-0 text-left font-bold transition-colors active:bg-gray-200 focus:outline-none"
                  style={{
                    minHeight: uCalc(11.67), // 84px / 720 * 100
                    paddingLeft: uCalc(3.1),
                    paddingRight: uCalc(3.1),
                    backgroundColor: isSelected ? '#eef7f0' : 'transparent',
                    color: '#000000',
                    fontSize: uCalc(3.25),
                    lineHeight: 1.25,
                  }}
                >
                  {bank}
                </button>
              );
            })}
          </div>
        </>
      )}

      <BankConfirmDialog
        visible={showConfirm}
        currency={displayCurrency}
        amount={amount.trim()}
        receiverName={displayReceiver}
        accountNumber={accountNumber.trim()}
        bankName={selectedBank}
        onCancel={() => setShowConfirm(false)}
        onConfirm={handleConfirmSend}
      />

      <EbirrStatusModal
        visible={Boolean(statusModal)}
        variant={statusModal?.variant ?? 'alert'}
        message={statusModal?.message ?? ''}
        onClose={() => setStatusModal(null)}
      />

      <EbirrLoaderOverlay visible={isSending} />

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
              <span className="text-sm font-bold">
                Saved Bank & Wallet Accounts ({profile.savedReceivers.length})
              </span>
              <button
                type="button"
                onClick={() => setContactsOpen(false)}
                className="border-0 bg-transparent px-2 text-lg font-bold text-white cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="overflow-y-auto p-3 space-y-2">
              {profile.savedReceivers.length === 0 ? (
                <div className="py-6 text-center text-xs text-gray-500">
                  No saved accounts yet
                </div>
              ) : (
                profile.savedReceivers.map((item) => {
                  const badgeLabel =
                    item.bankName ||
                    (item.appBrand === 'cbebirr'
                      ? 'CBE BIRR'
                      : item.appBrand === 'dashen'
                        ? 'Dashen Bank'
                        : 'Ebirr Wallet');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.bankName && OTHER_BANKS_LIST.includes(item.bankName)) {
                          setSelectedBank(item.bankName);
                        }
                        setAccountNumber(item.account);
                        setBeneficiaryName(item.name);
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
                      <span
                        className="ml-2 shrink-0 rounded px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor:
                            item.appBrand === 'cbebirr'
                              ? '#f3e8ff'
                              : item.appBrand === 'dashen'
                                ? '#dbeafe'
                                : '#dcfce7',
                          color:
                            item.appBrand === 'cbebirr'
                              ? '#7a1c7d'
                              : item.appBrand === 'dashen'
                                ? '#1d4ed8'
                                : '#15803d',
                        }}
                      >
                        {badgeLabel}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle in-app toast with solid/rgba fallback */}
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
