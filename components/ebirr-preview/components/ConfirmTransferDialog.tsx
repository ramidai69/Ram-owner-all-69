'use client';
import { uCalc } from './PngSlice';
import { useLanguage } from '../context/LanguageContext';

interface ConfirmTransferDialogProps {
  visible: boolean;
  currency: string;
  amount: string;
  receiver: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmTransferDialog({
  visible,
  currency,
  amount,
  receiver,
  onCancel,
  onConfirm,
}: ConfirmTransferDialogProps) {
  const { t } = useLanguage();
  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Confirm"
      className="absolute inset-0 flex items-center justify-center"
      style={{
        zIndex: 40,
        backgroundColor: 'rgba(0, 0, 0, 0.48)',
        paddingLeft: uCalc(3.2),
        paddingRight: uCalc(3.2),
      }}
    >
      <div
        className="w-full overflow-hidden rounded-md bg-white"
        style={{
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.28)',
        }}
      >
        {/* Amber header banner matching Send Money Confirm dialog */}
        <div
          className="relative w-full"
          style={{
            height: uCalc(22.5),
            backgroundColor: '#f5b014',
          }}
        >
          <div
            className="absolute left-1/2 flex -translate-x-1/2 items-center justify-center rounded-full bg-white"
            style={{
              bottom: uCalc(-5.6),
              width: uCalc(11.6),
              height: uCalc(11.6),
            }}
          >
            <svg
              viewBox="0 0 24 24"
              style={{ width: uCalc(7.2), height: uCalc(7.2) }}
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" fill="#f5b014" />
              <rect x="10.8" y="6.2" width="2.4" height="7.4" rx="1.2" fill="#ffffff" />
              <circle cx="12" cy="16.8" r="1.4" fill="#ffffff" />
            </svg>
          </div>
        </div>

        {/* Body */}
        <div
          className="flex flex-col items-center text-center"
          style={{
            paddingTop: uCalc(10.2),
            paddingBottom: uCalc(8),
            paddingLeft: uCalc(6),
            paddingRight: uCalc(6),
          }}
        >
          <h2
            className="m-0 font-bold"
            style={{ color: '#f5b014', fontSize: uCalc(4.1) }}
          >
            {t.confirmTitle}
          </h2>
          <p
            className="m-0 font-normal"
            style={{
              marginTop: uCalc(3.2),
              color: '#111111',
              fontSize: uCalc(3.45),
              lineHeight: 1.4,
            }}
          >
            {t.confirmSendPrefix} {currency}
            {amount} {t.confirmSendTo} {receiver}?
          </p>
        </div>

        {/* Divider & Actions */}
        <div
          className="flex items-center justify-end border-t"
          style={{
            borderColor: '#d1d5db',
            paddingTop: uCalc(4.4),
            paddingBottom: uCalc(4.8),
            paddingRight: uCalc(10),
            gap: uCalc(12),
          }}
        >
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer border-0 bg-transparent p-0 font-medium transition-opacity active:opacity-60 focus:outline-none"
            style={{ color: '#111111', fontSize: uCalc(3.7) }}
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="cursor-pointer border-0 bg-transparent p-0 font-medium transition-opacity active:opacity-60 focus:outline-none"
            style={{ color: '#111111', fontSize: uCalc(3.7) }}
          >
            {t.ok}
          </button>
        </div>
      </div>
    </div>
  );
}
