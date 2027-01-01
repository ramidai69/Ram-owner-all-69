import type { AppBrand, DeviceClient } from './owner-types';

export interface DuplicateDeviceMeta {
  seq: number;
  total: number;
  isDuplicate: boolean;
  matchKind: 'exact' | 'phone' | 'account' | 'name';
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

function resolveBrand(d: DeviceClient): AppBrand {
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

/**
 * Computes stable, chronological duplicate sequence numbers (#1, #2, #3...)
 * for devices sharing matching details within the same app brand.
 * Ordered strictly by first registration time (createdAtMs), then deviceId.
 */
export function computeDuplicateDeviceMeta(
  devices: DeviceClient[]
): Map<string, DuplicateDeviceMeta> {
  const out = new Map<string, DuplicateDeviceMeta>();
  if (!Array.isArray(devices) || devices.length === 0) return out;

  const byBrand = new Map<AppBrand, DeviceClient[]>();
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

export function getDeviceDisplayTitle(device: DeviceClient): string {
  const custom = String(device.customName || '').trim();
  if (custom) return custom;
  return String(device.deviceName || 'Android Device').trim();
}
