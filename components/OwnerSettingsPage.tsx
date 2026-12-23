'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Database,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { fetchOwnerSettings, postOwnerSettingsAction } from '@/lib/owner-telemetry';

interface PublicTurnSummary {
  urls: string;
  username: string;
  hasCredential: boolean;
  updatedAtMs: number;
}

interface PublicExtraDatabaseSummary {
  id: string;
  label: string;
  hostHint: string;
  kind: 'supabase' | 'neon' | 'postgres';
  enabled: boolean;
  addedAtMs: number;
  updatedAtMs: number;
}

interface PublicEnvDatabaseSummary {
  id: string;
  envName: string;
  hostHint: string;
  kind: 'supabase' | 'neon' | 'postgres';
  role: 'primary' | 'backup';
  healthy: boolean;
  lastError?: string;
}

interface SettingsSummary {
  turn: PublicTurnSummary | null;
  envTurnActive: boolean;
  extraDatabases: PublicExtraDatabaseSummary[];
  envDatabases: PublicEnvDatabaseSummary[];
  firestoreConfigured: boolean;
  updatedAtMs: number;
}

interface HealthTargetResult {
  id: string;
  envName: string;
  hostHint: string;
  role: 'primary' | 'backup';
  ok: boolean;
  latencyMs: number;
  docCount: number;
  error?: string;
}

interface OwnerSettingsPageProps {
  onBack: () => void;
}

export default function OwnerSettingsPage({ onBack }: OwnerSettingsPageProps) {
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [settings, setSettings] = useState<SettingsSummary | null>(null);

  // TURN form state
  const [turnUrls, setTurnUrls] = useState('');
  const [turnUsername, setTurnUsername] = useState('');
  const [turnCredential, setTurnCredential] = useState('');
  const [confirmDeleteTurn, setConfirmDeleteTurn] = useState(false);

  // Database form state
  const [showAddDb, setShowAddDb] = useState(false);
  const [newDbLabel, setNewDbLabel] = useState('');
  const [newDbUrl, setNewDbUrl] = useState('');

  const [editingDbId, setEditingDbId] = useState<string | null>(null);
  const [editDbLabel, setEditDbLabel] = useState('');
  const [editDbUrl, setEditDbUrl] = useState('');
  const [confirmDeleteDbId, setConfirmDeleteDbId] = useState<string | null>(null);

  // Health test results
  const [healthMap, setHealthMap] = useState<Record<string, HealthTargetResult>>({});

  const flash = useCallback((type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
  }, []);

  const applySettings = useCallback((next: SettingsSummary) => {
    setSettings(next);
    setTurnUrls(next.turn?.urls || '');
    setTurnUsername(next.turn?.username || '');
    setTurnCredential('');
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchOwnerSettings();
      if (data?.settings) {
        applySettings(data.settings as SettingsSummary);
      }
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, [applySettings, flash]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSaveTurn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnUrls.trim()) {
      flash('err', 'Enter at least one TURN URL (e.g. turn:host:80)');
      return;
    }
    setBusyKey('turn_save');
    setBanner(null);
    try {
      const res = await postOwnerSettingsAction({
        action: 'save_turn',
        urls: turnUrls.trim(),
        username: turnUsername.trim(),
        ...(turnCredential.trim() ? { credential: turnCredential.trim() } : {}),
      });
      if (res?.settings) {
        applySettings(res.settings as SettingsSummary);
      }
      setConfirmDeleteTurn(false);
      flash(
        'ok',
        res?.persisted === false
          ? 'TURN saved in memory (no DB connected yet).'
          : 'TURN server saved and active for all devices.'
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to save TURN server');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteTurn = async () => {
    setBusyKey('turn_delete');
    setBanner(null);
    try {
      const res = await postOwnerSettingsAction({ action: 'delete_turn' });
      if (res?.settings) {
        applySettings(res.settings as SettingsSummary);
      }
      setConfirmDeleteTurn(false);
      flash('ok', 'Saved TURN server removed.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to delete TURN server');
    } finally {
      setBusyKey('');
    }
  };

  const handleAddDb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDbUrl.trim()) {
      flash('err', 'Enter a valid postgres:// or postgresql:// URL');
      return;
    }
    setBusyKey('db_add');
    setBanner(null);
    try {
      const res = await postOwnerSettingsAction({
        action: 'add_database',
        label: newDbLabel.trim(),
        url: newDbUrl.trim(),
        enabled: true,
      });
      if (res?.settings) {
        setSettings(res.settings as SettingsSummary);
      }
      setNewDbLabel('');
      setNewDbUrl('');
      setShowAddDb(false);
      flash(
        'ok',
        res?.persisted === false
          ? 'Backup DB added in memory (no primary DB connected yet).'
          : 'Backup database URL added and active.'
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to add database URL');
    } finally {
      setBusyKey('');
    }
  };

  const handleToggleDb = async (db: PublicExtraDatabaseSummary) => {
    setBusyKey(`db_toggle_${db.id}`);
    setBanner(null);
    try {
      const res = await postOwnerSettingsAction({
        action: 'update_database',
        id: db.id,
        enabled: !db.enabled,
      });
      if (res?.settings) {
        setSettings(res.settings as SettingsSummary);
      }
      flash('ok', `${db.label} ${!db.enabled ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to update database');
    } finally {
      setBusyKey('');
    }
  };

  const handleSaveEditDb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDbId) return;
    setBusyKey(`db_edit_${editingDbId}`);
    setBanner(null);
    try {
      const res = await postOwnerSettingsAction({
        action: 'update_database',
        id: editingDbId,
        label: editDbLabel.trim(),
        ...(editDbUrl.trim() ? { url: editDbUrl.trim() } : {}),
      });
      if (res?.settings) {
        setSettings(res.settings as SettingsSummary);
      }
      setEditingDbId(null);
      setEditDbLabel('');
      setEditDbUrl('');
      flash('ok', 'Backup database updated.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to update database');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteDb = async (id: string) => {
    setBusyKey(`db_del_${id}`);
    setBanner(null);
    try {
      const res = await postOwnerSettingsAction({
        action: 'delete_database',
        id,
      });
      if (res?.settings) {
        setSettings(res.settings as SettingsSummary);
      }
      setConfirmDeleteDbId(null);
      flash('ok', 'Backup database removed.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to remove database');
    } finally {
      setBusyKey('');
    }
  };

  const handleTestDatabases = async () => {
    setBusyKey('db_test');
    setBanner(null);
    try {
      const res = await postOwnerSettingsAction({ action: 'test_databases' });
      const targets: HealthTargetResult[] = Array.isArray(res?.health?.targets)
        ? res.health.targets
        : [];
      const nextMap: Record<string, HealthTargetResult> = {};
      let okCount = 0;
      for (const t of targets) {
        nextMap[t.id] = t;
        if (t.ok) okCount += 1;
      }
      setHealthMap(nextMap);
      flash(
        okCount > 0 || targets.length === 0 ? 'ok' : 'err',
        targets.length === 0
          ? 'No Postgres databases configured.'
          : `${okCount}/${targets.length} databases reachable.`
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Database check failed');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0e1621] text-slate-100 overflow-hidden">
      {/* Header */}
      <div className="bg-[#17212b] border-b border-white/10 px-3.5 py-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="text-[14px] font-bold text-white truncate">Settings (Variables)</h2>
            <p className="text-[10.5px] text-[#7f91a4] truncate">
              TURN &amp; Backup Database URLs
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadSettings()}
          disabled={loading}
          className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
          aria-label="Refresh settings"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Scroll Body */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
        {banner && (
          <div
            className={`rounded-xl px-3 py-2 text-[11.5px] font-medium flex items-center justify-between gap-2 border ${
              banner.type === 'ok'
                ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30'
                : 'bg-rose-500/15 text-rose-200 border-rose-400/30'
            }`}
          >
            <span className="leading-snug">{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TURN Server Section */}
        <section className="rounded-2xl bg-[#17212b] border border-white/10 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#2b5278]/60 border border-[#5eb5f7]/30 flex items-center justify-center text-[#5eb5f7] shrink-0">
                <Radio className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[13px] font-bold text-white leading-tight">TURN Server</h3>
                <p className="text-[10.5px] text-[#7f91a4]">For voice/video calls &amp; screen share</p>
              </div>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                settings?.turn
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                  : settings?.envTurnActive
                    ? 'bg-sky-500/15 text-sky-300 border-sky-400/30'
                    : 'bg-slate-500/15 text-slate-300 border-white/10'
              }`}
            >
              {settings?.turn ? 'App Active' : settings?.envTurnActive ? 'Vercel Env' : 'Not Set'}
            </span>
          </div>

          <form onSubmit={handleSaveTurn} className="space-y-2.5">
            <div>
              <label className="block text-[10.5px] font-semibold text-slate-300 mb-1">
                TURN URL(s)
              </label>
              <input
                type="text"
                value={turnUrls}
                onChange={(e) => setTurnUrls(e.target.value)}
                placeholder="turn:global.relay.metered.ca:80, turns:global.relay.metered.ca:443"
                className="w-full bg-[#0e1621] border border-white/10 rounded-lg px-2.5 py-2 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[#5eb5f7]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10.5px] font-semibold text-slate-300 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  value={turnUsername}
                  onChange={(e) => setTurnUsername(e.target.value)}
                  placeholder="Optional username"
                  autoComplete="off"
                  className="w-full bg-[#0e1621] border border-white/10 rounded-lg px-2.5 py-2 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[#5eb5f7]"
                />
              </div>

              <div>
                <label className="block text-[10.5px] font-semibold text-slate-300 mb-1">
                  Password / Credential
                </label>
                <input
                  type="password"
                  value={turnCredential}
                  onChange={(e) => setTurnCredential(e.target.value)}
                  placeholder={
                    settings?.turn?.hasCredential
                      ? 'Saved (leave blank to keep)'
                      : 'Enter credential'
                  }
                  autoComplete="new-password"
                  className="w-full bg-[#0e1621] border border-white/10 rounded-lg px-2.5 py-2 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[#5eb5f7]"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={busyKey === 'turn_save' || loading}
                className="flex-1 bg-[#2b5278] hover:bg-[#356694] disabled:opacity-60 text-white text-[11.5px] font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{busyKey === 'turn_save' ? 'Saving...' : settings?.turn ? 'Update TURN' : 'Save TURN'}</span>
              </button>

              {settings?.turn && (
                confirmDeleteTurn ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleDeleteTurn()}
                      disabled={busyKey === 'turn_delete'}
                      className="bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold py-2 px-2.5 rounded-lg cursor-pointer"
                    >
                      {busyKey === 'turn_delete' ? '...' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteTurn(false)}
                      className="bg-white/10 hover:bg-white/15 text-slate-200 text-[11px] font-semibold py-2 px-2 rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteTurn(true)}
                    className="bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 text-[11px] font-semibold py-2 px-2.5 rounded-lg flex items-center gap-1 cursor-pointer shrink-0"
                    aria-label="Delete TURN"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                )
              )}
            </div>
          </form>
        </section>

        {/* Backup Database URLs Section */}
        <section className="rounded-2xl bg-[#17212b] border border-white/10 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
                <Database className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[13px] font-bold text-white leading-tight">Database URLs</h3>
                <p className="text-[10.5px] text-[#7f91a4]">Primary (Vercel) &amp; extra backup DBs</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleTestDatabases()}
              disabled={busyKey === 'db_test' || loading}
              className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10.5px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Activity className={`w-3.5 h-3.5 text-[#5eb5f7] ${busyKey === 'db_test' ? 'animate-pulse' : ''}`} />
              <span>{busyKey === 'db_test' ? 'Testing...' : 'Test All'}</span>
            </button>
          </div>

          {/* Read-only Vercel Env Databases */}
          {(settings?.envDatabases?.length || 0) > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#7f91a4]">
                From Vercel Env
              </p>
              {settings?.envDatabases.map((db) => {
                const h = healthMap[db.id];
                return (
                  <div
                    key={db.id}
                    className="rounded-xl bg-[#0e1621] border border-white/10 px-2.5 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-white truncate">{db.envName}</span>
                        <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-white/5 text-slate-300 uppercase">
                          {db.role}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#7f91a4] truncate">
                        {db.kind} • {db.hostHint}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {h ? (
                        <span
                          className={`text-[10px] font-bold flex items-center gap-1 ${
                            h.ok ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {h.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                          {h.ok ? `${h.latencyMs}ms` : 'Err'}
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] font-semibold ${
                            db.healthy ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {db.healthy ? 'Active' : 'Retry'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Extra Owner-Added Backup Databases */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#7f91a4]">
                Added in Owner APK ({settings?.extraDatabases?.length || 0})
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowAddDb((prev) => !prev);
                  setEditingDbId(null);
                }}
                className="px-2 py-1 rounded-md bg-[#2b5278]/70 hover:bg-[#356694] text-white text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                {showAddDb ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                <span>{showAddDb ? 'Close' : 'Add URL'}</span>
              </button>
            </div>

            {showAddDb && (
              <form
                onSubmit={handleAddDb}
                className="rounded-xl bg-[#0e1621] border border-[#5eb5f7]/30 p-2.5 space-y-2"
              >
                <input
                  type="text"
                  value={newDbLabel}
                  onChange={(e) => setNewDbLabel(e.target.value)}
                  placeholder="Name (e.g. Backup Neon 2)"
                  maxLength={60}
                  className="w-full bg-[#17212b] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[#5eb5f7]"
                />
                <input
                  type="password"
                  value={newDbUrl}
                  onChange={(e) => setNewDbUrl(e.target.value)}
                  placeholder="postgres://user:pass@host/db"
                  autoComplete="new-password"
                  className="w-full bg-[#17212b] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[#5eb5f7]"
                />
                <button
                  type="submit"
                  disabled={busyKey === 'db_add'}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-[11.5px] font-bold py-1.5 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{busyKey === 'db_add' ? 'Saving...' : 'Save Backup URL'}</span>
                </button>
              </form>
            )}

            {(settings?.extraDatabases?.length || 0) === 0 ? (
              <p className="text-[11px] text-[#7f91a4] py-2 text-center bg-[#0e1621]/60 rounded-xl border border-dashed border-white/10">
                No extra backup database URLs added yet.
              </p>
            ) : (
              <div className="space-y-2">
                {settings?.extraDatabases.map((db) => {
                  const h = healthMap[`app-${db.id}`];
                  const isEditing = editingDbId === db.id;
                  const isConfirmDel = confirmDeleteDbId === db.id;

                  return (
                    <div
                      key={db.id}
                      className="rounded-xl bg-[#0e1621] border border-white/10 p-2.5 space-y-2"
                    >
                      {isEditing ? (
                        <form onSubmit={handleSaveEditDb} className="space-y-2">
                          <input
                            type="text"
                            value={editDbLabel}
                            onChange={(e) => setEditDbLabel(e.target.value)}
                            placeholder="Label"
                            maxLength={60}
                            className="w-full bg-[#17212b] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11.5px] text-white outline-none focus:border-[#5eb5f7]"
                          />
                          <input
                            type="password"
                            value={editDbUrl}
                            onChange={(e) => setEditDbUrl(e.target.value)}
                            placeholder="Leave blank to keep saved URL"
                            autoComplete="new-password"
                            className="w-full bg-[#17212b] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[#5eb5f7]"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="submit"
                              disabled={busyKey === `db_edit_${db.id}`}
                              className="flex-1 bg-[#2b5278] hover:bg-[#356694] text-white text-[11px] font-bold py-1.5 rounded-lg cursor-pointer"
                            >
                              {busyKey === `db_edit_${db.id}` ? 'Saving...' : 'Save Changes'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDbId(null);
                                setEditDbLabel('');
                                setEditDbUrl('');
                              }}
                              className="px-3 py-1.5 bg-white/10 hover:bg-white/15 text-slate-200 text-[11px] font-semibold rounded-lg cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11.5px] font-bold text-white truncate">
                                {db.label}
                              </span>
                              {h && (
                                <span
                                  className={`text-[9.5px] font-bold ${
                                    h.ok ? 'text-emerald-300' : 'text-rose-300'
                                  }`}
                                >
                                  {h.ok ? `${h.latencyMs}ms` : 'Err'}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-[#7f91a4] truncate">
                              {db.kind} • {db.hostHint}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleToggleDb(db)}
                              disabled={busyKey === `db_toggle_${db.id}`}
                              className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer ${
                                db.enabled
                                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                                  : 'bg-slate-500/15 border-white/10 text-slate-400'
                              }`}
                            >
                              {db.enabled ? 'ON' : 'OFF'}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEditingDbId(db.id);
                                setEditDbLabel(db.label);
                                setEditDbUrl('');
                                setShowAddDb(false);
                                setConfirmDeleteDbId(null);
                              }}
                              className="w-7 h-7 rounded-md bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                              aria-label={`Edit ${db.label}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>

                            {isConfirmDel ? (
                              <button
                                type="button"
                                onClick={() => void handleDeleteDb(db.id)}
                                disabled={busyKey === `db_del_${db.id}`}
                                className="px-2 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
                              >
                                Del?
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteDbId(db.id)}
                                className="w-7 h-7 rounded-md bg-rose-500/15 hover:bg-rose-500/25 flex items-center justify-center text-rose-300 cursor-pointer"
                                aria-label={`Delete ${db.label}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <p className="text-[10.5px] text-[#7f91a4] px-1 leading-relaxed pb-2">
          Keep your primary <code className="text-slate-300">DATABASE_URL</code> on Vercel so the
          server always starts cleanly. Passwords stay hidden on the server after saving.
        </p>
      </div>
    </div>
  );
}
