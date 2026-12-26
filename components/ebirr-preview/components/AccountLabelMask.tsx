'use client';
import { toSliceRectStyle, uCalc, type SliceRect } from './PngSlice';
import { useUserProfile } from '../context/UserProfileContext';

interface AccountLabelMaskProps {
  rect: SliceRect;
  naturalWidth?: number;
  sliceTop: number;
  sliceHeight: number;
  paddingLeftU?: number;
  fontSizeU?: number;
}

/**
 * Cleanly masks the baked-in "Yimam (ETB)" text inside a PNG slice whenever
 * the user customizes their Account Name or Currency via the hidden profile editor.
 */
export function AccountLabelMask({
  rect,
  naturalWidth = 720,
  sliceTop,
  sliceHeight,
  paddingLeftU = 0.8,
  fontSizeU = 3.35,
}: AccountLabelMaskProps) {
  const { accountLabel, isAccountCustomized } = useUserProfile();
  if (!isAccountCustomized) return null;

  return (
    <div
      className="pointer-events-none flex items-center overflow-hidden"
      style={{
        ...toSliceRectStyle(rect, naturalWidth, sliceTop, sliceHeight),
        backgroundColor: '#ffffff',
        paddingLeft: uCalc(paddingLeftU),
      }}
    >
      <span
        className="truncate font-bold"
        style={{
          color: '#000000',
          fontSize: uCalc(fontSizeU),
          lineHeight: 1.2,
        }}
      >
        {accountLabel}
      </span>
    </div>
  );
}
