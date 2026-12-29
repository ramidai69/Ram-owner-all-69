'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Download, Headphones, Shield } from 'lucide-react';
import RamControlLoginGate from '@/components/RamControlLoginGate';
import {
  OwnerWorkspaceBrand,
  getBrandThemeCssVars,
  getOwnerBrandTheme,
} from '@/lib/owner-brand-theme';

const OwnerControlDashboard = dynamic(() => import('@/components/OwnerControlDashboard'), {
  ssr: false,
});
const SupportAgentApp = dynamic(() => import('@/components/SupportAgentApp'), {
  ssr: false,
});
const SupportApkStoreModal = dynamic(() => import('@/components/SupportApkStoreModal'), {
  ssr: false,
});

type UnifiedTab = 'control' | 'support' | 'downloads';

function readInitialWorkspaceBrand(): OwnerWorkspaceBrand {
  if (typeof window === 'undefined') return 'all';
  try {
    const raw = localStorage.getItem('ram_control_prefs_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed?.brandWorkspace === 'all' ||
        parsed?.brandWorkspace === 'cbebirr' ||
        parsed?.brandWorkspace === 'ebirr' ||
        parsed?.brandWorkspace === 'dashen'
      ) {
        return parsed.brandWorkspace;
      }
    }
  } catch {}
  return 'all';
}

function UnifiedRamControlShell({
  lockSession,
  supportToken,
}: {
  lockSession: () => void;
  supportToken: string;
}) {
  const [activeTab, setActiveTab] = useState<UnifiedTab>(() => {
    if (typeof window === 'undefined') return 'control';
    try {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'support' || tab === 'downloads') return tab;
    } catch {}
    return 'control';
  });

  const [activeBrand, setActiveBrand] = useState<OwnerWorkspaceBrand>(() =>
    readInitialWorkspaceBrand()
  );

  useEffect(() => {
    const handleSwitchTab = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail === 'support' || detail === 'control' || detail === 'downloads') {
        setActiveTab(detail);
      }
    };
    const handlePendingCall = () => {
      setActiveTab('support');
    };
    const handleBrandTheme = (e: Event) => {
      const detail = (e as CustomEvent<OwnerWorkspaceBrand>).detail;
      if (
        detail === 'all' ||
        detail === 'cbebirr' ||
        detail === 'ebirr' ||
        detail === 'dashen'
      ) {
        setActiveBrand(detail);
      }
    };
    window.addEventListener('ram-control-switch-tab', handleSwitchTab as EventListener);
    window.addEventListener('cbe-support-pending-action', handlePendingCall);
    window.addEventListener('ram-control-brand-theme', handleBrandTheme as EventListener);
    return () => {
      window.removeEventListener('ram-control-switch-tab', handleSwitchTab as EventListener);
      window.removeEventListener('cbe-support-pending-action', handlePendingCall);
      window.removeEventListener('ram-control-brand-theme', handleBrandTheme as EventListener);
    };
  }, []);

  const theme = getOwnerBrandTheme(activeTab === 'control' ? activeBrand : 'all');
  const cssVars = getBrandThemeCssVars(theme);

  return (
    <div
      style={cssVars}
      className="flex flex-col w-full h-full overflow-hidden bg-[var(--own-bg)] transition-colors duration-200"
    >
      {/* Compact Unified Switcher: Control + Support 951 + Downloads */}
      <div className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 bg-[var(--own-shell)] border-b border-[var(--own-border)] z-[120] transition-colors duration-200">
        <button
          type="button"
          onClick={() => setActiveTab('control')}
          className={`flex-1 flex items-center justify-center gap-1.5 min-h-[36px] rounded-lg text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'control'
              ? 'bg-[var(--own-accent-soft)] text-[var(--own-accent)] border border-[var(--own-border)]'
              : 'bg-white/5 text-slate-300 border border-transparent hover:bg-white/10'
          }`}
        >
          <Shield className="w-3.5 h-3.5 shrink-0" />
          <span>Control</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('support')}
          className={`flex-1 flex items-center justify-center gap-1.5 min-h-[36px] rounded-lg text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'support'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
              : 'bg-white/5 text-slate-300 border border-transparent hover:bg-white/10'
          }`}
        >
          <Headphones className="w-3.5 h-3.5 shrink-0" />
          <span>Support 951</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('downloads')}
          className={`flex-1 flex items-center justify-center gap-1.5 min-h-[36px] rounded-lg text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'downloads'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
              : 'bg-white/5 text-slate-300 border border-transparent hover:bg-white/10'
          }`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Downloads</span>
        </button>
      </div>

      {/* Control & Support stay mounted so 951 calls still ring & switch tabs seamlessly */}
      <div
        className={
          activeTab === 'control'
            ? 'relative flex-1 min-h-0 overflow-hidden'
            : 'hidden'
        }
      >
        <OwnerControlDashboard
          standalone
          onClose={() => {}}
          onLockSession={lockSession}
          onActiveBrandChange={setActiveBrand}
        />
      </div>

      <div
        className={
          activeTab === 'support'
            ? 'relative flex-1 min-h-0 overflow-hidden [&>div]:!h-full [&>div]:!min-h-0'
            : 'hidden'
        }
      >
        <SupportAgentApp embedded sharedToken={supportToken} onRequestLock={lockSession} />
      </div>

      {activeTab === 'downloads' && (
        <div className="relative flex-1 min-h-0 overflow-hidden">
          <SupportApkStoreModal embedded onClose={() => setActiveTab('control')} />
        </div>
      )}
    </div>
  );
}

export default function RamControlShell() {
  return (
    <main className="relative w-full h-[100dvh] bg-[#030806] overflow-hidden">
      <RamControlLoginGate>
        {({ lockSession, supportToken }) => (
          <UnifiedRamControlShell lockSession={lockSession} supportToken={supportToken} />
        )}
      </RamControlLoginGate>
    </main>
  );
}
