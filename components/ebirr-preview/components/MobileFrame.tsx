'use client';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

interface AppFrameMetrics {
  stableWidth: number;
  stableHeight: number;
  frameWidth: number;
  unitPx: number;
  isDesktop: boolean;
}

const AppFrameContext = createContext<AppFrameMetrics>({
  stableWidth: 390,
  stableHeight: 844,
  frameWidth: 390,
  unitPx: 3.9,
  isDesktop: false,
});

export function useAppFrame() {
  return useContext(AppFrameContext);
}

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') {
    return true;
  }
  return (el as HTMLElement).isContentEditable === true;
}

const REF_ASPECT = 720 / 1529; // ~0.4709 exact screenshot aspect ratio

function computeMetrics(viewportWidth: number, viewportHeight: number): AppFrameMetrics {
  const safeW = viewportWidth > 0 ? Math.round(viewportWidth) : 390;
  const safeH = viewportHeight > 0 ? Math.round(viewportHeight) : 844;
  const isDesktop = safeW > 520;
  const frameWidth = isDesktop
    ? Math.round(Math.min(safeW, Math.min(480, Math.max(340, safeH * REF_ASPECT))))
    : safeW;
  const unitPx = frameWidth / 100;

  return {
    stableWidth: safeW,
    stableHeight: safeH,
    frameWidth,
    unitPx,
    isDesktop,
  };
}

function readSafeViewportSize(): { vw: number; vh: number } {
  const winW = typeof window.innerWidth === 'number' ? window.innerWidth : 0;
  const winH = typeof window.innerHeight === 'number' ? window.innerHeight : 0;
  const vvW = window.visualViewport?.width ?? 0;
  const vvH = window.visualViewport?.height ?? 0;
  const docW = typeof document !== 'undefined' ? document.documentElement?.clientWidth || 0 : 0;
  const docH = typeof document !== 'undefined' ? document.documentElement?.clientHeight || 0 : 0;
  const scrW = typeof window.screen?.availWidth === 'number' ? window.screen.availWidth : 0;
  const scrH = typeof window.screen?.availHeight === 'number' ? window.screen.availHeight : 0;

  const vw = Math.round(Math.max(winW, docW, vvW) || scrW || 390);
  const vh = Math.round(Math.max(winH, docH, vvH) || scrH || 844);
  return { vw, vh };
}

function applyCssVars(metrics: AppFrameMetrics) {
  if (typeof document === 'undefined' || !document.documentElement) return;
  if (metrics.stableWidth <= 0 || metrics.stableHeight <= 0) return;
  const root = document.documentElement;
  root.style.setProperty('--stable-app-width', `${metrics.stableWidth}px`);
  root.style.setProperty('--stable-app-height', `${metrics.stableHeight}px`);
  root.style.setProperty('--app-frame-width', `${metrics.frameWidth}px`);
  root.style.setProperty('--app-u', `${metrics.unitPx}px`);
}

interface MobileFrameProps {
  children: ReactNode;
  outerBackgroundColor?: string;
  frameBackgroundColor?: string;
}

export function MobileFrame({
  children,
  outerBackgroundColor,
  frameBackgroundColor = '#ffffff',
}: MobileFrameProps) {
  const [metrics, setMetrics] = useState<AppFrameMetrics>(() => computeMetrics(390, 844));
  const lastWidthRef = useRef(0);
  const lastStableHeightRef = useRef(0);

  useEffect(() => {
    const syncViewport = (force = false) => {
      const { vw, vh } = readSafeViewportSize();
      if (vw <= 0 || vh <= 0) return;

      const vvHeight = Math.round(window.visualViewport?.height || vh);
      const activeIsInput = isEditableElement(document.activeElement);
      const hasPrev = lastWidthRef.current > 0 && lastStableHeightRef.current > 0;
      const widthChanged = !hasPrev || Math.abs(vw - lastWidthRef.current) > 2;
      const heightShrunkSignificantly =
        hasPrev && lastStableHeightRef.current - Math.min(vh, vvHeight) > 120;
      const keyboardLikelyOpen = activeIsInput || (heightShrunkSignificantly && !widthChanged);

      // Only update stable height when width changes (rotation/desktop resize),
      // on forced resume sync, or when the mobile soft keyboard is not open.
      if (force || widthChanged || !keyboardLikelyOpen) {
        const nextHeight = Math.max(vh, vvHeight);
        if (nextHeight <= 0) return;
        lastWidthRef.current = vw;
        lastStableHeightRef.current = nextHeight;

        const nextMetrics = computeMetrics(vw, nextHeight);
        applyCssVars(nextMetrics);
        setMetrics(nextMetrics);
      }
    };

    const handleResumeSync = () => {
      syncViewport(true);
      window.setTimeout(() => syncViewport(true), 120);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        handleResumeSync();
      }
    };

    const onResize = () => syncViewport(false);
    syncViewport(true);
    const rafId = window.requestAnimationFrame(() => syncViewport(true));
    const settleId = window.setTimeout(() => syncViewport(true), 250);

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', handleResumeSync);
    window.addEventListener('pageshow', handleResumeSync);
    window.addEventListener('focus', handleResumeSync);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.visualViewport?.addEventListener('resize', onResize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', handleResumeSync);
      window.removeEventListener('pageshow', handleResumeSync);
      window.removeEventListener('focus', handleResumeSync);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, []);

  const shellBg = metrics.isDesktop
    ? outerBackgroundColor ?? '#111111'
    : frameBackgroundColor;

  return (
    <AppFrameContext.Provider value={metrics}>
      <div
        className="app-viewport-shell"
        style={{ backgroundColor: shellBg, minHeight: '100%' }}
      >
        <div
          className="app-portrait-frame"
          style={{
            backgroundColor: frameBackgroundColor,
            minHeight: '100%',
            boxShadow: metrics.isDesktop ? '0 0 0 1px rgba(255,255,255,0.08)' : 'none',
          }}
        >
          {children}
        </div>
      </div>
    </AppFrameContext.Provider>
  );
}
