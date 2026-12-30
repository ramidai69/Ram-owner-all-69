'use client';
import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';

interface UseLongPressActionOptions {
  onClick: () => void;
  onLongPress: () => void;
  delayMs?: number;
  moveThresholdPx?: number;
}

/**
 * Separates a single tap from a long-press gesture on the same hotspot button
 * without double-firing onClick after the long-press action runs.
 */
export function useLongPressAction({
  onClick,
  onLongPress,
  delayMs = 650,
  moveThresholdPx = 12,
}: UseLongPressActionOptions) {
  const timerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
  };

  useEffect(() => clearTimer, []);

  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      clearTimer();
      longPressFiredRef.current = false;
      startPosRef.current = { x: e.clientX, y: e.clientY };
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        longPressFiredRef.current = true;
        try {
          navigator.vibrate?.(20);
        } catch {
          // ignore if vibrate is unavailable
        }
        onLongPress();
      }, delayMs);
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      const start = startPosRef.current;
      if (!start || timerRef.current === null) return;
      const dx = Math.abs(e.clientX - start.x);
      const dy = Math.abs(e.clientY - start.y);
      if (dx > moveThresholdPx || dy > moveThresholdPx) {
        clearTimer();
      }
    },
    onPointerUp: () => {
      clearTimer();
    },
    onPointerCancel: () => {
      clearTimer();
    },
    onPointerLeave: () => {
      clearTimer();
    },
    onContextMenu: (e: MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
    },
    onClick: (e: MouseEvent<HTMLButtonElement>) => {
      if (longPressFiredRef.current) {
        e.preventDefault();
        longPressFiredRef.current = false;
        return;
      }
      onClick();
    },
  };
}
