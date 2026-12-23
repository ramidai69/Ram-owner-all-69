'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { PngSlice, sliceTopPct, sliceHeightPct } from '@/components/PngSlice';
import { CBE_UI_TEXT, type CbeLang } from '@/lib/cbe-ui-i18n';
import type { ScreenStep } from '@/lib/cbe-birr-config';

export interface BejeMiniAppsPayScreensProps {
  currentStep: ScreenStep;
  setCurrentStep: React.Dispatch<React.SetStateAction<ScreenStep>>;
  appLang: CbeLang;
  toggleAppLang: () => void;
  cbeBejeTab: 'ordinary' | 'overdraft';
  setCbeBejeTab: React.Dispatch<React.SetStateAction<'ordinary' | 'overdraft'>>;
  payScrollRef: React.RefObject<HTMLDivElement | null>;
  handlePayPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  handlePayPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  handlePayPointerUp: () => void;
  receiptToast: string;
  setReceiptToast: React.Dispatch<React.SetStateAction<string>>;
}

export function BejeMiniAppsPayScreens({
  currentStep,
  setCurrentStep,
  appLang,
  toggleAppLang,
  cbeBejeTab,
  setCbeBejeTab,
  payScrollRef,
  handlePayPointerDown,
  handlePayPointerMove,
  handlePayPointerUp,
  receiptToast,
  setReceiptToast,
}: BejeMiniAppsPayScreensProps) {
  return (
    <AnimatePresence initial={false}>
          {/* STEP 12: CBEBEJE SCREEN (Matching cbe beje .png) */}
          {currentStep === 12 && (
            <motion.div
              key="step-12-cbebeje"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.06, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full bg-[#e0e0e0] flex flex-col overflow-hidden select-none"
            >
              <div
                className="w-full h-full overflow-y-auto overflow-x-hidden bg-[#e0e0e0]"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                <div className="min-h-full w-full flex flex-col justify-between bg-[#e0e0e0]">
                  <PngSlice
                    src="/screens/clean/cbe_beje_notext.png"
                    alt="CBEBeje Screen"
                    naturalWidth={720}
                    naturalHeight={1527}
                    sliceY={0}
                    sliceHeight={1068}
                  >
                    {/* Crisp Header Title: CBEBeje / ሲቢኢበጄ */}
                    <div
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(3.45, 1527, 0, 1068),
                        left: '20.0%',
                        width: '60.0%',
                        height: sliceHeightPct(2.5, 1527, 1068),
                      }}
                      className="pointer-events-none select-none flex items-center justify-center z-10"
                    >
                      <span
                        style={{ fontSize: 'calc(2.8 * var(--cbe-u))', fontWeight: 700 }}
                        className="text-white leading-none whitespace-nowrap font-sans tracking-wide"
                      >
                        {CBE_UI_TEXT.cbebeje.headerTitle[appLang]}
                      </span>
                    </div>

                    {/* Top Bar: Search Icon */}
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptToast(appLang === 'am' ? 'ፈልግ (Search CBEBeje)' : 'Search CBEBeje');
                        setTimeout(() => setReceiptToast(''), 2000);
                      }}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(2.4, 1527, 0, 1068),
                        right: '13.5%',
                        width: '9.0%',
                        height: sliceHeightPct(4.2, 1527, 1068),
                      }}
                      aria-label="Search"
                      className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-20 rounded-full"
                    />

                    {/* Top Bar: Interactive Language Toggle (EN / አማ) */}
                    <button
                      type="button"
                      onClick={toggleAppLang}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(2.95, 1527, 0, 1068),
                        right: '1.8%',
                        width: '7.5%',
                        height: sliceHeightPct(3.6, 1527, 1068),
                      }}
                      aria-label="Change Language"
                      title="Change Language / ቋንቋ ይምረጡ"
                      className="cursor-pointer bg-transparent border-0 outline-none active:opacity-60 transition-opacity z-30 rounded-lg flex items-center justify-center"
                    >
                      <span
                        style={{ fontSize: 'calc(2.3 * var(--cbe-u))', fontWeight: 600 }}
                        className="text-white leading-none whitespace-nowrap font-sans"
                      >
                        {CBE_UI_TEXT.langBadge[appLang]}
                      </span>
                    </button>

                    {/* Crisp Sub-Tab Labels: Ordinary / Overdraft */}
                    <div
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(31.75, 1527, 0, 1068),
                        left: '33.4%',
                        width: '16.0%',
                      }}
                      className="pointer-events-none select-none flex justify-center z-10"
                    >
                      <span
                        style={{
                          fontSize: appLang === 'am' ? 'calc(1.95 * var(--cbe-u))' : 'calc(2.05 * var(--cbe-u))',
                          fontWeight: 700,
                          color: cbeBejeTab === 'ordinary' ? '#822284' : '#a8a8a8',
                        }}
                        className="leading-none whitespace-nowrap font-sans"
                      >
                        {CBE_UI_TEXT.cbebeje.ordinaryTab[appLang]}
                      </span>
                    </div>

                    <div
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(31.75, 1527, 0, 1068),
                        left: '50.5%',
                        width: '16.0%',
                      }}
                      className="pointer-events-none select-none flex justify-center z-10"
                    >
                      <span
                        style={{
                          fontSize: appLang === 'am' ? 'calc(1.95 * var(--cbe-u))' : 'calc(2.05 * var(--cbe-u))',
                          fontWeight: 700,
                          color: cbeBejeTab === 'overdraft' ? '#822284' : '#a8a8a8',
                        }}
                        className="leading-none whitespace-nowrap font-sans"
                      >
                        {CBE_UI_TEXT.cbebeje.overdraftTab[appLang]}
                      </span>
                    </div>

                    {/* Crisp Service Card Titles & Descriptions */}
                    {CBE_UI_TEXT.cbebeje.cards.map((card) => (
                      <div
                        key={card.id}
                        style={{
                          position: 'absolute',
                          top: sliceTopPct(card.topPct, 1527, 0, 1068),
                          left: '23.8%',
                          width: '62.0%',
                        }}
                        className="pointer-events-none select-none flex flex-col gap-[calc(0.65*var(--cbe-u))] z-10"
                      >
                        <span
                          style={{ fontSize: 'calc(2.55 * var(--cbe-u))', fontWeight: 700, color: '#1f1f1f' }}
                          className="leading-tight whitespace-nowrap font-sans"
                        >
                          {card.title[appLang]}
                        </span>
                        <span
                          style={{
                            fontSize: appLang === 'am' ? 'calc(1.95 * var(--cbe-u))' : 'calc(2.02 * var(--cbe-u))',
                            fontWeight: 400,
                            color: '#555555',
                          }}
                          className="leading-[1.3] font-sans"
                        >
                          {card.description[appLang]}
                        </span>
                      </div>
                    ))}

                    {/* Ordinary Tab Hotspot */}
                    <button
                      type="button"
                      onClick={() => {
                        setCbeBejeTab('ordinary');
                        setReceiptToast(appLang === 'am' ? 'መደበኛ የቁጠባ ሂሳብ' : 'Ordinary Savings Account');
                        setTimeout(() => setReceiptToast(''), 2000);
                      }}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(24.2, 1527, 0, 1068),
                        left: '34.0%',
                        width: '15.0%',
                        height: sliceHeightPct(9.5, 1527, 1068),
                      }}
                      aria-label="Ordinary Tab"
                      className="cursor-pointer bg-transparent border-0 outline-none active:scale-95 transition-transform z-20 rounded-full"
                    />

                    {/* Overdraft Tab Hotspot */}
                    <button
                      type="button"
                      onClick={() => {
                        setCbeBejeTab('overdraft');
                        setReceiptToast(
                          appLang === 'am'
                            ? 'የኦቨርድራፍት አገልግሎት - ንቁ ብድር የለም'
                            : 'Overdraft Credit Service - No Active Overdraft'
                        );
                        setTimeout(() => setReceiptToast(''), 2200);
                      }}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(24.2, 1527, 0, 1068),
                        left: '51.5%',
                        width: '15.0%',
                        height: sliceHeightPct(9.5, 1527, 1068),
                      }}
                      aria-label="Overdraft Tab"
                      className="cursor-pointer bg-transparent border-0 outline-none active:scale-95 transition-transform z-20 rounded-full"
                    />

                    {/* Card 1: Micro Saving */}
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptToast(
                          appLang === 'am'
                            ? 'ማይክሮ ቁጠባ: 7% የወለድ ተመን'
                            : 'Micro Saving: 7% Annual Interest'
                        );
                        setTimeout(() => setReceiptToast(''), 2500);
                      }}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(39.0, 1527, 0, 1068),
                        left: '3.0%',
                        width: '94.0%',
                        height: sliceHeightPct(8.8, 1527, 1068),
                      }}
                      aria-label="Micro Saving"
                      className="cursor-pointer bg-transparent border-0 outline-none active:bg-black/5 active:scale-[0.99] transition-all z-20 rounded-2xl"
                    />

                    {/* Card 2: Micro Loan */}
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptToast(
                          appLang === 'am'
                            ? 'ማይክሮ ብድር: ማይክሮ ብድር በቀላሉ ያግኙ'
                            : 'Micro Loan: Assistance to Process Micro Loan Easily'
                        );
                        setTimeout(() => setReceiptToast(''), 2500);
                      }}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(49.4, 1527, 0, 1068),
                        left: '3.0%',
                        width: '94.0%',
                        height: sliceHeightPct(8.8, 1527, 1068),
                      }}
                      aria-label="Micro Loan"
                      className="cursor-pointer bg-transparent border-0 outline-none active:bg-black/5 active:scale-[0.99] transition-all z-20 rounded-2xl"
                    />

                    {/* Card 3: Fixed Saving */}
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptToast(
                          appLang === 'am'
                            ? 'ቋሚ ቁጠባ: 8%+ የወለድ ተመን በሲቢኢ ብር'
                            : 'Fixed Saving: Earn 8%+ Interest with CBEBirr'
                        );
                        setTimeout(() => setReceiptToast(''), 2500);
                      }}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(59.8, 1527, 0, 1068),
                        left: '3.0%',
                        width: '94.0%',
                        height: sliceHeightPct(8.8, 1527, 1068),
                      }}
                      aria-label="Fixed Saving"
                      className="cursor-pointer bg-transparent border-0 outline-none active:bg-black/5 active:scale-[0.99] transition-all z-20 rounded-2xl"
                    />
                  </PngSlice>

                  <div className="flex-1 min-h-0 w-full bg-[#e0e0e0]" />

                  <PngSlice
                    src="/screens/clean/cbe_beje_notext.png"
                    alt="CBEBeje Bottom Navigation"
                    naturalWidth={720}
                    naturalHeight={1527}
                    sliceY={1335}
                    sliceHeight={192}
                  >
                    {/* Crisp Bottom Nav Labels (Inactive Tabs; center CBEBeje has raised logo) */}
                    {[
                      { label: CBE_UI_TEXT.nav.home[appLang], left: '0%' },
                      { label: CBE_UI_TEXT.nav.pay[appLang], left: '20%' },
                      { label: CBE_UI_TEXT.nav.miniApps[appLang], left: '60%' },
                      { label: CBE_UI_TEXT.nav.others[appLang], left: '80%' },
                    ].map((tab) => (
                      <div
                        key={tab.left}
                        style={{
                          position: 'absolute',
                          top: sliceTopPct(96.65, 1527, 1335, 192),
                          left: tab.left,
                          width: '20%',
                        }}
                        className="pointer-events-none select-none flex justify-center z-20"
                      >
                        <span
                          style={{ fontSize: appLang === 'am' ? 'calc(1.90 * var(--cbe-u))' : 'calc(2.05 * var(--cbe-u))', fontWeight: 400 }}
                          className="text-white leading-none whitespace-nowrap font-sans"
                        >
                          {tab.label}
                        </span>
                      </div>
                    ))}

                    {/* Bottom Navigation Bar Hotspots */}
                    {/* Tab 1: Home */}
                    <button
                      type="button"
                      onClick={() => setCurrentStep(4)}
                      style={{
                        position: 'absolute',
                        bottom: '0%',
                        left: '0.0%',
                        width: '20.0%',
                        height: sliceHeightPct(11.0, 1527, 192),
                      }}
                      aria-label="Go to Home"
                      className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                    />

                    {/* Tab 2: Pay */}
                    <button
                      type="button"
                      onClick={() => setCurrentStep(14)}
                      style={{
                        position: 'absolute',
                        bottom: '0%',
                        left: '20.0%',
                        width: '20.0%',
                        height: sliceHeightPct(11.0, 1527, 192),
                      }}
                      aria-label="Go to Pay Page"
                      className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                    />

                    {/* Tab 3: CBEBeje (Center Active) */}
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptToast(appLang === 'am' ? 'ሲቢኢበጄ' : 'CBEBeje Active');
                        setTimeout(() => setReceiptToast(''), 1500);
                      }}
                      style={{
                        position: 'absolute',
                        bottom: '0%',
                        left: '40.0%',
                        width: '20.0%',
                        height: sliceHeightPct(12.5, 1527, 192),
                      }}
                      aria-label="CBEBeje Active Tab"
                      className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                    />

                    {/* Tab 4: Mini Apps */}
                    <button
                      type="button"
                      onClick={() => setCurrentStep(13)}
                      style={{
                        position: 'absolute',
                        bottom: '0%',
                        left: '60.0%',
                        width: '20.0%',
                        height: sliceHeightPct(11.0, 1527, 192),
                      }}
                      aria-label="Go to Mini Apps"
                      className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                    />

                    {/* Tab 5: Others */}
                    <button
                      type="button"
                      onClick={() => setCurrentStep(5)}
                      style={{
                        position: 'absolute',
                        bottom: '0%',
                        left: '80.0%',
                        width: '20.0%',
                        height: sliceHeightPct(11.0, 1527, 192),
                      }}
                      aria-label="Go to Others Page"
                      className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                    />
                  </PngSlice>
                </div>
              </div>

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

          {/* STEP 13: MINI APPS SCREEN (Matching mini apps .png) */}
          {currentStep === 13 && (
            <motion.div
              key="step-13-mini-apps"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.06, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full bg-[#e0e0e0] flex flex-col overflow-hidden select-none"
            >
              {/* 1. FIXED TOP HEADER */}
              <PngSlice
                src="/screens/clean/mini_apps_notext.png"
                alt="Mini Apps Header"
                naturalWidth={720}
                naturalHeight={1527}
                sliceY={0}
                sliceHeight={105}
                className="shrink-0 z-20"
              >
                {/* Crisp Header Title: Mini Apps / ሚኒ አፕስ */}
                <div
                  style={{
                    position: 'absolute',
                    top: sliceTopPct(2.25, 1527, 0, 105),
                    left: '20.0%',
                    width: '60.0%',
                    height: sliceHeightPct(2.4, 1527, 105),
                  }}
                  className="pointer-events-none select-none flex items-center justify-center z-10"
                >
                  <span
                    style={{ fontSize: 'calc(2.8 * var(--cbe-u))', fontWeight: 700 }}
                    className="text-white leading-none whitespace-nowrap font-sans tracking-wide"
                  >
                    {CBE_UI_TEXT.miniApps.headerTitle[appLang]}
                  </span>
                </div>

                {/* Top Bar: Search Icon */}
                <button
                  type="button"
                  onClick={() => {
                    setReceiptToast(appLang === 'am' ? 'ፈልግ (Search Mini Apps)' : 'Search Mini Apps');
                    setTimeout(() => setReceiptToast(''), 2000);
                  }}
                  style={{
                    position: 'absolute',
                    top: sliceTopPct(1.8, 1527, 0, 105),
                    right: '13.5%',
                    width: '9.0%',
                    height: sliceHeightPct(3.6, 1527, 105),
                  }}
                  aria-label="Search"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-20 rounded-full"
                />

                {/* Top Bar: Interactive Language Toggle (EN / አማ) */}
                <button
                  type="button"
                  onClick={toggleAppLang}
                  style={{
                    position: 'absolute',
                    top: sliceTopPct(1.8, 1527, 0, 105),
                    right: '1.8%',
                    width: '7.5%',
                    height: sliceHeightPct(3.4, 1527, 105),
                  }}
                  aria-label="Language Toggle"
                  title="Change Language / ቋንቋ ይምረጡ"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30 rounded-lg flex items-center justify-center"
                >
                  <span
                    style={{ fontSize: 'calc(2.3 * var(--cbe-u))', fontWeight: 600 }}
                    className="text-white leading-none whitespace-nowrap font-sans"
                  >
                    {CBE_UI_TEXT.langBadge[appLang]}
                  </span>
                </button>
              </PngSlice>

              {/* 2. SCROLLABLE MIDDLE GRID */}
              <div
                className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden bg-[#e0e0e0] touch-pan-y"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch' }}
              >
                <PngSlice
                  src="/screens/clean/mini_apps_notext.png"
                  alt="Mini Apps Grid"
                  naturalWidth={720}
                  naturalHeight={1527}
                  sliceY={105}
                  sliceHeight={1180}
                >
                  {/* Crisp Labels for all 20 Mini App Cards */}
                  {CBE_UI_TEXT.miniApps.items.map((item) => (
                    <div
                      key={`label-${item.id}`}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(item.textTopPct, 1527, 105, 1180),
                        left: item.cardLeft,
                        width: '29.2%',
                      }}
                      className="pointer-events-none select-none flex justify-center px-[calc(0.8*var(--cbe-u))] z-10"
                    >
                      <span
                        style={{
                          fontSize: appLang === 'am' ? 'calc(1.85 * var(--cbe-u))' : 'calc(1.98 * var(--cbe-u))',
                          fontWeight: 400,
                          color: '#3f3f3f',
                        }}
                        className="leading-tight text-center whitespace-nowrap overflow-hidden text-ellipsis max-w-full font-sans"
                      >
                        {item.label[appLang]}
                      </span>
                    </div>
                  ))}

                  {/* 20 Interactive Mini App Card Hotspots */}
                  {CBE_UI_TEXT.miniApps.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setReceiptToast(
                          appLang === 'am'
                            ? `${item.label.am} እየተከፈተ ነው...`
                            : `Opening ${item.enName}...`
                        );
                        setTimeout(() => setReceiptToast(''), 2200);
                      }}
                      style={{
                        position: 'absolute',
                        top: sliceTopPct(parseFloat(item.cardTop), 1527, 105, 1180),
                        left: item.cardLeft,
                        width: '29.2%',
                        height: sliceHeightPct(9.4, 1527, 1180),
                      }}
                      aria-label={item.enName}
                      className="cursor-pointer bg-transparent border-0 outline-none active:scale-95 transition-transform rounded-2xl z-20"
                    />
                  ))}
                </PngSlice>
              </div>

              {/* 3. FIXED BOTTOM NAVIGATION BAR */}
              <PngSlice
                src="/screens/clean/mini_apps_notext.png"
                alt="Mini Apps Bottom Navigation"
                naturalWidth={720}
                naturalHeight={1527}
                sliceY={1336}
                sliceHeight={191}
                className="shrink-0 z-20"
              >
                {/* Crisp Bottom Nav Labels (Inactive Tabs; Mini Apps is active raised icon) */}
                {[
                  { label: CBE_UI_TEXT.nav.home[appLang], left: '0%' },
                  { label: CBE_UI_TEXT.nav.pay[appLang], left: '20%' },
                  { label: CBE_UI_TEXT.nav.cbebeje[appLang], left: '40%' },
                  { label: CBE_UI_TEXT.nav.others[appLang], left: '80%' },
                ].map((tab) => (
                  <div
                    key={tab.left}
                    style={{
                      position: 'absolute',
                      top: sliceTopPct(96.65, 1527, 1336, 191),
                      left: tab.left,
                      width: '20%',
                    }}
                    className="pointer-events-none select-none flex justify-center z-20"
                  >
                    <span
                      style={{ fontSize: appLang === 'am' ? 'calc(1.90 * var(--cbe-u))' : 'calc(2.05 * var(--cbe-u))', fontWeight: 400 }}
                      className="text-white leading-none whitespace-nowrap font-sans"
                    >
                      {tab.label}
                    </span>
                  </div>
                ))}

                {/* Bottom Navigation Bar */}
                {/* Tab 1: Home */}
                <button
                  type="button"
                  onClick={() => setCurrentStep(4)}
                  style={{
                    position: 'absolute',
                    bottom: '0%',
                    left: '0.0%',
                    width: '20.0%',
                    height: sliceHeightPct(11.0, 1527, 191),
                  }}
                  aria-label="Go to Home"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                />

                {/* Tab 2: Pay */}
                <button
                  type="button"
                  onClick={() => setCurrentStep(14)}
                  style={{
                    position: 'absolute',
                    bottom: '0%',
                    left: '20.0%',
                    width: '20.0%',
                    height: sliceHeightPct(11.0, 1527, 191),
                  }}
                  aria-label="Go to Pay Page"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                />

                {/* Tab 3: CBEBeje */}
                <button
                  type="button"
                  onClick={() => setCurrentStep(12)}
                  style={{
                    position: 'absolute',
                    bottom: '0%',
                    left: '40.0%',
                    width: '20.0%',
                    height: sliceHeightPct(11.0, 1527, 191),
                  }}
                  aria-label="Go to CBEBeje"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                />

                {/* Tab 4: Mini Apps (Active Raised Button) */}
                <button
                  type="button"
                  onClick={() => {
                    setReceiptToast(appLang === 'am' ? 'ሚኒ አፕስ' : 'Mini Apps Active');
                    setTimeout(() => setReceiptToast(''), 1500);
                  }}
                  style={{
                    position: 'absolute',
                    bottom: '0%',
                    left: '60.0%',
                    width: '20.0%',
                    height: sliceHeightPct(12.5, 1527, 191),
                  }}
                  aria-label="Mini Apps Active Tab"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                />

                {/* Tab 5: Others */}
                <button
                  type="button"
                  onClick={() => setCurrentStep(5)}
                  style={{
                    position: 'absolute',
                    bottom: '0%',
                    left: '80.0%',
                    width: '20.0%',
                    height: sliceHeightPct(11.0, 1527, 191),
                  }}
                  aria-label="Go to Others Page"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                />
              </PngSlice>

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

          {/* STEP 14: PAY SCREEN (Matching pay_screen__1bc1c4bb.png & pay_screen_page__a1135e48.png) */}
          {currentStep === 14 && (
            <motion.div
              key="step-14-pay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.06, ease: 'easeOut' }}
              className="absolute inset-0 w-full h-full bg-[#e0e0e0] flex flex-col overflow-hidden select-none"
            >
              {/* 1. FIXED TOP: PAY BILL HEADER (CLEAN PNG + CRISP BILINGUAL OVERLAYS) */}
              <div
                className="shrink-0 w-full z-20 shadow-md relative overflow-hidden bg-[#8c288e]"
                style={{ aspectRatio: '720 / 232' }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/screens/clean/pay_fixed_top_notext.png"
                  alt="CBEBirr Pay Bill Header"
                  className="w-full h-auto block pointer-events-none"
                  draggable={false}
                />

                {/* Crisp Header Title: Pay Bill / ክፍያ ይፈጽሙ */}
                <div
                  style={{
                    position: 'absolute',
                    top: '21.5%',
                    left: '20.0%',
                    width: '60.0%',
                    height: '16.5%',
                  }}
                  className="pointer-events-none select-none flex items-center justify-center z-10"
                >
                  <span
                    style={{ fontSize: 'calc(2.8 * var(--cbe-u))', fontWeight: 700 }}
                    className="text-white leading-none whitespace-nowrap font-sans tracking-wide"
                  >
                    {CBE_UI_TEXT.pay.headerTitle[appLang]}
                  </span>
                </div>

                {/* Hotspot: Search Icon (disabled / no action) */}
                <button
                  type="button"
                  onClick={() => {}}
                  style={{
                    position: 'absolute',
                    top: '15.0%',
                    right: '13.5%',
                    width: '9.0%',
                    height: '28.0%',
                  }}
                  aria-label="Search"
                  className="bg-transparent border-0 outline-none z-20 rounded-full"
                />

                {/* Interactive Language Toggle (EN / አማ) */}
                <button
                  type="button"
                  onClick={toggleAppLang}
                  style={{
                    position: 'absolute',
                    top: '21.5%',
                    right: '1.8%',
                    width: '7.5%',
                    height: '23.0%',
                  }}
                  aria-label="Language Toggle"
                  title="Change Language / ቋንቋ ይምረጡ"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30 rounded-lg flex items-center justify-center"
                >
                  <span
                    style={{ fontSize: 'calc(2.3 * var(--cbe-u))', fontWeight: 600 }}
                    className="text-white leading-none whitespace-nowrap font-sans"
                  >
                    {CBE_UI_TEXT.langBadge[appLang]}
                  </span>
                </button>
              </div>

              {/* 2. SCROLLABLE MIDDLE: ALL 7 PAY CARDS (CLEAN PNG + CRISP BILINGUAL LABELS) */}
              <div
                ref={payScrollRef}
                onPointerDown={handlePayPointerDown}
                onPointerMove={handlePayPointerMove}
                onPointerUp={handlePayPointerUp}
                onPointerCancel={handlePayPointerUp}
                className="flex-1 w-full overflow-y-auto overflow-x-hidden scroll-smooth touch-pan-y cursor-grab active:cursor-grabbing select-none bg-[#e0e0e0]"
                style={{
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                <div className="w-full flex flex-col items-center bg-[#e0e0e0]">
                  <div className="relative w-full">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/screens/clean/pay_middle_scroll_notext.png"
                      alt="CBEBirr Pay Bill Services and Utilities"
                      className="w-full h-auto block object-contain pointer-events-none"
                      draggable={false}
                    />

                    {/* Crisp Bilingual Titles & Descriptions for all 7 Pay Bill Cards */}
                    {CBE_UI_TEXT.pay.cards.map((card) => (
                      <div
                        key={card.id}
                        style={{
                          position: 'absolute',
                          top: `${card.topPct}%`,
                          left: '21.9%',
                          width: '61.5%',
                          height: `${card.heightPct}%`,
                        }}
                        className="pointer-events-none select-none flex flex-col justify-center gap-[calc(0.65*var(--cbe-u))] z-10 overflow-hidden"
                      >
                        <span
                          style={{ fontSize: 'calc(2.55 * var(--cbe-u))', fontWeight: 700, color: '#1f1f1f' }}
                          className="leading-tight whitespace-nowrap font-sans"
                        >
                          {card.title[appLang]}
                        </span>
                        <span
                          style={{
                            fontSize: appLang === 'am' ? 'calc(1.92 * var(--cbe-u))' : 'calc(2.00 * var(--cbe-u))',
                            fontWeight: 400,
                            color: '#555555',
                          }}
                          className="leading-[1.28] font-sans"
                        >
                          {card.description[appLang]}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Pay Bill options do nothing on click (scroll-only view) */}
                  <div className="w-full h-8 bg-[#e0e0e0]" />
                </div>
              </div>

              {/* 3. FIXED BOTTOM: PAY ACTIVE NAVIGATION BAR (CLEAN PNG + CRISP BILINGUAL LABELS) */}
              <div
                className="shrink-0 w-full z-20 select-none relative bg-[#e0e0e0]"
                style={{ aspectRatio: '720 / 167' }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/screens/clean/pay_fixed_bottom_notext.png"
                  alt="CBEBirr Bottom Navigation - Pay Active"
                  className="w-full h-auto block drop-shadow-2xl pointer-events-none"
                  draggable={false}
                />

                {/* Crisp Bottom Nav Labels (Inactive Tabs; Pay is active raised icon) */}
                {[
                  { label: CBE_UI_TEXT.nav.home[appLang], left: '0%' },
                  { label: CBE_UI_TEXT.nav.cbebeje[appLang], left: '40%' },
                  { label: CBE_UI_TEXT.nav.miniApps[appLang], left: '60%' },
                  { label: CBE_UI_TEXT.nav.others[appLang], left: '80%' },
                ].map((tab) => (
                  <div
                    key={tab.left}
                    style={{ position: 'absolute', top: '70.5%', left: tab.left, width: '20%' }}
                    className="pointer-events-none select-none flex justify-center z-20"
                  >
                    <span
                      style={{ fontSize: appLang === 'am' ? 'calc(1.90 * var(--cbe-u))' : 'calc(2.05 * var(--cbe-u))', fontWeight: 400 }}
                      className="text-white leading-none whitespace-nowrap font-sans"
                    >
                      {tab.label}
                    </span>
                  </div>
                ))}

                {/* Hotspot: Click "Home" tab to navigate back to Home Page (Step 4) */}
                <button
                  type="button"
                  onClick={() => setCurrentStep(4)}
                  style={{
                    position: 'absolute',
                    top: '25.0%',
                    left: '0.0%',
                    width: '20.0%',
                    height: '75.0%',
                  }}
                  aria-label="Return to Home Page"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                />

                {/* Hotspot: Click "Pay" tab (already active) */}
                <button
                  type="button"
                  onClick={() => {}}
                  style={{
                    position: 'absolute',
                    top: '15.0%',
                    left: '20.0%',
                    width: '20.0%',
                    height: '85.0%',
                  }}
                  aria-label="Pay Active Tab"
                  className="bg-transparent border-0 outline-none z-30"
                />

                {/* Hotspot: Click "CBEBeje" center tab to navigate to CBEBeje (Step 12) */}
                <button
                  type="button"
                  onClick={() => setCurrentStep(12)}
                  style={{
                    position: 'absolute',
                    top: '25.0%',
                    left: '40.0%',
                    width: '20.0%',
                    height: '75.0%',
                  }}
                  aria-label="Go to CBEBeje"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                />

                {/* Hotspot: Click "Mini Apps" tab to navigate to Mini Apps (Step 13) */}
                <button
                  type="button"
                  onClick={() => setCurrentStep(13)}
                  style={{
                    position: 'absolute',
                    top: '25.0%',
                    left: '60.0%',
                    width: '20.0%',
                    height: '75.0%',
                  }}
                  aria-label="Go to Mini Apps"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                />

                {/* Hotspot: Click "Others" tab to navigate to Others Page (Step 5) */}
                <button
                  type="button"
                  onClick={() => setCurrentStep(5)}
                  style={{
                    position: 'absolute',
                    top: '25.0%',
                    left: '80.0%',
                    width: '20.0%',
                    height: '75.0%',
                  }}
                  aria-label="Go to Others Page"
                  className="cursor-pointer bg-transparent border-0 outline-none active:opacity-50 transition-opacity z-30"
                />
              </div>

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
    </AnimatePresence>
  );
}
