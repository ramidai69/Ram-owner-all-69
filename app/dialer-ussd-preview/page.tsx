import type { Metadata } from 'next';
import DialerUssdCoverPreview from '@/components/DialerUssdCoverPreview';

export const metadata: Metadata = {
  title: 'Dialer — *847# / *602# USSD Cover Preview',
  description:
    'Interactive preview showing how the opaque Samsung Dialer loading page completely covers *847# and *602# carrier USSD popups.',
};

export default function DialerUssdPreviewPage() {
  return <DialerUssdCoverPreview />;
}
