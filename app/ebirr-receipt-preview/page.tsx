import type { Metadata } from 'next';
import EbirrReceiptPreview from '@/components/ebirr-preview/screens/EbirrReceiptPreview';

export const metadata: Metadata = {
  title: 'Ebirr — Receipt Preview',
  description: 'Exact Ebirr Transaction details receipt preview.',
};

export default function EbirrReceiptPreviewPage() {
  return <EbirrReceiptPreview />;
}
