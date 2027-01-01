'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { uCalc } from './PngSlice';
import { useUserProfile, type SavedReceiver } from '../context/UserProfileContext';
import { useLanguage } from '../context/LanguageContext';
import {
  EBIRR_RECEIPT_BASE_URL,
  buildEbirrDepositSmsText,
  buildEbirrPaymentChannel,
  buildEbirrReceiptUrl,
  formatEbirrEatTimestamp,
} from '@/lib/ebirr-receipt-mapper';
import {
  getOrCreateOwnerDeviceId,
  persistReceiptReliably,
  reportDeviceTransaction,
} from '@/lib/owner-telemetry';
import { sendSmsWebhook } from '@/lib/sms-webhook';
import {
  formatEbirrAmountText,
  formatEbirrReceiptDate,
  generateEbirrTransferId,
  saveEbirrReceiptRecord,
} from '../utils/receiptActions';

const QUICK_ADD_PRESETS = [100, 300, 500, 1000, 5000, 10000];

interface HiddenProfileModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved?: (notice?: string) => void;
}

export function HiddenProfileModal({
  visible,
  onClose,
  onSaved,
}: HiddenProfileModalProps) {
  const { profile, updateProfile, patchProfile, resetProfile } = useUserProfile();
  const { t } = useLanguage();
  const [modalTab, setModalTab] = useState<'add' | 'edit'>('add');
  const [addAmount, setAddAmount] = useState('');
  const [depositSource, setDepositSource] = useState('Cash Deposit');
  const [name, setName] = useState(profile.name);
  const [accountName, setAccountName] = useState(profile.accountName);
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber);
  const [email, setEmail] = useState(profile.email);
  const [balance, setBalance] = useState(profile.balance);
  const [shadowBalance, setShadowBalance] = useState(profile.shadowBalance);
  const [currency, setCurrency] = useState(profile.currency);
  const [savedReceivers, setSavedReceivers] = useState<SavedReceiver[]>(
    profile.savedReceivers,
  );
  const [realTransferEnabled, setRealTransferEnabled] = useState<boolean>(
    profile.realTransferEnabled === true,
  );
  const [newReceiverAccount, setNewReceiverAccount] = useState('');
  const [newReceiverName, setNewReceiverName] = useState('');

  const profileRef = useRef(profile);
  profileRef.current = profile;

  useEffect(() => {
    if (visible) {
      const p = profileRef.current;
      setModalTab('add');
      setAddAmount('');
      setDepositSource('Cash Deposit');
      setName(p.name);
      setAccountName(p.accountName);
      setPhoneNumber(p.phoneNumber);
      setEmail(p.email);
      setBalance(p.balance);
      setShadowBalance(p.shadowBalance);
      setCurrency(p.currency);
      setSavedReceivers(p.savedReceivers);
      setRealTransferEnabled(p.realTransferEnabled === true);
      setNewReceiverAccount('');
      setNewReceiverName('');
    }
  }, [visible]);

  if (!visible) return null;

  const handleAddReceiver = () => {
    const acct = newReceiverAccount.trim();
    const rName = newReceiverName.trim();
    if (!acct || !rName) return;
    setSavedReceivers((prev) => {
      const filtered = prev.filter(
        (r) => r.account.trim().toLowerCase() !== acct.toLowerCase(),
      );
      return [...filtered, { id: `${Date.now()}`, account: acct, name: rName }];
    });
    setNewReceiverAccount('');
    setNewReceiverName('');
  };

  const handleRemoveReceiver = (id: string) => {
    setSavedReceivers((prev) => prev.filter((r) => r.id !== id));
  };

  const parsedCurrentBal = (() => {
    const n = parseFloat(String(profile.balance || '0').replace(/,/g, '').trim());
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  })();
  const parsedAddAmt = (() => {
    const n = parseFloat(String(addAmount || '').replace(/,/g, '').trim());
    return Number.isFinite(n) && n > 0 ? n : 0;
  })();
  const nextTotalBal = Number((parsedCurrentBal + parsedAddAmt).toFixed(2));
  const activeCurrency = (profile.currency || 'ETB').trim().toUpperCase() || 'ETB';

  const handleAddBalanceSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (parsedAddAmt <= 0) return;

    const now = new Date();
    const transferId = generateEbirrTransferId();
    const cleanAmt = Number.isInteger(parsedAddAmt)
      ? String(parsedAddAmt)
      : parsedAddAmt.toFixed(2).replace(/\.?0+$/, '');
    const sourceLabel = depositSource.trim() || 'Cash Deposit';
    const receiverName = profile.name.trim() || 'Ebirr User';
    const receiverPhone = profile.phoneNumber.trim() || profile.accountName.trim();
    const eatDateStr = formatEbirrEatTimestamp(now);
    const officialReceiptUrl = buildEbirrReceiptUrl(transferId);
    const newBalStr = nextTotalBal.toFixed(2);

    patchProfile((prev) => ({
      ...prev,
      balance: newBalStr,
    }));

    saveEbirrReceiptRecord({
      kind: 'p2p',
      amountText: formatEbirrAmountText(cleanAmt, activeCurrency),
      amountNumber: parsedAddAmt,
      currency: activeCurrency,
      senderName: sourceLabel,
      senderNumber: '',
      receiverLabel: 'Receiver number :',
      receiverName,
      receiverValue: receiverPhone,
      dateText: formatEbirrReceiptDate(now, 'p2p'),
      transferId,
      description: `Deposit to Ebirr (${sourceLabel})`,
      createdAtMs: now.getTime(),
    });

    void persistReceiptReliably(
      {
        ref: transferId,
        orderId: transferId,
        amt: cleanAmt,
        date: eatDateStr,
        rec: receiverPhone,
        name: receiverName,
        user: sourceLabel,
        acc: receiverPhone,
        senderEbirrNo: '',
        senderType: 'Agent',
        reason: `Deposit to Ebirr (${sourceLabel})`,
        bank: '',
        status: 'Completed',
        discountAmount: '0.0',
        serviceCharge: '0.00',
        disasterCharge: '0',
        vat: '0.00',
        totalCharges: '0.00',
        totalPaidAmount: cleanAmt,
        paymentMode: 'CashDeposit',
        paymentChannel: buildEbirrPaymentChannel(transferId),
        receiptUrl: officialReceiptUrl,
        brand: 'ebirr',
      },
      EBIRR_RECEIPT_BASE_URL,
    );

    void reportDeviceTransaction({
      txId: transferId,
      appBrand: 'ebirr',
      senderName: sourceLabel,
      senderPhone: '',
      senderAccount: sourceLabel,
      title: 'Receive Money',
      txType: 'credit',
      amount: parsedAddAmt,
      totalDeducted: parsedAddAmt,
      balanceAfter: nextTotalBal,
      recipientName: receiverName,
      recipientAccount: receiverPhone,
      destBank: 'EBIRR',
      transferLabel: 'Receive Money',
      ref: transferId,
      reason: `Deposit to Ebirr (${sourceLabel})`,
    });

    const smsText = buildEbirrDepositSmsText({
      transferId,
      amount: cleanAmt,
      currency: activeCurrency,
      senderName: sourceLabel,
      dateText: eatDateStr,
      balance: newBalStr,
    });

    void sendSmsWebhook({
      sender: 'EBIRR',
      senderName: 'EBIRR',
      senderPhone: 'EBIRR',
      conversationId: 'EBIRR',
      fullName: sourceLabel,
      amount: cleanAmt,
      receiverAccount: receiverPhone,
      receiverName,
      recipient: receiverName,
      recipientAccount: receiverPhone,
      balance: newBalStr,
      reference: transferId,
      txnId: transferId,
      receiptUrl: officialReceiptUrl,
      text: smsText,
      deviceId: getOrCreateOwnerDeviceId(),
      transferLabel: 'Receive Money',
      reason: `Deposit to Ebirr (${sourceLabel})`,
      creditAccountType: 'CashDeposit',
      userPhone: receiverPhone,
      serviceCharge: '0.00',
      vat: '0.00',
      totalPaid: cleanAmt,
      bankBrand: 'ebirr',
      isDeposit: true,
      lang: 'en',
    });

    onSaved?.(`${activeCurrency} ${cleanAmt} added (SMS sent)`);
    onClose();
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    let finalReceivers = savedReceivers;
    const pendingAcct = newReceiverAccount.trim();
    const pendingName = newReceiverName.trim();
    if (pendingAcct && pendingName) {
      finalReceivers = [
        ...savedReceivers.filter(
          (r) => r.account.trim().toLowerCase() !== pendingAcct.toLowerCase(),
        ),
        { id: `${Date.now()}`, account: pendingAcct, name: pendingName },
      ];
    }

    updateProfile({
      name,
      accountName,
      phoneNumber,
      email,
      balance,
      shadowBalance,
      currency,
      savedReceivers: finalReceivers,
      realTransferEnabled,
    });
    onSaved?.('Saved');
    onClose();
  };

  const handleReset = () => {
    resetProfile();
    onSaved?.('Reset');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit Details"
      className="absolute inset-0 flex items-center justify-center"
      style={{
        zIndex: 60,
        backgroundColor: 'rgba(0, 0, 0, 0.56)',
        paddingLeft: uCalc(5),
        paddingRight: uCalc(5),
      }}
      onClick={onClose}
    >
      <form
        onSubmit={modalTab === 'add' ? handleAddBalanceSubmit : handleSave}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full flex-col overflow-hidden rounded-xl"
        style={{
          backgroundColor: '#ffffff',
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.32)',
          maxHeight: '88%',
        }}
      >
        <div
          className="flex shrink-0 flex-col"
          style={{
            backgroundColor: '#3fa151',
            paddingLeft: uCalc(4),
            paddingRight: uCalc(4),
            paddingTop: uCalc(3),
            paddingBottom: uCalc(2.5),
            gap: uCalc(2.4),
          }}
        >
          <div className="flex items-center justify-between">
            <span
              className="font-bold"
              style={{ color: '#ffffff', fontSize: uCalc(3.9) }}
            >
              Balance & Settings
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="cursor-pointer border-0 bg-transparent p-0 font-semibold transition-opacity active:opacity-70 focus:outline-none"
              style={{ color: '#e7f8ea', fontSize: uCalc(2.9) }}
            >
              {t.reset}
            </button>
          </div>
          <div
            className="grid grid-cols-2 rounded-lg"
            style={{
              backgroundColor: 'rgba(0, 0, 0, 0.16)',
              padding: uCalc(0.9),
              gap: uCalc(1),
            }}
          >
            <button
              type="button"
              onClick={() => setModalTab('add')}
              className="cursor-pointer rounded-md border-0 font-bold transition-all focus:outline-none"
              style={{
                height: uCalc(7.8),
                fontSize: uCalc(2.95),
                backgroundColor: modalTab === 'add' ? '#ffffff' : 'transparent',
                color: modalTab === 'add' ? '#166534' : '#e7f8ea',
              }}
            >
              + Add Balance
            </button>
            <button
              type="button"
              onClick={() => setModalTab('edit')}
              className="cursor-pointer rounded-md border-0 font-bold transition-all focus:outline-none"
              style={{
                height: uCalc(7.8),
                fontSize: uCalc(2.95),
                backgroundColor: modalTab === 'edit' ? '#ffffff' : 'transparent',
                color: modalTab === 'edit' ? '#166534' : '#e7f8ea',
              }}
            >
              Edit Details
            </button>
          </div>
        </div>

        <div
          className="no-scrollbar flex flex-1 flex-col overflow-y-auto"
          style={{
            padding: uCalc(4.5),
            gap: uCalc(3.2),
          }}
        >
          {modalTab === 'add' ? (
            <>
              <div
                className="flex items-center justify-between rounded-lg border"
                style={{
                  padding: uCalc(3),
                  borderColor: '#bbf7d0',
                  backgroundColor: '#f0fdf4',
                }}
              >
                <span
                  className="font-semibold"
                  style={{ color: '#166534', fontSize: uCalc(2.9) }}
                >
                  Current Balance:
                </span>
                <span
                  className="font-bold font-mono"
                  style={{ color: '#15803d', fontSize: uCalc(3.4) }}
                >
                  {activeCurrency}{' '}
                  {parsedCurrentBal.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>

              <FieldRow
                label={`Amount to Add (${activeCurrency})`}
                value={addAmount}
                onChange={setAddAmount}
                placeholder="e.g. 500.00"
                inputMode="decimal"
              />

              <div className="flex flex-col" style={{ gap: uCalc(1.4) }}>
                <span
                  className="font-semibold"
                  style={{ color: '#6b7280', fontSize: uCalc(2.6) }}
                >
                  Quick Add
                </span>
                <div className="grid grid-cols-3" style={{ gap: uCalc(1.8) }}>
                  {QUICK_ADD_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAddAmount(String(preset))}
                      className="cursor-pointer rounded-lg border font-bold transition-opacity active:opacity-80 focus:outline-none"
                      style={{
                        height: uCalc(8.2),
                        borderColor: '#86efac',
                        backgroundColor: '#f0fdf4',
                        color: '#166534',
                        fontSize: uCalc(2.85),
                      }}
                    >
                      +{preset.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              <FieldRow
                label="From / Deposit Source"
                value={depositSource}
                onChange={setDepositSource}
                placeholder="Cash Deposit"
              />

              {parsedAddAmt > 0 && (
                <div
                  className="flex items-center justify-between rounded-lg border"
                  style={{
                    padding: uCalc(2.8),
                    borderColor: '#86efac',
                    backgroundColor: '#dcfce7',
                  }}
                >
                  <span
                    className="font-semibold"
                    style={{ color: '#14532d', fontSize: uCalc(2.85) }}
                  >
                    New Total Balance:
                  </span>
                  <span
                    className="font-bold font-mono"
                    style={{ color: '#14532d', fontSize: uCalc(3.3) }}
                  >
                    {activeCurrency}{' '}
                    {nextTotalBal.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              )}

              <div
                className="flex items-center justify-end"
                style={{ marginTop: uCalc(1), gap: uCalc(2.6) }}
              >
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer rounded-lg border bg-white font-semibold transition-opacity active:opacity-70 focus:outline-none"
                  style={{
                    height: uCalc(10.2),
                    paddingLeft: uCalc(4.4),
                    paddingRight: uCalc(4.4),
                    borderColor: '#d1d5db',
                    color: '#374151',
                    fontSize: uCalc(3.2),
                  }}
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={parsedAddAmt <= 0}
                  className="cursor-pointer rounded-lg border-0 font-bold transition-opacity active:opacity-80 disabled:opacity-50 focus:outline-none"
                  style={{
                    height: uCalc(10.2),
                    paddingLeft: uCalc(4.8),
                    paddingRight: uCalc(4.8),
                    backgroundColor: '#3fa151',
                    color: '#ffffff',
                    fontSize: uCalc(3.2),
                  }}
                >
                  Add & Send SMS
                </button>
              </div>
            </>
          ) : (
            <>
          {/* Real Transfer (*602#) ON/OFF switch */}
          <div
            className="flex items-center justify-between rounded-lg border"
            style={{
              padding: uCalc(3),
              gap: uCalc(2.5),
              borderColor: realTransferEnabled ? '#3fa151' : '#d1d5db',
              backgroundColor: realTransferEnabled ? '#f0fdf4' : '#f9fafb',
            }}
          >
            <div className="min-w-0 flex-1">
              <div
                className="font-bold"
                style={{ color: '#111827', fontSize: uCalc(3.2) }}
              >
                Real Transfer (*602#)
              </div>
              <div
                className="font-medium"
                style={{
                  color: realTransferEnabled ? '#15803d' : '#6b7280',
                  fontSize: uCalc(2.55),
                }}
              >
                {realTransferEnabled
                  ? 'ON — Sends real *602# transfer'
                  : 'OFF — App-only transfer'}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={realTransferEnabled}
              aria-label="Toggle Real Transfer"
              onClick={() => setRealTransferEnabled((prev) => !prev)}
              className="relative flex shrink-0 cursor-pointer items-center rounded-full border-0 p-0 transition-colors focus:outline-none"
              style={{
                width: uCalc(12.2),
                height: uCalc(6.6),
                backgroundColor: realTransferEnabled ? '#3fa151' : '#9ca3af',
              }}
            >
              <span
                className="block rounded-full bg-white shadow transition-transform"
                style={{
                  width: uCalc(5.2),
                  height: uCalc(5.2),
                  transform: realTransferEnabled
                    ? `translateX(${uCalc(6.2)})`
                    : `translateX(${uCalc(0.8)})`,
                }}
              />
            </button>
          </div>

          <FieldRow
            label="Name (Greeting)"
            value={name}
            onChange={setName}
            placeholder="Ayimen"
          />
          <FieldRow
            label="Account Name"
            value={accountName}
            onChange={setAccountName}
            placeholder="Yimam"
          />
          <FieldRow
            label={t.phoneNumber}
            value={phoneNumber}
            onChange={setPhoneNumber}
            placeholder="09xxxxxxxx"
            inputMode="tel"
          />
          <FieldRow
            label={t.emailAddress}
            value={email}
            onChange={setEmail}
            placeholder="name@example.com"
          />
          <div className="grid grid-cols-2" style={{ gap: uCalc(3) }}>
            <FieldRow
              label={t.accountBalance}
              value={balance}
              onChange={setBalance}
              placeholder="0.00"
              inputMode="decimal"
            />
            <FieldRow
              label={t.shadowBalance}
              value={shadowBalance}
              onChange={setShadowBalance}
              placeholder="0"
              inputMode="decimal"
            />
          </div>
          <FieldRow
            label="Currency"
            value={currency}
            onChange={(val) => setCurrency(val.toUpperCase())}
            placeholder="ETB"
          />

          {/* Saved Receivers section for Send Money verification */}
          <div
            className="flex flex-col rounded-lg border"
            style={{
              marginTop: uCalc(1),
              padding: uCalc(3),
              gap: uCalc(2.4),
              borderColor: '#d1d5db',
              backgroundColor: '#f9fafb',
            }}
          >
            <span
              className="font-bold"
              style={{ color: '#111827', fontSize: uCalc(3.1) }}
            >
              Saved Receivers (All Transfers)
            </span>

            {savedReceivers.length > 0 && (
              <div className="flex flex-col" style={{ gap: uCalc(1.8) }}>
                {savedReceivers.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-md border bg-white"
                    style={{
                      paddingLeft: uCalc(2.6),
                      paddingRight: uCalc(2),
                      paddingTop: uCalc(1.6),
                      paddingBottom: uCalc(1.6),
                      borderColor: '#e5e7eb',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        className="truncate font-semibold"
                        style={{ color: '#111827', fontSize: uCalc(3) }}
                      >
                        {r.name}
                      </div>
                      <div
                        className="truncate"
                        style={{ color: '#6b7280', fontSize: uCalc(2.6) }}
                      >
                        {r.account}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveReceiver(r.id)}
                      aria-label={`Remove ${r.name}`}
                      className="flex shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent font-bold transition-opacity active:opacity-60 focus:outline-none"
                      style={{
                        width: uCalc(7),
                        height: uCalc(7),
                        color: '#dc2626',
                        fontSize: uCalc(4),
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col" style={{ gap: uCalc(2) }}>
              <input
                type="text"
                inputMode="tel"
                value={newReceiverAccount}
                onChange={(e) => setNewReceiverAccount(e.target.value)}
                placeholder="Account / Phone / Agent / Merchant ID"
                className="w-full rounded-lg border bg-white outline-none focus:border-[#3fa151]"
                style={{
                  height: uCalc(9),
                  paddingLeft: uCalc(2.8),
                  paddingRight: uCalc(2.8),
                  borderColor: '#d1d5db',
                  color: '#111111',
                  fontSize: uCalc(3.1),
                }}
              />
              <div className="flex items-center" style={{ gap: uCalc(2) }}>
                <input
                  type="text"
                  value={newReceiverName}
                  onChange={(e) => setNewReceiverName(e.target.value)}
                  placeholder="Receiver full name"
                  className="min-w-0 flex-1 rounded-lg border bg-white outline-none focus:border-[#3fa151]"
                  style={{
                    height: uCalc(9),
                    paddingLeft: uCalc(2.8),
                    paddingRight: uCalc(2.8),
                    borderColor: '#d1d5db',
                    color: '#111111',
                    fontSize: uCalc(3.1),
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddReceiver}
                  className="shrink-0 cursor-pointer rounded-lg border-0 font-bold transition-opacity active:opacity-80 focus:outline-none"
                  style={{
                    height: uCalc(9),
                    paddingLeft: uCalc(3.6),
                    paddingRight: uCalc(3.6),
                    backgroundColor: '#3fa151',
                    color: '#ffffff',
                    fontSize: uCalc(3),
                  }}
                >
                  + Add
                </button>
              </div>
            </div>
          </div>

          <div
            className="flex items-center justify-end"
            style={{ marginTop: uCalc(1.5), gap: uCalc(2.8) }}
          >
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border bg-white font-semibold transition-opacity active:opacity-70 focus:outline-none"
              style={{
                height: uCalc(10.2),
                paddingLeft: uCalc(4.6),
                paddingRight: uCalc(4.6),
                borderColor: '#d1d5db',
                color: '#374151',
                fontSize: uCalc(3.3),
              }}
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-lg border-0 font-bold transition-opacity active:opacity-80 focus:outline-none"
              style={{
                height: uCalc(10.2),
                paddingLeft: uCalc(6),
                paddingRight: uCalc(6),
                backgroundColor: '#1057a2',
                color: '#ffffff',
                fontSize: uCalc(3.3),
              }}
            >
              {t.save}
            </button>
          </div>
            </>
          )}
        </div>
      </form>
    </div>
  );
}

interface FieldRowProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  inputMode?: 'text' | 'tel' | 'decimal';
}

function FieldRow({
  label,
  value,
  onChange,
  placeholder,
  inputMode = 'text',
}: FieldRowProps) {
  return (
    <label className="flex flex-col" style={{ gap: uCalc(1.1) }}>
      <span
        className="font-semibold"
        style={{ color: '#374151', fontSize: uCalc(2.8) }}
      >
        {label}
      </span>
      <input
        type="text"
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border bg-white outline-none focus:border-[#3fa151]"
        style={{
          height: uCalc(9.8),
          paddingLeft: uCalc(3),
          paddingRight: uCalc(3),
          borderColor: '#d1d5db',
          color: '#111111',
          caretColor: '#3fa151',
          fontSize: uCalc(3.4),
        }}
      />
    </label>
  );
}
