'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { uCalc } from './PngSlice';

// Two symmetric comet tails (5 dots each) using staggered ease-in-out rotation.
// This naturally spreads into the circular ring of blue dots mid-orbit and
// bunches into opposite tight pairs at the top/bottom turnaround — matching
// Ebirr's native loading indicator frames.
const DOT_SPECS: ReadonlyArray<{ sizeU: number; delaySec: number }> = [
  { sizeU: 3.1, delaySec: 0 },
  { sizeU: 2.55, delaySec: 0.08 },
  { sizeU: 2.0, delaySec: 0.16 },
  { sizeU: 1.48, delaySec: 0.24 },
  { sizeU: 1.05, delaySec: 0.32 },
];

export function EbirrOrbitSpinner({ color = '#1180e8' }: { color?: string }) {
  const orbitSize = uCalc(16.8);

  return (
    <div
      className="relative"
      style={{
        width: orbitSize,
        height: orbitSize,
      }}
      aria-label="Loading"
      role="status"
    >
      {[0, 180].map((baseAngle) => (
        <div
          key={baseAngle}
          className="pointer-events-none absolute inset-0"
          style={{ transform: `rotate(${baseAngle}deg)` }}
        >
          {DOT_SPECS.map((dot, idx) => (
            <div
              key={idx}
              className="ebirr-orbit-arm pointer-events-none absolute inset-0"
              style={{
                animationDelay: `${dot.delaySec}s`,
              }}
            >
              <span
                className="ebirr-orbit-dot"
                style={{
                  width: uCalc(dot.sizeU),
                  height: uCalc(dot.sizeU),
                  backgroundColor: color,
                }}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function EbirrLoaderOverlay({
  visible,
  color = '#1180e8',
}: {
  visible: boolean;
  color?: string;
}) {
  if (!visible) return null;
  return (
    <div
      className="ebirr-loader-backdrop absolute inset-0 flex items-center justify-center"
      style={{
        zIndex: 90,
        backgroundColor: 'rgba(0, 0, 0, 0.54)',
      }}
    >
      <EbirrOrbitSpinner color={color} />
    </div>
  );
}

interface LoadingContextValue {
  isLoading: boolean;
  showLoader: (durationMs?: number) => void;
  hideLoader: () => void;
}

const LoadingContext = createContext<LoadingContextValue | null>(null);

export function LoadingProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(false);
  const timerRef = useRef<number | null>(null);

  const hideLoader = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsLoading(false);
  }, []);

  const showLoader = useCallback((durationMs = 240) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsLoading(true);
    if (durationMs > 0) {
      timerRef.current = window.setTimeout(() => {
        setIsLoading(false);
        timerRef.current = null;
      }, durationMs);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const value = useMemo<LoadingContextValue>(
    () => ({ isLoading, showLoader, hideLoader }),
    [isLoading, showLoader, hideLoader],
  );

  return (
    <LoadingContext.Provider value={value}>
      {children}
    </LoadingContext.Provider>
  );
}

export function useGlobalLoader(): LoadingContextValue {
  const ctx = useContext(LoadingContext);
  if (!ctx) {
    throw new Error('useGlobalLoader must be used inside LoadingProvider');
  }
  return ctx;
}
