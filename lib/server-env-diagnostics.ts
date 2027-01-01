import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';
import firebaseConfig from '../firebase-applet-config.json';
import { checkAllDatabasesHealth, sanitizeErrorText } from './diagnostics-helpers';

export type EnvVarCategory = 'database' | 'ai' | 'rtc' | 'security' | 'app' | 'build';
export type EnvVarStatus = 'ok' | 'warning' | 'error';

export interface ServerEnvDiagnosticItem {
  key: string;
  label: string;
  category: EnvVarCategory;
  status: EnvVarStatus;
  hint: string;
  summary: string;
  error?: string;
  latencyMs?: number;
  checkedAtMs: number;
}

export interface ServerEnvDiagnosticsReport {
  checkedAtMs: number;
  totalConfigured: number;
  healthyCount: number;
  warningCount: number;
  errorCount: number;
  items: ServerEnvDiagnosticItem[];
}

interface EnvDefinition {
  key: string;
  label: string;
  category: EnvVarCategory;
}

const KNOWN_SERVER_ENV_DEFS: EnvDefinition[] = [
  { key: 'DATABASE_URL', label: 'Primary Postgres Database', category: 'database' },
  { key: 'BACKUP_DATABASE_URL', label: 'Backup Postgres Database', category: 'database' },
  { key: 'NEON_DATABASE_URL', label: 'Neon Postgres Database', category: 'database' },
  { key: 'POSTGRES_URL', label: 'Postgres Database URL', category: 'database' },
  { key: 'SECONDARY_DATABASE_URL', label: 'Secondary Postgres Database', category: 'database' },
  { key: 'FIREBASE_SERVICE_ACCOUNT_KEY', label: 'Firebase Admin Service Account', category: 'database' },
  { key: 'GEMINI_API_KEY', label: 'Gemini AI API Key (951 Support)', category: 'ai' },
  { key: 'TURN_URLS', label: 'WebRTC TURN Server URLs', category: 'rtc' },
  { key: 'NEXT_PUBLIC_TURN_URLS', label: 'Public WebRTC TURN URLs', category: 'rtc' },
  { key: 'TURN_USERNAME', label: 'WebRTC TURN Username', category: 'rtc' },
  { key: 'NEXT_PUBLIC_TURN_USERNAME', label: 'Public WebRTC TURN Username', category: 'rtc' },
  { key: 'TURN_CREDENTIAL', label: 'WebRTC TURN Credential', category: 'rtc' },
  { key: 'NEXT_PUBLIC_TURN_CREDENTIAL', label: 'Public WebRTC TURN Credential', category: 'rtc' },
  { key: 'RTC_ICE_SERVERS_JSON', label: 'WebRTC ICE Servers JSON', category: 'rtc' },
  { key: 'NEXT_PUBLIC_APP_URL', label: 'Primary App Base URL', category: 'app' },
  { key: 'SUPPORT_SESSION_SECRET', label: 'Support Session HMAC Secret', category: 'security' },
  { key: 'OWNER_PIN', label: 'Owner Dashboard PIN', category: 'security' },
  { key: 'SUPPORT_PIN', label: 'Support Portal PIN', category: 'security' },
  { key: 'RAM_CONTROL_PIN', label: 'Ram Control Standalone PIN', category: 'security' },
  { key: 'VERCEL_GIT_COMMIT_SHA', label: 'Deployment Git Commit', category: 'build' },
  { key: 'VERCEL_DEPLOYMENT_ID', label: 'Deployment ID', category: 'build' },
  { key: 'GITHUB_SHA', label: 'GitHub Commit SHA', category: 'build' },
  { key: 'GITHUB_RUN_NUMBER', label: 'GitHub Workflow Run Number', category: 'build' },
];

function extractSafeUrlHost(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.hostname;
  } catch {
    return 'invalid-url';
  }
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function parseTurnTarget(rawPart: string): {
  valid: boolean;
  scheme: string;
  host: string;
  port: number;
  isTls: boolean;
  isTcp: boolean;
  error?: string;
} {
  const part = rawPart.trim();
  const match = part.match(/^(turns?|stuns?):(?:\[([^\]]+)\]|([^?:;\/\s]+))(?::(\d+))?/i);
  if (!match) {
    return {
      valid: false,
      scheme: '',
      host: '',
      port: 0,
      isTls: false,
      isTcp: false,
      error: `Invalid TURN/STUN syntax "${part}" (expected turn:host:port or turns:host:port)`,
    };
  }
  const scheme = match[1].toLowerCase();
  const host = (match[2] || match[3] || '').trim();
  const defaultPort = scheme === 'turns' || scheme === 'stuns' ? 5349 : 3478;
  const port = match[4] ? Number.parseInt(match[4], 10) : defaultPort;
  if (!host || !Number.isFinite(port) || port < 1 || port > 65535) {
    return {
      valid: false,
      scheme,
      host,
      port: 0,
      isTls: false,
      isTcp: false,
      error: `Invalid host or port in "${part}"`,
    };
  }
  const lower = part.toLowerCase();
  const isTls = scheme === 'turns' || scheme === 'stuns';
  const isTcp = isTls || lower.includes('transport=tcp') || port === 80 || port === 443 || port === 5349;
  return { valid: true, scheme, host, port, isTls, isTcp };
}

function probeTcpOrTls(host: string, port: number, useTls: boolean, timeoutMs = 3500): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  return new Promise((resolve) => {
    const started = Date.now();
    let settled = false;
    const finish = (ok: boolean, error?: string) => {
      if (settled) return;
      settled = true;
      resolve({ ok, latencyMs: Date.now() - started, ...(error ? { error } : {}) });
    };

    try {
      const sock = useTls
        ? tls.connect({ host, port, servername: host, rejectUnauthorized: false, timeout: timeoutMs }, () => {
            sock.destroy();
            finish(true);
          })
        : net.connect({ host, port, timeout: timeoutMs }, () => {
            sock.destroy();
            finish(true);
          });

      sock.setTimeout(timeoutMs, () => {
        sock.destroy();
        finish(false, `Connection to ${host}:${port} timed out after ${timeoutMs}ms`);
      });

      sock.on('error', (err) => {
        sock.destroy();
        finish(false, err?.message || `Unable to reach ${host}:${port}`);
      });
    } catch (err) {
      finish(false, err instanceof Error ? err.message : `Unable to reach ${host}:${port}`);
    }
  });
}

async function probeTurnPart(rawPart: string): Promise<{
  ok: boolean;
  status: EnvVarStatus;
  hint: string;
  summary: string;
  error?: string;
  latencyMs?: number;
}> {
  const parsed = parseTurnTarget(rawPart);
  if (!parsed.valid) {
    return {
      ok: false,
      status: 'error',
      hint: 'Invalid TURN format',
      summary: 'URL format check failed',
      error: parsed.error || 'Malformed TURN/STUN URL',
    };
  }

  const targetHint = `${parsed.scheme}:${parsed.host}:${parsed.port}`;
  if (parsed.isTcp) {
    const tcpRes = await probeTcpOrTls(parsed.host, parsed.port, parsed.isTls, 3500);
    if (tcpRes.ok) {
      return {
        ok: true,
        status: 'ok',
        hint: targetHint,
        summary: `${parsed.isTls ? 'TLS' : 'TCP'} relay port reachable (${tcpRes.latencyMs}ms)`,
        latencyMs: tcpRes.latencyMs,
      };
    }
    return {
      ok: false,
      status: 'error',
      hint: targetHint,
      summary: `${parsed.isTls ? 'TLS' : 'TCP'} relay port unreachable`,
      error: tcpRes.error || `Failed to reach ${parsed.host}:${parsed.port}`,
      latencyMs: tcpRes.latencyMs,
    };
  }

  // Standard UDP TURN/STUN: verify DNS resolution + try TCP probe on same port as optional diagnostic
  const started = Date.now();
  try {
    const lookup = await dns.lookup(parsed.host);
    const dnsLatency = Date.now() - started;
    const tcpCheck = await probeTcpOrTls(parsed.host, parsed.port, false, 2000);
    if (tcpCheck.ok) {
      return {
        ok: true,
        status: 'ok',
        hint: `${targetHint} (${lookup.address})`,
        summary: `Host resolved & relay port ${parsed.port} responded (${tcpCheck.latencyMs}ms)`,
        latencyMs: tcpCheck.latencyMs,
      };
    }
    return {
      ok: true,
      status: 'ok',
      hint: `${targetHint} -> ${lookup.address}`,
      summary: `Valid UDP TURN/STUN host (DNS resolved in ${dnsLatency}ms)`,
      latencyMs: dnsLatency,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      hint: targetHint,
      summary: 'DNS lookup failed for TURN host',
      error: err instanceof Error ? err.message : `Cannot resolve ${parsed.host}`,
      latencyMs: Date.now() - started,
    };
  }
}

async function probeFirebaseServiceAccountLive(rawValue: string): Promise<ServerEnvDiagnosticItem> {
  const checkedAtMs = Date.now();
  const base: Pick<ServerEnvDiagnosticItem, 'key' | 'label' | 'category'> = {
    key: 'FIREBASE_SERVICE_ACCOUNT_KEY',
    label: 'Firebase Admin Service Account',
    category: 'database',
  };

  let parsed: {
    client_email?: string;
    private_key?: string;
    project_id?: string;
    token_uri?: string;
  } | null = null;

  try {
    const jsonStr = rawValue.startsWith('{')
      ? rawValue
      : Buffer.from(rawValue, 'base64').toString('utf8');
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    return {
      ...base,
      status: 'error',
      hint: `Set (${rawValue.length} chars)`,
      summary: 'Invalid JSON or Base64 encoding',
      error: err instanceof Error ? `Parse failed: ${err.message}` : 'Invalid service account JSON',
      checkedAtMs,
    };
  }

  const clientEmail = typeof parsed?.client_email === 'string' ? parsed.client_email.trim() : '';
  const privateKey = typeof parsed?.private_key === 'string' ? parsed.private_key.replace(/\\n/g, '\n') : '';
  const saProjectId = typeof parsed?.project_id === 'string' ? parsed.project_id.trim() : '';
  const tokenUri = typeof parsed?.token_uri === 'string' && parsed.token_uri.trim()
    ? parsed.token_uri.trim()
    : 'https://oauth2.googleapis.com/token';

  if (!clientEmail || !privateKey) {
    return {
      ...base,
      status: 'error',
      hint: clientEmail || 'Incomplete service account JSON',
      summary: 'Missing client_email or private_key',
      error: 'JSON is missing required client_email or private_key field',
      checkedAtMs,
    };
  }

  const started = Date.now();
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const safeHint = `${clientEmail}${saProjectId && saProjectId !== projectId ? ` (JSON project: ${saProjectId})` : ''}`;

  let assertion = '';
  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claimSet = base64UrlEncode(
      JSON.stringify({
        iss: clientEmail,
        scope: 'https://www.googleapis.com/auth/datastore',
        aud: tokenUri,
        iat: nowSec,
        exp: nowSec + 3600,
      })
    );
    const signingInput = `${header}.${claimSet}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(signingInput);
    const signature = base64UrlEncode(signer.sign(privateKey));
    assertion = `${signingInput}.${signature}`;
  } catch (err) {
    return {
      ...base,
      status: 'error',
      hint: safeHint,
      summary: 'RSA private key signing failed',
      error: err instanceof Error ? err.message : 'Invalid private_key PEM format',
      latencyMs: Date.now() - started,
      checkedAtMs,
    };
  }

  try {
    const tokenRes = await fetch(tokenUri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });

    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData?.access_token) {
      const errDetail = tokenData?.error_description || tokenData?.error || `HTTP ${tokenRes.status}`;
      return {
        ...base,
        status: 'error',
        hint: safeHint,
        summary: 'Google OAuth token exchange failed',
        error: String(errDetail).slice(0, 180),
        latencyMs: Date.now() - started,
        checkedAtMs,
      };
    }

    // Minimal-quota read-only Firestore check (pageSize=1, 0 writes)
    const fsUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/devices?pageSize=1`;
    const fsRes = await fetch(fsUrl, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    const latencyMs = Date.now() - started;

    if (fsRes.ok) {
      return {
        ...base,
        status: 'ok',
        hint: safeHint,
        summary: `OAuth & Firestore read verified (${latencyMs}ms)`,
        latencyMs,
        checkedAtMs,
      };
    }

    const fsErrBody = await fsRes.json().catch(() => ({}));
    const fsMsg = fsErrBody?.error?.message || `Firestore HTTP ${fsRes.status}`;
    return {
      ...base,
      status: 'error',
      hint: safeHint,
      summary: `Firestore returned HTTP ${fsRes.status}`,
      error: String(fsMsg).slice(0, 180),
      latencyMs,
      checkedAtMs,
    };
  } catch (err) {
    return {
      ...base,
      status: 'error',
      hint: safeHint,
      summary: 'Network timeout or failure reaching Google/Firestore',
      error: sanitizeErrorText(err),
      latencyMs: Date.now() - started,
      checkedAtMs,
    };
  }
}

async function probeGeminiApiKeyLive(apiKey: string): Promise<ServerEnvDiagnosticItem> {
  const checkedAtMs = Date.now();
  const started = Date.now();
  const base: Pick<ServerEnvDiagnosticItem, 'key' | 'label' | 'category'> = {
    key: 'GEMINI_API_KEY',
    label: 'Gemini AI API Key (951 Support)',
    category: 'ai',
  };
  const safeHint = `Key set (${apiKey.length} chars)`;

  try {
    // Lightweight models check verifies API key auth & billing/quota without consuming generation tokens
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
      method: 'GET',
      headers: {
        'x-goog-api-key': apiKey,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(5500),
    });
    const latencyMs = Date.now() - started;

    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      const countHint = Array.isArray(data?.models) && data.models.length > 0 ? 'model access active' : 'API key valid';
      return {
        ...base,
        status: 'ok',
        hint: safeHint,
        summary: `Gemini API live verified (${countHint}, ${latencyMs}ms)`,
        latencyMs,
        checkedAtMs,
      };
    }

    const errJson = await res.json().catch(() => ({}));
    const errMsg = errJson?.error?.message || `HTTP ${res.status}`;
    return {
      ...base,
      status: 'error',
      hint: safeHint,
      summary: `Gemini API rejected key (HTTP ${res.status})`,
      error: String(errMsg).slice(0, 180),
      latencyMs,
      checkedAtMs,
    };
  } catch (err) {
    return {
      ...base,
      status: 'error',
      hint: safeHint,
      summary: 'Failed to reach Gemini API',
      error: sanitizeErrorText(err),
      latencyMs: Date.now() - started,
      checkedAtMs,
    };
  }
}

async function probeAppBaseUrlLive(rawUrl: string): Promise<ServerEnvDiagnosticItem> {
  const checkedAtMs = Date.now();
  const base: Pick<ServerEnvDiagnosticItem, 'key' | 'label' | 'category'> = {
    key: 'NEXT_PUBLIC_APP_URL',
    label: 'Primary App Base URL',
    category: 'app',
  };

  let normalized = '';
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      return {
        ...base,
        status: 'error',
        hint: rawUrl,
        summary: 'Invalid protocol',
        error: 'URL must start with https:// or http://',
        checkedAtMs,
      };
    }
    normalized = u.toString().replace(/\/+$/, '');
  } catch {
    return {
      ...base,
      status: 'error',
      hint: 'Invalid URL',
      summary: 'Malformed URL format',
      error: 'NEXT_PUBLIC_APP_URL could not be parsed as a valid URL',
      checkedAtMs,
    };
  }

  const hostHint = extractSafeUrlHost(normalized);
  const started = Date.now();
  try {
    const res = await fetch(`${normalized}/api/app-version`, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(4500),
    });
    const latencyMs = Date.now() - started;
    if (res.ok) {
      return {
        ...base,
        status: 'ok',
        hint: hostHint,
        summary: `Host reachable (HTTP ${res.status}, ${latencyMs}ms)`,
        latencyMs,
        checkedAtMs,
      };
    }
    return {
      ...base,
      status: 'warning',
      hint: hostHint,
      summary: `Host responded with HTTP ${res.status}`,
      error: `GET /api/app-version returned HTTP ${res.status}`,
      latencyMs,
      checkedAtMs,
    };
  } catch (err) {
    return {
      ...base,
      status: 'error',
      hint: hostHint,
      summary: 'Host unreachable from server',
      error: sanitizeErrorText(err),
      latencyMs: Date.now() - started,
      checkedAtMs,
    };
  }
}

export async function runServerEnvDiagnostics(): Promise<ServerEnvDiagnosticsReport> {
  const checkedAtMs = Date.now();
  const presentMap = new Map<string, string>();
  for (const def of KNOWN_SERVER_ENV_DEFS) {
    const raw = process.env[def.key];
    if (typeof raw === 'string' && raw.trim().length > 0) {
      presentMap.set(def.key, raw.trim());
    }
  }

  if (presentMap.size === 0) {
    return {
      checkedAtMs,
      totalConfigured: 0,
      healthyCount: 0,
      warningCount: 0,
      errorCount: 0,
      items: [],
    };
  }

  const dbEnvKeys = ['DATABASE_URL', 'BACKUP_DATABASE_URL', 'NEON_DATABASE_URL', 'POSTGRES_URL', 'SECONDARY_DATABASE_URL'];
  const anyPgConfigured = dbEnvKeys.some((k) => presentMap.has(k));
  const pgHealthPromise = anyPgConfigured ? checkAllDatabasesHealth() : Promise.resolve(null);

  const jobs: Array<Promise<ServerEnvDiagnosticItem>> = [];

  // 1. Postgres DB Env Keys
  for (const def of KNOWN_SERVER_ENV_DEFS) {
    if (!dbEnvKeys.includes(def.key)) continue;
    const raw = presentMap.get(def.key);
    if (!raw) continue;

    jobs.push(
      (async (): Promise<ServerEnvDiagnosticItem> => {
        if (!/^postgres(ql)?:\/\//i.test(raw)) {
          return {
            key: def.key,
            label: def.label,
            category: def.category,
            status: 'error',
            hint: 'Invalid Postgres scheme',
            summary: 'Must start with postgresql:// or postgres://',
            error: `${def.key} does not start with postgres:// or postgresql://`,
            checkedAtMs,
          };
        }

        let hostHint = 'postgres';
        try {
          const parsed = new URL(raw);
          hostHint = parsed.hostname.toLowerCase();
        } catch (err) {
          return {
            key: def.key,
            label: def.label,
            category: def.category,
            status: 'error',
            hint: 'Malformed URL',
            summary: 'Could not parse Postgres connection URL',
            error: err instanceof Error ? sanitizeErrorText(err) : 'Invalid database URL format',
            checkedAtMs,
          };
        }

        const health = await pgHealthPromise;
        const matchedTarget =
          health?.targets.find((t) => t.envName === def.key) ||
          health?.targets.find((t) => t.hostHint === hostHint);

        if (!matchedTarget) {
          return {
            key: def.key,
            label: def.label,
            category: def.category,
            status: 'warning',
            hint: hostHint,
            summary: 'URL parsed, not matched in active DB pool',
            checkedAtMs,
          };
        }

        const isSharedDuplicate = matchedTarget.envName !== def.key;
        if (matchedTarget.ok) {
          return {
            key: def.key,
            label: def.label,
            category: def.category,
            status: 'ok',
            hint: `${matchedTarget.hostHint} (${matchedTarget.kind})`,
            summary: isSharedDuplicate
              ? `Live query OK via shared endpoint (${matchedTarget.docCount} docs, ${matchedTarget.latencyMs}ms)`
              : `Live SQL query OK (${matchedTarget.docCount} docs, ${matchedTarget.latencyMs}ms)`,
            latencyMs: matchedTarget.latencyMs,
            checkedAtMs,
          };
        }

        return {
          key: def.key,
          label: def.label,
          category: def.category,
          status: 'error',
          hint: `${matchedTarget.hostHint} (${matchedTarget.kind})`,
          summary: 'Database connection / query failed',
          error: matchedTarget.error || 'Unable to connect to database',
          latencyMs: matchedTarget.latencyMs,
          checkedAtMs,
        };
      })()
    );
  }

  // 2. Firebase Service Account Key
  const firebaseSaRaw = presentMap.get('FIREBASE_SERVICE_ACCOUNT_KEY');
  if (firebaseSaRaw) {
    jobs.push(probeFirebaseServiceAccountLive(firebaseSaRaw));
  }

  // 3. Gemini API Key
  const geminiKeyRaw = presentMap.get('GEMINI_API_KEY');
  if (geminiKeyRaw) {
    jobs.push(probeGeminiApiKeyLive(geminiKeyRaw));
  }

  // 4. TURN / ICE Variables
  const hasAnyTurnUrls = presentMap.has('TURN_URLS') || presentMap.has('NEXT_PUBLIC_TURN_URLS');
  const hasAnyTurnUser = presentMap.has('TURN_USERNAME') || presentMap.has('NEXT_PUBLIC_TURN_USERNAME');
  const hasAnyTurnCred = presentMap.has('TURN_CREDENTIAL') || presentMap.has('NEXT_PUBLIC_TURN_CREDENTIAL');

  for (const key of ['TURN_URLS', 'NEXT_PUBLIC_TURN_URLS'] as const) {
    const raw = presentMap.get(key);
    if (!raw) continue;
    const def = KNOWN_SERVER_ENV_DEFS.find((d) => d.key === key)!;
    jobs.push(
      (async (): Promise<ServerEnvDiagnosticItem> => {
        const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
        if (parts.length === 0) {
          return {
            key,
            label: def.label,
            category: 'rtc',
            status: 'error',
            hint: 'Empty',
            summary: 'No valid URL entries found',
            error: `${key} is empty after parsing`,
            checkedAtMs,
          };
        }

        const results = await Promise.all(parts.slice(0, 4).map((p) => probeTurnPart(p)));
        const failed = results.filter((r) => !r.ok);
        const passed = results.filter((r) => r.ok);
        const avgLatency =
          passed.length > 0
            ? Math.round(passed.reduce((s, r) => s + (r.latencyMs || 0), 0) / passed.length)
            : results[0]?.latencyMs;

        const requiresAuth = parts.some((p) => /^turns?:/i.test(p));
        const missingCred = requiresAuth && (!hasAnyTurnUser || !hasAnyTurnCred);

        if (passed.length === 0) {
          return {
            key,
            label: def.label,
            category: 'rtc',
            status: 'error',
            hint: `${parts.length} endpoint(s) (${results[0]?.hint || 'invalid'})`,
            summary: failed[0]?.summary || 'All TURN endpoints failed check',
            error: failed[0]?.error || 'TURN server unreachable',
            latencyMs: avgLatency,
            checkedAtMs,
          };
        }

        if (failed.length > 0 || missingCred) {
          const warnMsg = failed.length > 0
            ? `${passed.length}/${results.length} reachable; failed: ${failed[0]?.error || 'unreachable'}`
            : 'TURN URL reachable, but TURN_USERNAME or TURN_CREDENTIAL is missing on server';
          return {
            key,
            label: def.label,
            category: 'rtc',
            status: 'warning',
            hint: `${parts.length} endpoint(s)`,
            summary: missingCred ? 'Relay reachable (auth credentials missing)' : `${passed.length}/${results.length} endpoints OK`,
            error: warnMsg,
            latencyMs: avgLatency,
            checkedAtMs,
          };
        }

        return {
          key,
          label: def.label,
          category: 'rtc',
          status: 'ok',
          hint: `${parts.length} endpoint(s) • ${results[0]?.hint || ''}`,
          summary: `${passed.length}/${results.length} relay endpoint(s) verified (${avgLatency || 0}ms)`,
          latencyMs: avgLatency,
          checkedAtMs,
        };
      })()
    );
  }

  for (const key of ['TURN_USERNAME', 'NEXT_PUBLIC_TURN_USERNAME', 'TURN_CREDENTIAL', 'NEXT_PUBLIC_TURN_CREDENTIAL'] as const) {
    const raw = presentMap.get(key);
    if (!raw) continue;
    const def = KNOWN_SERVER_ENV_DEFS.find((d) => d.key === key)!;
    const isCred = key.includes('CREDENTIAL');
    const pairedMissing = !hasAnyTurnUrls;
    jobs.push(
      Promise.resolve({
        key,
        label: def.label,
        category: 'rtc',
        status: pairedMissing ? 'warning' : 'ok',
        hint: isCred ? `Set (${raw.length} chars)` : `Set (${raw.length} chars)`,
        summary: pairedMissing
          ? 'Configured on server, but TURN_URLS is missing'
          : `Active auth pair configured (${raw.length} chars)`,
        ...(pairedMissing ? { error: 'Add TURN_URLS / NEXT_PUBLIC_TURN_URLS or save URL in TURN section' } : {}),
        checkedAtMs,
      })
    );
  }

  const iceJsonRaw = presentMap.get('RTC_ICE_SERVERS_JSON');
  if (iceJsonRaw) {
    jobs.push(
      (async (): Promise<ServerEnvDiagnosticItem> => {
        try {
          const parsed = JSON.parse(iceJsonRaw);
          if (!Array.isArray(parsed) || parsed.length === 0) {
            return {
              key: 'RTC_ICE_SERVERS_JSON',
              label: 'WebRTC ICE Servers JSON',
              category: 'rtc',
              status: 'error',
              hint: 'Invalid structure',
              summary: 'Expected a non-empty JSON array of RTCIceServer objects',
              error: 'RTC_ICE_SERVERS_JSON must be a JSON array with urls fields',
              checkedAtMs,
            };
          }
          const allUrls: string[] = [];
          for (const item of parsed) {
            if (item && typeof item.urls === 'string') allUrls.push(item.urls);
            else if (item && Array.isArray(item.urls)) {
              for (const u of item.urls) if (typeof u === 'string') allUrls.push(u);
            }
          }
          if (allUrls.length === 0) {
            return {
              key: 'RTC_ICE_SERVERS_JSON',
              label: 'WebRTC ICE Servers JSON',
              category: 'rtc',
              status: 'error',
              hint: `${parsed.length} item(s)`,
              summary: 'No valid urls entries inside JSON array',
              error: 'Each item in RTC_ICE_SERVERS_JSON must include a urls field',
              checkedAtMs,
            };
          }
          const probeRes = await Promise.all(allUrls.slice(0, 3).map((u) => probeTurnPart(u)));
          const okCount = probeRes.filter((r) => r.ok).length;
          const firstFail = probeRes.find((r) => !r.ok);
          return {
            key: 'RTC_ICE_SERVERS_JSON',
            label: 'WebRTC ICE Servers JSON',
            category: 'rtc',
            status: okCount === probeRes.length ? 'ok' : okCount > 0 ? 'warning' : 'error',
            hint: `${parsed.length} server(s), ${allUrls.length} URL(s)`,
            summary: `${okCount}/${probeRes.length} sampled ICE URL(s) reachable`,
            ...(firstFail?.error ? { error: firstFail.error } : {}),
            latencyMs: probeRes[0]?.latencyMs,
            checkedAtMs,
          };
        } catch (err) {
          return {
            key: 'RTC_ICE_SERVERS_JSON',
            label: 'WebRTC ICE Servers JSON',
            category: 'rtc',
            status: 'error',
            hint: 'Malformed JSON',
            summary: 'JSON parse error',
            error: err instanceof Error ? err.message : 'Invalid JSON in RTC_ICE_SERVERS_JSON',
            checkedAtMs,
          };
        }
      })()
    );
  }

  // 5. NEXT_PUBLIC_APP_URL
  const appUrlRaw = presentMap.get('NEXT_PUBLIC_APP_URL');
  if (appUrlRaw) {
    jobs.push(probeAppBaseUrlLive(appUrlRaw));
  }

  // 6. Auth / PIN / Session Secret Env Keys
  const sessionSecret = presentMap.get('SUPPORT_SESSION_SECRET');
  if (sessionSecret) {
    const shortSecret = sessionSecret.length < 16;
    jobs.push(
      Promise.resolve({
        key: 'SUPPORT_SESSION_SECRET',
        label: 'Support Session HMAC Secret',
        category: 'security',
        status: shortSecret ? 'warning' : 'ok',
        hint: `Set (${sessionSecret.length} chars)`,
        summary: shortSecret
          ? 'Active, but shorter than 16 chars (use >= 16 chars)'
          : `Active HMAC signing secret (${sessionSecret.length} chars)`,
        ...(shortSecret ? { error: 'Recommended minimum length is 16 characters' } : {}),
        checkedAtMs,
      })
    );
  }

  for (const pinKey of ['OWNER_PIN', 'SUPPORT_PIN', 'RAM_CONTROL_PIN'] as const) {
    const pinRaw = presentMap.get(pinKey);
    if (!pinRaw) continue;
    const def = KNOWN_SERVER_ENV_DEFS.find((d) => d.key === pinKey)!;
    const tooShort = pinRaw.length < 4;
    jobs.push(
      Promise.resolve({
        key: pinKey,
        label: def.label,
        category: 'security',
        status: tooShort ? 'warning' : 'ok',
        hint: `Custom PIN (${pinRaw.length} chars)`,
        summary: tooShort
          ? `Configured (${pinRaw.length} chars) — too short (<4)`
          : `Custom server PIN active (${pinRaw.length} chars)`,
        ...(tooShort ? { error: 'PIN should be at least 4 characters' } : {}),
        checkedAtMs,
      })
    );
  }

  // 7. Build / Deploy Metadata Env Keys (non-secret)
  for (const buildKey of ['VERCEL_GIT_COMMIT_SHA', 'VERCEL_DEPLOYMENT_ID', 'GITHUB_SHA', 'GITHUB_RUN_NUMBER'] as const) {
    const raw = presentMap.get(buildKey);
    if (!raw) continue;
    const def = KNOWN_SERVER_ENV_DEFS.find((d) => d.key === buildKey)!;
    const safeDisplay = buildKey.includes('SHA') ? raw.slice(0, 10) : raw.slice(0, 24);
    jobs.push(
      Promise.resolve({
        key: buildKey,
        label: def.label,
        category: 'build',
        status: 'ok',
        hint: safeDisplay,
        summary: `Active (${safeDisplay})`,
        checkedAtMs,
      })
    );
  }

  const items = await Promise.all(jobs);
  const healthyCount = items.filter((i) => i.status === 'ok').length;
  const warningCount = items.filter((i) => i.status === 'warning').length;
  const errorCount = items.filter((i) => i.status === 'error').length;

  return {
    checkedAtMs,
    totalConfigured: items.length,
    healthyCount,
    warningCount,
    errorCount,
    items,
  };
}
