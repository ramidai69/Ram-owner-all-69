'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Phone,
  Play,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';

type OverlayMode = 'opaque_cover' | 'leaked_cover' | 'xray_behind';
type Scenario = 'cbebirr_847' | 'ebirr_602' | 'mmi_error';

interface UssdStep {
  title: string;
  body: string;
  reply?: string;
  isAlertOnly?: boolean;
  isConfirm?: boolean;
  note: string;
}

const CBEBIRR_847_STEPS: UssdStep[] = [
  {
    title: 'CBEBirr USSD',
    body: '1. Send Money\n2. Airtime\n3. Pay Bill\n4. Cash Out\n5. My Account',
    reply: '1',
    note: '*847# -> 1 (Send Money)',
  },
  {
    title: 'Send Money',
    body: '1. To CBEBirr Wallet\n2. To Bank Account\n3. To Non-Reg Customer',
    reply: '2',
    note: '2 (To Bank Account)',
  },
  {
    title: 'CBEBirr -> CBE',
    body: 'Enter Receiver Account No:',
    reply: '1000456783154',
    note: 'Account number entered automatically',
  },
  {
    title: 'CBEBirr -> CBE',
    body: 'Enter Amount:',
    reply: '1',
    note: 'Dummy probe 1 Birr (0 fee)',
  },
  {
    title: 'Confirm Transfer',
    body: 'Transfer ETB 1.00 to AYMEN NIGATU YIMAM (1000****3154)?\n1. Confirm\n2. Cancel',
    isConfirm: true,
    note: 'Receiver name read & Cancel clicked (0 Birr sent)',
  },
];

const EBIRR_602_STEPS: UssdStep[] = [
  {
    title: 'Welcome to Ebirr Service',
    body: '1. Ebirr Kaafi\n2. Coopay Ebirr\n3. NIB Ebirr\n4. Wegagen Ebirr\n5. AHADU Ebirr',
    reply: '1',
    note: '*602# -> 1 (Ebirr Kaafi)',
  },
  {
    title: '<--EBIRR-KAAFIMF-->',
    body: 'Please Enter your PIN:',
    reply: '••••',
    note: 'Synced Ebirr PIN entered automatically',
  },
  {
    title: '<-EBIRR-KAAFI->',
    body: '1. Show Balance\n2. Send Money\n3. Airtime\n8. More',
    reply: '2',
    note: '2 (Send Money)',
  },
  {
    title: '<-EBIRR-KAAFI->',
    body: 'Please Enter Mobile:',
    reply: '0969091769',
    note: 'Receiver mobile entered automatically',
  },
  {
    title: '<-EBIRR-KAAFI->',
    body: 'Please Enter Amount:',
    reply: '1',
    note: 'Dummy probe 1 Birr (0 fee)',
  },
  {
    title: '<-EBIRR-KAAFI->',
    body: 'Are you sure to transfer ETB1 to Aymen ngatu yimam(0969091769), Charges: ETB0 ?',
    isConfirm: true,
    note: 'Name read & Cancel clicked (0 Birr sent)',
  },
];

const MMI_ERROR_STEP: UssdStep = {
  title: '',
  body: 'Connection problem or invalid MMI code.',
  isAlertOnly: true,
  note: 'MMI error detected, auto-dismissed & toast shown',
};

const SCENARIO_META: Record<
  Scenario,
  {
    label: string;
    code: string;
    recipientLabel: string;
    recipientValue: string;
    resolvedName: string;
    dialogHeading: string;
    accent: string;
  }
> = {
  cbebirr_847: {
    label: '*847# CBEBirr',
    code: '*847#',
    recipientLabel: 'Account No',
    recipientValue: '1000456783154',
    resolvedName: 'AYMEN NIGATU YIMAM',
    dialogHeading: 'Transfer to CBE Account',
    accent: '#7c2d83',
  },
  ebirr_602: {
    label: '*602# Ebirr',
    code: '*602#',
    recipientLabel: 'Receiver Mobile',
    recipientValue: '0969091769',
    resolvedName: 'Aymen ngatu yimam',
    dialogHeading: 'Ebirr Send Money',
    accent: '#3fa151',
  },
  mmi_error: {
    label: 'MMI Error',
    code: '*602#',
    recipientLabel: 'Receiver Mobile',
    recipientValue: '0969091769',
    resolvedName: '',
    dialogHeading: 'Transfer Check',
    accent: '#b45309',
  },
};

const KEYPAD_KEYS = [
  { digit: '1', sub: '' },
  { digit: '2', sub: 'ABC' },
  { digit: '3', sub: 'DEF' },
  { digit: '4', sub: 'GHI' },
  { digit: '5', sub: 'JKL' },
  { digit: '6', sub: 'MNO' },
  { digit: '7', sub: 'PQRS' },
  { digit: '8', sub: 'TUV' },
  { digit: '9', sub: 'WXYZ' },
  { digit: '*', sub: '' },
  { digit: '0', sub: '+' },
  { digit: '#', sub: '' },
];

export default function DialerUssdCoverPreview() {
  const [mode, setMode] = useState<OverlayMode>('opaque_cover');
  const [scenario, setScenario] = useState<Scenario>('ebirr_602');
  const [running, setRunning] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [resolvedName, setResolvedName] = useState('');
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
      setResolvedName('');
      setToast(null);
      setStepIdx(0);
      setRunning(true);

      if (nextScenario === 'mmi_error') {
        timerRef.current = window.setTimeout(() => {
          setRunning(false);
          showToast('Connection problem or invalid MMI code.', 4200);
        }, 2500);
        return;
      }

      const steps =
        nextScenario === 'cbebirr_847' ? CBEBIRR_847_STEPS : EBIRR_602_STEPS;
      const name = SCENARIO_META[nextScenario].resolvedName;

      let idx = 0;
      const advance = () => {
        idx += 1;
        if (idx >= steps.length) {
          setRunning(false);
          setResolvedName(name);
          showToast('Name verified — 0 Birr sent', 3000);
          return;
        }
        setStepIdx(idx);
        timerRef.current = window.setTimeout(advance, 1250);
      };
      timerRef.current = window.setTimeout(advance, 1250);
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

  const steps =
    scenario === 'cbebirr_847'
      ? CBEBIRR_847_STEPS
      : scenario === 'ebirr_602'
        ? EBIRR_602_STEPS
        : [MMI_ERROR_STEP];

  const activeStep = steps[Math.min(stepIdx, steps.length - 1)];
  const meta = SCENARIO_META[scenario];

  return (
    <div className="min-h-screen bg-[#f2f4f7] px-4 py-6 text-[#111827]">
      <div className="mx-auto flex max-w-4xl flex-col gap-6 md:flex-row md:items-start md:justify-center">
        {/* Phone Frame */}
        <div className="flex flex-col items-center">
          <div
            className="relative overflow-hidden rounded-[28px] border-[6px] border-[#1f2937] bg-[#fcfcfc] shadow-2xl select-none"
            style={{ width: '330px', height: '660px' }}
          >
            {/* Bottom Layer: Real Android Carrier USSD Dialog (runs underneath!) */}
            <div className="absolute inset-0 flex flex-col justify-between bg-[#d8dde3]">
              {/* Status Bar */}
              <div className="flex h-7 items-center justify-between bg-[#1f2937] px-4 text-[11px] font-medium text-white">
                <span>12:35</span>
                <span>4G 78%</span>
              </div>

              {/* Real Carrier USSD Popup */}
              <div className="flex flex-1 items-center justify-center p-5">
                {activeStep.isAlertOnly ? (
                  <div className="mt-auto w-full rounded-[24px] bg-white p-5 shadow-xl">
                    <p className="text-[14px] leading-snug text-[#1f2937]">
                      {activeStep.body}
                    </p>
                    <div className="mt-5 flex justify-center">
                      <span className="text-[14px] font-semibold text-[#1f2937]">
                        OK
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="w-full rounded-[16px] bg-white p-4 shadow-xl">
                    {activeStep.title && (
                      <div className="mb-1 text-[13px] font-semibold text-[#111827]">
                        {activeStep.title}
                      </div>
                    )}
                    <pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-[#374151]">
                      {activeStep.body}
                    </pre>
                    {!activeStep.isConfirm && (
                      <div className="mt-3 border-b-2 border-[#1976d2] pb-1 text-[13px] text-[#111827]">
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

              {/* Android Nav Bar */}
              <div className="flex h-10 items-center justify-around bg-black/90 text-white/70">
                <span className="h-3 w-3 rounded-sm border border-white/60" />
                <span className="h-3 w-3 rounded-full border border-white/60" />
                <span className="text-xs">&#9664;</span>
              </div>
            </div>

            {/* Overlay Layer: 100% Opaque Dialer Screen + One UI "USSD code running..." */}
            {!(running && (mode === 'xray_behind' || mode === 'leaked_cover')) && (
              <div
                onPointerDown={handleOverlayPointerDown}
                onPointerUp={clearLongPressTimer}
                onPointerLeave={clearLongPressTimer}
                onPointerCancel={clearLongPressTimer}
                className="absolute inset-0 flex flex-col bg-[#fcfcfc]"
              >
                {/* Solid Opaque Status Bar */}
                <div className="flex h-7 shrink-0 items-center justify-between bg-[#fcfcfc] px-4 text-[11px] font-semibold text-[#111827]">
                  <span>12:35</span>
                  <span>4G 78%</span>
                </div>

                {/* Samsung One UI Dialer Keypad Background (100% solid opaque) */}
                <div className="relative flex flex-1 flex-col bg-[#fcfcfc] px-4 pt-6 pb-4">
                  <div className="flex-1 flex flex-col items-center justify-center">
                    <div className="text-[32px] font-normal tracking-wider text-[#111827]">
                      {meta.code}
                    </div>
                    <div className="mt-1 text-[12px] font-medium text-[#16a34a]">
                      {scenario === 'cbebirr_847' ? 'CBEBirr Lookup' : 'Ebirr Lookup'}
                    </div>
                  </div>

                  {/* Dialer Grid */}
                  <div className="grid grid-cols-3 gap-y-3 pb-4">
                    {KEYPAD_KEYS.map((item) => (
                      <div
                        key={item.digit}
                        className="flex flex-col items-center justify-center py-1"
                      >
                        <span className="text-[28px] leading-none font-normal text-[#111827]">
                          {item.digit}
                        </span>
                        <span className="mt-0.5 h-3 text-[9px] font-semibold tracking-widest text-[#6b7280]">
                          {item.sub}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-center pb-2">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#16a34a] text-white shadow-md">
                      <Phone className="h-6 w-6 fill-current" />
                    </div>
                  </div>

                  {/* Bottom Tabs */}
                  <div className="mt-1 flex items-center justify-around border-t border-gray-100 pt-2 text-[11px] font-semibold text-[#6b7280]">
                    <span className="border-b-2 border-[#111827] pb-0.5 text-[#111827]">
                      Keypad
                    </span>
                    <span>Recents</span>
                    <span>Contacts</span>
                  </div>

                  {/* Dark Scrim + One UI "USSD code running..." Card (100% hides real carrier USSD underneath) */}
                  {running && mode === 'opaque_cover' && (
                    <div
                      className="absolute inset-x-[-16px] inset-y-0 flex items-end justify-center px-3 pb-4"
                      style={{ backgroundColor: 'rgba(0, 0, 0, 0.34)', zIndex: 20 }}
                    >
                      <div className="flex w-full items-center justify-between gap-4 rounded-[28px] bg-white px-6 py-6 shadow-2xl">
                        <div className="flex items-center gap-5">
                          <div
                            className="relative h-7 w-7 shrink-0 animate-spin"
                            style={{ animationDuration: '1.15s' }}
                          >
                            <span className="absolute top-0 left-0 h-2.5 w-2.5 rounded-full bg-[#1976d2]" />
                            <span className="absolute top-0 right-0 h-2.5 w-2.5 rounded-full bg-[#00bfa5]" />
                            <span className="absolute bottom-0 left-0 h-2.5 w-2.5 rounded-full bg-[#1976d2]" />
                            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#1976d2]" />
                          </div>
                          <span className="text-[15.5px] font-medium text-[#111111]">
                            USSD code running...
                          </span>
                        </div>
                        <span className="text-[13px] font-semibold text-slate-500">
                          Cancel
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Resolved One UI Transfer Dialog */}
                  {!running && resolvedName && (
                    <div
                      className="absolute inset-x-[-16px] inset-y-0 flex items-end justify-center px-3 pb-4"
                      style={{ backgroundColor: 'rgba(0, 0, 0, 0.28)', zIndex: 20 }}
                    >
                      <div className="w-full rounded-[28px] bg-white px-6 pt-5 pb-3 shadow-2xl">
                        <div
                          className="text-[14px] font-bold"
                          style={{ color: meta.accent }}
                        >
                          {meta.dialogHeading}
                        </div>
                        <div className="mt-2 whitespace-pre-line text-[14px] leading-relaxed font-semibold text-[#111111]">
                          {`${meta.recipientLabel}: ${meta.recipientValue}\nReceiver Name: ${resolvedName}\n\nEnter Amount:`}
                        </div>
                        <div className="mt-3 border-b-[1.5px] border-[#1f1f1f] pb-1 text-[16px] text-[#6b7280]">
                          0.00
                        </div>
                        <div className="mt-4 grid grid-cols-[1fr_1px_1fr] items-center">
                          <button
                            type="button"
                            onClick={() => setResolvedName('')}
                            className="cursor-pointer rounded-2xl py-2.5 text-[15px] font-bold text-[#111111]"
                          >
                            Cancel
                          </button>
                          <div className="h-5 w-px bg-slate-200" />
                          <button
                            type="button"
                            onClick={() => setResolvedName('')}
                            className="cursor-pointer rounded-2xl py-2.5 text-[15px] font-bold text-[#111111]"
                          >
                            Send
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Toast */}
                  {toast && (
                    <div className="pointer-events-none absolute inset-x-3 bottom-24 z-30 flex justify-center">
                      <div className="max-w-full rounded-xl bg-[#111827]/92 px-3.5 py-2 text-center text-[11px] font-medium leading-snug text-white">
                        {toast}
                      </div>
                    </div>
                  )}
                </div>

                {/* Solid Opaque Android Navigation Bar */}
                <div className="flex h-10 shrink-0 items-center justify-around bg-[#fcfcfc] text-[#374151]">
                  <span className="h-3 w-3 rounded-sm border border-[#374151]/70" />
                  <span className="h-3 w-3 rounded-full border border-[#374151]/70" />
                  <span className="text-xs">&#9664;</span>
                </div>
              </div>
            )}

            {/* Leaked / Translucent Cover Demo: shows why PixelFormat.TRANSLUCENT or missing snapshot lets real USSD show through */}
            {running && mode === 'leaked_cover' && (
              <div
                onPointerDown={handleOverlayPointerDown}
                onPointerUp={clearLongPressTimer}
                onPointerLeave={clearLongPressTimer}
                onPointerCancel={clearLongPressTimer}
                className="absolute inset-0 flex flex-col items-end justify-end p-4"
                style={{ backgroundColor: 'rgba(252, 252, 252, 0.52)', zIndex: 25 }}
              >
                <div className="mb-10 flex w-full items-center gap-4 rounded-[28px] border border-red-200 bg-white/85 px-6 py-5 shadow-lg">
                  <div className="h-6 w-6 animate-spin rounded-full border-4 border-[#1976d2]/20 border-t-[#1976d2]" />
                  <div>
                    <p className="text-[14px] font-semibold text-gray-900">
                      USSD code running...
                    </p>
                    <p className="text-[11px] text-red-600">
                      Real USSD popup leaking through!
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {running && mode === 'opaque_cover' && (
            <p className="mt-3 text-xs font-medium text-[#374151]">
              ስክሪኑ ላይ ለ 1 ደቂቃ ተጭነህ ስትይዝ ያቋርጣል
            </p>
          )}
        </div>

        {/* Right Panel: Controls & Live Step Monitor */}
        <div className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div>
            <h1 className="text-lg font-bold text-[#111827]">
              Dialer APK USSD Cover Preview
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#4b5563]">
              የDialer ራሱ 100% ድፍን (Opaque) &ldquo;USSD code running...&rdquo; ገፅ
              ትክክለኛውን *847# እና *602# carrier USSD መስኮት እንዴት ሙሉ ለሙሉ እንደሚሸፍነው እዚህ ሞክረው።
            </p>
          </div>

          {/* Scenario Buttons */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => startSimulation('ebirr_602')}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#3fa151] px-4 py-2.5 text-sm font-semibold text-white transition active:scale-[0.99]"
            >
              <Play className="h-4 w-4" />
              *602# Ebirr Name Lookup ጀምር
            </button>
            <button
              type="button"
              onClick={() => startSimulation('cbebirr_847')}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7c2d83] px-4 py-2.5 text-sm font-semibold text-white transition active:scale-[0.99]"
            >
              <Play className="h-4 w-4" />
              *847# CBEBirr Name Lookup ጀምር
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

          {/* Overlay Comparison Mode */}
          <div className="border-t border-gray-100 pt-4">
            <p className="mb-2 text-xs font-bold text-[#111827]">የOverlay አይነት አወዳድር፦</p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setMode('opaque_cover')}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                  mode === 'opaque_cover'
                    ? 'border-[#16a34a] bg-[#16a34a]/10 text-[#14532d]'
                    : 'border-gray-200 bg-white text-gray-700'
                }`}
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#16a34a]" />
                <span>
                  <strong>ሙሉ ድፍን (Opaque Dialer Cover)</strong> — የራሱ One UI
                  &ldquo;USSD code running...&rdquo; ገፅ 100% ይሸፍናል (ምንም carrier popup አይታይም)
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMode('leaked_cover')}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                  mode === 'leaked_cover'
                    ? 'border-red-400 bg-red-50 text-red-900'
                    : 'border-gray-200 bg-white text-gray-700'
                }`}
              >
                <Eye className="h-4 w-4 shrink-0 text-red-500" />
                <span>
                  <strong>ያልተሸፈነ / ፈዛዛ (Bug Demo)</strong> — snapshot ከጠፋ ወይም translucent
                  ከሆነ ትክክለኛው USSD ከስር ይታያል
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
                  <strong>ከጀርባ እይ (X-Ray)</strong> — በስውር የሚሰሩትን *602# / *847# ስቴፖች ለማየት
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
                  : `ደረጃ ${stepIdx + 1}/${steps.length} (${meta.code})`
                : resolvedName
                  ? 'ተጠናቋል፡ ስም ተሞልቷል!'
                  : 'ዝግጁ (Ready)'}
            </div>
            <div className="mt-1 text-[#4b5563]">
              {running
                ? activeStep.note
                : resolvedName
                  ? `Receiver Name: ${resolvedName}`
                  : 'ከላይ አንዱን ቁልፍ ነክተህ ሙከራውን ጀምር።'}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs font-semibold">
            <Link
              href="/dialer"
              className="text-[#1976d2] underline-offset-2 hover:underline"
            >
              ወደ Dialer App ተመለስ
            </Link>
            <Link
              href="/ebirr-ussd-preview"
              className="text-[#3fa151] underline-offset-2 hover:underline"
            >
              Ebirr USSD Preview
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
