import { NextRequest, NextResponse } from 'next/server';
import { OWNER_PIN } from '@/lib/owner-types';
import { checkAllDatabasesHealth } from '@/lib/firestore-admin';
import {
  addBackupHost,
  addExtraDatabase,
  buildPublicSettingsSummary,
  bulkImportRuntimeVariables,
  checkAllHostsHealth,
  deleteBackupHost,
  deleteExtraDatabase,
  deleteTurnSettings,
  loadRuntimeVariables,
  saveTurnSettings,
  updateBackupHost,
  updateExtraDatabase,
} from '@/lib/runtime-settings';
import { runServerEnvDiagnostics } from '@/lib/server-env-diagnostics';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-owner-pin',
  'Cache-Control': 'no-store',
};

function isAuthorized(req: NextRequest, bodyPin?: unknown): boolean {
  const headerPin = req.headers.get('x-owner-pin') || '';
  const queryPin = new URL(req.url).searchParams.get('pin') || '';
  return headerPin === OWNER_PIN || queryPin === OWNER_PIN || bodyPin === OWNER_PIN;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401, headers: CORS_HEADERS }
    );
  }
  try {
    const doc = await loadRuntimeVariables(true);
    return NextResponse.json(
      { success: true, settings: buildPublicSettingsSummary(doc) },
      { headers: CORS_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Failed to load settings' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    if (!isAuthorized(req, body.ownerPin)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401, headers: CORS_HEADERS }
      );
    }

    const action = String(body.action || '');

    if (action === 'save_turn') {
      const result = await saveTurnSettings({
        urls: String(body.urls || ''),
        username: typeof body.username === 'string' ? body.username : undefined,
        credential: typeof body.credential === 'string' ? body.credential : undefined,
        clearCredential: body.clearCredential === true,
      });
      if (!result.ok) {
        return NextResponse.json(
          { success: false, error: result.error },
          { status: 400, headers: CORS_HEADERS }
        );
      }
      return NextResponse.json(
        { success: true, settings: result.summary, persisted: result.persisted },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'delete_turn') {
      const result = await deleteTurnSettings();
      return NextResponse.json(
        { success: true, settings: result.summary, persisted: result.persisted },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'add_database') {
      const result = await addExtraDatabase({
        label: typeof body.label === 'string' ? body.label : undefined,
        url: String(body.url || ''),
        enabled: body.enabled !== false,
      });
      if (!result.ok) {
        return NextResponse.json(
          { success: false, error: result.error },
          { status: 400, headers: CORS_HEADERS }
        );
      }
      return NextResponse.json(
        { success: true, settings: result.summary, persisted: result.persisted },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'update_database') {
      const result = await updateExtraDatabase({
        id: String(body.id || ''),
        label: typeof body.label === 'string' ? body.label : undefined,
        url: typeof body.url === 'string' ? body.url : undefined,
        enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
      });
      if (!result.ok) {
        return NextResponse.json(
          { success: false, error: result.error },
          { status: 400, headers: CORS_HEADERS }
        );
      }
      return NextResponse.json(
        { success: true, settings: result.summary, persisted: result.persisted },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'delete_database') {
      const result = await deleteExtraDatabase(String(body.id || ''));
      if (!result.ok) {
        return NextResponse.json(
          { success: false, error: result.error },
          { status: 404, headers: CORS_HEADERS }
        );
      }
      return NextResponse.json(
        { success: true, settings: result.summary, persisted: result.persisted },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'test_databases') {
      await loadRuntimeVariables(false);
      const health = await checkAllDatabasesHealth();
      return NextResponse.json(
        { success: true, health },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'add_host') {
      const result = await addBackupHost({
        label: typeof body.label === 'string' ? body.label : undefined,
        url: String(body.url || ''),
        enabled: body.enabled !== false,
      });
      if (!result.ok) {
        return NextResponse.json(
          { success: false, error: result.error },
          { status: 400, headers: CORS_HEADERS }
        );
      }
      return NextResponse.json(
        { success: true, settings: result.summary, persisted: result.persisted },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'update_host') {
      const result = await updateBackupHost({
        id: String(body.id || ''),
        label: typeof body.label === 'string' ? body.label : undefined,
        url: typeof body.url === 'string' ? body.url : undefined,
        enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
      });
      if (!result.ok) {
        return NextResponse.json(
          { success: false, error: result.error },
          { status: 400, headers: CORS_HEADERS }
        );
      }
      return NextResponse.json(
        { success: true, settings: result.summary, persisted: result.persisted },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'delete_host') {
      const result = await deleteBackupHost(String(body.id || ''));
      if (!result.ok) {
        return NextResponse.json(
          { success: false, error: result.error },
          { status: 404, headers: CORS_HEADERS }
        );
      }
      return NextResponse.json(
        { success: true, settings: result.summary, persisted: result.persisted },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'test_hosts') {
      const forwardedHost = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
      const proto = req.headers.get('x-forwarded-proto') || (forwardedHost.startsWith('localhost') || forwardedHost.startsWith('127.0.0.1') ? 'http' : 'https');
      const primaryUrl =
        typeof body.primaryHost === 'string' && body.primaryHost.trim()
          ? body.primaryHost.trim()
          : forwardedHost
            ? `${proto}://${forwardedHost}`
            : process.env.NEXT_PUBLIC_APP_URL || '';
      const health = await checkAllHostsHealth(primaryUrl);
      return NextResponse.json(
        { success: true, health },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'bulk_import') {
      const result = await bulkImportRuntimeVariables(String(body.text || ''));
      if (!result.ok) {
        return NextResponse.json(
          { success: false, error: result.error },
          { status: 400, headers: CORS_HEADERS }
        );
      }
      return NextResponse.json(
        {
          success: true,
          settings: result.summary,
          report: result.report,
          persisted: result.persisted,
        },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'check_env_diagnostics') {
      await loadRuntimeVariables(false);
      const diagnostics = await runServerEnvDiagnostics();
      return NextResponse.json(
        { success: true, diagnostics },
        { headers: CORS_HEADERS }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Unsupported action' },
      { status: 400, headers: CORS_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Settings request failed' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
