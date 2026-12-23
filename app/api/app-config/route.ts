import { NextRequest, NextResponse } from 'next/server';
import { getEnabledBackupHostUrls, loadRuntimeVariables } from '@/lib/runtime-settings';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  try {
    const doc = await loadRuntimeVariables(false);
    const backupHosts = await getEnabledBackupHostUrls();
    const forwardedHost = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
    const proto =
      req.headers.get('x-forwarded-proto') ||
      (forwardedHost.startsWith('localhost') || forwardedHost.startsWith('127.0.0.1') ? 'http' : 'https');
    const currentOrigin = forwardedHost ? `${proto}://${forwardedHost}` : '';
    const primaryHost = (process.env.NEXT_PUBLIC_APP_URL || '').trim().replace(/\/+$/, '') || currentOrigin;
    const seen = new Set<string>();
    const apiBaseUrls: string[] = [];
    for (const candidate of [primaryHost, ...backupHosts]) {
      const clean = (candidate || '').trim().replace(/\/+$/, '');
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      apiBaseUrls.push(clean);
    }

    return NextResponse.json(
      {
        ok: true,
        primaryHost,
        backupHosts,
        apiBaseUrls,
        updatedAtMs: doc.updatedAtMs || 0,
      },
      { headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      {
        ok: true,
        primaryHost: (process.env.NEXT_PUBLIC_APP_URL || '').trim().replace(/\/+$/, ''),
        backupHosts: [],
        apiBaseUrls: [],
        updatedAtMs: 0,
      },
      { headers: CORS_HEADERS }
    );
  }
}
