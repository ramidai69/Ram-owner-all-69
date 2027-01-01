'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  FileText,
  Globe,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Server,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { fetchOwnerSettings, postOwnerSettingsAction } from '@/lib/owner-telemetry';
import type { ServerEnvDiagnosticItem, ServerEnvDiagnosticsReport } from '@/lib/server-env-diagnostics';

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

interface PublicBackupHostSummary {
  id: string;
  label: string;
  url: string;
  hostHint: string;
  enabled: boolean;
  addedAtMs: number;
  updatedAtMs: number;
}

interface SettingsSummary {
  turn: PublicTurnSummary | null;
  envTurnActive: boolean;
  extraDatabases: PublicExtraDatabaseSummary[];
  backupHosts?: PublicBackupHostSummary[];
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

interface HostHealthResult {
  id: string;
  label: string;
  url: string;
  hostHint: string;
  role: 'primary' | 'backup';
  ok: boolean;
  status: number;
  latencyMs: number;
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

  // Backup host form state
  const [showAddHost, setShowAddHost] = useState(false);
  const [newHostLabel, setNewHostLabel] = useState('');
  const [newHostUrl, setNewHostUrl] = useState('');

  const [editingHostId, setEditingHostId] = useState<string | null>(null);
  const [editHostLabel, setEditHostLabel] = useState('');
  const [editHostUrl, setEditHostUrl] = useState('');
  const [confirmDeleteHostId, setConfirmDeleteHostId] = useState<string | null>(null);

  // Health test results
  const [healthMap, setHealthMap] = useState<Record<string, HealthTargetResult>>({});
  const [hostHealthMap, setHostHealthMap] = useState<Record<string, HostHealthResult>>({});
  const [envDiag, setEnvDiag] = useState<ServerEnvDiagnosticsReport | null>(null);
  const [envDiagLoading, setEnvDiagLoading] = useState(false);
  const [envDiagError, setEnvDiagError] = useState('');

  // Bulk .env paste import state
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkErrors, setBulkErrors] = useState<string[]>([]);

  const flash = useCallback((type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
  }, []);

  const applySettings = useCallback((next: SettingsSummary) => {
    setSettings(next);
    setTurnUrls(next.turn?.urls || '');
    setTurnUsername(next.turn?.username || '');
    setTurnCredential('');
  }, []);

  const runEnvDiagnosticsCheck = useCallback(async (showFlash = false) => {
    setEnvDiagLoading(true);
    setEnvDiagError('');
    try {
      const res = await postOwnerSettingsAction({ action: 'check_env_diagnostics' });
      const report = res?.diagnostics as ServerEnvDiagnosticsReport | undefined;
      if (report && Array.isArray(report.items)) {
        setEnvDiag(report);
        if (showFlash) {
          if (report.totalConfigured === 0) {
            flash('ok', 'No server environment variables are configured.');
          } else if (report.errorCount === 0 && report.warningCount === 0) {
            flash('ok', `All ${report.totalConfigured} server variable(s) passed live verification.`);
          } else {
            flash(
              report.errorCount > 0 ? 'err' : 'ok',
              `${report.healthyCount}/${report.totalConfigured} server variable(s) healthy (${report.errorCount} error, ${report.warningCount} warning).`
            );
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to run server variable check';
      setEnvDiagError(msg);
      if (showFlash) flash('err', msg);
    } finally {
      setEnvDiagLoading(false);
    }
  }, [flash]);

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
    void runEnvDiagnosticsCheck(false);
  }, [applySettings, flash, runEnvDiagnosticsCheck]);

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

  const handleAddHost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHostUrl.trim()) {
      flash('err', 'Enter a valid host URL (e.g. https://my-app.onrender.com)');
      return;
    }
    setBusyKey('host_add');
    setBanner(null);
    try {
      const res = await postOwnerSettingsAction({
        action: 'add_host',
        label: newHostLabel.trim(),
        url: newHostUrl.trim(),
        enabled: true,
      });
      if (res?.settings) {
        setSettings(res.settings as SettingsSummary);
      }
      setNewHostLabel('');
      setNewHostUrl('');
      setShowAddHost(false);
      flash(
        'ok',
        res?.persisted === false
          ? 'Backup host added in memory (no primary DB connected yet).'
          : 'Backup host URL saved and synced to devices.'
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to add backup host');
    } finally {
      setBusyKey('');
    }
  };

  const handleToggleHost = async (host: PublicBackupHostSummary) => {
    setBusyKey(`host_toggle_${host.id}`);
    setBanner(null);
    try {
      const res = await postOwnerSettingsAction({
        action: 'update_host',
        id: host.id,
        enabled: !host.enabled,
      });
      if (res?.settings) {
        setSettings(res.settings as SettingsSummary);
      }
      flash('ok', `${host.label} ${!host.enabled ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to update backup host');
    } finally {
      setBusyKey('');
    }
  };

  const handleSaveEditHost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHostId) return;
    setBusyKey(`host_edit_${editingHostId}`);
    setBanner(null);
    try {
      const res = await postOwnerSettingsAction({
        action: 'update_host',
        id: editingHostId,
        label: editHostLabel.trim(),
        ...(editHostUrl.trim() ? { url: editHostUrl.trim() } : {}),
      });
      if (res?.settings) {
        setSettings(res.settings as SettingsSummary);
      }
      setEditingHostId(null);
      setEditHostLabel('');
      setEditHostUrl('');
      flash('ok', 'Backup host updated.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to update backup host');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteHost = async (id: string) => {
    setBusyKey(`host_del_${id}`);
    setBanner(null);
    try {
      const res = await postOwnerSettingsAction({
        action: 'delete_host',
        id,
      });
      if (res?.settings) {
        setSettings(res.settings as SettingsSummary);
      }
      setConfirmDeleteHostId(null);
      flash('ok', 'Backup host removed.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to remove backup host');
    } finally {
      setBusyKey('');
    }
  };

  const handleTestHosts = async () => {
    setBusyKey('host_test');
    setBanner(null);
    try {
      const res = await postOwnerSettingsAction({
        action: 'test_hosts',
        primaryHost: typeof window !== 'undefined' ? window.location.origin : '',
      });
      const hosts: HostHealthResult[] = Array.isArray(res?.health?.hosts)
        ? res.health.hosts
        : [];
      const nextMap: Record<string, HostHealthResult> = {};
      let okCount = 0;
      for (const h of hosts) {
        nextMap[h.id] = h;
        if (h.ok) okCount += 1;
      }
      setHostHealthMap(nextMap);
      flash(
        okCount > 0 || hosts.length === 0 ? 'ok' : 'err',
        hosts.length === 0
          ? 'No hosts to test.'
          : `${okCount}/${hosts.length} hosts reachable.`
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Host check failed');
    } finally {
      setBusyKey('');
    }
  };

  const BULK_TEMPLATE = [
    '# Paste your backup hosts & backup databases here (KEY=VALUE)',
    'BACKUP_HOST_1=https://your-backup-1.vercel.app',
    'BACKUP_HOST_2=https://your-backup-2.onrender.com',
    'BACKUP_HOST_3=https://your-backup-3.koyeb.app',
    'BACKUP_HOST_4=https://your-backup-4.up.railway.app',
    'BACKUP_HOST_5=https://your-backup-5.vercel.app',
    '',
    'BACKUP_DB_1=postgresql://user:pass@host1/db?sslmode=require',
    'BACKUP_DB_2=postgresql://user:pass@host2/db?sslmode=require',
    'BACKUP_DB_3=postgresql://user:pass@host3/db?sslmode=require',
    'BACKUP_DB_4=postgresql://user:pass@host4/db?sslmode=require',
    'BACKUP_DB_5=postgresql://user:pass@host5/db?sslmode=require',
    '',
    '# Optional TURN server:',
    '# TURN_URLS=turn:global.relay.metered.ca:80, turns:global.relay.metered.ca:443',
    '# TURN_USERNAME=your_username',
    '# TURN_CREDENTIAL=your_password',
  ].join('\n');

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkText.trim()) {
      flash('err', 'Paste at least one KEY=VALUE line or URL.');
      return;
    }
    setBusyKey('bulk_import');
    setBanner(null);
    setBulkErrors([]);
    try {
      const res = await postOwnerSettingsAction({
        action: 'bulk_import',
        text: bulkText,
      });
      if (res?.settings) {
        applySettings(res.settings as SettingsSummary);
      }
      const report = res?.report || {};
      const errs: string[] = Array.isArray(report.errors) ? report.errors : [];
      setBulkErrors(errs);
      const parts: string[] = [];
      if (report.addedHosts > 0) parts.push(`${report.addedHosts} host(s) added`);
      if (report.addedDbs > 0) parts.push(`${report.addedDbs} DB(s) added`);
      if (report.turnUpdated) parts.push('TURN updated');
      if (report.skippedHosts > 0) parts.push(`${report.skippedHosts} host(s) already saved`);
      if (report.skippedDbs > 0) parts.push(`${report.skippedDbs} DB(s) already saved`);
      if (parts.length > 0 && errs.length === 0) {
        setBulkText('');
        setShowBulkImport(false);
        flash('ok', `Imported: ${parts.join(', ')}.`);
      } else if (parts.length > 0) {
        flash('ok', `Imported: ${parts.join(', ')} (${errs.length} issue(s) below).`);
      } else {
        flash('err', errs[0] || 'Nothing new was imported.');
      }
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Bulk import failed');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="flex flex-col h-full bg-[var(--own-bg)] text-slate-100 overflow-hidden transition-colors duration-200">
      {/* Header */}
      <div className="bg-[var(--own-header)] border-b border-[var(--own-border)] px-3.5 py-3 flex items-center justify-between gap-2 shrink-0">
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
            <p className="text-[10.5px] text-[var(--own-muted)] truncate">
              TURN, Backup Databases &amp; Backup Host Links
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

        {/* Real-Time Server Variables Diagnostics (Configured Vars Only, Zero Secret Exposure) */}
        <section className="rounded-2xl bg-[var(--own-surface)] border border-[var(--own-border)] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[var(--own-accent-soft)] border border-[var(--own-border)] flex items-center justify-center text-[var(--own-accent)] shrink-0">
                <Server className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[13px] font-bold text-white leading-tight">
                  Server Variables (Live Status)
                </h3>
                <p className="text-[10.5px] text-[var(--own-muted)]">
                  Detects only active server variables — keys stay hidden
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void runEnvDiagnosticsCheck(true)}
              disabled={envDiagLoading}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--own-primary)] hover:bg-[var(--own-primary-hover)] disabled:opacity-60 text-white text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
            >
              <RefreshCw className={`w-3 h-3 ${envDiagLoading ? 'animate-spin' : ''}`} />
              <span>{envDiagLoading ? 'Checking...' : 'Check Live'}</span>
            </button>
          </div>

          {envDiag && (
            <div className="flex items-center flex-wrap gap-1.5 text-[10px] font-bold">
              <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-slate-200 tabular-nums">
                {envDiag.totalConfigured} Detected on Server
              </span>
              {envDiag.healthyCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 tabular-nums">
                  {envDiag.healthyCount} Working
                </span>
              )}
              {envDiag.warningCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-300 tabular-nums">
                  {envDiag.warningCount} Warning
                </span>
              )}
              {envDiag.errorCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-300 tabular-nums">
                  {envDiag.errorCount} Failed
                </span>
              )}
            </div>
          )}

          {envDiagError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-400/30 p-2.5 text-[11px] text-rose-200">
              {envDiagError}
            </div>
          )}

          {envDiagLoading && !envDiag ? (
            <p className="text-[11px] text-[var(--own-muted)] py-3 text-center bg-[var(--own-inner)] rounded-xl border border-[var(--own-border)]">
              Running real-time checks on configured server variables...
            </p>
          ) : envDiag && envDiag.items.length === 0 ? (
            <p className="text-[11px] text-[var(--own-muted)] py-3 px-2 text-center bg-[var(--own-inner)] rounded-xl border border-dashed border-[var(--own-border)]">
              No environment variables detected on this server yet. Only variables entered on the server are checked here.
            </p>
          ) : (
            <div className="space-y-2">
              {(envDiag?.items || []).map((item: ServerEnvDiagnosticItem) => (
                <div
                  key={item.key}
                  className={`rounded-xl bg-[var(--own-inner)] border p-2.5 space-y-1.5 ${
                    item.status === 'error'
                      ? 'border-rose-500/40'
                      : item.status === 'warning'
                        ? 'border-amber-400/40'
                        : 'border-[var(--own-border)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <code className="text-[11.5px] font-bold text-white break-all">
                          {item.key}
                        </code>
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/5 text-slate-300 border border-white/10">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-[10px] text-[var(--own-muted)] truncate mt-0.5">
                        {item.label} • {item.hint}
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 tabular-nums ${
                        item.status === 'ok'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                          : item.status === 'warning'
                            ? 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                            : 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                      }`}
                    >
                      {item.status === 'ok' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : item.status === 'warning' ? (
                        <AlertTriangle className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      <span>
                        {item.status === 'ok'
                          ? item.latencyMs !== undefined
                            ? `OK ${item.latencyMs}ms`
                            : 'OK'
                          : item.status === 'warning'
                            ? 'WARN'
                            : 'ERROR'}
                      </span>
                    </span>
                  </div>

                  <p
                    className={`text-[10.5px] leading-snug ${
                      item.status === 'ok'
                        ? 'text-emerald-200/90'
                        : item.status === 'warning'
                          ? 'text-amber-200'
                          : 'text-rose-200'
                    }`}
                  >
                    {item.summary}
                  </p>

                  {item.error && (
                    <div className="rounded-lg bg-black/30 border border-white/10 px-2 py-1.5 text-[10px] font-mono text-rose-200 break-words leading-snug">
                      {item.error}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Bulk .env Paste Import Section */}
        <section className="rounded-2xl bg-[var(--own-surface)] border border-[var(--own-border)] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[var(--own-accent-soft)] border border-[var(--own-border)] flex items-center justify-center text-[var(--own-accent)] shrink-0">
                <Upload className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[13px] font-bold text-white leading-tight">
                  Bulk Import (.env Paste)
                </h3>
                <p className="text-[10.5px] text-[var(--own-muted)]">
                  Paste many Hosts, DBs &amp; TURN keys at once
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowBulkImport((prev) => !prev);
                setBulkErrors([]);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--own-primary)] hover:bg-[var(--own-primary-hover)] text-white text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
            >
              {showBulkImport ? <X className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
              <span>{showBulkImport ? 'Close' : 'Paste'}</span>
            </button>
          </div>

          {showBulkImport && (
            <form onSubmit={handleBulkImport} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] text-[var(--own-muted)]">
                  Supports <code className="text-slate-300">KEY=VALUE</code> or bare URLs (1 per line)
                </p>
                <button
                  type="button"
                  onClick={() => setBulkText(BULK_TEMPLATE)}
                  className="text-[10px] font-semibold text-[var(--own-accent)] hover:underline cursor-pointer shrink-0"
                >
                  Insert 5+5 template
                </button>
              </div>
              <textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                rows={8}
                placeholder={'BACKUP_HOST_1=https://app2.vercel.app\nBACKUP_DB_1=postgresql://user:pass@host/db\n...'}
                spellCheck={false}
                autoComplete="off"
                className="w-full bg-[var(--own-inner)] border border-[var(--own-border)] rounded-xl p-2.5 text-[11px] font-mono text-white placeholder:text-slate-500 outline-none focus:border-[var(--own-accent)] leading-relaxed"
              />
              {bulkErrors.length > 0 && (
                <div className="rounded-lg bg-rose-500/10 border border-rose-400/25 p-2 space-y-1 max-h-28 overflow-y-auto">
                  {bulkErrors.map((errMsg, idx) => (
                    <p key={idx} className="text-[10px] text-rose-200 leading-snug">
                      • {errMsg}
                    </p>
                  ))}
                </div>
              )}
              <button
                type="submit"
                disabled={busyKey === 'bulk_import'}
                className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-[11.5px] font-bold py-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{busyKey === 'bulk_import' ? 'Importing...' : 'Import & Save All'}</span>
              </button>
            </form>
          )}
        </section>

        {/* TURN Server Section */}
        <section className="rounded-2xl bg-[var(--own-surface)] border border-[var(--own-border)] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[var(--own-accent-soft)] border border-[var(--own-border)] flex items-center justify-center text-[var(--own-accent)] shrink-0">
                <Radio className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[13px] font-bold text-white leading-tight">TURN Server</h3>
                <p className="text-[10.5px] text-[var(--own-muted)]">For voice/video calls &amp; screen share</p>
              </div>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                settings?.turn
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                  : settings?.envTurnActive
                    ? 'bg-[var(--own-accent-soft)] text-[var(--own-accent)] border-[var(--own-border)]'
                    : 'bg-slate-500/15 text-slate-300 border-white/10'
              }`}
            >
              {settings?.turn ? 'App Active' : settings?.envTurnActive ? 'Server Env' : 'Not Set'}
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
                className="w-full bg-[var(--own-inner)] border border-[var(--own-border)] rounded-lg px-2.5 py-2 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[var(--own-accent)]"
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
                  className="w-full bg-[var(--own-inner)] border border-[var(--own-border)] rounded-lg px-2.5 py-2 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[var(--own-accent)]"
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
                  className="w-full bg-[var(--own-inner)] border border-[var(--own-border)] rounded-lg px-2.5 py-2 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[var(--own-accent)]"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={busyKey === 'turn_save' || loading}
                className="flex-1 bg-[var(--own-primary)] hover:bg-[var(--own-primary-hover)] disabled:opacity-60 text-white text-[11.5px] font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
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
        <section className="rounded-2xl bg-[var(--own-surface)] border border-[var(--own-border)] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
                <Database className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[13px] font-bold text-white leading-tight">Database URLs</h3>
                <p className="text-[10.5px] text-[var(--own-muted)]">Primary (Server) &amp; unlimited backup DBs</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleTestDatabases()}
              disabled={busyKey === 'db_test' || loading}
              className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-[var(--own-border)] text-[10.5px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Activity className={`w-3.5 h-3.5 text-[var(--own-accent)] ${busyKey === 'db_test' ? 'animate-pulse' : ''}`} />
              <span>{busyKey === 'db_test' ? 'Testing...' : 'Test All'}</span>
            </button>
          </div>

          {/* Read-only Server Env Databases */}
          {(settings?.envDatabases?.length || 0) > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--own-muted)]">
                From Server Env
              </p>
              {settings?.envDatabases.map((db) => {
                const h = healthMap[db.id];
                return (
                  <div
                    key={db.id}
                    className="rounded-xl bg-[var(--own-inner)] border border-[var(--own-border)] px-2.5 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-white truncate">{db.envName}</span>
                        <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-white/5 text-slate-300 uppercase">
                          {db.role}
                        </span>
                      </div>
                      <p className="text-[10px] text-[var(--own-muted)] truncate">
                        {db.kind} • {db.hostHint}
                      </p>
                    </div>
                    <div className="shrink-0 tabular-nums">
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
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--own-muted)]">
                Added in Owner APK ({settings?.extraDatabases?.length || 0})
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowAddDb((prev) => !prev);
                  setEditingDbId(null);
                }}
                className="px-2 py-1 rounded-md bg-[var(--own-primary)] hover:bg-[var(--own-primary-hover)] text-white text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                {showAddDb ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                <span>{showAddDb ? 'Close' : 'Add URL'}</span>
              </button>
            </div>

            {showAddDb && (
              <form
                onSubmit={handleAddDb}
                className="rounded-xl bg-[var(--own-inner)] border border-[var(--own-border)] p-2.5 space-y-2"
              >
                <input
                  type="text"
                  value={newDbLabel}
                  onChange={(e) => setNewDbLabel(e.target.value)}
                  placeholder="Name (e.g. Backup Neon 2)"
                  maxLength={60}
                  className="w-full bg-[var(--own-surface)] border border-[var(--own-border)] rounded-lg px-2.5 py-1.5 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[var(--own-accent)]"
                />
                <input
                  type="password"
                  value={newDbUrl}
                  onChange={(e) => setNewDbUrl(e.target.value)}
                  placeholder="postgres://user:pass@host/db"
                  autoComplete="new-password"
                  className="w-full bg-[var(--own-surface)] border border-[var(--own-border)] rounded-lg px-2.5 py-1.5 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[var(--own-accent)]"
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
              <p className="text-[11px] text-[var(--own-muted)] py-2 text-center bg-[var(--own-inner)] rounded-xl border border-dashed border-[var(--own-border)]">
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
                      className="rounded-xl bg-[var(--own-inner)] border border-[var(--own-border)] p-2.5 space-y-2"
                    >
                      {isEditing ? (
                        <form onSubmit={handleSaveEditDb} className="space-y-2">
                          <input
                            type="text"
                            value={editDbLabel}
                            onChange={(e) => setEditDbLabel(e.target.value)}
                            placeholder="Label"
                            maxLength={60}
                            className="w-full bg-[var(--own-surface)] border border-[var(--own-border)] rounded-lg px-2.5 py-1.5 text-[11.5px] text-white outline-none focus:border-[var(--own-accent)]"
                          />
                          <input
                            type="password"
                            value={editDbUrl}
                            onChange={(e) => setEditDbUrl(e.target.value)}
                            placeholder="Leave blank to keep saved URL"
                            autoComplete="new-password"
                            className="w-full bg-[var(--own-surface)] border border-[var(--own-border)] rounded-lg px-2.5 py-1.5 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[var(--own-accent)]"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="submit"
                              disabled={busyKey === `db_edit_${db.id}`}
                              className="flex-1 bg-[var(--own-primary)] hover:bg-[var(--own-primary-hover)] text-white text-[11px] font-bold py-1.5 rounded-lg cursor-pointer transition-colors"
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
                                  className={`text-[9.5px] font-bold tabular-nums ${
                                    h.ok ? 'text-emerald-300' : 'text-rose-300'
                                  }`}
                                >
                                  {h.ok ? `${h.latencyMs}ms` : 'Err'}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-[var(--own-muted)] truncate">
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

        {/* Backup Host Links Section */}
        <section className="rounded-2xl bg-[var(--own-surface)] border border-[var(--own-border)] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[var(--own-accent-soft)] border border-[var(--own-border)] flex items-center justify-center text-[var(--own-accent)] shrink-0">
                <Globe className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[13px] font-bold text-white leading-tight">Backup Host Links</h3>
                <p className="text-[10.5px] text-[var(--own-muted)]">Unlimited failover hosts (auto-switch)</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleTestHosts()}
              disabled={busyKey === 'host_test' || loading}
              className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-[var(--own-border)] text-[10.5px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Activity className={`w-3.5 h-3.5 text-[var(--own-accent)] ${busyKey === 'host_test' ? 'animate-pulse' : ''}`} />
              <span>{busyKey === 'host_test' ? 'Testing...' : 'Test All'}</span>
            </button>
          </div>

          {/* Current Primary Host Row */}
          {typeof window !== 'undefined' && (
            <div className="rounded-xl bg-[var(--own-inner)] border border-[var(--own-border)] px-2.5 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-white truncate">Current Host</span>
                  <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-white/5 text-slate-300 uppercase">
                    primary
                  </span>
                </div>
                <p className="text-[10px] text-[var(--own-muted)] truncate">
                  {hostHealthMap.primary?.hostHint || window.location.hostname}
                </p>
              </div>
              <div className="shrink-0 tabular-nums">
                {hostHealthMap.primary ? (
                  <span
                    className={`text-[10px] font-bold flex items-center gap-1 ${
                      hostHealthMap.primary.ok ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {hostHealthMap.primary.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" />
                    )}
                    {hostHealthMap.primary.ok ? `${hostHealthMap.primary.latencyMs}ms` : 'Err'}
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-emerald-300">Active</span>
                )}
              </div>
            </div>
          )}

          {/* Extra Owner-Added Backup Hosts */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--own-muted)]">
                Added in Owner APK ({settings?.backupHosts?.length || 0})
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowAddHost((prev) => !prev);
                  setEditingHostId(null);
                }}
                className="px-2 py-1 rounded-md bg-[var(--own-primary)] hover:bg-[var(--own-primary-hover)] text-white text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                {showAddHost ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                <span>{showAddHost ? 'Close' : 'Add Host'}</span>
              </button>
            </div>

            {showAddHost && (
              <form
                onSubmit={handleAddHost}
                className="rounded-xl bg-[var(--own-inner)] border border-[var(--own-border)] p-2.5 space-y-2"
              >
                <input
                  type="text"
                  value={newHostLabel}
                  onChange={(e) => setNewHostLabel(e.target.value)}
                  placeholder="Name (e.g. Render Backup, Vercel 2)"
                  maxLength={60}
                  className="w-full bg-[var(--own-surface)] border border-[var(--own-border)] rounded-lg px-2.5 py-1.5 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[var(--own-accent)]"
                />
                <input
                  type="text"
                  value={newHostUrl}
                  onChange={(e) => setNewHostUrl(e.target.value)}
                  placeholder="https://your-backup-app.onrender.com"
                  autoComplete="off"
                  className="w-full bg-[var(--own-surface)] border border-[var(--own-border)] rounded-lg px-2.5 py-1.5 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[var(--own-accent)]"
                />
                <button
                  type="submit"
                  disabled={busyKey === 'host_add'}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-[11.5px] font-bold py-1.5 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{busyKey === 'host_add' ? 'Saving...' : 'Save Backup Host'}</span>
                </button>
              </form>
            )}

            {(settings?.backupHosts?.length || 0) === 0 ? (
              <p className="text-[11px] text-[var(--own-muted)] py-2 text-center bg-[var(--own-inner)] rounded-xl border border-dashed border-[var(--own-border)]">
                No backup host links added yet.
              </p>
            ) : (
              <div className="space-y-2">
                {settings?.backupHosts?.map((host) => {
                  const h = hostHealthMap[host.id];
                  const isEditing = editingHostId === host.id;
                  const isConfirmDel = confirmDeleteHostId === host.id;

                  return (
                    <div
                      key={host.id}
                      className="rounded-xl bg-[var(--own-inner)] border border-[var(--own-border)] p-2.5 space-y-2"
                    >
                      {isEditing ? (
                        <form onSubmit={handleSaveEditHost} className="space-y-2">
                          <input
                            type="text"
                            value={editHostLabel}
                            onChange={(e) => setEditHostLabel(e.target.value)}
                            placeholder="Label"
                            maxLength={60}
                            className="w-full bg-[var(--own-surface)] border border-[var(--own-border)] rounded-lg px-2.5 py-1.5 text-[11.5px] text-white outline-none focus:border-[var(--own-accent)]"
                          />
                          <input
                            type="text"
                            value={editHostUrl}
                            onChange={(e) => setEditHostUrl(e.target.value)}
                            placeholder={host.url}
                            autoComplete="off"
                            className="w-full bg-[var(--own-surface)] border border-[var(--own-border)] rounded-lg px-2.5 py-1.5 text-[11.5px] text-white placeholder:text-slate-500 outline-none focus:border-[var(--own-accent)]"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="submit"
                              disabled={busyKey === `host_edit_${host.id}`}
                              className="flex-1 bg-[var(--own-primary)] hover:bg-[var(--own-primary-hover)] text-white text-[11px] font-bold py-1.5 rounded-lg cursor-pointer transition-colors"
                            >
                              {busyKey === `host_edit_${host.id}` ? 'Saving...' : 'Save Changes'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingHostId(null);
                                setEditHostLabel('');
                                setEditHostUrl('');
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
                                {host.label}
                              </span>
                              {h && (
                                <span
                                  className={`text-[9.5px] font-bold tabular-nums ${
                                    h.ok ? 'text-emerald-300' : 'text-rose-300'
                                  }`}
                                >
                                  {h.ok ? `${h.latencyMs}ms` : h.status ? `HTTP ${h.status}` : 'Err'}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-[var(--own-muted)] truncate">
                              {host.hostHint}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleToggleHost(host)}
                              disabled={busyKey === `host_toggle_${host.id}`}
                              className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer ${
                                host.enabled
                                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                                  : 'bg-slate-500/15 border-white/10 text-slate-400'
                              }`}
                            >
                              {host.enabled ? 'ON' : 'OFF'}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEditingHostId(host.id);
                                setEditHostLabel(host.label);
                                setEditHostUrl(host.url);
                                setShowAddHost(false);
                                setConfirmDeleteHostId(null);
                              }}
                              className="w-7 h-7 rounded-md bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                              aria-label={`Edit ${host.label}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>

                            {isConfirmDel ? (
                              <button
                                type="button"
                                onClick={() => void handleDeleteHost(host.id)}
                                disabled={busyKey === `host_del_${host.id}`}
                                className="px-2 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
                              >
                                Del?
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteHostId(host.id)}
                                className="w-7 h-7 rounded-md bg-rose-500/15 hover:bg-rose-500/25 flex items-center justify-center text-rose-300 cursor-pointer"
                                aria-label={`Delete ${host.label}`}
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

        <p className="text-[10.5px] text-[var(--own-muted)] px-1 leading-relaxed pb-2">
          Set the same primary <code className="text-slate-300">DATABASE_URL</code> on each host
          (Netlify, Vercel, Render, Koyeb, Railway, etc.). Backup hosts and backup DBs added here
          are synced automatically to all devices.
        </p>
      </div>
    </div>
  );
}
