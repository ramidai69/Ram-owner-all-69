'use client';
import { uCalc } from './PngSlice';
import { useLanguage } from '../context/LanguageContext';

export type EbirrStatusVariant = 'alert' | 'error';

interface EbirrStatusModalProps {
  visible: boolean;
  variant: EbirrStatusVariant;
  message: string;
  title?: string;
  onClose: () => void;
}

/**
 * Reusable Ebirr native-style Alert! (amber) and Error! (red) modal dialog.
 * Matches screenshots 190217 (Alert!), 185812 & 190043 (Error!).
 */
export function EbirrStatusModal({
  visible,
  variant,
  message,
  title,
  onClose,
}: EbirrStatusModalProps) {
  const { t } = useLanguage();
  if (!visible) return null;

  const isAlert = variant === 'alert';
  const accentColor = isAlert ? '#f5b014' : '#f81131';
  const heading = title ?? (isAlert ? t.alert : t.errorTitle);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={heading}
      className="absolute inset-0 flex items-center justify-center"
      style={{
        zIndex: 95,
        backgroundColor: 'rgba(0, 0, 0, 0.48)',
        paddingLeft: uCalc(10.8),
        paddingRight: uCalc(10.8),
      }}
    >
      <div
        className="w-full overflow-hidden rounded-lg bg-white text-center"
        style={{
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)',
        }}
      >
        {/* Top colored header banner with Ebirr 'e' mark on the left */}
        <div
          className="flex items-center"
          style={{
            height: uCalc(12.2),
            backgroundColor: accentColor,
            paddingLeft: uCalc(5.2),
          }}
        >
          <svg
            viewBox="0 0 28 34"
            style={{ width: uCalc(5.2), height: uCalc(6.3) }}
            aria-hidden="true"
          >
            {/* White stylized Ebirr 'e' mark matching official modal header */}
            <path
              d="M21.8 1.5h3.8v23.2c0 4.5-3.4 7.8-9.2 7.8-6.4 0-11.2-4.2-11.2-10.3 0-6.2 4.6-10.4 10.6-10.4 2.4 0 4.5.7 6 2V1.5zm0 20.6c0-3.4-2.4-6-5.7-6s-5.7 2.5-5.7 6 2.4 5.9 5.7 5.9 5.7-2.4 5.7-5.9z"
              fill="#ffffff"
            />
            <rect x="8.6" y="19.6" width="14.2" height="3.2" fill="#ffffff" />
          </svg>
        </div>

        {/* Modal body */}
        <div
          className="flex flex-col items-center"
          style={{
            paddingTop: uCalc(7),
            paddingBottom: uCalc(4.2),
            paddingLeft: uCalc(6.5),
            paddingRight: uCalc(6.5),
          }}
        >
          <h2
            className="m-0 font-bold leading-tight"
            style={{ color: accentColor, fontSize: uCalc(4.8) }}
          >
            {heading}
          </h2>
          <p
            className="m-0 font-normal"
            style={{
              marginTop: uCalc(7.5),
              color: '#111111',
              fontSize: uCalc(3.5),
              lineHeight: 1.38,
            }}
          >
            {message}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full cursor-pointer rounded-md border-0 font-bold text-white transition-opacity active:opacity-85 focus:outline-none"
            style={{
              marginTop: uCalc(9.2),
              height: uCalc(10.8),
              backgroundColor: '#1057a2',
              fontSize: uCalc(3.45),
              boxShadow: '0 2px 5px rgba(16, 87, 162, 0.35)',
            }}
          >
            {t.ok}
          </button>
        </div>
      </div>
    </div>
  );
}
