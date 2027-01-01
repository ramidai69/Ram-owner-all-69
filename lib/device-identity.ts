import type { AppBrand, DeviceClient, PeerDeviceAccount } from './owner-types';

export interface DuplicateDeviceMeta {
  seq: number;
  total: number;
  isDuplicate: boolean;
  matchKind: 'exact' | 'phone' | 'account' | 'name';
}

export interface PeerDuplicateDisplayFields {
  dupTag?: string;
  shortId?: string;
  regLabel?: string;
}

interface DuplicateCandidate {
  deviceId: string;
  appBrand?: AppBrand;
  userName?: string;
  phoneNumber?: string;
  userAccount?: string;
  createdAtMs?: number;
  lastSeenAtMs?: number;
}

function normText(raw?: string): string {
  return String(raw || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function normPhoneKey(raw?: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 9) return digits.slice(-9);
  return '';
}

function normAccountKey(raw?: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 5) return digits;
  return '';
}

function resolveBrand(d: DuplicateCandidate): AppBrand {
  if (d.appBrand === 'dashen' || d.appBrand === 'ebirr' || d.appBrand === 'cbebirr') {
    return d.appBrand;
  }
  const id = String(d.deviceId || '').toLowerCase();
  if (id.startsWith('dsh_')) return 'dashen';
  if (id.startsWith('ebr_')) return 'ebirr';
  return 'cbebirr';
}

export function getShortDeviceId(deviceId?: string): string {
  const clean = String(deviceId || '').trim();
  if (!clean) return '----';
  const tail = clean.length <= 4 ? clean : clean.slice(-4);
  return `••${tail}`;
}

export function formatRegisteredShort(ms?: number): string {
  const n = Number(ms || 0);
  if (!Number.isFinite(n) || n <= 0) return '';
  try {
    return new Date(n).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return '';
  }
}

function computeDuplicateMetaInternal(
  devices: DuplicateCandidate[]
): Map<string, DuplicateDeviceMeta> {
  const out = new Map<string, DuplicateDeviceMeta>();
  if (!Array.isArray(devices) || devices.length === 0) return out;

  const byBrand = new Map<AppBrand, DuplicateCandidate[]>();
  for (const d of devices) {
    if (!d?.deviceId) continue;
    const b = resolveBrand(d);
    const list = byBrand.get(b) || [];
    list.push(d);
    byBrand.set(b, list);
  }

  for (const list of byBrand.values()) {
    const n = list.length;
    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (x: number): number => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const union = (a: number, b: number) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent[rb] = ra;
    };

    const byPhone = new Map<string, number>();
    const byAcc = new Map<string, number>();
    const byName = new Map<string, number>();

    const keys = list.map((d) => ({
      name: normText(d.userName),
      phone: normPhoneKey(d.phoneNumber),
      acc: normAccountKey(d.userAccount),
    }));

    for (let i = 0; i < n; i++) {
      const k = keys[i];
      if (k.phone) {
        const prev = byPhone.get(k.phone);
        if (prev !== undefined) union(prev, i);
        else byPhone.set(k.phone, i);
      }
      if (k.acc) {
        const prev = byAcc.get(k.acc);
        if (prev !== undefined) union(prev, i);
        else byAcc.set(k.acc, i);
      }
      if (!k.phone && !k.acc && k.name && k.name !== 'customer' && k.name !== 'not set') {
        const prev = byName.get(k.name);
        if (prev !== undefined) union(prev, i);
        else byName.set(k.name, i);
      }
    }

    const groups = new Map<number, number[]>();
    for (let i = 0; i < n; i++) {
      const r = find(i);
      const g = groups.get(r) || [];
      g.push(i);
      groups.set(r, g);
    }

    for (const idxs of groups.values()) {
      if (idxs.length <= 1) continue;
      idxs.sort((a, b) => {
        const da = list[a];
        const db = list[b];
        const ta = Number(da.createdAtMs || da.lastSeenAtMs || 0);
        const tb = Number(db.createdAtMs || db.lastSeenAtMs || 0);
        if (ta !== tb) return ta - tb;
        return String(da.deviceId).localeCompare(String(db.deviceId));
      });

      const firstK = keys[idxs[0]];
      const allExact = idxs.every((idx) => {
        const k = keys[idx];
        return k.name === firstK.name && k.phone === firstK.phone && k.acc === firstK.acc;
      });
      const anyPhoneMatch = Boolean(firstK.phone) && idxs.some((idx, pos) => pos > 0 && keys[idx].phone === firstK.phone);
      const anyAccMatch = Boolean(firstK.acc) && idxs.some((idx, pos) => pos > 0 && keys[idx].acc === firstK.acc);
      const matchKind: DuplicateDeviceMeta['matchKind'] = allExact
        ? 'exact'
        : anyPhoneMatch
          ? 'phone'
          : anyAccMatch
            ? 'account'
            : 'name';

      idxs.forEach((idx, pos) => {
        out.set(list[idx].deviceId, {
          seq: pos + 1,
          total: idxs.length,
          isDuplicate: true,
          matchKind,
        });
      });
    }
  }

  return out;
}

/**
 * Computes stable, chronological duplicate sequence numbers (#1, #2, #3...)
 * for devices sharing matching details within the same app brand.
 * Ordered strictly by first registration time (createdAtMs), then deviceId.
 */
export function computeDuplicateDeviceMeta(
  devices: DeviceClient[]
): Map<string, DuplicateDeviceMeta> {
  return computeDuplicateMetaInternal(devices);
}

/**
 * Same chronological duplicate numbering rule for PeerDeviceAccount lists
 * used inside banking apps' Saved Accounts views.
 */
export function computeDuplicatePeerMeta(
  peers: PeerDeviceAccount[]
): Map<string, DuplicateDeviceMeta> {
  return computeDuplicateMetaInternal(peers);
}

/**
 * Formats display-only duplicate badge metadata for a saved peer row.
 * Never mutates accountName/name so transfer receipts and SMS stay clean.
 */
export function buildPeerDuplicateFields(
  peer: PeerDeviceAccount,
  fallbackMeta?: DuplicateDeviceMeta
): PeerDuplicateDisplayFields {
  const serverSeq = Number(peer.dupSeq || 0);
  const serverTotal = Number(peer.dupTotal || 0);
  const seq = serverSeq > 0 && serverTotal > 1 ? serverSeq : fallbackMeta?.isDuplicate ? fallbackMeta.seq : 0;
  const total = serverSeq > 0 && serverTotal > 1 ? serverTotal : fallbackMeta?.isDuplicate ? fallbackMeta.total : 0;
  if (seq <= 0 || total <= 1) return {};
  const regLabel = formatRegisteredShort(peer.createdAtMs || peer.lastSeenAtMs);
  return {
    dupTag: `#${seq}`,
    shortId: getShortDeviceId(peer.deviceId),
    ...(regLabel ? { regLabel } : {}),
  };
}

export function getDeviceDisplayTitle(device: DeviceClient): string {
  const custom = String(device.customName || '').trim();
  if (custom) return custom;
  return String(device.deviceName || 'Android Device').trim();
}

export interface DeviceBuildBadgeInfo {
  versionText: string;
  runNumber?: number;
  isLatest: boolean;
  isOutdated: boolean;
  badgeText: string;
  badgeTone: 'emerald' | 'rose' | 'amber' | 'slate';
}

export function getDeviceBuildBadgeInfo(
  device: Pick<DeviceClient, 'platform' | 'appVersion' | 'appVersionCode' | 'workflowRunNumber'>,
  latestRunNumber?: number | null
): DeviceBuildBadgeInfo {
  const ver = String(device.appVersion || '').trim() || '1.0';
  const vCode =
    typeof device.appVersionCode === 'number' && Number.isFinite(device.appVersionCode) && device.appVersionCode > 0
      ? Math.round(device.appVersionCode)
      : undefined;
  const rawRun = Number(device.workflowRunNumber);
  const runNumber =
    Number.isFinite(rawRun) && rawRun > 0
      ? Math.round(rawRun)
      : vCode && vCode > 2000
        ? vCode - 2000
        : undefined;

  const versionText = vCode ? `v${ver} (${vCode})` : ver === 'Web' || ver === 'PWA' || ver === 'APK' ? ver : `v${ver}`;
  const isWeb = device.platform === 'web' || device.platform === 'web-pwa';
  const latest =
    typeof latestRunNumber === 'number' && Number.isFinite(latestRunNumber) && latestRunNumber > 0
      ? Math.round(latestRunNumber)
      : 0;

  if (runNumber) {
    if (latest > 0 && runNumber < latest) {
      return {
        versionText,
        runNumber,
        isLatest: false,
        isOutdated: true,
        badgeText: `Run #${runNumber} • OUTDATED (Latest #${latest})`,
        badgeTone: 'rose',
      };
    }
    if (latest > 0 && runNumber >= latest) {
      return {
        versionText,
        runNumber,
        isLatest: true,
        isOutdated: false,
        badgeText: `Run #${runNumber} • LATEST`,
        badgeTone: 'emerald',
      };
    }
    return {
      versionText,
      runNumber,
      isLatest: false,
      isOutdated: false,
      badgeText: `Run #${runNumber}`,
      badgeTone: 'slate',
    };
  }

  if (isWeb) {
    return {
      versionText,
      isLatest: false,
      isOutdated: false,
      badgeText: device.platform === 'web-pwa' ? 'PWA' : 'Web',
      badgeTone: 'slate',
    };
  }

  if (latest > 0) {
    return {
      versionText,
      isLatest: false,
      isOutdated: true,
      badgeText: `Legacy APK • OUTDATED (Latest #${latest})`,
      badgeTone: 'amber',
    };
  }

  return {
    versionText,
    isLatest: false,
    isOutdated: false,
    badgeText: 'Legacy APK',
    badgeTone: 'slate',
  };
}

