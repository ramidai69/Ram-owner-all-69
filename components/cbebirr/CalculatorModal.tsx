'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import CBEAuthenticSpinner from '@/components/CBEAuthenticSpinner';

interface CalculatorModalProps {
  isOpen: boolean;
  isHiddenUssdLoading: boolean;
  calculatorDisplay: string;
  calculatorExpression: string;
  calculatorLiveResult: string | null;
  onClose: () => void;
  onClear: () => void;
  onBackspace: () => void;
  onOperator: (op: string) => void;
  onDigit: (digit: string) => void;
  onToggleSign: () => void;
  onDecimal: () => void;
  onEquals: () => void;
  onInsert: () => void;
}

export function CalculatorModal({
  isOpen,
  isHiddenUssdLoading,
  calculatorDisplay,
  calculatorExpression,
  calculatorLiveResult,
  onClose,
  onClear,
  onBackspace,
  onOperator,
  onDigit,
  onToggleSign,
  onDecimal,
  onEquals,
  onInsert,
}: CalculatorModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="calculator-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={onClose}
          className="absolute inset-0 z-50 bg-black/60 backdrop-blur-[0.5px] flex items-center justify-center p-4 select-none"
        >
          <motion.div
            key="calculator-modal"
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 350 }}
            onClick={(e) => e.stopPropagation()}
            className="relative overflow-hidden w-full max-w-[calc(82*var(--cbe-u))] bg-[#EDE7F2] rounded-[28px] p-4 sm:p-4.5 shadow-2xl border border-purple-200/50 flex flex-col"
          >
            {isHiddenUssdLoading && (
              <div className="absolute inset-0 z-30 bg-[#EDE7F2]/85 backdrop-blur-[1px] flex items-center justify-center rounded-[28px]">
                <CBEAuthenticSpinner size={36} color="#8B278E" />
              </div>
            )}
            {/* 1. HEADER ROW */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {/* Purple square icon with white math signs matching images */}
                <div className="w-7 h-7 rounded-lg bg-[#8B278E] flex items-center justify-center text-white shadow-xs">
                  <div className="grid grid-cols-2 gap-0.5 text-[length:calc(2.0*var(--cbe-u))] font-bold leading-none text-center">
                    <span>-</span>
                    <span>+</span>
                    <span>÷</span>
                    <span>=</span>
                  </div>
                </div>
                <span className="text-[#1c1b1f] text-[length:calc(3.6*var(--cbe-u))] font-semibold tracking-tight">
                  Calculator
                </span>
              </div>

              {/* Close 'X' button */}
              <button
                type="button"
                onClick={onClose}
                className="text-[#49454f] hover:text-black p-1 active:scale-95 transition-transform cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5 stroke-[2.2]" />
              </button>
            </div>

            {/* Divider Line */}
            <div className="h-[1px] bg-[#CAB6CF]/70 mt-3 mb-3.5 mx-0.5" />

            {/* 2. WHITE DISPLAY AREA (Live preview: expression on top, = result in bold green below) */}
            <div className="w-full bg-white rounded-[18px] p-3.5 mb-3.5 border border-black/5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-center min-h-[76px] text-right">
              {calculatorLiveResult !== null ? (
                <>
                  <span className="text-[#49454f] text-[length:calc(3.1*var(--cbe-u))] font-normal leading-tight tracking-normal">
                    {calculatorExpression}
                  </span>
                  <span className="text-[#15803d] text-[length:calc(5.4*var(--cbe-u))] font-bold leading-tight tracking-tight mt-0.5">
                    = {calculatorLiveResult}
                  </span>
                </>
              ) : (
                <span className="text-[#1c1b1f] text-[length:calc(5.4*var(--cbe-u))] font-normal leading-tight tracking-tight">
                  {calculatorDisplay || '0'}
                </span>
              )}
            </div>

            {/* 3. KEYPAD GRID (4 columns, 5 rows) */}
            <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
              {/* Row 1 */}
              <button
                type="button"
                onClick={onClear}
                className="col-span-2 h-11 sm:h-12 bg-[#E23636] active:bg-[#c62828] text-white font-bold text-[length:calc(3.8*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                C
              </button>
              <button
                type="button"
                onClick={onBackspace}
                className="col-span-1 h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                aria-label="Backspace"
              >
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M22 3H7c-.69 0-1.23.35-1.59.88L0 12l5.41 8.11c.36.53.9.89 1.59.89h15c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-3 12.59L17.59 17 14 13.41 10.41 17 9 15.59 12.59 12 9 8.41 10.41 7 14 10.59 17.59 7 19 8.41 15.41 12 19 15.59z" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => onOperator('÷')}
                className="col-span-1 h-11 sm:h-12 bg-[#8B278E] active:bg-[#701e73] text-white font-bold text-[length:calc(4.4*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                ÷
              </button>

              {/* Row 2 */}
              <button
                type="button"
                onClick={() => onDigit('7')}
                className="h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white font-bold text-[length:calc(3.8*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                7
              </button>
              <button
                type="button"
                onClick={() => onDigit('8')}
                className="h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white font-bold text-[length:calc(3.8*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                8
              </button>
              <button
                type="button"
                onClick={() => onDigit('9')}
                className="h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white font-bold text-[length:calc(3.8*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                9
              </button>
              <button
                type="button"
                onClick={() => onOperator('×')}
                className="h-11 sm:h-12 bg-[#8B278E] active:bg-[#701e73] text-white font-bold text-[length:calc(4.4*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                ×
              </button>

              {/* Row 3 */}
              <button
                type="button"
                onClick={() => onDigit('4')}
                className="h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white font-bold text-[length:calc(3.8*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                4
              </button>
              <button
                type="button"
                onClick={() => onDigit('5')}
                className="h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white font-bold text-[length:calc(3.8*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                5
              </button>
              <button
                type="button"
                onClick={() => onDigit('6')}
                className="h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white font-bold text-[length:calc(3.8*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                6
              </button>
              <button
                type="button"
                onClick={() => onOperator('-')}
                className="h-11 sm:h-12 bg-[#8B278E] active:bg-[#701e73] text-white font-bold text-[length:calc(4.4*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                -
              </button>

              {/* Row 4 */}
              <button
                type="button"
                onClick={() => onDigit('1')}
                className="h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white font-bold text-[length:calc(3.8*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                1
              </button>
              <button
                type="button"
                onClick={() => onDigit('2')}
                className="h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white font-bold text-[length:calc(3.8*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                2
              </button>
              <button
                type="button"
                onClick={() => onDigit('3')}
                className="h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white font-bold text-[length:calc(3.8*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                3
              </button>
              <button
                type="button"
                onClick={() => onOperator('+')}
                className="h-11 sm:h-12 bg-[#8B278E] active:bg-[#701e73] text-white font-bold text-[length:calc(4.4*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                +
              </button>

              {/* Row 5 */}
              <button
                type="button"
                onClick={onToggleSign}
                className="h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white font-bold text-[length:calc(3.8*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                ±
              </button>
              <button
                type="button"
                onClick={() => onDigit('0')}
                className="h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white font-bold text-[length:calc(3.8*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                onClick={onDecimal}
                className="h-11 sm:h-12 bg-[#757575] active:bg-[#616161] text-white font-bold text-[length:calc(4.4*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                .
              </button>
              <button
                type="button"
                onClick={onEquals}
                className="h-11 sm:h-12 bg-[#8B278E] active:bg-[#701e73] text-white font-bold text-[length:calc(4.4*var(--cbe-u))] rounded-[16px] shadow-xs flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                =
              </button>
            </div>

            {/* 4. BOTTOM ACTION BUTTONS */}
            <div className="grid grid-cols-2 gap-3 mt-3.5">
              <button
                type="button"
                onClick={onClose}
                className="py-3 bg-[#757575] hover:bg-[#616161] active:scale-[0.98] text-white font-medium text-[length:calc(3.2*var(--cbe-u))] rounded-[16px] shadow-xs transition-all cursor-pointer text-center"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onInsert}
                className="py-3 bg-[#8B278E] hover:bg-[#701e73] active:scale-[0.98] text-white font-medium text-[length:calc(3.2*var(--cbe-u))] rounded-[16px] shadow-xs transition-all cursor-pointer text-center"
              >
                Insert
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
