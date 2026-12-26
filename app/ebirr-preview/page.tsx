import type { Metadata } from 'next';
import EbirrPreviewApp from '@/components/ebirr-preview/EbirrPreviewApp';

export const metadata: Metadata = {
  title: 'Ebirr — Full Design Preview',
  description: 'Full imported Ebirr UI preview from ramidai69/Ebirr.',
};

export default function EbirrPreviewPage() {
  return <EbirrPreviewApp />;
}
