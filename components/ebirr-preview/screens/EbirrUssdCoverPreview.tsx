'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, Play, RotateCcw, ShieldCheck, AlertTriangle } from 'lucide-react';
import { EbirrOrbitSpinner } from '../components/EbirrLoader';
import { PngSlice, toSliceRectStyle, uCalc } from '../components/PngSlice';

const SEND_MONEY_PNG = '/ebirr-assets/aistudio/Screenshot_20261224-165851_Ebirr_5ad2708b.png';
const NATURAL_W = 720;
const NATURAL_H = 1529;
const HEADER_H = 98;
const FORM_H = 820;

type OverlayMode = 'new_opaque' | 'old_faded' | 'xray_behind';
type Scenario = 'lookup_ok' | 'mmi_error';

interface UssdStep {
  title: string;
  body: string;
  reply?: string;
  isAlertOnly?: boolean;
  isConfirm?: boolean;
  note: string;
}

const LOOKUP_STEPS: UssdStep[] = [
  {
    title: 'Welcome to Ebirr Service',
    body: '1. Ebirr Kaafi\n2. Coopay Ebirr\n3. NIB Ebirr\n4. Wegagen Ebirr\n5. AHADU Ebirr',
    reply: '1',
    note: '*602# -> 1 (Ebirr Kaafi)',
  },
  {
    title: '<--EBIRR-KAAFIMF-- >',
    body: 'Please Enter your PIN:',
    reply: '••••',
    note: 'PIN entered automatically',
  },
  {
    title: '<-EBIRR-KAAFI- >',
    body: '1. Show Balance\n2. Send Money\n3. Airtime\n8. More',
    reply: '2',
    note: '2 (Send Money)',
  },
  {
    title: '<-EBIRR-KAAFI- >',
    body: 'Please Enter Mobile:',
    reply: '0969091769',
    note: 'Receiver mobile entered',
  },
  {
    title: '<-EBIRR-KAAFI- >',
    body: 'Please Enter Amount:',
    reply: '1',
    note: 'Dummy probe 1 Birr (0 fee)',
  },
  {
    title: '<-EBIRR-KAAFI- >',
    body: 'Are you sure to transfer ETB1 to Aymen ngatu yimam(0969091769), Charges: ETB0 ?',
    isConfirm: true,
    note: 'Name read & Cancel clicked (0 Birr sent)',
  },
];

const MMI_ERROR_STEP: UssdStep = {
  title: '',
  body: 'Connection problem or invalid MMI code.',
  isAlertOnly: true,
  note: 'MMI error detected, OK clicked & toast shown',
};

export default function EbirrUssdCoverPreview() {
  const [mode, setMode] = useState<OverlayMode>('new_opaque');
  const [scenario, setScenario] = useState<Scenario>('lookup_ok');
  const [running, setRunning] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [receiverName, setReceiverName] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const timerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const clearLongPressTimer = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const showToast = useCallback((msg: string, ms = 3600) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, ms);
  }, []);

  const stopSimulation = useCallback(
    (reason?: string) => {
      clearTimers();
      clearLongPressTimer();
      setRunning(false);
      if (reason) showToast(reason, 3200);
    },
    [clearTimers, clearLongPressTimer, showToast],
  );

  const startSimulation = useCallback(
    (nextScenario: Scenario) => {
      clearTimers();
      clearLongPressTimer();
      setScenario(nextScenario);
      setReceiverName('');
      setToast(null);
      setStepIdx(0);
      setRunning(true);

      if (nextScenario === 'mmi_error') {
        timerRef.current = window.setTimeout(() => {
          setRunning(false);
          showToast('Connection problem or invalid MMI code.', 4200);
        }, 2600);
        return;
      }

      let idx = 0;
      const advance = () => {
        idx += 1;
        if (idx >= LOOKUP_STEPS.length) {
          setRunning(false);
          setReceiverName('Aymen ngatu yimam');
          showToast('Verified — 0 Birr sent', 2800);
          return;
        }
        setStepIdx(idx);
        timerRef.current = window.setTimeout(advance, 1300);
      };
      timerRef.current = window.setTimeout(advance, 1300);
    },
    [clearTimers, clearLongPressTimer, showToast],
  );

  useEffect(() => {
    return () => {
      clearTimers();
      clearLongPressTimer();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, [clearTimers, clearLongPressTimer]);

  const handleOverlayPointerDown = () => {
    if (!running) return;
    clearLongPressTimer();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      stopSimulation('Cancelled (1m long-press)');
    }, 60_000);
  };

  const activeStep: UssdStep =
    scenario === 'mmi_error'
      ? MMI_ERROR_STEP
      : LOOKUP_STEPS[Math.min(stepIdx, LOOKUP_STEPS.length - 1)];

  const phoneVars = { '--u': '3.3px' } as CSSProperties;

  return (
    <div className="min-h-screen bg-[#f3f5f4] px-4 py-6 text-[#111827]">
      <div className="mx-auto flex max-w-4xl flex-col gap-6 md:flex-row md:items-start md:justify-center">
        {/* Phone Frame */}
        <div className="flex flex-col items-center">
          <div
            className="relative overflow-hidden rounded-[28px] border-[6px] border-[#1f2937] bg-white shadow-2xl select-none"
            style={{ width: '330px', height: '660px', ...phoneVars }}
          >
            {/* Bottom Layer: Real Android *602# USSD Dialog (always running underneath!) */}
            <div className="absolute inset-0 flex flex-col justify-between bg-[#e5e7eb]">
              {/* Simulated Android Status bar */}
              <div className="flex h-7 items-center justify-between bg-[#1f2937] px-4 text-[11px] font-medium text-white">
                <span>12:35</span>
                <span>4G 73%</span>
              </div>

              {/* Real *602# dialog */}
              <div className="flex flex-1 items-center justify-center p-5">
                {activeStep.isAlertOnly ? (
                  <div className="mt-auto w-full rounded-[22px] bg-white p-5 shadow-xl">
                    <p className="text-[14px] leading-snug text-[#1f2937]">{activeStep.body}</p>
                    <div className="mt-5 flex justify-center">
                      <span className="text-[14px] font-semibold text-[#1f2937]">OK</span>
                    </div>
                  </div>
                ) : (
                  <div className="w-full rounded-[10px] bg-white p-4 shadow-xl">
                    {activeStep.title && (
                      <div className="mb-1 text-[13px] font-semibold text-[#111827]">
                        {activeStep.title}
                      </div>
                    )}
                    <pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-[#374151]">
                      {activeStep.body}
                    </pre>
                    {!activeStep.isConfirm && (
                      <div className="mt-3 border-b-2 border-[#0f766e] pb-1 text-[13px] text-[#111827]">
                        {activeStep.reply ?? ''}
                      </div>
                    )}
                    <div className="mt-4 flex justify-end gap-5 text-[12px] font-bold text-[#0284c7]">
                      <span>CANCEL</span>
                      <span>{activeStep.isConfirm ? 'OK' : 'SEND'}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex h-10 items-center justify-around bg-black/90 text-white/70">
                <span className="h-3 w-3 rounded-sm border border-white/60" />
                <span className="h-3 w-3 rounded-full border border-white/60" />
                <span className="text-xs">&#9664;</span>
              </div>
            </div>

            {/* Overlay Layer: Changes based on selected comparison mode */}
            {!(running && (mode === 'xray_behind' || mode === 'old_faded')) && (
              <div
                onPointerDown={handleOverlayPointerDown}
                onPointerUp={clearLongPressTimer}
                onPointerLeave={clearLongPressTimer}
                onPointerCancel={clearLongPressTimer}
                className="absolute inset-0 flex flex-col bg-white"
              >
                {/* Solid Opaque Green Status Bar (#FF3FA151) */}
                <div
                  className="flex h-7 shrink-0 items-center justify-between px-4 text-[11px] font-medium text-white"
                  style={{ backgroundColor: '#3fa151' }}
                >
                  <span>12:35</span>
                  <span>4G 73%</span>
                </div>

                {/* Real Ebirr Send Money Screen (100% solid white backing) */}
                <div className="relative flex flex-1 flex-col overflow-hidden bg-white">
                  <PngSlice
                    src={SEND_MONEY_PNG}
                    alt="Ebirr Send Money Header"
                    naturalWidth={NATURAL_W}
                    naturalHeight={NATURAL_H}
                    sliceTop={0}
                    sliceHeight={HEADER_H}
                    backgroundColor="#3fa151"
                  />
                  <div className="relative flex-1 bg-white">
                    <PngSlice
                      src={SEND_MONEY_PNG}
                      alt="Ebirr Send Money Form"
                      naturalWidth={NATURAL_W}
                      naturalHeight={NATURAL_H}
                      sliceTop={HEADER_H}
                      sliceHeight={FORM_H}
                      backgroundColor="#ffffff"
                    >
                      {/* Mobile input preview */}
                      <div
                        className="pointer-events-none bg-white"
                        style={toSliceRectStyle(
                          { x: 21, y: 266, w: 540, h: 65 },
                          NATURAL_W,
                          HEADER_H,
                          FORM_H,
                        )}
                      />
                      <div
                        className="pointer-events-none flex items-center text-[#969696]"
                        style={{
                          ...toSliceRectStyle(
                            { x: 23, y: 264, w: 320, h: 24 },
                            NATURAL_W,
                            HEADER_H,
                            FORM_H,
                          ),
                          fontSize: uCalc(2.7),
                        }}
                      >
                        Receiver Mobile
                      </div>
                      <div
                        className="pointer-events-none flex items-center text-[#111111]"
                        style={{
                          ...toSliceRectStyle(
                            { x: 23, y: 291, w: 536, h: 40 },
                            NATURAL_W,
                            HEADER_H,
                            FORM_H,
                          ),
                          fontSize: uCalc(3.8),
                        }}
                      >
                        0969091769
                      </div>

                      {/* Receiver Name input preview */}
                      {receiverName && (
                        <>
                          <div
                            className="pointer-events-none bg-white"
                            style={toSliceRectStyle(
                              { x: 21, y: 478, w: 677, h: 64 },
                              NATURAL_W,
                              HEADER_H,
                              FORM_H,
                            )}
                          />
                          <div
                            className="pointer-events-none flex items-center text-[#969696]"
                            style={{
                              ...toSliceRectStyle(
                                { x: 23, y: 476, w: 320, h: 24 },
                                NATURAL_W,
                                HEADER_H,
                                FORM_H,
                              ),
                              fontSize: uCalc(2.7),
                            }}
                          >
                            Receiver Name
                          </div>
                          <div
                            className="pointer-events-none flex items-center font-medium text-[#111111]"
                            style={{
                              ...toSliceRectStyle(
                                { x: 23, y: 503, w: 672, h: 39 },
                                NATURAL_W,
                                HEADER_H,
                                FORM_H,
                              ),
                              fontSize: uCalc(3.8),
                            }}
                          >
                            {receiverName}
                          </div>
                        </>
                      )}
                    </PngSlice>
                  </div>

                  {/* Running Overlay: NEW (100% Opaque Ebirr Loader) */}
                  {running && mode === 'new_opaque' && (
                    <div
                      className="absolute inset-0 flex items-center justify-center"
                      style={{ backgroundColor: 'rgba(0, 0, 0, 0.54)', zIndex: 20 }}
                    >
                      <EbirrOrbitSpinner color="#1180e8" />
                    </div>
                  )}

                  {/* Toast */}
                  {toast && (
                    <div className="pointer-events-none absolute inset-x-4 bottom-8 z-30 flex justify-center">
                      <div className="max-w-full rounded-lg bg-[#111827]/92 px-3 py-2 text-center text-[11px] font-medium leading-snug text-white">
                        {toast}
                      </div>
                    </div>
                  )}
                </div>

                {/* Solid Opaque Android Navigation Bar */}
                <div className="flex h-10 shrink-0 items-center justify-around bg-black text-white/80">
                  <span className="h-3 w-3 rounded-sm border border-white/60" />
                  <span className="h-3 w-3 rounded-full border border-white/60" />
                  <span className="text-xs">&#9664;</span>
                </div>
              </div>
            )}

            {/* Old Faded Bug Demo: shows real USSD bleeding through semi-transparent card */}
            {running && mode === 'old_faded' && (
              <div
                onPointerDown={handleOverlayPointerDown}
                onPointerUp={clearLongPressTimer}
                onPointerLeave={clearLongPressTimer}
                onPointerCancel={clearLongPressTimer}
                className="absolute inset-0 flex flex-col items-center justify-center p-6"
                style={{ backgroundColor: 'rgba(255, 255, 255, 0.86)', zIndex: 25 }}
              >
                <div className="w-full rounded-2xl border border-gray-200 bg-white/95 p-6 text-center shadow-lg">
                  <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#3fa151]/20 border-t-[#854d0e]" />
                  <p className="mt-4 text-sm font-bold text-gray-900">
                    Verifying Ebirr Receiver...
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Checking name securely. No money will be sent.
                  </p>
                  <p className="mt-3 text-xs font-semibold text-[#3fa151]">Cancel</p>
                </div>
              </div>
            )}
          </div>

          {running && mode === 'new_opaque' && (
            <p className="mt-3 text-xs font-medium text-[#374151]">
              ስክሪኑ ላይ ለ 1 ደቂቃ ተጭነህ ስትይዝ ያቋርጣል
            </p>
          )}
        </div>

        {/* Right Panel: Controls & Live Step Monitor */}
        <div className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div>
            <h1 className="text-lg font-bold text-[#111827]">
              Ebirr *602# USSD Cover Preview
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#4b5563]">
              አዲሱ 100% ድፍን (Opaque) የSend Money ገፅ ትክክለኛውን *602# USSD መስኮት እንዴት እንደሚሸፍነው እዚህ ሞክረው።
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => startSimulation('lookup_ok')}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#3fa151] px-4 py-2.5 text-sm font-semibold text-white transition active:scale-[0.99]"
            >
              <Play className="h-4 w-4" />
              Verify Receiver ጀምር (*602#)
            </button>
            <button
              type="button"
              onClick={() => startSimulation('mmi_error')}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 transition active:scale-[0.99]"
            >
              <AlertTriangle className="h-4 w-4" />
              MMI Error ሙከራ አሳይ
            </button>
            {running && (
              <button
                type="button"
                onClick={() => stopSimulation('Cancelled')}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                አቁም
              </button>
            )}
          </div>

          {/* Compare Mode Switch */}
          <div className="border-t border-gray-100 pt-4">
            <p className="mb-2 text-xs font-bold text-[#111827]">የOverlay አይነት አወዳድር፦</p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setMode('new_opaque')}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                  mode === 'new_opaque'
                    ? 'border-[#3fa151] bg-[#3fa151]/10 text-[#14532d]'
                    : 'border-gray-200 bg-white text-gray-700'
                }`}
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#3fa151]" />
                <span>
                  <strong>አዲሱ (Push የምታደርገው)</strong> — 100% ድፍን Send Money + Blue dots (ምንም USSD አይታይም)
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMode('old_faded')}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                  mode === 'old_faded'
                    ? 'border-red-400 bg-red-50 text-red-900'
                    : 'border-gray-200 bg-white text-gray-700'
                }`}
              >
                <Eye className="h-4 w-4 shrink-0 text-red-500" />
                <span>
                  <strong>ድሮ የነበረው (የተበላሸው)</strong> — ፈዛዛ ነጭ ካርድ (USSD ከስር ይታያል)
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMode('xray_behind')}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                  mode === 'xray_behind'
                    ? 'border-blue-400 bg-blue-50 text-blue-900'
                    : 'border-gray-200 bg-white text-gray-700'
                }`}
              >
                <EyeOff className="h-4 w-4 shrink-0 text-blue-600" />
                <span>
                  <strong>ከጀርባ እይ (X-Ray)</strong> — በስውር የሚሰሩትን *602# ስቴፖች ለማየት ብቻ
                </span>
              </button>
            </div>
          </div>

          {/* Live Step Indicator */}
          <div className="rounded-xl bg-[#f9fafb] p-3 text-xs">
            <div className="font-bold text-[#111827]">
              {running
                ? scenario === 'mmi_error'
                  ? 'ሁኔታ፡ ስህተት እየተያዘ ነው...'
                  : `ደረጃ ${stepIdx + 1}/${LOOKUP_STEPS.length}`
                : receiverName
                  ? 'ተጠናቋል፡ ስም ተሞልቷል!'
                  : 'ዝግጁ (Ready)'}
            </div>
            <div className="mt-1 text-[#4b5563]">
              {running ? activeStep.note : receiverName ? `Receiver Name: ${receiverName}` : 'Verify Receiver ጀምር የሚለውን ንካ።'}
            </div>
          </div>

          <Link
            href="/ebirr"
            className="text-center text-xs font-semibold text-[#3fa151] underline-offset-2 hover:underline"
          >
            ወደ ሙሉው Ebirr App Preview ተመለስ
          </Link>
        </div>
      </div>
    </div>
  );
}
