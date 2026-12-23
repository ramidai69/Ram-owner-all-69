'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { PngSlice, sliceTopPct, sliceHeightPct } from '@/components/PngSlice';
import { CBE_UI_TEXT, type CbeLang } from '@/lib/cbe-ui-i18n';
import type { ScreenStep, TransactionItem } from '@/lib/cbe-birr-config';

export interface TransactionDetailMenuScreenProps {
  currentStep: ScreenStep;
  setCurrentStep: React.Dispatch<React.SetStateAction<ScreenStep>>;
  appLang: CbeLang;
  openChangeLanguageScreen: () => void;
  transactions: TransactionItem[];
  receiptToast: string;
  setReceiptToast: React.Dispatch<React.SetStateAction<string>>;
}

export function TransactionDetailMenuScreen({
  currentStep,
  setCurrentStep,
  appLang,
  openChangeLanguageScreen,
  transactions,
  receiptToast,
  setReceiptToast,
}: TransactionDetailMenuScreenProps) {
  return (
    <AnimatePresence initial={false}>
          {/* STEP 18: TRANSACTION DETAIL MENU SCREEN (Exact uploaded PNG: transaction__1724e170.png) */}
          {currentStep === 18 && (
            <motion.div
              key="step-18-transaction-menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.06, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full bg-[#f1eaf2] flex flex-col overflow-hidden select-none"
            >
              <div
                className="w-full h-full overflow-y-auto overflow-x-hidden bg-[#f1eaf2]"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                <div className="min-h-full w-full flex flex-col bg-[#f1eaf2]">
                  <PngSlice
                    src="/assets/aistudio/transaction__1724e170.png"
                    alt="Transaction Detail"
                    naturalWidth={720}
                    naturalHeight={1527}
                    sliceY={0}
                    sliceHeight={430}
                  >
                    {/* Hotspot: Top-Left Back Button -> Back to Home */}
                    <button
                      type="button"
                      onClick={() => setCurrentStep(4)}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(1.0, 1527, 0, 430),
                        left: '2.5%',
                        width: '18.0%',
                        height: sliceHeightPct(5.4, 1527, 430),
                      }}
                      aria-label="Back to Home"
                      className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-20 rounded-xl"
                    />

                    {/* Hotspot: Top-Right Search Icon */}
                    <button
                      type="button"
                      onClick={() => {}}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(1.4, 1527, 0, 430),
                        left: '82.0%',
                        width: '8.5%',
                        height: sliceHeightPct(4.6, 1527, 430),
                      }}
                      aria-label="Search"
                      className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-20 rounded-full"
                    />

                    {/* Hotspot: Top-Right Language Switcher (EN / አማ -> Opens Change Language Screen) */}
                    <button
                      type="button"
                      onClick={openChangeLanguageScreen}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(1.4, 1527, 0, 430),
                        left: '90.8%',
                        width: '8.5%',
                        height: sliceHeightPct(4.6, 1527, 430),
                      }}
                      aria-label="Change Language"
                      title="Change Language / ቋንቋ ይምረጡ"
                      className={`cursor-pointer border-0 outline-none active:opacity-50 transition-opacity z-30 rounded-lg flex items-center justify-center ${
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

                    {/* Hotspot: Card 1 - Recent Transactions -> Navigates to Step 11 (Recent Transactions List) */}
                    <button
                      type="button"
                      onClick={() => setCurrentStep(11)}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(8.38, 1527, 0, 430),
                        left: '4.5%',
                        width: '91.0%',
                        height: sliceHeightPct(8.51, 1527, 430),
                      }}
                      aria-label="Recent Transactions"
                      className="cursor-pointer bg-transparent border-0 outline-none active:bg-black/5 active:scale-[0.99] transition-all z-20 rounded-2xl"
                    />

                    {/* Hotspot: Card 2 - Mini Statement */}
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptToast(
                          appLang === 'am'
                            ? 'ሚኒ ስቴትመንት: በቅርብ ቀን'
                            : 'Mini Statement: Provide transactions by date'
                        );
                        setTimeout(() => setReceiptToast(''), 2200);
                      }}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(18.79, 1527, 0, 430),
                        left: '4.5%',
                        width: '91.0%',
                        height: sliceHeightPct(8.64, 1527, 430),
                      }}
                      aria-label="Mini Statement"
                      className="cursor-pointer bg-transparent border-0 outline-none active:bg-black/5 active:scale-[0.99] transition-all z-20 rounded-2xl"
                    />
                  </PngSlice>

                  <div className="flex-1 min-h-0 w-full bg-[#f1eaf2]" />
                </div>
              </div>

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
    </AnimatePresence>
  );
}
