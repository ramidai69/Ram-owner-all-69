import React from 'react';
import { AppBrand, DeviceClient, DeviceTransaction } from '@/lib/owner-types';

export type OwnerWorkspaceBrand = 'all' | AppBrand;

export interface OwnerBrandTheme {
  id: OwnerWorkspaceBrand;
  label: string;
  shortLabel: string;
  subtitleLabel: string;
  badgeLabel: string;
  swatchHex: string;
  shellBg: string;
  shellHeaderBg: string;
  headerBg: string;
  surfaceBg: string;
  surfaceAltBg: string;
  innerBg: string;
  primaryBg: string;
  primaryHoverBg: string;
  accentHex: string;
  accentSoftBg: string;
  borderHex: string;
  mutedHex: string;
  defaultNotifTitle: string;
  defaultUssdCode: string;
  ussdPresets: string[];
  badgeClass: string;
}

export const OWNER_BRAND_THEMES: Record<OwnerWorkspaceBrand, OwnerBrandTheme> = {
  all: {
    id: 'all',
    label: 'All Apps',
    shortLabel: 'All',
    subtitleLabel: 'All Connected Apps',
    badgeLabel: 'ALL APPS',
    swatchHex: '#5eb5f7',
    shellBg: '#0e1621',
    shellHeaderBg: '#121b26',
    headerBg: '#17212b',
    surfaceBg: '#17212b',
    surfaceAltBg: '#202b36',
    innerBg: '#0e1621',
    primaryBg: '#2b5278',
    primaryHoverBg: '#356696',
    accentHex: '#5eb5f7',
    accentSoftBg: 'rgba(94, 181, 247, 0.16)',
    borderHex: 'rgba(255, 255, 255, 0.11)',
    mutedHex: '#8b9bb0',
    defaultNotifTitle: 'CBEBirr',
    defaultUssdCode: '*847#',
    ussdPresets: ['*847#', '*804#', '*889#', '*127#'],
    badgeClass: 'bg-[#2b5278] text-[#bfe3ff] border-[#5eb5f7]/40',
  },
  cbebirr: {
    id: 'cbebirr',
    label: 'CBEBirr',
    shortLabel: 'CBEBirr',
    subtitleLabel: 'CBEBirr Purple Control',
    badgeLabel: 'CBEBIRR',
    swatchHex: '#a838ac',
    shellBg: '#120715',
    shellHeaderBg: '#1c0b21',
    headerBg: '#270f2e',
    surfaceBg: '#1e0d24',
    surfaceAltBg: '#2c1334',
    innerBg: '#130818',
    primaryBg: '#7a1c7d',
    primaryHoverBg: '#912395',
    accentHex: '#ea9ef0',
    accentSoftBg: 'rgba(122, 28, 125, 0.34)',
    borderHex: 'rgba(216, 128, 224, 0.24)',
    mutedHex: '#c69ecc',
    defaultNotifTitle: 'CBEBirr',
    defaultUssdCode: '*847#',
    ussdPresets: ['*847#', '*804#', '*889#', '*127#'],
    badgeClass: 'bg-[#7a1c7d] text-[#fae8fb] border-[#e59be8]/45',
  },
  ebirr: {
    id: 'ebirr',
    label: 'Ebirr',
    shortLabel: 'Ebirr',
    subtitleLabel: 'Ebirr Green Control',
    badgeLabel: 'EBIRR',
    swatchHex: '#3fa151',
    shellBg: '#06130b',
    shellHeaderBg: '#0b1e12',
    headerBg: '#10291a',
    surfaceBg: '#0e2216',
    surfaceAltBg: '#143120',
    innerBg: '#07140c',
    primaryBg: '#2f8c41',
    primaryHoverBg: '#3fa151',
    accentHex: '#72eb88',
    accentSoftBg: 'rgba(63, 161, 81, 0.26)',
    borderHex: 'rgba(114, 235, 136, 0.22)',
    mutedHex: '#8ec499',
    defaultNotifTitle: 'Ebirr',
    defaultUssdCode: '*602#',
    ussdPresets: ['*602#', '*804#', '*889#', '*127#'],
    badgeClass: 'bg-[#217033] text-[#e7f8ea] border-[#72eb88]/45',
  },
  dashen: {
    id: 'dashen',
    label: 'Dashen',
    shortLabel: 'Dashen',
    subtitleLabel: 'Dashen Navy Control',
    badgeLabel: 'DASHEN',
    swatchHex: '#f5b82e',
    shellBg: '#060d1b',
    shellHeaderBg: '#0b162d',
    headerBg: '#0e1f40',
    surfaceBg: '#0e1c38',
    surfaceAltBg: '#14284f',
    innerBg: '#071022',
    primaryBg: '#012169',
    primaryHoverBg: '#0b3594',
    accentHex: '#fcd34d',
    accentSoftBg: 'rgba(1, 33, 105, 0.55)',
    borderHex: 'rgba(252, 211, 77, 0.24)',
    mutedHex: '#93add6',
    defaultNotifTitle: 'DashenBank',
    defaultUssdCode: '*889#',
    ussdPresets: ['*889#', '*847#', '*804#', '*127#'],
    badgeClass: 'bg-[#012169] text-amber-200 border-amber-400/45',
  },
};

export function detectDeviceBrand(
  device?: Pick<DeviceClient, 'appBrand' | 'deviceId'> | Pick<DeviceTransaction, 'appBrand' | 'deviceId'> | null
): AppBrand {
  if (!device) return 'cbebirr';
  if (device.appBrand === 'dashen' || device.deviceId?.startsWith('dsh_')) return 'dashen';
  if (device.appBrand === 'ebirr' || device.deviceId?.startsWith('ebr_')) return 'ebirr';
  return 'cbebirr';
}

export function getOwnerBrandTheme(brand?: OwnerWorkspaceBrand | null): OwnerBrandTheme {
  if (brand && brand in OWNER_BRAND_THEMES) {
    return OWNER_BRAND_THEMES[brand];
  }
  return OWNER_BRAND_THEMES.all;
}

export function getBrandThemeCssVars(theme: OwnerBrandTheme): React.CSSProperties {
  return {
    '--own-bg': theme.shellBg,
    '--own-shell': theme.shellHeaderBg,
    '--own-header': theme.headerBg,
    '--own-surface': theme.surfaceBg,
    '--own-surface-alt': theme.surfaceAltBg,
    '--own-inner': theme.innerBg,
    '--own-primary': theme.primaryBg,
    '--own-primary-hover': theme.primaryHoverBg,
    '--own-accent': theme.accentHex,
    '--own-accent-soft': theme.accentSoftBg,
    '--own-border': theme.borderHex,
    '--own-muted': theme.mutedHex,
  } as React.CSSProperties;
}
