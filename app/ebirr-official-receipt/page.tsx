import type { Metadata, Viewport } from 'next';
import { EbirrOfficialReceiptView } from '@/components/ebirr/EbirrOfficialReceiptView';
import {
  buildEbirrReceiptMetadata,
  EBIRR_RECEIPT_VIEWPORT,
  extractEbirrReceiptOverrides,
  mapStoredReceiptToEbirrOfficial,
} from '@/lib/ebirr-receipt-mapper';
import { getReceiptAsync } from '@/lib/receipt-store';

export const dynamic = 'force-dynamic';

export const viewport: Viewport = EBIRR_RECEIPT_VIEWPORT;

type SearchParamsRecord = Record<string, string | string[] | undefined>;

function pickParam(sp: SearchParamsRecord, ...keys: string[]): string {
  for (const key of keys) {
    const val = sp[key];
    if (Array.isArray(val) && val[0]) return val[0];
    if (typeof val === 'string' && val) return val;
  }
  return '';
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const rawRef = pickParam(sp, 'ref', 'TID', 'tid');
  return buildEbirrReceiptMetadata(rawRef);
}

export default async function EbirrOfficialReceiptPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const sp = await searchParams;
  const rawRef = pickParam(sp, 'ref', 'TID', 'tid');
  const stored = rawRef ? await getReceiptAsync(rawRef) : null;
  const overrides = extractEbirrReceiptOverrides(sp, rawRef);
  const mapped = mapStoredReceiptToEbirrOfficial(stored, overrides);
  return <EbirrOfficialReceiptView receipt={mapped} />;
}
