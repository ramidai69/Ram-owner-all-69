'use client';
import { uCalc } from './PngSlice';
import { useLanguage } from '../context/LanguageContext';

interface BankConfirmDialogProps {
  visible: boolean;
  currency: string;
  amount: string;
  receiverName: string;
  accountNumber: string;
  bankName: string;
  onCancel: () => void;
  onConfirm: () => void;
}

function formatFeeValue(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  return Number(val.toFixed(4)).toString();
}

/**
 * White native-style bank transfer Confirmation dialog with [--EBIRR-KAAFI--],
 * VAT charge (0.4%) and 5% Disaster Risk Management Commission (0.08%).
 * Matches screenshots 190253, 190300, and 190304.
 */
export function BankConfirmDialog({
  visible,
  currency,
  amount,
  receiverName,
  accountNumber,
  bankName,
  onCancel,
  onConfirm,
}: BankConfirmDialogProps) {
  const { t } = useLanguage();
  if (!visible) return null;

  const numericAmount = parseFloat(amount);
  const safeAmount = Number.isFinite(numericAmount) && numericAmount > 0 ? numericAmount : 0;
  const chargeStr = formatFeeValue(safeAmount * 0.004);
  const drmcStr = formatFeeValue(safeAmount * 0.0008);
  const cleanAmount = amount.trim();
  const displayReceiver = receiverName.trim() || accountNumber.trim();

  const line1 = t.bankFeeChargeLine
    .replaceAll('{currency}', currency)
    .replaceAll('{amount}', cleanAmount)
    .replaceAll('{charge}', chargeStr)
    .replaceAll('{drmc}', drmcStr);

  const line2 = t.bankFeeConfirmLine
    .replaceAll('{currency}', currency)
    .replaceAll('{amount}', cleanAmount)
    .replaceAll('{receiver}', displayReceiver)
    .replaceAll('{account}', accountNumber.trim())
    .replaceAll('{bank}', bankName);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.confirmationTitle}
      className="absolute inset-0 flex items-center justify-center"
      style={{
        zIndex: 45,
        backgroundColor: 'rgba(0, 0, 0, 0.48)',
        paddingLeft: uCalc(6.4),
        paddingRight: uCalc(6.4),
      }}
    >
      <div
        className="w-full rounded-[3px] bg-white text-left"
        style={{
          paddingTop: uCalc(5.2),
          paddingBottom: uCalc(4.8),
          paddingLeft: uCalc(5.8),
          paddingRight: uCalc(5.8),
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.28)',
        }}
      >
        <h2
          className="m-0 font-bold leading-tight"
          style={{ color: '#111111', fontSize: uCalc(4.4) }}
        >
          {t.confirmationTitle}
        </h2>

        <div
          className="font-bold"
          style={{
            marginTop: uCalc(3.2),
            color: '#111111',
            fontSize: uCalc(3.5),
          }}
        >
          [--EBIRR-KAAFI--]
        </div>

        <p
          className="m-0 font-bold"
          style={{
            marginTop: uCalc(3.4),
            color: '#111111',
            fontSize: uCalc(3.15),
            lineHeight: 1.38,
          }}
        >
          {line1}
          <br />
          {line2}
        </p>

        <div
          className="flex items-center justify-end"
          style={{
            marginTop: uCalc(6.5),
            gap: uCalc(8.5),
            paddingRight: uCalc(2.5),
          }}
        >
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer border-0 bg-transparent p-0 font-bold uppercase transition-opacity active:opacity-60 focus:outline-none"
            style={{ color: '#3fa151', fontSize: uCalc(3.1) }}
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="cursor-pointer border-0 bg-transparent p-0 font-bold uppercase transition-opacity active:opacity-60 focus:outline-none"
            style={{ color: '#3fa151', fontSize: uCalc(3.1) }}
          >
            {t.ok}
          </button>
        </div>
      </div>
    </div>
  );
}
