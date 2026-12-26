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
  const isDesktop = viewportWidth > 520;
  const frameWidth = isDesktop
    ? Math.round(Math.min(viewportWidth, Math.min(480, Math.max(340, viewportHeight * REF_ASPECT))))
    : viewportWidth;
  const unitPx = frameWidth / 100;

  return {
    stableWidth: viewportWidth,
    stableHeight: viewportHeight,
    frameWidth,
    unitPx,
    isDesktop,
  };
}

function applyCssVars(metrics: AppFrameMetrics) {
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
  const getInitialSize = () => {
    if (typeof window === 'undefined') {
      return computeMetrics(390, 844);
    }
    const vw = window.visualViewport?.width ?? window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    return computeMetrics(Math.round(vw), Math.round(vh));
  };

  const [metrics, setMetrics] = useState<AppFrameMetrics>(() => {
    const initial = getInitialSize();
    if (typeof document !== 'undefined') {
      applyCssVars(initial);
    }
    return initial;
  });

  const lastWidthRef = useRef(metrics.stableWidth);
  const lastStableHeightRef = useRef(metrics.stableHeight);

  useEffect(() => {
    const syncViewport = () => {
      const vw = Math.round(window.innerWidth);
      const vh = Math.round(window.innerHeight);
      const vvHeight = Math.round(window.visualViewport?.height ?? vh);
      const activeIsInput = isEditableElement(document.activeElement);
      const widthChanged = Math.abs(vw - lastWidthRef.current) > 2;
      const heightShrunkSignificantly =
        lastStableHeightRef.current - Math.min(vh, vvHeight) > 120;
      const keyboardLikelyOpen = activeIsInput || (heightShrunkSignificantly && !widthChanged);

      // Only update stable height when width changes (rotation/desktop resize)
      // or when the mobile soft keyboard is not open.
      if (widthChanged || !keyboardLikelyOpen) {
        const nextHeight = Math.max(vh, vvHeight);
        lastWidthRef.current = vw;
        lastStableHeightRef.current = nextHeight;

        const nextMetrics = computeMetrics(vw, nextHeight);
        applyCssVars(nextMetrics);
        setMetrics(nextMetrics);
      }
    };

    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);

    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
    };
  }, []);

  const shellBg = metrics.isDesktop
    ? outerBackgroundColor ?? '#111111'
    : frameBackgroundColor;

  return (
    <AppFrameContext.Provider value={metrics}>
      <div
        className="app-viewport-shell"
        style={{ backgroundColor: shellBg }}
      >
        <div
          className="app-portrait-frame"
          style={{
            backgroundColor: frameBackgroundColor,
            boxShadow: metrics.isDesktop ? '0 0 0 1px rgba(255,255,255,0.08)' : 'none',
          }}
        >
          {children}
        </div>
      </div>
    </AppFrameContext.Provider>
  );
}
