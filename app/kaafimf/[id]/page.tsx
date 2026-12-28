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

type SearchParamsRecord = Record<string, string | string[] | undefined>;

export const viewport: Viewport = EBIRR_RECEIPT_VIEWPORT;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParamsRecord>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const sp = await searchParams;
  const rawRef =
    decodeURIComponent(resolvedParams.id || '').trim() ||
    (typeof sp.ref === 'string' ? sp.ref.trim() : '') ||
    (typeof sp.TID === 'string' ? sp.TID.trim() : '');
  return buildEbirrReceiptMetadata(rawRef);
}

export default async function EbirrKaafimfReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParamsRecord>;
}) {
  const resolvedParams = await params;
  const sp = await searchParams;
  const rawRef = decodeURIComponent(resolvedParams.id || '').trim();
  const stored = rawRef ? await getReceiptAsync(rawRef) : null;
  const overrides = extractEbirrReceiptOverrides(sp, rawRef);
  const mapped = mapStoredReceiptToEbirrOfficial(stored, overrides);

  return <EbirrOfficialReceiptView receipt={mapped} />;
}
