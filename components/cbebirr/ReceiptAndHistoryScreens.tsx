'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, ChevronRight, Printer, Receipt, Search, Share2, Trash2 } from 'lucide-react';
import OfficialReceiptDocumentSvg from '@/components/OfficialReceiptDocumentSvg';
import PinchZoomContainer from '@/components/PinchZoomContainer';
import { CBE_UI_TEXT, type CbeLang } from '@/lib/cbe-ui-i18n';
import {
  amountToWords as formatAmountInWords,
  formatReceiptDateDisplay,
} from '@/lib/receipt-format';
import {
  ALL_BANKS,
  ALL_WALLETS,
  type BankItem,
  type ScreenStep,
  type TransactionItem,
  type WalletItem,
} from '@/lib/cbe-birr-config';

export interface ReceiptAndHistoryScreensProps {
  currentStep: ScreenStep;
  setCurrentStep: React.Dispatch<React.SetStateAction<ScreenStep>>;
  appLang: CbeLang;
  openChangeLanguageScreen: () => void;
  officialReceiptBackStep: ScreenStep;
  setOfficialReceiptBackStep: React.Dispatch<React.SetStateAction<ScreenStep>>;
  officialReceiptQrDataUrl: string;
  openOfficialReceiptDirectlyInBrowser: (txOverride?: TransactionItem | null) => Promise<void>;
  handleShareReceipt: () => Promise<void>;
  handleDeleteTransaction: () => void;
  calculateTransferFees: (rawAmount: string | number) => {
    amount: number;
    serviceCharge: number;
    serviceChargeFormatted: string;
    disasterFund: number;
    disasterFundFormatted: string;
    taxAmount: number;
    taxAmountFormatted: string;
    totalCharges: number;
    totalChargesFormatted: string;
    totalDeductions: number;
    totalDeductionsFormatted: string;
  };
  userName: string;
  userAccount: string;
  phoneNumber: string;
  activeReceiverName: string;
  displayReceiverName: string;
  receiverAccount: string;
  phoneReceiverName: string;
  phoneReceiverNumber: string;
  phoneSendAmount: string;
  phoneReason: string;
  sendAmount: string;
  sendReason: string;
  transferSource: 'cbe_account' | 'phone_number' | 'other_banks' | 'other_wallets';
  setTransferSource: React.Dispatch<React.SetStateAction<'cbe_account' | 'phone_number' | 'other_banks' | 'other_wallets'>>;
  selectedBank: BankItem | null;
  setSelectedBank: React.Dispatch<React.SetStateAction<BankItem | null>>;
  selectedWallet: WalletItem | null;
  setSelectedWallet: React.Dispatch<React.SetStateAction<WalletItem | null>>;
  selectedTx: TransactionItem | null;
  setSelectedTx: React.Dispatch<React.SetStateAction<TransactionItem | null>>;
  deleteModalTx: TransactionItem | null;
  setDeleteModalTx: React.Dispatch<React.SetStateAction<TransactionItem | null>>;
  transactions: TransactionItem[];
  activeTxTab: 'all' | 'credit' | 'debit' | 'completed';
  setActiveTxTab: React.Dispatch<React.SetStateAction<'all' | 'credit' | 'debit' | 'completed'>>;
  transactionRef: string;
  setTransactionRef: React.Dispatch<React.SetStateAction<string>>;
  transactionDate: string;
  setTransactionDate: React.Dispatch<React.SetStateAction<string>>;
  transactionIsoDate: string;
  setTransactionIsoDate: React.Dispatch<React.SetStateAction<string>>;
  transactionServiceCharge: number;
  setTransactionServiceCharge: React.Dispatch<React.SetStateAction<number>>;
  setTransactionTotalCharges: React.Dispatch<React.SetStateAction<number>>;
  transactionTotalDeductions: number;
  setTransactionTotalDeductions: React.Dispatch<React.SetStateAction<number>>;
  transactionVat: number;
  setTransactionVat: React.Dispatch<React.SetStateAction<number>>;
  setReceiverAccount: React.Dispatch<React.SetStateAction<string>>;
  setCustomVerifiedReceiverName: React.Dispatch<React.SetStateAction<string>>;
  setPhoneReceiverName: React.Dispatch<React.SetStateAction<string>>;
  setPhoneReceiverNumber: React.Dispatch<React.SetStateAction<string>>;
  setPhoneSendAmount: React.Dispatch<React.SetStateAction<string>>;
  setSendAmount: React.Dispatch<React.SetStateAction<string>>;
  receiptToast: string;
  startTxLongPress: (tx: TransactionItem, e: React.PointerEvent) => void;
  handleTxPointerMove: (e: React.PointerEvent) => void;
  endTxLongPress: (tx: TransactionItem) => void;
  cancelTxLongPress: () => void;
}

export function ReceiptAndHistoryScreens({
  currentStep,
  setCurrentStep,
  appLang,
  openChangeLanguageScreen,
  officialReceiptBackStep,
  setOfficialReceiptBackStep,
  officialReceiptQrDataUrl,
  openOfficialReceiptDirectlyInBrowser,
  handleShareReceipt,
  handleDeleteTransaction,
  calculateTransferFees,
  userName,
  userAccount,
  phoneNumber,
  activeReceiverName,
  displayReceiverName,
  receiverAccount,
  phoneReceiverName,
  phoneReceiverNumber,
  phoneSendAmount,
  phoneReason,
  sendAmount,
  sendReason,
  transferSource,
  setTransferSource,
  selectedBank,
  setSelectedBank,
  selectedWallet,
  setSelectedWallet,
  selectedTx,
  setSelectedTx,
  deleteModalTx,
  setDeleteModalTx,
  transactions,
  activeTxTab,
  setActiveTxTab,
  transactionRef,
  setTransactionRef,
  transactionDate,
  setTransactionDate,
  transactionIsoDate,
  setTransactionIsoDate,
  transactionServiceCharge,
  setTransactionServiceCharge,
  setTransactionTotalCharges,
  transactionTotalDeductions,
  setTransactionTotalDeductions,
  transactionVat,
  setTransactionVat,
  setReceiverAccount,
  setCustomVerifiedReceiverName,
  setPhoneReceiverName,
  setPhoneReceiverNumber,
  setPhoneSendAmount,
  setSendAmount,
  receiptToast,
  startTxLongPress,
  handleTxPointerMove,
  endTxLongPress,
  cancelTxLongPress,
}: ReceiptAndHistoryScreensProps) {
  return (
    <AnimatePresence initial={false}>
          {/* STEP 9: OFFICIAL RECEIPT SCREEN (VAT Invoice / Customer Receipt) */}
          {currentStep === 9 && (
            <motion.div
              key="step-9-official-receipt"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.06, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full bg-[#f3edf7] flex flex-col overflow-hidden select-none"
            >
              {/* 1. TOP APP BAR: CBE Signature Purple Header with Back, Title & Quick Action Icons */}
              <div className="shrink-0 w-full bg-[#7a1c7d] text-white px-3.5 py-3 flex items-center justify-between shadow-md z-30">
                <div className="flex items-center space-x-2.5">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(officialReceiptBackStep || 8)}
                    className="p-1.5 -ml-1 rounded-full hover:bg-white/20 active:bg-white/30 transition-colors cursor-pointer text-white flex items-center justify-center"
                    aria-label="Back"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div>
                    <h2 className="text-[length:calc(3.15*var(--cbe-u))] font-bold leading-tight tracking-wide">
                      Official Receipt
                    </h2>
                    <p className="text-[length:calc(2.15*var(--cbe-u))] text-purple-200 leading-tight">
                      CBEBirr VAT Invoice / Customer Receipt
                    </p>
                  </div>
                </div>

                {/* Top quick action buttons */}
                <div className="flex items-center space-x-1">
                  <button
                    type="button"
                    onClick={handleShareReceipt}
                    title="Share Receipt"
                    className="p-1.5 rounded-full hover:bg-white/20 active:bg-white/30 transition-colors text-white cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== 'undefined') window.print();
                    }}
                    title="Print Receipt"
                    className="p-1.5 rounded-full hover:bg-white/20 active:bg-white/30 transition-colors text-white cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 2. DOCUMENT VIEWER AREA (Scrollable & Finger Pinch-to-Zoom Document Presentation) */}
              <PinchZoomContainer
                resetKey={`${currentStep}-${selectedTx?.id || transactionRef}`}
                className="flex-1 w-full overflow-y-auto overflow-x-hidden p-2 sm:p-2.5 flex flex-col items-center justify-start bg-[#ece7ef]"
                contentClassName="w-full bg-white rounded-md shadow-md border border-slate-300 overflow-hidden relative"
              >
                  {(() => {
                      const activeTx = selectedTx || (transactions.length > 0 ? transactions[0] : null);
                      const isPhoneTx = Boolean(
                        (activeTx?.account && (activeTx.account.startsWith('09') || activeTx.account.startsWith('07') || activeTx.creditAccountType?.includes('E-money'))) ||
                        transferSource === 'phone_number'
                      );
                      const activeRef = activeTx?.ref || activeTx?.orderId || transactionRef || '-';
                      const activeOrderId = activeTx?.orderId || activeTx?.ref || transactionRef || '-';
                      const activeDate = activeTx?.date || transactionIsoDate || transactionDate || '-';
                      const activeCustomerName = userName ? userName.toUpperCase() : 'CBEBIRR CUSTOMER';
                      const activeSenderAcc = userAccount || phoneNumber || '';
                      const activeDebitAcc = activeSenderAcc ? `${activeSenderAcc} - ${activeCustomerName}` : activeCustomerName;
                      const activeRecAcc = activeTx?.account || (isPhoneTx ? phoneReceiverNumber : receiverAccount) || '-';
                      const activeReceiverName = activeTx?.receiverName ?? (isPhoneTx ? phoneReceiverName : displayReceiverName) ?? '';
                      const resolvedDestBank =
                        activeTx?.bank ||
                        (transferSource === 'other_banks' ? selectedBank?.name : (transferSource === 'other_wallets' ? selectedWallet?.name : undefined));
                      const activeCreditAccType = activeTx?.creditAccountType
                        ? activeTx.creditAccountType.replace(/\s+Account$/i, (m) =>
                            resolvedDestBank ? '' : m
                          )
                        : (resolvedDestBank
                          ? resolvedDestBank
                          : (isPhoneTx ? 'Customer E-money Account' : 'CBE Bank Account'));

                      const rawAmt = parseFloat(
                        activeTx?.amount
                          ? String(activeTx.amount)
                          : (isPhoneTx ? (phoneSendAmount || '10.00') : (sendAmount || '10.00'))
                      ) || 10.00;

                      const isOther =
                        Boolean(resolvedDestBank) ||
                        Boolean(activeTx?.serviceCharge && parseFloat(String(activeTx.serviceCharge)) > 0) ||
                        transferSource === 'other_banks' ||
                        transferSource === 'other_wallets';

                      let feeData: { serviceCharge: string; vat: string; totalPaid: string; totalPaidNum: number } | null = null;
                      if (isOther) {
                        if (activeTx?.serviceCharge && parseFloat(String(activeTx.serviceCharge)) > 0) {
                          const sc = parseFloat(String(activeTx.serviceCharge));
                          const v = activeTx.vat ? parseFloat(String(activeTx.vat)) : +(sc * 0.15).toFixed(5);
                          const td = activeTx.totalPaidAmount ? parseFloat(String(activeTx.totalPaidAmount)) : +(rawAmt + sc + v).toFixed(2);
                          feeData = {
                            serviceCharge: sc.toString(),
                            vat: v.toString(),
                            totalPaid: td.toFixed(2),
                            totalPaidNum: td,
                          };
                        } else if (transactionServiceCharge > 0) {
                          feeData = {
                            serviceCharge: transactionServiceCharge.toString(),
                            vat: transactionVat.toString(),
                            totalPaid: (transactionTotalDeductions || (rawAmt + transactionServiceCharge + transactionVat)).toFixed(2),
                            totalPaidNum: transactionTotalDeductions || (rawAmt + transactionServiceCharge + transactionVat),
                          };
                        } else {
                          const calc = calculateTransferFees(rawAmt);
                          feeData = {
                            serviceCharge: calc.serviceCharge.toString(),
                            vat: calc.taxAmount.toString(),
                            totalPaid: calc.totalDeductions.toFixed(2),
                            totalPaidNum: calc.totalDeductions,
                          };
                        }
                      }

                      const displayAmt = rawAmt.toFixed(2);
                      const rawSc = feeData ? parseFloat(feeData.serviceCharge) : 0;
                      const formattedServiceCharge = isNaN(rawSc) || rawSc <= 0
                        ? '0.00'
                        : (rawSc >= 0.005 && rawSc < 0.01 ? '0.01' : rawSc.toFixed(2));
                      const rawVat = feeData ? parseFloat(feeData.vat) : 0;
                      const formattedVat = isNaN(rawVat) || rawVat <= 0 ? '0.00' : rawVat.toFixed(2);
                      const rawTotal = feeData ? parseFloat(feeData.totalPaid) : rawAmt;
                      const displayTotalPaid = isNaN(rawTotal) ? displayAmt : rawTotal.toFixed(2);
                      // Strictly convert ONLY the actual transfer amount (excluding transaction fees & VAT)
                      const displayWords = formatAmountInWords(rawAmt);

                      const activeReason = activeTx?.reason
                        || (resolvedDestBank ? 'Customer transfer to other banks via IPS' : null)
                        || (activeTx?.title
                          ? (activeTx.title === 'Bank Transfer' || activeTx.title === 'Wallet Transfer' ? 'Customer transfer to other banks via IPS' : 'Customer transfer to CBE account')
                          : (isPhoneTx ? (phoneReason || 'Wallet Transfer') : (sendReason || 'Customer transfer to CBE account')));

                      return (
                        <OfficialReceiptDocumentSvg
                          id="official-vat-receipt-svg"
                          customerName={activeCustomerName}
                          debitAccount={activeDebitAcc}
                          creditAccount={`${activeRecAcc} - ${activeCreditAccType}`}
                          receiverName={activeReceiverName}
                          orderId={activeOrderId}
                          receiptNumber={activeRef}
                          transactionDate={formatReceiptDateDisplay(activeDate)}
                          amount={displayAmt}
                          serviceCharge={formattedServiceCharge}
                          disasterContribution="0.00"
                          vat={formattedVat}
                          tip="0.00"
                          totalPaidAmount={displayTotalPaid}
                          totalAmountInWords={displayWords}
                          paymentReason={activeReason}
                          referenceVal=""
                          qrDataUrl={officialReceiptQrDataUrl}
                          fontWeight="700"
                          softnessStdDev={0.28}
                        />
                      );
                    })()}
              </PinchZoomContainer>

              {/* Action Toast Feedback */}
              {receiptToast && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: '12%',
                    left: '10%',
                    width: '80%',
                    fontSize: 'calc(2.6 * var(--cbe-u))',
                  }}
                  className="z-50 text-center font-semibold text-white bg-black/85 py-2 px-3 rounded-full shadow-xl backdrop-blur-xs"
                >
                  {receiptToast}
                </div>
              )}
            </motion.div>
          )}

          {/* STEP 10: TRANSACTION DETAIL SCREEN (Matching Screenshot_20261029-185412.png) */}
          {currentStep === 10 && (
            <motion.div
              key="step-10-transaction-detail"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.06, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full bg-[#f8f7f9] flex flex-col overflow-hidden select-none"
            >
              {/* 1. Top App Bar - Authentic CBE Purple */}
              <div className="shrink-0 w-full bg-[#7a1c7d] text-white px-3.5 py-3 flex items-center justify-between shadow-md z-30 select-none">
                <div className="flex items-center space-x-2.5">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(11)}
                    className="w-9 h-9 rounded-xl border border-white/30 flex items-center justify-center bg-transparent active:bg-white/10 text-white cursor-pointer transition-colors"
                    aria-label="Back to Recent Transactions"
                  >
                    <ArrowLeft className="w-5 h-5 text-white" />
                  </button>
                  <h2 className="text-[length:calc(3.2*var(--cbe-u))] font-bold text-white tracking-wide">
                    
                  </h2>
                </div>
                <div className="flex items-center space-x-2.5">
                  <Search className="w-5 h-5 text-white/90 cursor-pointer" />
                  <button
                    type="button"
                    onClick={openChangeLanguageScreen}
                    className="cursor-pointer text-white text-[length:calc(2.5*var(--cbe-u))] font-semibold tracking-wider hover:opacity-80 transition-opacity bg-white/10 px-1.5 py-0.5 rounded"
                    title="Change Language / ቋንቋ ይምረጡ"
                  >
                    {CBE_UI_TEXT.langBadge[appLang]}
                  </button>
                </div>
              </div>

              {/* 2. Scrollable Detail Fields List (All 13 fields from user screenshot) */}
              <div
                className="flex-1 w-full overflow-y-auto overflow-x-hidden bg-white sm:bg-[#f8f7f9] px-4 py-2 space-y-0 divide-y divide-gray-100"
                style={{
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                {/* 1. Transaction ID */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    Transaction ID
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5 font-mono">
                    {selectedTx?.ref || transactionRef || '-'}
                  </p>
                </div>

                {/* 2. Transaction Time */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    Transaction Time
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5 font-mono">
                    {selectedTx?.date || transactionIsoDate || transactionDate || '-'}
                  </p>
                </div>

                {/* 3. Transaction Type */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    Transaction Type
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5">
                    {selectedTx?.title || 'Send Money'}
                  </p>
                </div>

                {/* 4. Transaction Status */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    Transaction Status
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5">
                    {selectedTx?.status || 'Completed'}
                  </p>
                </div>

                {/* 5. Debit Account Type */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    Debit Account Type
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5">
                    {selectedTx?.debitAccountType || 'Customer E-money Account'}
                  </p>
                </div>

                {/* 6. Debit Party Mnemonic */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    Debit Party Mnemonic
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5">
                    {selectedTx?.type === 'credit'
                      ? `${selectedTx.account || 'CBEBirr'}${selectedTx.receiverName ? ` - ${selectedTx.receiverName.toUpperCase()}` : ''}`
                      : ((userAccount || phoneNumber)
                        ? `${userAccount || phoneNumber} - ${(userName || 'CBEBIRR CUSTOMER').toUpperCase()}`
                        : (userName || 'CBEBIRR CUSTOMER').toUpperCase())}
                  </p>
                </div>

                {/* 7. Credit Account Type */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    Credit Account Type
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5">
                    {selectedTx?.creditAccountType || 'CBE Bank Account'}
                  </p>
                </div>

                {/* 8. Credit Party Mnemonic */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    Credit Party Mnemonic
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5 font-mono">
                    {(() => {
                      const acc = selectedTx?.type === 'credit'
                        ? (userAccount || phoneNumber || '-')
                        : (selectedTx?.account || receiverAccount || '-');
                      if (acc.length >= 8) {
                        return `${acc.slice(0, 4)}****${acc.slice(-4)}`;
                      }
                      return acc;
                    })()}
                  </p>
                </div>

                {/* 9. Amount */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    Amount
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5 font-mono">
                    {typeof selectedTx?.amount === 'number'
                      ? selectedTx.amount.toFixed(2)
                      : parseFloat(selectedTx?.amount || sendAmount || '0').toFixed(2)}
                  </p>
                </div>

                {/* 10. Currency */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    Currency
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5">
                    ETB
                  </p>
                </div>

                {/* 11. transfer successIndicator */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    transfer successIndicator
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5">
                    Success
                  </p>
                </div>

                {/* 12. Receiver Name */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    Receiver Name
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5">
                    {selectedTx?.type === 'credit'
                      ? (userName || 'CBEBIRR CUSTOMER').toUpperCase()
                      : (selectedTx?.receiverName || displayReceiverName || '-')}
                  </p>
                </div>

                {/* 13. Order Id */}
                <div className="py-2.5">
                  <p className="text-[length:calc(2.75*var(--cbe-u))] font-bold text-[#111827]">
                    Order Id
                  </p>
                  <p className="text-[length:calc(2.65*var(--cbe-u))] font-semibold text-[#7a1c7d] mt-0.5 font-mono">
                    {selectedTx?.orderId || selectedTx?.ref || transactionRef || '-'}
                  </p>
                </div>

                {/* Bottom spacer for floating button */}
                <div className="w-full h-28" />
              </div>

              {/* Floating "Get Receipt" Button at Bottom-Right (Opens Official Receipt per user request) */}
              <button
                type="button"
                onClick={() => {
                  const targetTx = selectedTx || (transactions.length > 0 ? transactions[0] : null);
                  if (targetTx) {
                    setSelectedTx(targetTx);
                    const amt = typeof targetTx.amount === 'number' ? targetTx.amount.toFixed(2) : String(targetTx.amount);
                    setSendAmount(amt);
                    setTransactionRef(targetTx.ref || targetTx.orderId || '');
                    setTransactionDate(targetTx.date);
                    setTransactionIsoDate(targetTx.date);
                    setReceiverAccount(targetTx.account || '');
                    setCustomVerifiedReceiverName(targetTx.receiverName || '');

                    if (targetTx.title?.includes('Wallet') || (targetTx.bank && ALL_WALLETS.some((w) => w.name === targetTx.bank))) {
                      setTransferSource('other_wallets');
                      const matchedW = ALL_WALLETS.find((w) => w.name === targetTx.bank);
                      if (matchedW) setSelectedWallet(matchedW);
                    } else if (targetTx.bank || targetTx.title === 'Bank Transfer') {
                      setTransferSource('other_banks');
                      const matchedB = ALL_BANKS.find((b) => b.name === targetTx.bank);
                      if (matchedB) setSelectedBank(matchedB);
                    } else if (targetTx.account && (targetTx.account.startsWith('09') || targetTx.account.startsWith('07') || targetTx.creditAccountType?.includes('E-money'))) {
                      setTransferSource('phone_number');
                      setPhoneReceiverNumber(targetTx.account);
                      setPhoneReceiverName(targetTx.receiverName || '');
                      setPhoneSendAmount(amt);
                    } else {
                      setTransferSource('cbe_account');
                    }

                    if (targetTx.serviceCharge && parseFloat(String(targetTx.serviceCharge)) > 0) {
                      setTransactionServiceCharge(parseFloat(String(targetTx.serviceCharge)) || 0);
                      setTransactionVat(parseFloat(String(targetTx.vat)) || 0);
                      setTransactionTotalCharges(parseFloat(String(targetTx.totalCharges)) || 0);
                      setTransactionTotalDeductions(parseFloat(String(targetTx.totalPaidAmount)) || 0);
                    } else if (targetTx.bank || targetTx.title?.includes('Wallet')) {
                      const calc = calculateTransferFees(parseFloat(amt) || 10);
                      setTransactionServiceCharge(calc.serviceCharge);
                      setTransactionVat(calc.taxAmount);
                      setTransactionTotalCharges(calc.totalCharges);
                      setTransactionTotalDeductions(calc.totalDeductions);
                    } else {
                      setTransactionServiceCharge(0);
                      setTransactionVat(0);
                      setTransactionTotalCharges(0);
                      setTransactionTotalDeductions(0);
                    }
                  }

                  setOfficialReceiptBackStep(10);
                  void openOfficialReceiptDirectlyInBrowser(targetTx);
                }}
                className="absolute bottom-[calc(4.5*var(--cbe-u))] right-[calc(4.5*var(--cbe-u))] w-[calc(22*var(--cbe-u))] h-[calc(22*var(--cbe-u))] bg-[#7a1c7d] hover:bg-[#68146a] active:scale-95 text-white rounded-[calc(4*var(--cbe-u))] shadow-2xl flex flex-col items-center justify-center space-y-[calc(1*var(--cbe-u))] cursor-pointer z-40 transition-all border border-purple-300/30"
                aria-label="Get Receipt"
              >
                <Receipt style={{ width: 'calc(7 * var(--cbe-u))', height: 'calc(7 * var(--cbe-u))' }} className="text-white" strokeWidth={2.2} />
                <span className="text-[length:calc(2.45*var(--cbe-u))] font-bold text-white tracking-wide">
                  Get Receipt
                </span>
              </button>
            </motion.div>
          )}

          {/* STEP 11: RECENT TRANSACTIONS SCREEN (Transaction history Page .png) */}
          {currentStep === 11 && (
            <motion.div
              key="step-11-recent-transactions"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.06, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full bg-[#f3edf7] flex flex-col overflow-hidden select-none"
            >
              {/* 1. TOP APP BAR & TABS: Authentic crop from Transaction history Page .png */}
              <div className="relative w-full shrink-0 shadow-sm z-30 select-none">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/screens/recent_tx_header_tabs.png"
                  alt="Recent Transactions Header and Tabs"
                  className="w-full h-auto block pointer-events-none select-none"
                  draggable={false}
                />

                {/* Hotspot: Top Left Purple Back Arrow Button -> Back to Transaction Detail Menu (Step 18) */}
                <button
                  type="button"
                  onClick={() => setCurrentStep(18)}
                  style={{
                    position: 'absolute',
                    top: '8.0%',
                    left: '3.5%',
                    width: '18.0%',
                    height: '42.0%',
                  }}
                  aria-label="Back to Transaction Detail"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-40 rounded-xl"
                />

                {/* Hotspot: Top Header Language Switcher (EN / አማ -> Opens Change Language Screen) */}
                <button
                  type="button"
                  onClick={openChangeLanguageScreen}
                  style={{
                    position: 'absolute',
                    top: '12.0%',
                    left: '87.5%',
                    width: '10.5%',
                    height: '38.0%',
                  }}
                  aria-label="Change Language"
                  title="Change Language / ቋንቋ ይምረጡ"
                  className={`cursor-pointer border-0 outline-none active:opacity-60 transition-opacity z-40 rounded-lg flex items-center justify-center ${
                    appLang === 'am' ? 'bg-[#8d288e]' : 'bg-transparent'
                  }`}
                >
                  {appLang === 'am' && (
                    <span
                      style={{ fontSize: 'calc(2.3 * var(--cbe-u))', fontWeight: 600 }}
                      className="text-white leading-none font-sans"
                    >
                      {CBE_UI_TEXT.langBadge[appLang]}
                    </span>
                  )}
                </button>
                

                {/* Filter Tabs Hotspots & Active Indicators */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: '0%',
                    left: '0%',
                    width: '100%',
                    height: '45.0%',
                  }}
                  className="grid grid-cols-4 z-40"
                >
                  <button
                    type="button"
                    onClick={() => setActiveTxTab('all')}
                    className="relative cursor-pointer bg-transparent border-0 outline-none flex items-center justify-center"
                    aria-label="All"
                  >
                    {activeTxTab === 'all' && (
                      <span className="absolute bottom-1 w-2.5 h-1 bg-white rounded-full shadow-xs" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTxTab('credit')}
                    className="relative cursor-pointer bg-transparent border-0 outline-none flex items-center justify-center"
                    aria-label="Credit"
                  >
                    {activeTxTab === 'credit' && (
                      <span className="absolute bottom-1 w-2.5 h-1 bg-white rounded-full shadow-xs" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTxTab('debit')}
                    className="relative cursor-pointer bg-transparent border-0 outline-none flex items-center justify-center"
                    aria-label="Debit"
                  >
                    {activeTxTab === 'debit' && (
                      <span className="absolute bottom-1 w-2.5 h-1 bg-white rounded-full shadow-xs" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTxTab('completed')}
                    className="relative cursor-pointer bg-transparent border-0 outline-none flex items-center justify-center"
                    aria-label="Completed"
                  >
                    {activeTxTab === 'completed' && (
                      <span className="absolute bottom-1 w-2.5 h-1 bg-white rounded-full shadow-xs" />
                    )}
                  </button>
                </div>
              </div>

              {/* 2. SCROLLABLE TRANSACTIONS LIST: Smooth native touch-pan-y scroll */}
              <div
                className="flex-1 w-full overflow-y-auto overflow-x-hidden p-3.5 space-y-2.5 bg-[#f3edf7] touch-pan-y"
                style={{
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                {transactions
                  .filter((tx) => {
                    if (activeTxTab === 'all') return true;
                    if (activeTxTab === 'credit') return tx.type === 'credit';
                    if (activeTxTab === 'debit') return tx.type === 'debit';
                    if (activeTxTab === 'completed') return true;
                    return true;
                  })
                  .map((tx, idx) => (
                    <motion.div
                      key={`${tx.id}-${idx}`}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      onPointerDown={(e) => startTxLongPress(tx, e)}
                      onPointerMove={handleTxPointerMove}
                      onPointerUp={() => endTxLongPress(tx)}
                      onPointerCancel={cancelTxLongPress}
                      onPointerLeave={cancelTxLongPress}
                      className="w-full bg-white rounded-2xl p-3 sm:p-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-gray-100 flex items-center justify-between transition-all select-none cursor-pointer active:scale-[0.99] touch-pan-y"
                    >
                      {/* Left side: Circular arrow icon (Green downward arrow for credit/receive, red upward arrow for debit/send) and info */}
                      <div className="flex items-center space-x-2.5 min-w-0 pr-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={
                              tx.type === 'credit' || tx.title.toLowerCase().includes('receive')
                                ? '/screens/tx_arrow_down_green_icon.png'
                                : '/screens/tx_arrow_up_icon.png'
                            }
                            alt={tx.type === 'credit' || tx.title.toLowerCase().includes('receive') ? 'Receive Money' : 'Transfer'}
                            className="w-[calc(8.5*var(--cbe-u))] h-[calc(8.5*var(--cbe-u))] object-contain shrink-0 pointer-events-none select-none"
                            draggable={false}
                          />
                          <div className="min-w-0">
                            {/* Compact text size matching Screenshot_20261029-185406.png */}
                            <p className="font-bold text-[#1f2937] text-[length:calc(2.65*var(--cbe-u))] leading-tight truncate">
                              {tx.title}
                            </p>
                            <p className="text-[#9ca3af] text-[length:calc(2.25*var(--cbe-u))] font-mono mt-0.5">
                              {tx.date}
                            </p>
                          </div>
                        </div>

                        {/* Right side: Amount and purple Chevron */}
                        <div className="flex items-center space-x-2 shrink-0">
                          <span className="font-bold text-[#7a1c7d] text-[length:calc(3.1*var(--cbe-u))]">
                            {tx.amount}
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#7a1c7d] shrink-0" strokeWidth={2.4} />
                        </div>
                      </motion.div>
                    ))}

                  {transactions.length === 0 && (
                    <div className="w-full py-12 text-center text-gray-500 text-[length:calc(2.6*var(--cbe-u))] font-medium">
                      ምንም የዝውውር ታሪክ የለም (No transactions found)
                    </div>
                  )}

                {/* Bottom spacer for clean comfortable scrolling, delete hint removed per request */}
                <div className="w-full h-8" />
              </div>

              {/* DELETE TRANSACTION CONFIRMATION MODAL (Opened via Long-press on any transaction) */}
              <AnimatePresence>
                {deleteModalTx && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4 select-none"
                  >
                    <motion.div
                      initial={{ scale: 0.94, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.94, opacity: 0 }}
                      className="w-full max-w-xs bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col p-4 space-y-3.5"
                    >
                      <div className="flex items-center space-x-2.5 text-red-600">
                        <div className="p-2 bg-red-100 rounded-full">
                          <Trash2 className="w-5 h-5 text-red-600" />
                        </div>
                        <div>
                          <h3 className="font-bold text-sm text-gray-800">
                            የዝውውር ታሪክ ሰርዝ
                          </h3>
                          <p className="text-[11px] text-gray-500">
                            Delete Transaction Record
                          </p>
                        </div>
                      </div>

                      <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 text-xs space-y-1">
                        <p className="font-bold text-gray-800">
                          {deleteModalTx.title}
                        </p>
                        <p className="text-gray-600">
                          መጠን (Amount):{' '}
                          <span className="font-bold text-[#7a1c7d]">
                            {deleteModalTx.amount} ETB
                          </span>
                        </p>
                        <p className="text-gray-400 font-mono text-[10.5px]">
                          {deleteModalTx.date}
                        </p>
                      </div>

                      <p className="text-xs text-gray-600 leading-relaxed">
                        ይህን የዝውውር ታሪክ መሰረዝ ይፈልጋሉ?
                      </p>

                      <div className="flex items-center space-x-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setDeleteModalTx(null)}
                          className="flex-1 py-2 px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                        >
                          ተመለስ (Cancel)
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteTransaction}
                          className="flex-1 py-2 px-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs shadow-sm transition-colors cursor-pointer"
                        >
                          ሰርዝ (Delete)
                        </button>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
    </AnimatePresence>
  );
}
