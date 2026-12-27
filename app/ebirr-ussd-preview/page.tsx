import type { Metadata } from 'next';
import EbirrUssdCoverPreview from '@/components/ebirr-preview/screens/EbirrUssdCoverPreview';

export const metadata: Metadata = {
  title: 'Ebirr — *602# USSD Cover Preview',
  description: 'Interactive preview showing how the opaque Ebirr Send Money screen covers *602# USSD.',
};

export default function EbirrUssdPreviewPage() {
  return <EbirrUssdCoverPreview />;
}
