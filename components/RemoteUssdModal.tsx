'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Hash,
  Loader2,
  Phone,
  RefreshCw,
  Send,
  Square,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { DeviceClient, RemoteUssdTask } from '@/lib/owner-types';
import {
  cancelRemoteUssdTaskClient,
  clearRemoteUssdTaskClient,
  fetchRemoteUssdTaskClient,
  replyRemoteUssdTaskClient,
  startRemoteUssdTaskClient,
} from '@/lib/owner-telemetry';
import {
  detectDeviceBrand,
  getBrandThemeCssVars,
  getOwnerBrandTheme,
} from '@/lib/owner-brand-theme';

interface RemoteUssdModalProps {
  device: DeviceClient;
  requestedBy?: 'app_0069' | 'ram_control';
  onClose: () => void;
}

export default function RemoteUssdModal({
  device,
  requestedBy = 'ram_control',
  onClose,
}: RemoteUssdModalProps) {
  const deviceBrand = detectDeviceBrand(device);
  const brandTheme = getOwnerBrandTheme(deviceBrand);
  const brandCssVars = getBrandThemeCssVars(brandTheme);

  const [codeInput, setCodeInput] = useState<string>(brandTheme.defaultUssdCode);
  const [replyInput, setReplyInput] = useState<string>('');
  const [selectedSimSlot, setSelectedSimSlot] = useState<0 | 1 | 2>(0);
  const [task, setTask] = useState<RemoteUssdTask | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [copiedScreen, setCopiedScreen] = useState<boolean>(false);

  const simsList = Array.isArray(device.simCards) ? device.simCards : [];
  const sim1Info = simsList.find((s) => s.simSlot === 1);
  const sim2Info = simsList.find((s) => s.simSlot === 2);

  const refreshTask = useCallback(async () => {
    const latest = await fetchRemoteUssdTaskClient(device.deviceId, true);
    setTask(latest);
  }, [device.deviceId]);

  useEffect(() => {
    const tid = setTimeout(() => {
      void refreshTask();
    }, 0);
    const id = setInterval(() => {
      void refreshTask();
    }, 750);
    return () => {
      clearTimeout(tid);
      clearInterval(id);
    };
  }, [refreshTask]);

  const handleRunUssd = async (overrideCode?: string) => {
    const code = (overrideCode ?? codeInput).replace(/\s+/g, '').trim();
    if (!code) {
      setErrorMsg('Enter a valid USSD code first.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      const simSlotArg = selectedSimSlot === 1 || selectedSimSlot === 2 ? selectedSimSlot : undefined;
      const matchedSim = simSlotArg ? simsList.find((s) => s.simSlot === simSlotArg) : undefined;
      const subIdArg =
        matchedSim && typeof matchedSim.subscriptionId === 'number' && matchedSim.subscriptionId > 0
          ? matchedSim.subscriptionId
          : undefined;
      const created = await startRemoteUssdTaskClient(
        device.deviceId,
        code,
        requestedBy,
        simSlotArg,
        subIdArg
      );
      setTask(created);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to run USSD on device.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendReply = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const txt = replyInput.trim();
    if (!txt || !task) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const updated = await replyRemoteUssdTaskClient(device.deviceId, task.requestId, txt);
      if (updated) {
        setTask(updated);
        setReplyInput('');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to send reply.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelUssd = async () => {
    if (!task) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const updated = await cancelRemoteUssdTaskClient(device.deviceId, task.requestId, true);
      if (updated) setTask(updated);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to cancel USSD.');
    } finally {
      setBusy(false);
    }
  };

  const handleClearTask = async () => {
    setBusy(true);
    try {
      await clearRemoteUssdTaskClient(device.deviceId);
      setTask(null);
    } finally {
      setBusy(false);
    }
  };

  const isActive =
    task && (task.status === 'queued' || task.status === 'dialed' || task.status === 'screen');

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={brandCssVars}
      className="fixed inset-0 z-[10002] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 select-none"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 12, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.95, y: 12, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] max-h-[90dvh] bg-[var(--own-surface)] border border-[var(--own-border)] rounded-3xl overflow-hidden shadow-2xl flex flex-col text-white"
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[var(--own-header)] border-b border-[var(--own-border)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Hash className="w-4 h-4 text-[var(--own-accent)] shrink-0" />
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${brandTheme.badgeClass}`}>
                {brandTheme.badgeLabel}
              </span>
              <p className="text-[13.5px] font-bold truncate">
                Direct USSD — {device.deviceName}
              </p>
            </div>
            <p className="text-[10.5px] text-[var(--own-muted)] truncate mt-0.5">
              {device.userName || 'User'} • {device.phoneNumber || device.deviceId} •{' '}
              <span className={device.isOnline ? 'text-emerald-300' : 'text-rose-300'}>
                {device.isOnline ? 'Online' : 'Offline'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close USSD panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5 overflow-y-auto">
          <div className="rounded-xl bg-[var(--own-accent-soft)] border border-[var(--own-border)] px-3 py-2 text-[11px] text-slate-100 leading-snug">
            Runs directly on the device without Screen Cast. The user sees the USSD dialog clearly and can press <span className="font-bold text-rose-300">Cancel</span> at any time.
          </div>

          {/* SIM Selector for Dual-SIM Devices */}
          <div className="space-y-1.5">
            <p className="text-[10.5px] font-semibold text-slate-300">SIM Card</p>
            <div className="grid grid-cols-3 gap-1.5">
              {([0, 1, 2] as const).map((slot) => {
                const info = slot === 1 ? sim1Info : slot === 2 ? sim2Info : undefined;
                const carrier = info?.carrierName || '';
                const label =
                  slot === 0
                    ? 'Auto (Default)'
                    : carrier
                      ? `SIM ${slot} • ${carrier}`
                      : `SIM ${slot}`;
                const active = selectedSimSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={busy}
                    onClick={() => setSelectedSimSlot(slot)}
                    className={`py-1.5 px-2 rounded-xl border text-[10.5px] font-bold truncate cursor-pointer transition-colors disabled:opacity-50 ${
                      active
                        ? 'bg-[var(--own-primary)] border-[var(--own-accent)] text-white shadow'
                        : 'bg-[var(--own-inner)] border-[var(--own-border)] text-slate-300 hover:bg-[var(--own-accent-soft)]'
                    }`}
                    title={label}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preset Quick Dial */}
          <div className="space-y-1.5">
            <p className="text-[10.5px] font-semibold text-slate-300">Quick USSD Codes</p>
            <div className="grid grid-cols-4 gap-1.5">
              {brandTheme.ussdPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setCodeInput(preset);
                    void handleRunUssd(preset);
                  }}
                  className="py-1.5 px-2 rounded-xl bg-[var(--own-inner)] hover:bg-[var(--own-accent-soft)] border border-[var(--own-border)] text-[11px] font-mono font-bold text-[var(--own-accent)] cursor-pointer disabled:opacity-50"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Custom USSD Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleRunUssd();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              maxLength={48}
              placeholder={`${brandTheme.defaultUssdCode} or *804#`}
              className="flex-1 bg-[var(--own-inner)] border border-[var(--own-border)] rounded-xl px-3 py-2 text-[12.5px] font-mono text-white placeholder:text-slate-500 outline-none focus:border-[var(--own-accent)]"
            />
            <button
              type="submit"
              disabled={busy || !codeInput.trim()}
              className="px-3.5 py-2 rounded-xl bg-[var(--own-primary)] hover:bg-[var(--own-primary-hover)] disabled:opacity-45 text-white text-[12px] font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow whitespace-nowrap"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Phone className="w-3.5 h-3.5" />}
              <span>Run USSD</span>
            </button>
          </form>

          {errorMsg && (
            <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-[11px]">
              {errorMsg}
            </div>
          )}

          {/* Active / Latest USSD Task Status & Screen Viewer */}
          {task && (
            <div className="bg-[var(--own-inner)] border border-[var(--own-border)] rounded-2xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {isActive && <Loader2 className="w-3.5 h-3.5 text-[var(--own-accent)] animate-spin shrink-0" />}
                  {task.status === 'completed' && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  )}
                  {(task.status === 'cancelled' || task.status === 'failed') && (
                    <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  )}
                  <span className="text-[11.5px] font-bold text-white truncate">
                    {task.code}
                    {task.simSlot === 1 || task.simSlot === 2 ? ` (SIM ${task.simSlot})` : ''} —{' '}
                    {task.status === 'queued'
                      ? 'Waiting for device...'
                      : task.status === 'dialed'
                        ? 'Dialing USSD...'
                        : task.status === 'screen'
                          ? 'Live USSD Screen'
                          : task.status === 'completed'
                            ? 'Finished'
                            : task.status === 'cancelled'
                              ? 'Cancelled'
                              : 'Failed'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void refreshTask()}
                  className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                  title="Refresh status"
                >
                  <RefreshCw className="w-3 h-3" />
                </button>
              </div>

              {task.detail && (
                <p className="text-[10.5px] text-slate-400">{task.detail}</p>
              )}

              {/* Live Device USSD Screen Output (Popup Dialog + Captured Notification/Toast) */}
              <div className="rounded-xl bg-[#070b12] border border-white/10 p-3 min-h-[110px] max-h-[250px] overflow-y-auto space-y-2.5">
                {task.screenText ? (() => {
                  const lines = task.screenText.split('\n');
                  const mainLines = lines.filter((l) => !/^\[(Notification|Toast)\]/i.test(l.trim()));
                  const notifLines = lines.filter((l) => /^\[(Notification|Toast)\]/i.test(l.trim()));
                  return (
                    <>
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300/80">
                          USSD Popup & Notification
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof navigator !== 'undefined' && navigator.clipboard) {
                              void navigator.clipboard.writeText(task.screenText).catch(() => {});
                            }
                            setCopiedScreen(true);
                            setTimeout(() => setCopiedScreen(false), 1800);
                          }}
                          className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/15 text-[10px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                        >
                          {copiedScreen ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-300" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      {mainLines.length > 0 && (
                        <div className="space-y-1">
                          <span className="inline-block text-[9.5px] font-bold uppercase tracking-wider text-cyan-300">
                            USSD Popup Screen
                          </span>
                          <pre className="whitespace-pre-wrap break-words text-[11.5px] font-mono text-emerald-200 leading-relaxed select-text">
                            {mainLines.join('\n').trim()}
                          </pre>
                        </div>
                      )}
                      {notifLines.length > 0 && (
                        <div className="rounded-lg bg-amber-500/10 border border-amber-400/30 p-2 space-y-1">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-300">
                            <BellRing className="w-3 h-3" />
                            <span>Phone Notification / Toast</span>
                          </div>
                          {notifLines.map((nl, idx) => (
                            <p
                              key={idx}
                              className="text-[11px] text-amber-100 whitespace-pre-wrap break-words leading-relaxed select-text"
                            >
                              {nl}
                            </p>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })() : (
                  <p className="text-[11px] text-slate-500 italic">
                    {task.status === 'queued'
                      ? 'Queued — device will dial automatically on next heartbeat...'
                      : task.status === 'dialed'
                        ? 'USSD dialed — waiting for carrier USSD popup text...'
                        : 'No screen text captured.'}
                  </p>
                )}
              </div>

              {/* Interactive Reply Bar when USSD Dialog is Running */}
              {(task.status === 'screen' || task.status === 'dialed') && (
                <form onSubmit={handleSendReply} className="flex gap-1.5">
                  <input
                    type="text"
                    value={replyInput}
                    onChange={(e) => setReplyInput(e.target.value)}
                    maxLength={64}
                    placeholder={task.hasInput ? 'Type USSD reply (e.g. 1, 2, amount)...' : 'Reply if menu has input...'}
                    className="flex-1 bg-[var(--own-surface)] border border-[var(--own-border)] rounded-xl px-2.5 py-1.5 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[var(--own-accent)]"
                  />
                  <button
                    type="submit"
                    disabled={busy || !replyInput.trim()}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Send className="w-3 h-3" />
                    <span>Reply</span>
                  </button>
                </form>
              )}

              {/* Cancel or Clear Controls */}
              <div className="flex gap-2 pt-0.5">
                {isActive ? (
                  <button
                    type="button"
                    disabled={busy || task.cancelRequested}
                    onClick={() => void handleCancelUssd()}
                    className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-55 text-white text-[11.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>{task.cancelRequested ? 'Cancelling...' : 'Cancel / Stop USSD'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleClearTask()}
                    className="flex-1 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-[11.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Result</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
