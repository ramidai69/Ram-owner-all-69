'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Landmark } from 'lucide-react';
import type {
  BankItem,
  SavedBankReceiver,
  WalletItem,
  SavedWalletReceiver,
} from '@/lib/cbe-birr-config';

interface SelectBanksSheetProps {
  isOpen: boolean;
  onClose: () => void;
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  filteredBanks: BankItem[];
  selectedBank: BankItem | null;
  bankAccountNumber: string;
  savedBankReceivers: SavedBankReceiver[];
  onSelectBank: (bank: BankItem) => void;
  onClearTransferError: () => void;
  onReceiverMatched: (name: string) => void;
  onReceiverCleared: () => void;
}

export function SelectBanksSheet({
  isOpen,
  onClose,
  searchTerm,
  onSearchTermChange,
  filteredBanks,
  selectedBank,
  bankAccountNumber,
  savedBankReceivers,
  onSelectBank,
  onClearTransferError,
  onReceiverMatched,
  onReceiverCleared,
}: SelectBanksSheetProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex flex-col justify-end select-none"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full h-[74%] bg-[#f2f2f2] rounded-t-[28px] overflow-hidden flex flex-col shadow-2xl relative"
          >
            {/* 1. FIXED HEADER: sheet_header.png (Handle, Select Banks title & Search Bar) */}
            <div
              className="relative shrink-0 w-full select-none"
              style={{ aspectRatio: '720 / 198' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/banks/sheet_header.png"
                alt="Select Banks Header"
                className="w-full h-full object-fill pointer-events-none select-none block"
                draggable={false}
              />

              {/* Top drag handle / close area */}
              <button
                type="button"
                onClick={onClose}
                className="absolute top-0 left-0 right-0 h-[38%] bg-transparent cursor-pointer border-0 outline-none"
                aria-label="Close"
              />

              {/* Interactive Search Input mapped directly over the 'Search Banks' input box */}
              <div
                style={{
                  position: 'absolute',
                  top: '43.0%',
                  left: '23.5%',
                  width: '67.0%',
                  height: '49.0%',
                }}
                className="flex items-center"
              >
                {searchTerm && (
                  <div className="absolute inset-0 bg-white rounded-r-full -z-10" />
                )}
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => onSearchTermChange(e.target.value)}
                  placeholder=""
                  className="w-full h-full bg-transparent border-none outline-none text-[#1a1a1a] text-[length:calc(2.7*var(--cbe-u))] font-normal px-1"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => onSearchTermChange('')}
                    className="text-gray-400 hover:text-gray-700 text-sm font-bold pr-2.5 cursor-pointer"
                    aria-label="Clear Search"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            {/* 2. SCROLLABLE BANKS LIST: Smoothly scrolls underneath the fixed header as specified in user instructions */}
            <div className="flex-1 w-full overflow-y-auto overflow-x-hidden px-3.5 pt-2 pb-8 space-y-2.5 scroll-smooth">
              {filteredBanks.map((bank) => (
                <div
                  key={bank.id}
                  onClick={() => {
                    const prevBankId = selectedBank?.id;
                    onSelectBank(bank);
                    onClose();
                    onSearchTermChange('');
                    onClearTransferError();
                    if (prevBankId !== bank.id) {
                      const cleanAcc = bankAccountNumber.trim();
                      const matched =
                        cleanAcc.length >= 5
                          ? savedBankReceivers.find(
                              (r) => r.accountNumber === cleanAcc && r.bankId === bank.id
                            )
                          : undefined;
                      if (matched) {
                        onReceiverMatched(matched.accountName);
                      } else {
                        onReceiverCleared();
                      }
                    }
                  }}
                  className="w-full cursor-pointer active:scale-[0.985] transition-transform select-none rounded-[16px] overflow-hidden shadow-xs hover:shadow-md"
                >
                  {bank.image ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={bank.image}
                        alt={bank.name}
                        className="w-full h-auto block select-none pointer-events-none"
                        draggable={false}
                      />
                    </>
                  ) : (
                    <div className="w-full h-[calc(11.8*var(--cbe-u))] bg-white border border-slate-100 rounded-[16px] px-[calc(3.2*var(--cbe-u))] flex items-center gap-[calc(3*var(--cbe-u))] select-none pointer-events-none">
                      <div className="w-[calc(7.6*var(--cbe-u))] h-[calc(7.6*var(--cbe-u))] rounded-full bg-purple-50 border border-purple-200 flex items-center justify-center text-[#7a1c7d] shrink-0">
                        <Landmark className="w-[calc(4*var(--cbe-u))] h-[calc(4*var(--cbe-u))]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[length:calc(3.0*var(--cbe-u))] font-semibold text-[#1c1b1f] truncate">
                          {bank.name}
                        </div>
                        <div className="text-[length:calc(2.1*var(--cbe-u))] text-gray-500">
                          Click to select the bank
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {filteredBanks.length === 0 && (
                <div className="w-full py-12 text-center text-gray-500 text-[length:calc(2.8*var(--cbe-u))] font-medium">
                  No banks found matching &quot;{searchTerm}&quot;
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface SelectWalletsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  filteredWallets: WalletItem[];
  walletAccountNumber: string;
  savedWalletReceivers: SavedWalletReceiver[];
  onSelectWallet: (wallet: WalletItem) => void;
  onClearTransferError: () => void;
  onResetUssdFlags: () => void;
  onReceiverMatched: (name: string) => void;
  onReceiverCleared: () => void;
}

export function SelectWalletsSheet({
  isOpen,
  onClose,
  searchTerm,
  onSearchTermChange,
  filteredWallets,
  walletAccountNumber,
  savedWalletReceivers,
  onSelectWallet,
  onClearTransferError,
  onResetUssdFlags,
  onReceiverMatched,
  onReceiverCleared,
}: SelectWalletsSheetProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex flex-col justify-end select-none"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full h-[74%] bg-[#f2f2f2] rounded-t-[28px] overflow-hidden flex flex-col shadow-2xl relative"
          >
            {/* 1. FIXED HEADER: sheet_header.png (Handle, Select Banks title & Search Bar) */}
            <div
              className="relative shrink-0 w-full select-none"
              style={{ aspectRatio: '604 / 142' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/wallets/sheet_header.png"
                alt="Select Banks Header"
                className="w-full h-full object-fill pointer-events-none select-none block"
                draggable={false}
              />

              {/* Top drag handle / close area */}
              <button
                type="button"
                onClick={onClose}
                className="absolute top-0 left-0 right-0 h-[38%] bg-transparent cursor-pointer border-0 outline-none"
                aria-label="Close"
              />

              {/* Interactive Search Input mapped directly over the 'Search Banks' input box */}
              <div
                style={{
                  position: 'absolute',
                  top: '39.0%',
                  left: '23.5%',
                  width: '67.0%',
                  height: '48.0%',
                }}
                className="flex items-center"
              >
                {searchTerm && (
                  <div className="absolute inset-0 bg-white rounded-r-full -z-10" />
                )}
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => onSearchTermChange(e.target.value)}
                  placeholder=""
                  className="w-full h-full bg-transparent border-none outline-none text-[#1a1a1a] text-[length:calc(2.7*var(--cbe-u))] font-normal px-1"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => onSearchTermChange('')}
                    className="text-gray-400 hover:text-gray-700 text-sm font-bold pr-2.5 cursor-pointer"
                    aria-label="Clear Search"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            {/* 2. SCROLLABLE WALLETS LIST: Smoothly scrolls underneath the fixed header starting right where the cards begin */}
            <div className="flex-1 w-full overflow-y-auto overflow-x-hidden px-3.5 pt-2 pb-8 space-y-2.5 scroll-smooth">
              {filteredWallets.map((wallet) => (
                <div
                  key={wallet.id}
                  onClick={() => {
                    onSelectWallet(wallet);
                    onClose();
                    onSearchTermChange('');
                    onClearTransferError();
                    onResetUssdFlags();
                    const cleanAcc = walletAccountNumber.trim();
                    if (cleanAcc.length >= 5) {
                      const normKey = (v: string) => {
                        const d = v.replace(/\D/g, '');
                        return d.length >= 9 && /^(?:0|251)?[79]/.test(d) ? d.slice(-9) : d;
                      };
                      const targetKey = normKey(cleanAcc);
                      const matched = savedWalletReceivers.find(
                        (r) =>
                          (r.accountNumber === cleanAcc ||
                            (targetKey.length >= 9 && normKey(r.accountNumber) === targetKey)) &&
                          r.walletId === wallet.id
                      );
                      if (matched) {
                        onReceiverMatched(matched.accountName);
                      } else {
                        onReceiverCleared();
                      }
                    } else {
                      onReceiverCleared();
                    }
                  }}
                  className="w-full cursor-pointer active:scale-[0.985] transition-transform select-none rounded-[16px] overflow-hidden shadow-xs hover:shadow-md"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={wallet.image}
                    alt={wallet.name}
                    className="w-full h-auto block select-none pointer-events-none"
                    draggable={false}
                  />
                </div>
              ))}

              {filteredWallets.length === 0 && (
                <div className="w-full py-12 text-center text-gray-500 text-[length:calc(2.8*var(--cbe-u))] font-medium">
                  No wallet or micro finance found matching &quot;{searchTerm}&quot;
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
