'use client';
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';

export interface SliceRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Maps an original screenshot Y coordinate into percentage inside a vertical slice.
 */
export function sliceTopPct(origY: number, sliceTop: number, sliceHeight: number): number {
  return ((origY - sliceTop) / sliceHeight) * 100;
}

/**
 * Maps an original screenshot height into percentage inside a vertical slice.
 */
export function sliceHeightPct(origH: number, sliceHeight: number): number {
  return (origH / sliceHeight) * 100;
}

/**
 * Maps an original screenshot X coordinate into percentage width.
 */
export function sliceXPct(origX: number, naturalWidth: number): number {
  return (origX / naturalWidth) * 100;
}

/**
 * Maps an original screenshot width into percentage width.
 */
export function sliceWidthPct(origW: number, naturalWidth: number): number {
  return (origW / naturalWidth) * 100;
}

/**
 * Converts a rectangle in natural screenshot pixel coordinates into exact % CSS positioning
 * relative to a given vertical slice.
 */
export function toSliceRectStyle(
  rect: SliceRect,
  naturalWidth: number,
  sliceTop: number,
  sliceHeight: number,
): CSSProperties {
  return {
    position: 'absolute',
    left: `${sliceXPct(rect.x, naturalWidth)}%`,
    top: `${sliceTopPct(rect.y, sliceTop, sliceHeight)}%`,
    width: `${sliceWidthPct(rect.w, naturalWidth)}%`,
    height: `${sliceHeightPct(rect.h, sliceHeight)}%`,
  };
}

/**
 * Proportional unit helper compatible with older Android WebViews (no cqw).
 */
export function uCalc(units: number): string {
  return `calc(${units} * var(--app-u))`;
}

export interface PngSliceProps {
  src: string;
  alt?: string;
  naturalWidth: number;
  naturalHeight: number;
  sliceTop: number;
  sliceHeight: number;
  className?: string;
  backgroundColor?: string;
  children?: ReactNode;
}

/**
 * Crops a high-resolution PNG into an exact vertical slice without stretching or distorting.
 */
export function PngSlice({
  src,
  alt = '',
  naturalWidth,
  naturalHeight,
  sliceTop,
  sliceHeight,
  className = '',
  backgroundColor,
  children,
}: PngSliceProps) {
  const heightScalePct = (naturalHeight / sliceHeight) * 100;
  const topOffsetPct = -(sliceTop / sliceHeight) * 100;

  return (
    <div
      className={`relative w-full shrink-0 overflow-hidden select-none ${className}`}
      style={{
        aspectRatio: `${naturalWidth} / ${sliceHeight}`,
        backgroundColor,
      }}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        decoding="sync"
        fetchPriority="high"
        className="pointer-events-none block select-none"
        style={{
          position: 'absolute',
          left: 0,
          top: `${topOffsetPct}%`,
          width: '100%',
          height: `${heightScalePct}%`,
          maxWidth: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          transform: 'translateZ(0)',
        }}
      />
      {children}
    </div>
  );
}

export interface HotspotButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'> {
  rect: SliceRect;
  naturalWidth: number;
  sliceTop: number;
  sliceHeight: number;
  debugOutline?: boolean;
  style?: CSSProperties;
}

/**
 * Transparent clickable hotspot mapped directly to screenshot coordinates inside a PngSlice.
 */
export function HotspotButton({
  rect,
  naturalWidth,
  sliceTop,
  sliceHeight,
  className = '',
  debugOutline = false,
  style,
  type = 'button',
  ...props
}: HotspotButtonProps) {
  return (
    <button
      type={type}
      className={`cursor-pointer border-0 bg-transparent p-0 transition-opacity active:opacity-60 focus:outline-none ${className}`}
      style={{
        ...toSliceRectStyle(rect, naturalWidth, sliceTop, sliceHeight),
        backgroundColor: debugOutline ? 'rgba(255, 0, 0, 0.2)' : 'transparent',
        outline: debugOutline ? '1px solid rgba(255, 0, 0, 0.8)' : 'none',
        ...style,
      }}
      {...props}
    />
  );
}
