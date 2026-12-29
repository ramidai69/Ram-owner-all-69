import { NextRequest, NextResponse } from 'next/server';
import {
  ackPeerCredits,
  getCrossBrandPeerAccounts,
  getPeerAccountsForBrand,
  getPendingPeerCreditsForDevice,
} from '@/lib/owner-store';
import type { AppBrand } from '@/lib/owner-types';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-device-id',
  'Cache-Control': 'no-store',
};

function parseBrand(raw: unknown): AppBrand | null {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'cbebirr' || v === 'cbe') return 'cbebirr';
  if (v === 'ebirr') return 'ebirr';
  if (v === 'dashen') return 'dashen';
  return null;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const deviceId = String(
      searchParams.get('deviceId') || req.headers.get('x-device-id') || ''
    ).trim();
    const brand = parseBrand(searchParams.get('brand'));
    const includeCrossBrand = searchParams.get('includeCrossBrand') === '1';

    if (!deviceId || !brand) {
      return NextResponse.json(
        {
          success: false,
          error: 'deviceId and valid brand (cbebirr|ebirr|dashen) are required',
          peers: [],
          crossBrandPeers: [],
          incomingCredits: [],
        },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const [peers, crossBrandPeers, incomingCredits] = await Promise.all([
      getPeerAccountsForBrand(brand, deviceId),
      includeCrossBrand ? getCrossBrandPeerAccounts(brand, deviceId) : Promise.resolve([]),
      getPendingPeerCreditsForDevice(deviceId, brand),
    ]);

    return NextResponse.json(
      {
        success: true,
        deviceId,
        brand,
        peers,
        crossBrandPeers,
        incomingCredits,
        serverTimeMs: Date.now(),
      },
      { headers: CORS_HEADERS }
    );
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to load peer accounts',
        peers: [],
        crossBrandPeers: [],
        incomingCredits: [],
      },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const deviceId = String(body.deviceId || req.headers.get('x-device-id') || '').trim();
    if (!deviceId) {
      return NextResponse.json(
        { success: false, error: 'deviceId is required' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const action = String(body.action || '').trim().toLowerCase();
    if (action === 'ack') {
      const creditIds = Array.isArray(body.creditIds)
        ? body.creditIds.map((x: unknown) => String(x || '').trim()).filter(Boolean)
        : [];
      const acknowledged = await ackPeerCredits(deviceId, creditIds);
      return NextResponse.json(
        { success: true, deviceId, acknowledged },
        { headers: CORS_HEADERS }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Unsupported action' },
      { status: 400, headers: CORS_HEADERS }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Peer credit ack failed' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
