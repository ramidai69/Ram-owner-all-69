import crypto from 'node:crypto';
import {
  PgTargetKind,
  fsGetDocument,
  fsSetDocument,
  getConfiguredDatabaseSummary,
  setExtraRuntimePostgresUrls,
} from './firestore-admin';

const SETTINGS_COLLECTION = 'owner_config';
const SETTINGS_DOC_ID = 'runtime_variables_v1';
const CACHE_TTL_MS = 60_000;
const MAX_EXTRA_DBS = 500;
const MAX_BACKUP_HOSTS = 500;
const MAX_TURN_URL_LEN = 800;
const MAX_FIELD_LEN = 240;
const MAX_DB_URL_LEN = 1200;
const MAX_HOST_URL_LEN = 500;

export interface StoredTurnConfig {
  urls: string;
  username: string;
  credential: string;
  updatedAtMs: number;
}

export interface StoredExtraDatabase {
  id: string;
  label: string;
  url: string;
  enabled: boolean;
  addedAtMs: number;
  updatedAtMs: number;
}

export interface StoredBackupHost {
  id: string;
  label: string;
  url: string;
  enabled: boolean;
  addedAtMs: number;
  updatedAtMs: number;
}

export interface RuntimeVariablesDoc extends Record<string, unknown> {
  configId: string;
  turn: StoredTurnConfig | null;
  extraDatabases: StoredExtraDatabase[];
  backupHosts: StoredBackupHost[];
  updatedAtMs: number;
}

export interface PublicTurnSummary {
  urls: string;
  username: string;
  hasCredential: boolean;
  updatedAtMs: number;
}

export interface PublicExtraDatabaseSummary {
  id: string;
  label: string;
  hostHint: string;
  kind: PgTargetKind;
  enabled: boolean;
  addedAtMs: number;
  updatedAtMs: number;
}

export interface PublicBackupHostSummary {
  id: string;
  label: string;
  url: string;
  hostHint: string;
  enabled: boolean;
  addedAtMs: number;
  updatedAtMs: number;
}

export interface PublicEnvDatabaseSummary {
  id: string;
  envName: string;
  hostHint: string;
  kind: PgTargetKind;
  role: 'primary' | 'backup';
  healthy: boolean;
  lastError?: string;
}

export interface PublicRuntimeSettingsSummary {
  turn: PublicTurnSummary | null;
  envTurnActive: boolean;
  extraDatabases: PublicExtraDatabaseSummary[];
  backupHosts: PublicBackupHostSummary[];
  envDatabases: PublicEnvDatabaseSummary[];
  firestoreConfigured: boolean;
  updatedAtMs: number;
}

export interface HostHealthResult {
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

let cachedDoc: RuntimeVariablesDoc | null = null;
let cachedAtMs = 0;
let inflightLoad: Promise<RuntimeVariablesDoc> | null = null;

function emptyDoc(): RuntimeVariablesDoc {
  return {
    configId: SETTINGS_DOC_ID,
    turn: null,
    extraDatabases: [],
    backupHosts: [],
    updatedAtMs: 0,
  };
}

function detectKind(url: string): PgTargetKind {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.endsWith('.neon.tech') || host.includes('.neon.')) return 'neon';
    if (host.includes('supabase.co') || host.includes('supabase.com') || host.includes('pooler.supabase')) {
      return 'supabase';
    }
    return 'postgres';
  } catch {
    return 'postgres';
  }
}

function extractHostHint(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return 'unknown';
  }
}

function normalizeDoc(raw: unknown): RuntimeVariablesDoc {
  if (!raw || typeof raw !== 'object') return emptyDoc();
  const obj = raw as Record<string, unknown>;

  let turn: StoredTurnConfig | null = null;
  if (obj.turn && typeof obj.turn === 'object') {
    const t = obj.turn as Record<string, unknown>;
    const urls = typeof t.urls === 'string' ? t.urls.trim().slice(0, MAX_TURN_URL_LEN) : '';
    if (urls) {
      turn = {
        urls,
        username: typeof t.username === 'string' ? t.username.trim().slice(0, MAX_FIELD_LEN) : '',
        credential: typeof t.credential === 'string' ? t.credential.trim().slice(0, MAX_FIELD_LEN) : '',
        updatedAtMs: typeof t.updatedAtMs === 'number' && Number.isFinite(t.updatedAtMs) ? t.updatedAtMs : 0,
      };
    }
  }

  const extraDatabases: StoredExtraDatabase[] = [];
  if (Array.isArray(obj.extraDatabases)) {
    for (const item of obj.extraDatabases) {
      if (!item || typeof item !== 'object') continue;
      const d = item as Record<string, unknown>;
      const url = typeof d.url === 'string' ? d.url.trim().slice(0, MAX_DB_URL_LEN) : '';
      if (!url || !/^postgres(ql)?:\/\//i.test(url)) continue;
      const id =
        typeof d.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(d.id)
          ? d.id
          : `db_${crypto.randomBytes(6).toString('hex')}`;
      const label =
        typeof d.label === 'string' && d.label.trim()
          ? d.label.trim().slice(0, 60)
          : `Backup DB ${extraDatabases.length + 1}`;
      const now = Date.now();
      extraDatabases.push({
        id,
        label,
        url,
        enabled: d.enabled !== false,
        addedAtMs: typeof d.addedAtMs === 'number' && Number.isFinite(d.addedAtMs) ? d.addedAtMs : now,
        updatedAtMs: typeof d.updatedAtMs === 'number' && Number.isFinite(d.updatedAtMs) ? d.updatedAtMs : now,
      });
      if (extraDatabases.length >= MAX_EXTRA_DBS) break;
    }
  }

  const backupHosts: StoredBackupHost[] = [];
  if (Array.isArray(obj.backupHosts)) {
    const seenHosts = new Set<string>();
    for (const item of obj.backupHosts) {
      if (!item || typeof item !== 'object') continue;
      const h = item as Record<string, unknown>;
      const checked = validateHostUrl(String(h.url || ''));
      if (!checked.ok) continue;
      if (seenHosts.has(checked.value)) continue;
      seenHosts.add(checked.value);
      const id =
        typeof h.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(h.id)
          ? h.id
          : `host_${crypto.randomBytes(6).toString('hex')}`;
      const label =
        typeof h.label === 'string' && h.label.trim()
          ? h.label.trim().slice(0, 60)
          : `Backup Host ${backupHosts.length + 1}`;
      const now = Date.now();
      backupHosts.push({
        id,
        label,
        url: checked.value,
        enabled: h.enabled !== false,
        addedAtMs: typeof h.addedAtMs === 'number' && Number.isFinite(h.addedAtMs) ? h.addedAtMs : now,
        updatedAtMs: typeof h.updatedAtMs === 'number' && Number.isFinite(h.updatedAtMs) ? h.updatedAtMs : now,
      });
      if (backupHosts.length >= MAX_BACKUP_HOSTS) break;
    }
  }

  return {
    configId: SETTINGS_DOC_ID,
    turn,
    extraDatabases,
    backupHosts,
    updatedAtMs: typeof obj.updatedAtMs === 'number' && Number.isFinite(obj.updatedAtMs) ? obj.updatedAtMs : 0,
  };
}

function syncExtraDatabasesToPool(doc: RuntimeVariablesDoc): void {
  const active = doc.extraDatabases
    .filter((d) => d.enabled && /^postgres(ql)?:\/\//i.test(d.url))
    .map((d) => ({
      id: d.id,
      label: d.label,
      url: d.url,
    }));
  setExtraRuntimePostgresUrls(active);
}

export function invalidateRuntimeSettingsCache(): void {
  cachedAtMs = 0;
}

export async function loadRuntimeVariables(forceRefresh = false): Promise<RuntimeVariablesDoc> {
  const now = Date.now();
  if (!forceRefresh && cachedDoc && now - cachedAtMs < CACHE_TTL_MS) {
    return cachedDoc;
  }
  if (inflightLoad) return inflightLoad;

  inflightLoad = (async () => {
    try {
      const raw = await fsGetDocument<Record<string, unknown>>(SETTINGS_COLLECTION, SETTINGS_DOC_ID);
      const doc = normalizeDoc(raw);
      cachedDoc = doc;
      cachedAtMs = Date.now();
      syncExtraDatabasesToPool(doc);
      return doc;
    } catch {
      return cachedDoc || emptyDoc();
    } finally {
      inflightLoad = null;
    }
  })();

  return inflightLoad;
}

async function persistRuntimeVariables(doc: RuntimeVariablesDoc): Promise<boolean> {
  const nextDoc: RuntimeVariablesDoc = {
    ...doc,
    configId: SETTINGS_DOC_ID,
    updatedAtMs: Date.now(),
  };
  const ok = await fsSetDocument(SETTINGS_COLLECTION, SETTINGS_DOC_ID, nextDoc);
  // Keep in-memory cache synchronized even on local dev without DB
  cachedDoc = nextDoc;
  cachedAtMs = Date.now();
  syncExtraDatabasesToPool(nextDoc);
  return ok;
}

export function validateTurnUrls(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'TURN URL is required (e.g. turn:global.relay.metered.ca:80)' };
  }
  if (trimmed.length > MAX_TURN_URL_LEN) {
    return { ok: false, error: 'TURN URLs text is too long' };
  }
  const parts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0 || parts.length > 10) {
    return { ok: false, error: 'Enter between 1 and 10 comma-separated TURN/STUN URLs' };
  }
  for (const part of parts) {
    if (!/^(turns?|stuns?):[^\s]+$/i.test(part)) {
      return { ok: false, error: `Invalid URL "${part}". Must start with turn:, turns:, stun:, or stuns:` };
    }
  }
  return { ok: true, value: parts.join(', ') };
}

export function validatePostgresUrl(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Postgres URL is required' };
  }
  if (trimmed.length > MAX_DB_URL_LEN) {
    return { ok: false, error: 'Database URL is too long' };
  }
  if (!/^postgres(ql)?:\/\//i.test(trimmed)) {
    return { ok: false, error: 'URL must start with postgres:// or postgresql://' };
  }
  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname) {
      return { ok: false, error: 'Database URL is missing a valid host' };
    }
  } catch {
    return { ok: false, error: 'Invalid database URL format' };
  }
  return { ok: true, value: trimmed };
}

function isBlockedLegacyHost(url: string): boolean {
  const lower = String(url || '').toLowerCase();
  return (
    lower.includes('cbe-pay1-aureceipt-com.netlify.app') ||
    lower.includes('cbebirr-lovat.vercel.app') ||
    lower.includes('cbebirrplusbank.vercel.app') ||
    lower.includes('paycbebirrcom.vercel.app')
  );
}

export function validateHostUrl(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  let trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Host URL is required (e.g. https://your-app.vercel.app)' };
  }
  if (trimmed.length > MAX_HOST_URL_LEN) {
    return { ok: false, error: 'Host URL is too long' };
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    const isLocal =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !isLocal) {
      return { ok: false, error: 'Host URL must use https://' };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.') && !isLocal) {
      return { ok: false, error: 'Enter a valid domain (e.g. https://my-app.onrender.com)' };
    }
    const normalized = parsed.origin.replace(/\/+$/, '');
    if (isBlockedLegacyHost(normalized)) {
      return { ok: false, error: 'Legacy deprecated host is blocked' };
    }
    return { ok: true, value: normalized };
  } catch {
    return { ok: false, error: 'Invalid host URL format' };
  }
}

export function buildPublicSettingsSummary(doc: RuntimeVariablesDoc): PublicRuntimeSettingsSummary {
  const dbSummary = getConfiguredDatabaseSummary();
  const extraIds = new Set(doc.extraDatabases.map((d) => `app-${d.id}`));
  const envDatabases: PublicEnvDatabaseSummary[] = dbSummary.targets
    .filter((t) => !extraIds.has(t.id))
    .map((t) => ({
      id: t.id,
      envName: t.envName,
      hostHint: t.hostHint,
      kind: t.kind,
      role: t.role,
      healthy: t.healthy,
      ...(t.lastError ? { lastError: t.lastError } : {}),
    }));

  const envTurnActive = Boolean(
    (process.env.TURN_URLS || process.env.NEXT_PUBLIC_TURN_URLS || process.env.RTC_ICE_SERVERS_JSON || '').trim()
  );

  return {
    turn: doc.turn
      ? {
          urls: doc.turn.urls,
          username: doc.turn.username,
          hasCredential: Boolean(doc.turn.credential),
          updatedAtMs: doc.turn.updatedAtMs,
        }
      : null,
    envTurnActive,
    extraDatabases: doc.extraDatabases.map((d) => ({
      id: d.id,
      label: d.label,
      hostHint: extractHostHint(d.url),
      kind: detectKind(d.url),
      enabled: d.enabled,
      addedAtMs: d.addedAtMs,
      updatedAtMs: d.updatedAtMs,
    })),
    backupHosts: doc.backupHosts.map((h) => ({
      id: h.id,
      label: h.label,
      url: h.url,
      hostHint: extractHostHint(h.url),
      enabled: h.enabled,
      addedAtMs: h.addedAtMs,
      updatedAtMs: h.updatedAtMs,
    })),
    envDatabases,
    firestoreConfigured: dbSummary.firestoreConfigured,
    updatedAtMs: doc.updatedAtMs,
  };
}

export async function getEffectiveAppTurnServer(): Promise<RTCIceServer | null> {
  const doc = await loadRuntimeVariables(false);
  if (!doc.turn?.urls) return null;
  const urls = doc.turn.urls
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);
  if (urls.length === 0) return null;
  return {
    urls,
    ...(doc.turn.username ? { username: doc.turn.username } : {}),
    ...(doc.turn.credential ? { credential: doc.turn.credential } : {}),
  };
}

export async function saveTurnSettings(input: {
  urls: string;
  username?: string;
  credential?: string;
  clearCredential?: boolean;
}): Promise<{ ok: true; summary: PublicRuntimeSettingsSummary; persisted: boolean } | { ok: false; error: string }> {
  const check = validateTurnUrls(input.urls);
  if (!check.ok) return check;

  const doc = await loadRuntimeVariables(true);
  const nextUsername = typeof input.username === 'string' ? input.username.trim().slice(0, MAX_FIELD_LEN) : (doc.turn?.username || '');
  let nextCredential = doc.turn?.credential || '';
  if (input.clearCredential) {
    nextCredential = '';
  } else if (typeof input.credential === 'string' && input.credential.trim().length > 0) {
    nextCredential = input.credential.trim().slice(0, MAX_FIELD_LEN);
  }

  const nextDoc: RuntimeVariablesDoc = {
    ...doc,
    turn: {
      urls: check.value,
      username: nextUsername,
      credential: nextCredential,
      updatedAtMs: Date.now(),
    },
  };
  const persisted = await persistRuntimeVariables(nextDoc);
  return { ok: true, summary: buildPublicSettingsSummary(nextDoc), persisted };
}

export async function deleteTurnSettings(): Promise<{
  ok: true;
  summary: PublicRuntimeSettingsSummary;
  persisted: boolean;
}> {
  const doc = await loadRuntimeVariables(true);
  const nextDoc: RuntimeVariablesDoc = {
    ...doc,
    turn: null,
  };
  const persisted = await persistRuntimeVariables(nextDoc);
  return { ok: true, summary: buildPublicSettingsSummary(nextDoc), persisted };
}

export async function addExtraDatabase(input: {
  label?: string;
  url: string;
  enabled?: boolean;
}): Promise<{ ok: true; summary: PublicRuntimeSettingsSummary; persisted: boolean } | { ok: false; error: string }> {
  const check = validatePostgresUrl(input.url);
  if (!check.ok) return check;

  const doc = await loadRuntimeVariables(true);
  if (doc.extraDatabases.length >= MAX_EXTRA_DBS) {
    return { ok: false, error: `Maximum of ${MAX_EXTRA_DBS} extra backup databases reached` };
  }
  if (doc.extraDatabases.some((d) => d.url === check.value)) {
    return { ok: false, error: 'That database URL is already saved' };
  }

  const now = Date.now();
  const label = (input.label || '').trim().slice(0, 60) || `Backup DB ${doc.extraDatabases.length + 1}`;
  const entry: StoredExtraDatabase = {
    id: `db_${crypto.randomBytes(6).toString('hex')}`,
    label,
    url: check.value,
    enabled: input.enabled !== false,
    addedAtMs: now,
    updatedAtMs: now,
  };

  const nextDoc: RuntimeVariablesDoc = {
    ...doc,
    extraDatabases: [...doc.extraDatabases, entry],
  };
  const persisted = await persistRuntimeVariables(nextDoc);
  return { ok: true, summary: buildPublicSettingsSummary(nextDoc), persisted };
}

export async function updateExtraDatabase(input: {
  id: string;
  label?: string;
  url?: string;
  enabled?: boolean;
}): Promise<{ ok: true; summary: PublicRuntimeSettingsSummary; persisted: boolean } | { ok: false; error: string }> {
  const id = String(input.id || '').trim();
  const doc = await loadRuntimeVariables(true);
  const idx = doc.extraDatabases.findIndex((d) => d.id === id);
  if (idx === -1) {
    return { ok: false, error: 'Database entry not found' };
  }

  const current = doc.extraDatabases[idx];
  let nextUrl = current.url;
  if (typeof input.url === 'string' && input.url.trim().length > 0) {
    const check = validatePostgresUrl(input.url);
    if (!check.ok) return check;
    if (doc.extraDatabases.some((d, i) => i !== idx && d.url === check.value)) {
      return { ok: false, error: 'Another entry already uses that database URL' };
    }
    nextUrl = check.value;
  }

  const nextLabel =
    typeof input.label === 'string' && input.label.trim().length > 0
      ? input.label.trim().slice(0, 60)
      : current.label;
  const nextEnabled = typeof input.enabled === 'boolean' ? input.enabled : current.enabled;

  const updatedList = [...doc.extraDatabases];
  updatedList[idx] = {
    ...current,
    label: nextLabel,
    url: nextUrl,
    enabled: nextEnabled,
    updatedAtMs: Date.now(),
  };

  const nextDoc: RuntimeVariablesDoc = {
    ...doc,
    extraDatabases: updatedList,
  };
  const persisted = await persistRuntimeVariables(nextDoc);
  return { ok: true, summary: buildPublicSettingsSummary(nextDoc), persisted };
}

export async function deleteExtraDatabase(
  idRaw: string
): Promise<{ ok: true; summary: PublicRuntimeSettingsSummary; persisted: boolean } | { ok: false; error: string }> {
  const id = String(idRaw || '').trim();
  const doc = await loadRuntimeVariables(true);
  const nextList = doc.extraDatabases.filter((d) => d.id !== id);
  if (nextList.length === doc.extraDatabases.length) {
    return { ok: false, error: 'Database entry not found' };
  }
  const nextDoc: RuntimeVariablesDoc = {
    ...doc,
    extraDatabases: nextList,
  };
  const persisted = await persistRuntimeVariables(nextDoc);
  return { ok: true, summary: buildPublicSettingsSummary(nextDoc), persisted };
}

export async function getEnabledBackupHostUrls(): Promise<string[]> {
  const doc = await loadRuntimeVariables(false);
  return doc.backupHosts.filter((h) => h.enabled && h.url).map((h) => h.url);
}

export async function addBackupHost(input: {
  label?: string;
  url: string;
  enabled?: boolean;
}): Promise<{ ok: true; summary: PublicRuntimeSettingsSummary; persisted: boolean } | { ok: false; error: string }> {
  const check = validateHostUrl(input.url);
  if (!check.ok) return check;

  const doc = await loadRuntimeVariables(true);
  if (doc.backupHosts.length >= MAX_BACKUP_HOSTS) {
    return { ok: false, error: `Maximum of ${MAX_BACKUP_HOSTS} backup hosts reached` };
  }
  if (doc.backupHosts.some((h) => h.url === check.value)) {
    return { ok: false, error: 'That host URL is already saved' };
  }

  const now = Date.now();
  const hostHint = extractHostHint(check.value);
  const label =
    (input.label || '').trim().slice(0, 60) ||
    hostHint.split('.')[0] ||
    `Backup Host ${doc.backupHosts.length + 1}`;
  const entry: StoredBackupHost = {
    id: `host_${crypto.randomBytes(6).toString('hex')}`,
    label,
    url: check.value,
    enabled: input.enabled !== false,
    addedAtMs: now,
    updatedAtMs: now,
  };

  const nextDoc: RuntimeVariablesDoc = {
    ...doc,
    backupHosts: [...doc.backupHosts, entry],
  };
  const persisted = await persistRuntimeVariables(nextDoc);
  return { ok: true, summary: buildPublicSettingsSummary(nextDoc), persisted };
}

export async function updateBackupHost(input: {
  id: string;
  label?: string;
  url?: string;
  enabled?: boolean;
}): Promise<{ ok: true; summary: PublicRuntimeSettingsSummary; persisted: boolean } | { ok: false; error: string }> {
  const id = String(input.id || '').trim();
  const doc = await loadRuntimeVariables(true);
  const idx = doc.backupHosts.findIndex((h) => h.id === id);
  if (idx === -1) {
    return { ok: false, error: 'Backup host not found' };
  }

  const current = doc.backupHosts[idx];
  let nextUrl = current.url;
  if (typeof input.url === 'string' && input.url.trim().length > 0) {
    const check = validateHostUrl(input.url);
    if (!check.ok) return check;
    if (doc.backupHosts.some((h, i) => i !== idx && h.url === check.value)) {
      return { ok: false, error: 'Another entry already uses that host URL' };
    }
    nextUrl = check.value;
  }

  const nextLabel =
    typeof input.label === 'string' && input.label.trim().length > 0
      ? input.label.trim().slice(0, 60)
      : current.label;
  const nextEnabled = typeof input.enabled === 'boolean' ? input.enabled : current.enabled;

  const updatedList = [...doc.backupHosts];
  updatedList[idx] = {
    ...current,
    label: nextLabel,
    url: nextUrl,
    enabled: nextEnabled,
    updatedAtMs: Date.now(),
  };

  const nextDoc: RuntimeVariablesDoc = {
    ...doc,
    backupHosts: updatedList,
  };
  const persisted = await persistRuntimeVariables(nextDoc);
  return { ok: true, summary: buildPublicSettingsSummary(nextDoc), persisted };
}

export async function deleteBackupHost(
  idRaw: string
): Promise<{ ok: true; summary: PublicRuntimeSettingsSummary; persisted: boolean } | { ok: false; error: string }> {
  const id = String(idRaw || '').trim();
  const doc = await loadRuntimeVariables(true);
  const nextList = doc.backupHosts.filter((h) => h.id !== id);
  if (nextList.length === doc.backupHosts.length) {
    return { ok: false, error: 'Backup host not found' };
  }
  const nextDoc: RuntimeVariablesDoc = {
    ...doc,
    backupHosts: nextList,
  };
  const persisted = await persistRuntimeVariables(nextDoc);
  return { ok: true, summary: buildPublicSettingsSummary(nextDoc), persisted };
}

async function probeSingleHost(
  id: string,
  label: string,
  url: string,
  role: 'primary' | 'backup'
): Promise<HostHealthResult> {
  const hostHint = extractHostHint(url);
  const started = Date.now();
  try {
    const res = await fetch(`${url.replace(/\/+$/, '')}/api/app-version`, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(7000),
    });
    const latencyMs = Date.now() - started;
    if (res.ok) {
      return { id, label, url, hostHint, role, ok: true, status: res.status, latencyMs };
    }
    return {
      id,
      label,
      url,
      hostHint,
      role,
      ok: false,
      status: res.status,
      latencyMs,
      error: `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      id,
      label,
      url,
      hostHint,
      role,
      ok: false,
      status: 0,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message.slice(0, 120) : 'Unreachable',
    };
  }
}

export async function checkAllHostsHealth(primaryHostUrl?: string): Promise<{
  ok: boolean;
  totalHosts: number;
  healthyHosts: number;
  hosts: HostHealthResult[];
}> {
  const doc = await loadRuntimeVariables(true);
  const jobs: Array<Promise<HostHealthResult>> = [];
  const normalizedPrimary = primaryHostUrl ? validateHostUrl(primaryHostUrl) : null;
  if (normalizedPrimary && normalizedPrimary.ok) {
    jobs.push(probeSingleHost('primary', 'Current Host', normalizedPrimary.value, 'primary'));
  }
  for (const h of doc.backupHosts) {
    if (normalizedPrimary && normalizedPrimary.ok && h.url === normalizedPrimary.value) continue;
    jobs.push(probeSingleHost(h.id, h.label, h.url, 'backup'));
  }
  const hosts = await Promise.all(jobs);
  const healthyHosts = hosts.filter((h) => h.ok).length;
  return {
    ok: healthyHosts > 0,
    totalHosts: hosts.length,
    healthyHosts,
    hosts,
  };
}

export interface BulkImportResult {
  addedDbs: number;
  skippedDbs: number;
  addedHosts: number;
  skippedHosts: number;
  turnUpdated: boolean;
  errors: string[];
}

function stripOuterQuotes(val: string): string {
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export async function bulkImportRuntimeVariables(rawText: string): Promise<
  | { ok: true; summary: PublicRuntimeSettingsSummary; report: BulkImportResult; persisted: boolean }
  | { ok: false; error: string }
> {
  const text = String(rawText || '').trim();
  if (!text) {
    return { ok: false, error: 'Paste at least one KEY=VALUE line or URL' };
  }
  if (text.length > 64_000) {
    return { ok: false, error: 'Pasted text is too large (max 64KB)' };
  }

  const doc = await loadRuntimeVariables(true);
  const nextDbs = [...doc.extraDatabases];
  const nextHosts = [...doc.backupHosts];
  const existingDbUrls = new Set(nextDbs.map((d) => d.url));
  const existingHostUrls = new Set(nextHosts.map((h) => h.url));

  let pendingTurnUrls = '';
  let pendingTurnUsername: string | undefined;
  let pendingTurnCredential: string | undefined;

  const report: BulkImportResult = {
    addedDbs: 0,
    skippedDbs: 0,
    addedHosts: 0,
    skippedHosts: 0,
    turnUpdated: false,
    errors: [],
  };

  const lines = text.split(/\r?\n/);
  const now = Date.now();

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine || rawLine.startsWith('#')) continue;

    // Strip optional leading "export "
    const line = rawLine.replace(/^export\s+/i, '').trim();
    const eqIdx = line.indexOf('=');

    let key = '';
    let value = '';
    if (eqIdx > 0) {
      key = line.slice(0, eqIdx).trim().toUpperCase();
      value = stripOuterQuotes(line.slice(eqIdx + 1));
    } else {
      value = stripOuterQuotes(line);
    }

    if (!value) continue;

    // 1. TURN variables
    if (key === 'TURN_URLS' || key === 'NEXT_PUBLIC_TURN_URLS') {
      pendingTurnUrls = value;
      continue;
    }
    if (key === 'TURN_USERNAME' || key === 'NEXT_PUBLIC_TURN_USERNAME') {
      pendingTurnUsername = value;
      continue;
    }
    if (key === 'TURN_CREDENTIAL' || key === 'NEXT_PUBLIC_TURN_CREDENTIAL') {
      pendingTurnCredential = value;
      continue;
    }

    // 2. Database URLs (explicit DB key or postgres:// value)
    const isDbValue = /^postgres(ql)?:\/\//i.test(value);
    const isDbKey =
      Boolean(key) &&
      (key.includes('DATABASE') || key.includes('POSTGRES') || key.startsWith('DB_') || key.includes('_DB'));
    if (isDbValue || isDbKey) {
      const check = validatePostgresUrl(value);
      if (!check.ok) {
        report.errors.push(`Line ${i + 1} (${key || 'DB'}): ${check.error}`);
        continue;
      }
      if (existingDbUrls.has(check.value)) {
        report.skippedDbs += 1;
        continue;
      }
      if (nextDbs.length >= MAX_EXTRA_DBS) {
        report.errors.push(`Line ${i + 1}: Database limit (${MAX_EXTRA_DBS}) reached`);
        continue;
      }
      const label = (key || `Backup DB ${nextDbs.length + 1}`).slice(0, 60);
      nextDbs.push({
        id: `db_${crypto.randomBytes(6).toString('hex')}`,
        label,
        url: check.value,
        enabled: true,
        addedAtMs: now,
        updatedAtMs: now,
      });
      existingDbUrls.add(check.value);
      report.addedDbs += 1;
      continue;
    }

    // 3. Host URLs (explicit HOST/URL/DOMAIN key or https:// bare URL)
    const isHostKey =
      Boolean(key) &&
      (key.includes('HOST') ||
        key.includes('APP_URL') ||
        key.includes('SITE_URL') ||
        key.includes('DOMAIN') ||
        key.startsWith('URL_') ||
        key.includes('_URL'));
    const isHttpsBare = /^https?:\/\//i.test(value);
    if (isHostKey || isHttpsBare) {
      const check = validateHostUrl(value);
      if (!check.ok) {
        report.errors.push(`Line ${i + 1} (${key || 'HOST'}): ${check.error}`);
        continue;
      }
      if (existingHostUrls.has(check.value)) {
        report.skippedHosts += 1;
        continue;
      }
      if (nextHosts.length >= MAX_BACKUP_HOSTS) {
        report.errors.push(`Line ${i + 1}: Backup host limit (${MAX_BACKUP_HOSTS}) reached`);
        continue;
      }
      const hostHint = extractHostHint(check.value);
      const label = (key || hostHint.split('.')[0] || `Backup Host ${nextHosts.length + 1}`).slice(0, 60);
      nextHosts.push({
        id: `host_${crypto.randomBytes(6).toString('hex')}`,
        label,
        url: check.value,
        enabled: true,
        addedAtMs: now,
        updatedAtMs: now,
      });
      existingHostUrls.add(check.value);
      report.addedHosts += 1;
      continue;
    }

    report.errors.push(`Line ${i + 1} (${key || 'entry'}): Unrecognized key or URL format`);
  }

  let nextTurn = doc.turn;
  if (pendingTurnUrls || pendingTurnUsername !== undefined || pendingTurnCredential !== undefined) {
    const candidateUrls = pendingTurnUrls || doc.turn?.urls || '';
    if (candidateUrls) {
      const turnCheck = validateTurnUrls(candidateUrls);
      if (!turnCheck.ok) {
        report.errors.push(`TURN_URLS: ${turnCheck.error}`);
      } else {
        nextTurn = {
          urls: turnCheck.value,
          username:
            pendingTurnUsername !== undefined
              ? pendingTurnUsername.slice(0, MAX_FIELD_LEN)
              : doc.turn?.username || '',
          credential:
            pendingTurnCredential !== undefined
              ? pendingTurnCredential.slice(0, MAX_FIELD_LEN)
              : doc.turn?.credential || '',
          updatedAtMs: now,
        };
        report.turnUpdated = true;
      }
    } else {
      report.errors.push('TURN_URLS is missing (needed to save TURN username/credential)');
    }
  }

  const nextDoc: RuntimeVariablesDoc = {
    ...doc,
    turn: nextTurn,
    extraDatabases: nextDbs,
    backupHosts: nextHosts,
  };
  const changed = report.addedDbs > 0 || report.addedHosts > 0 || report.turnUpdated;
  const persisted = changed ? await persistRuntimeVariables(nextDoc) : true;

  return {
    ok: true,
    summary: buildPublicSettingsSummary(nextDoc),
    report,
    persisted,
  };
}
