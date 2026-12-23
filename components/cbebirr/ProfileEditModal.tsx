'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Copy, User } from 'lucide-react';

interface ProfileEditModalProps {
  isOpen: boolean;
  tempUserName: string;
  tempUserAccount: string;
  tempPhoneNumber: string;
  supportNumber: string;
  deviceId: string;
  supportNumberCopied: boolean;
  onClose: () => void;
  onTempUserNameChange: (v: string) => void;
  onTempUserAccountChange: (v: string) => void;
  onTempPhoneNumberChange: (v: string) => void;
  onCopySupportId: () => void;
  onSave: () => void;
}

export function ProfileEditModal({
  isOpen,
  tempUserName,
  tempUserAccount,
  tempPhoneNumber,
  supportNumber,
  deviceId,
  supportNumberCopied,
  onClose,
  onTempUserNameChange,
  onTempUserAccountChange,
  onTempPhoneNumberChange,
  onCopySupportId,
  onSave,
}: ProfileEditModalProps) {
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
            className="w-full max-w-xs bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Modal Header */}
            <div className="bg-[#7a1c7d] px-4 py-3 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2">
                <User className="w-4 h-4 text-[#f2bf9d]" />
                <h3 className="font-bold text-sm tracking-wide">
                  የግል መረጃ ማስተካከያ (Edit Details)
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

            {/* Modal Body */}
            <div className="p-4 space-y-3">
              {/* 1. Full Name */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  ሙሉ ስም (Full Name)
                </label>
                <input
                  type="text"
                  value={tempUserName}
                  onChange={(e) => onTempUserNameChange(e.target.value)}
                  placeholder="ሙሉ ስም ያስገቡ (Full Name)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#7a1c7d] text-slate-800"
                />
              </div>

              {/* 2. Account Number */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  የሂሳብ ቁጥር (Account Number)
                </label>
                <input
                  type="text"
                  value={tempUserAccount}
                  onChange={(e) =>
                    onTempUserAccountChange(e.target.value.replace(/\D/g, '').slice(0, 16))
                  }
                  placeholder="የሂሳብ ቁጥር ያስገቡ (1000...)"
                  maxLength={16}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#7a1c7d] text-slate-800 font-mono"
                />
              </div>

              {/* 3. Phone Number */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  የስልክ ቁጥር (Phone Number)
                </label>
                <div className="flex items-center border border-slate-300 rounded-xl px-2.5 py-1.5 focus-within:border-[#7a1c7d] bg-white">
                  <span className="text-xs font-bold text-slate-500 mr-2">+251</span>
                  <input
                    type="tel"
                    value={tempPhoneNumber}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/\D/g, '');
                      onTempPhoneNumberChange(clean.slice(0, 9));
                    }}
                    placeholder="9..."
                    maxLength={9}
                    className="w-full text-xs font-semibold focus:outline-none text-slate-800 font-mono"
                  />
                </div>
              </div>

              {/* Support Number & Device ID Summary */}
              <div className="rounded-xl border border-purple-200 bg-purple-50/70 px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#7a1c7d]">
                    Support ID (69xxxx)
                  </p>
                  <p className="text-sm font-extrabold font-mono text-slate-900 tracking-wide">
                    {supportNumber || 'Syncing...'}
                  </p>
                  <p className="text-[10px] font-mono text-slate-500 truncate">
                    ID: {deviceId}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCopySupportId}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#7a1c7d] hover:bg-[#68176b] text-white text-[11px] font-bold cursor-pointer"
                >
                  {supportNumberCopied ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{supportNumberCopied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* Real-time synchronization note */}
              <p className="text-[10.5px] text-slate-500 leading-snug">
                * ያስቀመጡት መረጃ በሁሉም ገጾች ላይ (በመግቢያ ገፅ፣ ሆም ስክሪን፣ እና በደረሰኝ ላይ) በቅጽበት ይዘምናል (Real-time sync)።
              </p>

              {/* Action Buttons */}
              <div className="flex items-center space-x-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  ሰርዝ (Cancel)
                </button>
                <button
                  type="button"
                  onClick={onSave}
                  className="flex-1 py-2 text-xs font-bold text-white bg-[#7a1c7d] hover:bg-[#68176b] rounded-xl shadow transition-colors cursor-pointer"
                >
                  አስቀምጥ (Save)
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
