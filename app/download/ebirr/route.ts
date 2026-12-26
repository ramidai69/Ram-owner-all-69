import { readApkMeta, serveApkResponse } from '@/lib/apkDownload';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function getEbirrVersionTag(): string {
  const meta = readApkMeta();
  const sha = (meta?.ebirrApkSha256 || meta?.ebirrStamp || meta?.webStamp || '').slice(0, 12);
  return sha ? `${meta?.ebirrVersionCode || meta?.cbeVersionCode || 'v'}-${sha}` : String(Date.now());
}

export async function GET() {
  return serveApkResponse({
    localFilename: 'ebirr.apk',
    downloadFilename: 'Ebirr.apk',
    versionTag: getEbirrVersionTag(),
    method: 'GET',
  });
}

export async function HEAD() {
  return serveApkResponse({
    localFilename: 'ebirr.apk',
    downloadFilename: 'Ebirr.apk',
    versionTag: getEbirrVersionTag(),
    method: 'HEAD',
  });
}
