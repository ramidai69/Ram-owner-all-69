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
const MAX_EXTRA_DBS = 20;
const MAX_TURN_URL_LEN = 800;
const MAX_FIELD_LEN = 240;
const MAX_DB_URL_LEN = 1200;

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

export interface RuntimeVariablesDoc extends Record<string, unknown> {
  configId: string;
  turn: StoredTurnConfig | null;
  extraDatabases: StoredExtraDatabase[];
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
  envDatabases: PublicEnvDatabaseSummary[];
  firestoreConfigured: boolean;
  updatedAtMs: number;
}

let cachedDoc: RuntimeVariablesDoc | null = null;
let cachedAtMs = 0;
let inflightLoad: Promise<RuntimeVariablesDoc> | null = null;

function emptyDoc(): RuntimeVariablesDoc {
  return {
    configId: SETTINGS_DOC_ID,
    turn: null,
    extraDatabases: [],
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

  return {
    configId: SETTINGS_DOC_ID,
    turn,
    extraDatabases,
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
