'use client';
import { useEffect } from 'react';
import { uCalc } from '../components/PngSlice';

const SPLASH_ICON = '/ebirr-assets/ebirr-splash-icon.png';

interface SplashScreenProps {
  onFinish: () => void;
  durationMs?: number;
}

export function SplashScreen({ onFinish, durationMs = 1200 }: SplashScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(onFinish, durationMs);
    return () => window.clearTimeout(timer);
  }, [onFinish, durationMs]);

  return (
    <div
      className="flex h-full w-full items-center justify-center"
      style={{ backgroundColor: '#ffffff' }}
      aria-label="Ebirr loading"
    >
      <img
        src={SPLASH_ICON}
        alt="Ebirr"
        draggable={false}
        className="block select-none"
        style={{
          width: uCalc(26.5),
          height: uCalc(26.5),
          objectFit: 'contain',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
      />
    </div>
  );
}
