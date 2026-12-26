import type { Metadata } from 'next';
import EbirrPreviewApp from '@/components/ebirr-preview/EbirrPreviewApp';

export const metadata: Metadata = {
  title: 'Ebirr',
  description: 'Ebirr mobile wallet web & Android shell.',
};

export default function EbirrPage() {
  return <EbirrPreviewApp />;
}
