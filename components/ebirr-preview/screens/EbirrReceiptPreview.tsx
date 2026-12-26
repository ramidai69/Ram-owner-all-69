'use client';

import React, { useState } from 'react';

export interface EbirrReceiptData {
  amountText: string;
  senderName: string;
  senderNumber: string;
  receiverName: string;
  receiverLabel: 'Receiver Account No :' | 'Receiver number :';
  receiverValue: string;
  dateText: string;
  transferId: string;
  description: string;
}

export const EBIRR_RECEIPT_SAMPLES: Record<'bank' | 'p2p', EbirrReceiptData> = {
  bank: {
    amountText: 'ETB 5',
    senderName: 'Ayimen Nigatu Yimam',
    senderNumber: '251959754788',
    receiverName: 'Ayiiman Nigatuu Yimaam',
    receiverLabel: 'Receiver Account No :',
    receiverValue: '0716999369',
    dateText: '26/12/26 02:10:42 PM',
    transferId: '803028597298',
    description: 'ok',
  },
  p2p: {
    amountText: 'ETB 1',
    senderName: 'Ayimen Nigatu Yimam',
    senderNumber: '251959754788',
    receiverName: 'Abdu Sirag Seid',
    receiverLabel: 'Receiver number :',
    receiverValue: '0965848508',
    dateText: '25/12/26 15:40:44',
    transferId: '803023063093',
    description: '',
  },
};

export function EbirrReceiptView({
  data,
  onBack,
  onDone,
  onSave,
  onShare,
}: {
  data: EbirrReceiptData;
  onBack?: () => void;
  onDone?: () => void;
  onSave?: () => void;
  onShare?: () => void;
}) {
  return (
    <div
      className="flex flex-col w-full min-h-full bg-white text-black select-none"
      style={{ fontFamily: 'Roboto, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' }}
    >
      {/* Top Green Header Bar */}
      <header className="w-full h-[54px] bg-[#3fa151] flex items-center px-3.5 shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-9 h-9 -ml-1.5 flex items-center justify-center text-white active:opacity-70"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5" />
            <path d="M12 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="ml-3 text-[18px] font-medium text-white tracking-[-0.01em]">
          Transaction details
        </h1>
      </header>

      {/* Receipt Body */}
      <main className="flex-1 flex flex-col bg-white pb-6">
        {/* Centered Success Badge + Amount */}
        <div className="flex flex-col items-center pt-[26px] px-4">
          <div className="w-[100px] h-[100px] rounded-full bg-[#e7f7ea] flex items-center justify-center">
            <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
              <path
                d="M15 34L27.5 46L49 20"
                stroke="#19ba46"
                strokeWidth="6.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <h2 className="mt-[22px] text-[22px] font-bold text-black leading-tight tracking-[-0.01em]">
            Success!
          </h2>

          <p className="mt-[8px] text-[13.5px] font-semibold text-[#9a9a9a] leading-tight">
            Transfer successful!
          </p>

          <div className="mt-[14px] min-w-[108px] px-[22px] py-[11px] rounded-[10px] bg-[#f2f3f5] flex items-center justify-center">
            <span className="text-[20px] font-bold text-black leading-none tracking-[0.01em]">
              {data.amountText}
            </span>
          </div>

          {/* Save & Share Action Row */}
          <div className="mt-[20px] flex items-center justify-center gap-7">
            <button
              type="button"
              onClick={onSave}
              className="flex items-center gap-1.5 text-[13px] font-medium text-[#2b2b2b] active:opacity-60"
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#2b2b2b" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v12" />
                <path d="M7.5 10.5L12 15l4.5-4.5" />
                <path d="M4 17v2a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-2" />
              </svg>
              <span>Save</span>
            </button>

            <button
              type="button"
              onClick={onShare}
              className="flex items-center gap-1.5 text-[13px] font-medium text-[#2b2b2b] active:opacity-60"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="#2b2b2b" stroke="#2b2b2b" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="18" cy="5.5" r="2.5" />
                <circle cx="6" cy="12" r="2.5" />
                <circle cx="18" cy="18.5" r="2.5" />
                <path d="M8.3 10.8l7.4-4.1" fill="none" />
                <path d="M8.3 13.2l7.4 4.1" fill="none" />
              </svg>
              <span>Share</span>
            </button>
          </div>
        </div>

        {/* Details Rows */}
        <section className="mt-[24px] px-[18px] space-y-[14px]">
          {/* From */}
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[13.5px] font-bold text-black shrink-0">From :</span>
              <span className="text-[13.5px] font-bold text-black text-right break-words">
                {data.senderName}
              </span>
            </div>
            <div className="mt-[5px] flex items-baseline justify-between gap-3">
              <span className="text-[12.5px] font-semibold text-[#9a9a9a] shrink-0">
                Sender number :
              </span>
              <span className="text-[12.5px] font-semibold text-[#9a9a9a] text-right">
                {data.senderNumber}
              </span>
            </div>
          </div>

          {/* To */}
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[13.5px] font-bold text-black shrink-0">To :</span>
              <span className="text-[13.5px] font-bold text-black text-right break-words">
                {data.receiverName}
              </span>
            </div>
            <div className="mt-[5px] flex items-baseline justify-between gap-3">
              <span className="text-[12.5px] font-semibold text-[#9a9a9a] shrink-0">
                {data.receiverLabel}
              </span>
              <span className="text-[12.5px] font-semibold text-[#9a9a9a] text-right">
                {data.receiverValue}
              </span>
            </div>
          </div>

          {/* Date */}
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[13.5px] font-bold text-black shrink-0">Date :</span>
            <span className="text-[13.5px] font-bold text-black text-right">
              {data.dateText}
            </span>
          </div>

          {/* Transfer ID (exact spacing from real receipt: no space before colon) */}
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[13.5px] font-bold text-black shrink-0">Transfer ID:</span>
            <span className="text-[13.5px] font-bold text-black text-right">
              {data.transferId}
            </span>
          </div>

          {/* Description */}
          <div>
            <div className="text-[13.5px] font-bold text-black">Description :</div>
            {data.description ? (
              <div className="mt-[4px] text-[13.5px] font-bold text-black break-words">
                {data.description}
              </div>
            ) : (
              <div className="h-[16px]" />
            )}
          </div>
        </section>

        {/* Footer Kaafimf-Ebirr Banner */}
        <div className="mt-[20px] mx-[16px] rounded-[10px] bg-[#f2f3f5] px-[10px] py-[8px] flex items-center justify-between gap-2.5">
          <img
            src="/ebirr-assets/receipt-ebirr-logo.png"
            alt="Ebirr"
            className="w-[34px] h-[34px] rounded-[7px] shrink-0 object-cover"
          />
          <div className="flex-1 min-w-0 text-left text-[10.5px] leading-[1.35] font-bold text-black">
            <div>The service you can always rely on!</div>
            <div>Thanks for using Kaafimf-Ebirr</div>
          </div>
          <img
            src="/ebirr-assets/receipt-kaafi-logo.png"
            alt="Kaafimf"
            className="w-[34px] h-[34px] rounded-[7px] shrink-0 object-cover"
          />
        </div>

        {/* Bottom DONE Button */}
        <div className="mt-[18px] px-[14px]">
          <button
            type="button"
            onClick={onDone}
            className="w-full h-[44px] rounded-[3px] bg-[#3fa151] text-white text-[13.5px] font-semibold uppercase tracking-[0.03em] active:bg-[#368d46]"
          >
            DONE
          </button>
        </div>
      </main>
    </div>
  );
}

export default function EbirrReceiptPreview() {
  const [mode, setMode] = useState<'bank' | 'p2p'>('bank');
  const [notice, setNotice] = useState<string>('');

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 1800);
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-[#121212] flex flex-col items-center">
      {/* Subtle switcher outside the receipt screen so both real samples can be compared */}
      <div className="w-full max-w-[430px] flex items-center justify-between gap-2 px-3 py-2 bg-[#1c1c1c] text-white text-[11px] shrink-0">
        <span className="text-neutral-300 font-medium">Preview:</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode('bank')}
            className={`px-2.5 py-1 rounded ${
              mode === 'bank' ? 'bg-[#3fa151] text-white font-semibold' : 'bg-white/10 text-neutral-300'
            }`}
          >
            Other Bank (ETB 5)
          </button>
          <button
            type="button"
            onClick={() => setMode('p2p')}
            className={`px-2.5 py-1 rounded ${
              mode === 'p2p' ? 'bg-[#3fa151] text-white font-semibold' : 'bg-white/10 text-neutral-300'
            }`}
          >
            Send Money (ETB 1)
          </button>
        </div>
      </div>

      {/* Exact phone-width Ebirr receipt screen */}
      <div className="w-full max-w-[430px] flex-1 bg-white shadow-2xl">
        <EbirrReceiptView
          data={EBIRR_RECEIPT_SAMPLES[mode]}
          onBack={() => flash('Preview mode — Back')}
          onDone={() => flash('Preview mode — DONE')}
          onSave={() => flash('Preview mode — Save')}
          onShare={() => flash('Preview mode — Share')}
        />
      </div>

      {notice && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-black/85 text-white text-[12px] px-3.5 py-1.5 rounded-full pointer-events-none">
          {notice}
        </div>
      )}
    </div>
  );
}
