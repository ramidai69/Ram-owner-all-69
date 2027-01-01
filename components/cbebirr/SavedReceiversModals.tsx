'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Edit2, Plus, Trash2, User } from 'lucide-react';
import {
  ALL_BANKS,
  ALL_WALLETS,
  type BankItem,
  type SavedBankReceiver,
  type SavedReceiver,
  type SavedWalletReceiver,
  type WalletItem,
} from '@/lib/cbe-birr-config';

interface SavedBankReceiversModalProps {
  isOpen: boolean;
  isAdding: boolean;
  newBankReceiverBankId: string;
  newBankReceiverAcc: string;
  newBankReceiverName: string;
  savedBankReceivers: SavedBankReceiver[];
  onClose: () => void;
  onSetIsAdding: (v: boolean) => void;
  onSetBankId: (v: string) => void;
  onSetAcc: (v: string) => void;
  onSetName: (v: string) => void;
  onAddReceiver: (item: SavedBankReceiver) => void;
  onDeleteReceiver: (id: string) => void;
  onSelectReceiver: (receiver: SavedBankReceiver, bankObj?: BankItem) => void;
}

export function SavedBankReceiversModal({
  isOpen,
  isAdding,
  newBankReceiverBankId,
  newBankReceiverAcc,
  newBankReceiverName,
  savedBankReceivers,
  onClose,
  onSetIsAdding,
  onSetBankId,
  onSetAcc,
  onSetName,
  onAddReceiver,
  onDeleteReceiver,
  onSelectReceiver,
}: SavedBankReceiversModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 select-none"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            className="w-full max-w-xs bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88%]"
          >
            {/* Modal Header */}
            <div className="bg-[#7a1c7d] px-4 py-3 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2">
                <User className="w-4 h-4 text-[#f2bf9d]" />
                <h3 className="font-bold text-sm tracking-wide">
                  የተቀመጡ የባንክ ተቀባዮች (Saved Bank Accounts)
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-white/80 hover:text-white text-lg font-bold p-1 cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Content */}
            <div className="p-3.5 overflow-y-auto flex-1 space-y-3">
              {isAdding ? (
                /* Add Bank Receiver Form */
                <div className="space-y-3">
                  <div className="text-xs font-bold text-[#7a1c7d] border-b pb-1">
                    አዲስ የባንክ ሂሳብ መዝግብ (Add Bank Account)
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      ባንክ ይምረጡ (Select Bank)
                    </label>
                    <select
                      value={newBankReceiverBankId}
                      onChange={(e) => onSetBankId(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#7a1c7d] text-slate-800 bg-white"
                    >
                      {ALL_BANKS.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      የሂሳብ ቁጥር (Bank Account Number)
                    </label>
                    <input
                      type="text"
                      value={newBankReceiverAcc}
                      onChange={(e) => onSetAcc(e.target.value.replace(/[^0-9a-zA-Z]/g, ''))}
                      placeholder="e.g. 01320847291000"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#7a1c7d] text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      የተቀባይ ስም (Receiver Name)
                    </label>
                    <input
                      type="text"
                      value={newBankReceiverName}
                      onChange={(e) => onSetName(e.target.value)}
                      placeholder="e.g. ABEBE BIKILA"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#7a1c7d] text-slate-800"
                    />
                  </div>

                  <div className="flex items-center space-x-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (!newBankReceiverAcc.trim() || !newBankReceiverName.trim()) return;
                        const targetBank =
                          ALL_BANKS.find((b) => b.id === newBankReceiverBankId) || ALL_BANKS[0];
                        const item: SavedBankReceiver = {
                          id: `bank-rec-${Date.now()}`,
                          bankId: targetBank.id,
                          bankName: targetBank.name,
                          accountNumber: newBankReceiverAcc.trim(),
                          accountName: newBankReceiverName.trim(),
                        };
                        onAddReceiver(item);
                      }}
                      className="flex-1 bg-[#7a1c7d] hover:bg-[#68176b] text-white py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-sm"
                    >
                      አስቀምጥ (Save)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetIsAdding(false);
                        onSetAcc('');
                        onSetName('');
                      }}
                      className="px-3 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      ተመለስ (Cancel)
                    </button>
                  </div>
                </div>
              ) : (
                /* List of Saved Bank Accounts */
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                    <span className="text-[11px] font-bold text-slate-600">
                      የተቀመጡ አካውንቶች ({savedBankReceivers.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => onSetIsAdding(true)}
                      className="inline-flex items-center space-x-1 text-[11px] font-bold text-[#7a1c7d] hover:underline cursor-pointer bg-purple-50 hover:bg-purple-100 px-2.5 py-1 rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>አዲስ መዝግብ</span>
                    </button>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                    {savedBankReceivers.length === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-400">
                        ምንም የተቀመጠ የባንክ ሂሳብ የለም (No saved bank accounts)
                      </div>
                    ) : (
                      savedBankReceivers.map((r) => {
                        const bObj = ALL_BANKS.find((b) => b.id === r.bankId);
                        return (
                          <div
                            key={r.id}
                            className="group flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-purple-50/40 hover:border-purple-300 transition-all cursor-pointer"
                            onClick={() => onSelectReceiver(r, bObj)}
                          >
                            <div className="flex items-center space-x-2.5 min-w-0 flex-1 pr-2">
                              <div className="w-8 h-8 rounded-full bg-[#7a1c7d]/10 text-[#7a1c7d] flex items-center justify-center font-bold text-xs shrink-0">
                                {r.accountName.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-xs font-bold text-slate-800 truncate">
                                    {r.accountName}
                                  </span>
                                  {r.dupTag && (
                                    <span className="shrink-0 rounded bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800">
                                      {r.dupTag}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-medium text-[#7a1c7d] truncate">
                                  {r.bankName}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate font-mono">
                                  {r.accountNumber}
                                </div>
                                {(r.shortId || r.regLabel) && (
                                  <div className="text-[9px] text-slate-400 truncate font-mono">
                                    {r.shortId ? `ID ${r.shortId}` : ''}
                                    {r.shortId && r.regLabel ? ' • ' : ''}
                                    {r.regLabel || ''}
                                  </div>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteReceiver(r.id);
                              }}
                              className="text-slate-400 hover:text-red-600 p-1 rounded-lg transition-colors cursor-pointer"
                              aria-label="Delete saved account"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface SavedWalletReceiversModalProps {
  isOpen: boolean;
  isAdding: boolean;
  newWalletReceiverWalletId: string;
  newWalletReceiverAcc: string;
  newWalletReceiverName: string;
  savedWalletReceivers: SavedWalletReceiver[];
  onClose: () => void;
  onSetIsAdding: (v: boolean) => void;
  onSetWalletId: (v: string) => void;
  onSetAcc: (v: string) => void;
  onSetName: (v: string) => void;
  onAddReceiver: (item: SavedWalletReceiver) => void;
  onDeleteReceiver: (id: string) => void;
  onSelectReceiver: (receiver: SavedWalletReceiver, walletObj?: WalletItem) => void;
}

export function SavedWalletReceiversModal({
  isOpen,
  isAdding,
  newWalletReceiverWalletId,
  newWalletReceiverAcc,
  newWalletReceiverName,
  savedWalletReceivers,
  onClose,
  onSetIsAdding,
  onSetWalletId,
  onSetAcc,
  onSetName,
  onAddReceiver,
  onDeleteReceiver,
  onSelectReceiver,
}: SavedWalletReceiversModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 select-none"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            className="w-full max-w-xs bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88%]"
          >
            {/* Modal Header */}
            <div className="bg-[#7a1c7d] px-4 py-3 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2">
                <User className="w-4 h-4 text-[#f2bf9d]" />
                <h3 className="font-bold text-sm tracking-wide">
                  የተቀመጡ ዋሌት ተቀባዮች (Saved Wallet Accounts)
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-white/80 hover:text-white text-lg font-bold p-1 cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Content */}
            <div className="p-3.5 overflow-y-auto flex-1 space-y-3">
              {isAdding ? (
                /* Add Wallet Receiver Form */
                <div className="space-y-3">
                  <div className="text-xs font-bold text-[#7a1c7d] border-b pb-1">
                    አዲስ የዋሌት ሂሳብ መዝግብ (Add Wallet Account)
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      ዋሌት ይምረጡ (Select Wallet / Microfinance)
                    </label>
                    <select
                      value={newWalletReceiverWalletId}
                      onChange={(e) => onSetWalletId(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#7a1c7d] text-slate-800 bg-white"
                    >
                      {ALL_WALLETS.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      የሂሳብ ቁጥር (Wallet Account Number)
                    </label>
                    <input
                      type="text"
                      value={newWalletReceiverAcc}
                      onChange={(e) => onSetAcc(e.target.value.replace(/[^0-9a-zA-Z]/g, ''))}
                      placeholder="e.g. 0911223344"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#7a1c7d] text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      የተቀባይ ስም (Receiver Name)
                    </label>
                    <input
                      type="text"
                      value={newWalletReceiverName}
                      onChange={(e) => onSetName(e.target.value)}
                      placeholder="e.g. ABEBE BIKILA"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#7a1c7d] text-slate-800"
                    />
                  </div>

                  <div className="flex items-center space-x-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (!newWalletReceiverAcc.trim() || !newWalletReceiverName.trim()) return;
                        const targetWallet =
                          ALL_WALLETS.find((w) => w.id === newWalletReceiverWalletId) ||
                          ALL_WALLETS[0];
                        const item: SavedWalletReceiver = {
                          id: `wallet-rec-${Date.now()}`,
                          walletId: targetWallet.id,
                          walletName: targetWallet.name,
                          accountNumber: newWalletReceiverAcc.trim(),
                          accountName: newWalletReceiverName.trim(),
                        };
                        onAddReceiver(item);
                      }}
                      className="flex-1 bg-[#7a1c7d] hover:bg-[#68176b] text-white py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-sm"
                    >
                      አስቀምጥ (Save)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetIsAdding(false);
                        onSetAcc('');
                        onSetName('');
                      }}
                      className="px-3 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      ተመለስ (Cancel)
                    </button>
                  </div>
                </div>
              ) : (
                /* List of Saved Wallet Accounts */
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                    <span className="text-[11px] font-bold text-slate-600">
                      የተቀመጡ ዋሌቶች ({savedWalletReceivers.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => onSetIsAdding(true)}
                      className="inline-flex items-center space-x-1 text-[11px] font-bold text-[#7a1c7d] hover:underline cursor-pointer bg-purple-50 hover:bg-purple-100 px-2.5 py-1 rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>አዲስ መዝግብ</span>
                    </button>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                    {savedWalletReceivers.length === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-400">
                        ምንም የተቀመጠ የዋሌት ሂሳብ የለም (No saved wallet accounts)
                      </div>
                    ) : (
                      savedWalletReceivers.map((r) => {
                        const wObj = ALL_WALLETS.find((w) => w.id === r.walletId);
                        return (
                          <div
                            key={r.id}
                            className="group flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-purple-50/40 hover:border-purple-300 transition-all cursor-pointer"
                            onClick={() => onSelectReceiver(r, wObj)}
                          >
                            <div className="flex items-center space-x-2.5 min-w-0 flex-1 pr-2">
                              <div className="w-8 h-8 rounded-full bg-[#7a1c7d]/10 text-[#7a1c7d] flex items-center justify-center font-bold text-xs shrink-0">
                                {r.accountName.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-xs font-bold text-slate-800 truncate">
                                    {r.accountName}
                                  </span>
                                  {r.dupTag && (
                                    <span className="shrink-0 rounded bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800">
                                      {r.dupTag}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-medium text-[#7a1c7d] truncate">
                                  {r.walletName}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate font-mono">
                                  {r.accountNumber}
                                </div>
                                {(r.shortId || r.regLabel) && (
                                  <div className="text-[9px] text-slate-400 truncate font-mono">
                                    {r.shortId ? `ID ${r.shortId}` : ''}
                                    {r.shortId && r.regLabel ? ' • ' : ''}
                                    {r.regLabel || ''}
                                  </div>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteReceiver(r.id);
                              }}
                              className="text-slate-400 hover:text-red-600 p-1 rounded-lg transition-colors cursor-pointer"
                              aria-label="Delete saved account"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface SavedReceiversModalProps {
  isOpen: boolean;
  isPhoneMode: boolean;
  isAddingNewReceiver: boolean;
  editingReceiverId: string | null;
  modalAccNum: string;
  modalAccName: string;
  modalFormError: string;
  savedPhoneReceivers: SavedReceiver[];
  savedAccountReceivers: SavedReceiver[];
  onClose: () => void;
  onCancelForm: () => void;
  onSetModalAccNum: (v: string) => void;
  onSetModalAccName: (v: string) => void;
  onSaveReceiver: () => void;
  onStartAddReceiver: () => void;
  onSelectReceiver: (r: SavedReceiver) => void;
  onStartEditReceiver: (r: SavedReceiver) => void;
  onDeleteReceiver: (id: string) => void;
}

export function SavedReceiversModal({
  isOpen,
  isPhoneMode,
  isAddingNewReceiver,
  editingReceiverId,
  modalAccNum,
  modalAccName,
  modalFormError,
  savedPhoneReceivers,
  savedAccountReceivers,
  onClose,
  onCancelForm,
  onSetModalAccNum,
  onSetModalAccName,
  onSaveReceiver,
  onStartAddReceiver,
  onSelectReceiver,
  onStartEditReceiver,
  onDeleteReceiver,
}: SavedReceiversModalProps) {
  const receivers = isPhoneMode ? savedPhoneReceivers : savedAccountReceivers;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 select-none"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            className="w-full max-w-xs bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88%]"
          >
            {/* Modal Header */}
            <div className="bg-[#7a1c7d] px-4 py-3 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2">
                <User className="w-4 h-4 text-[#f2bf9d]" />
                <h3 className="font-bold text-sm tracking-wide">
                  {isPhoneMode
                    ? 'የስልክ ቁጥር ተቀባዮች (Saved Contacts)'
                    : 'የተቀመጡ ተቀባዮች (Saved Receivers)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-white/80 hover:text-white text-lg font-bold p-1 cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-3.5 overflow-y-auto flex-1 space-y-3">
              {isAddingNewReceiver || editingReceiverId ? (
                /* Add or Edit Form */
                <div className="space-y-3">
                  <div className="text-xs font-bold text-[#7a1c7d] border-b pb-1">
                    {editingReceiverId
                      ? 'ተቀባይ አስተካክል (Edit Receiver)'
                      : 'አዲስ ተቀባይ መዝግብ (Add Receiver)'}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {isPhoneMode
                        ? 'የስልክ ቁጥር (Phone Number)'
                        : 'የሂሳብ ቁጥር (Account Number)'}
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={modalAccNum}
                      onChange={(e) => onSetModalAccNum(e.target.value.replace(/[^0-9+]/g, ''))}
                      placeholder={isPhoneMode ? '09... ወይም 07...' : '1000...'}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#7a1c7d] text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      የተቀባይ ስም (Receiver Name)
                    </label>
                    <input
                      type="text"
                      value={modalAccName}
                      onChange={(e) => onSetModalAccName(e.target.value)}
                      placeholder="Ram"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#7a1c7d] text-slate-800"
                    />
                  </div>

                  {modalFormError && (
                    <div className="text-[11px] font-medium text-red-600 bg-red-50 p-2 rounded-lg">
                      {modalFormError}
                    </div>
                  )}

                  <div className="flex items-center space-x-2 pt-1">
                    <button
                      type="button"
                      onClick={onSaveReceiver}
                      className="flex-1 bg-[#7a1c7d] hover:bg-[#68176b] text-white py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-sm"
                    >
                      አስቀምጥ (Save)
                    </button>
                    <button
                      type="button"
                      onClick={onCancelForm}
                      className="px-3 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      ተመለስ (Cancel)
                    </button>
                  </div>
                </div>
              ) : (
                /* List of Saved Receivers (Strictly separated per page: Step 15 = Phone Contacts, Step 6 = CBE Accounts) */
                <>
                  <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                    <span className="text-[11px] font-bold text-slate-600">
                      {isPhoneMode
                        ? `የተቀመጡ ስልኮች (${savedPhoneReceivers.length})`
                        : `የተቀመጡ የCBE ሂሳቦች (${savedAccountReceivers.length})`}
                    </span>
                    <button
                      type="button"
                      onClick={onStartAddReceiver}
                      className="inline-flex items-center space-x-1 text-[11px] font-bold text-[#7a1c7d] hover:underline cursor-pointer bg-purple-50 hover:bg-purple-100 px-2.5 py-1 rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isPhoneMode ? 'አዲስ ስልክ መዝግብ' : 'አዲስ ሂሳብ መዝግብ'}</span>
                    </button>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                    {receivers.length === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-400">
                        {isPhoneMode
                          ? 'ምንም የተቀመጠ ስልክ ቁጥር የለም (No saved contacts)'
                          : 'ምንም የተቀመጠ የሂሳብ ቁጥር የለም (No saved accounts)'}
                      </div>
                    ) : (
                      receivers.map((r) => (
                        <div
                          key={r.id}
                          className="group flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-purple-50/40 hover:border-purple-300 transition-all cursor-pointer"
                          onClick={() => onSelectReceiver(r)}
                        >
                          <div className="flex items-center space-x-2.5 min-w-0 flex-1 pr-2">
                            <div className="w-8 h-8 rounded-full bg-[#7a1c7d]/10 text-[#7a1c7d] flex items-center justify-center font-bold text-xs shrink-0">
                              {r.accountName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-xs font-bold text-slate-800 truncate">
                                  {r.accountName}
                                </span>
                                {r.dupTag && (
                                  <span className="shrink-0 rounded bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800">
                                    {r.dupTag}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 truncate">
                                {r.accountNumber}
                              </div>
                              {(r.shortId || r.regLabel) && (
                                <div className="text-[9px] text-slate-400 truncate font-mono">
                                  {r.shortId ? `ID ${r.shortId}` : ''}
                                  {r.shortId && r.regLabel ? ' • ' : ''}
                                  {r.regLabel || ''}
                                </div>
                              )}
                            </div>
                          </div>
                          <div
                            className="flex items-center space-x-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => onStartEditReceiver(r)}
                              className="p-1.5 text-slate-400 hover:text-[#7a1c7d] hover:bg-purple-100 rounded-lg transition-colors cursor-pointer"
                              aria-label="Edit receiver"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteReceiver(r.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              aria-label="Delete receiver"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
