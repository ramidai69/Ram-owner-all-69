'use client';
import { toSliceRectStyle, uCalc, type SliceRect } from './PngSlice';
import { useLanguage } from '../context/LanguageContext';

interface HeaderTitleMaskProps {
  title: string;
  naturalWidth?: number;
  sliceTop?: number;
  sliceHeight?: number;
  maxX?: number;
  fontSizeU?: number;
  backgroundColor?: string;
}

/**
 * Covers ONLY the baked-in header title text (leaving the back arrow on the left
 * and any action icons on the right untouched) whenever a non-English language is active.
 */
export function HeaderTitleMask({
  title,
  naturalWidth = 720,
  sliceTop = 0,
  sliceHeight = 98,
  maxX = 630,
  fontSizeU = 4.65,
  backgroundColor = '#3fa151',
}: HeaderTitleMaskProps) {
  const { isTranslated } = useLanguage();
  if (!isTranslated) return null;

  const rect: SliceRect = { x: 112, y: 12, w: maxX - 112, h: 74 };

  return (
    <div
      className="pointer-events-none flex items-center overflow-hidden"
      style={{
        ...toSliceRectStyle(rect, naturalWidth, sliceTop, sliceHeight),
        backgroundColor,
        paddingLeft: uCalc(1.8),
        paddingRight: uCalc(1.2),
      }}
    >
      <span
        className="truncate font-bold"
        style={{
          color: '#ffffff',
          fontSize: uCalc(fontSizeU),
          lineHeight: 1.2,
        }}
      >
        {title}
      </span>
    </div>
  );
}

interface ButtonLabelMaskProps {
  label: string;
  rect: SliceRect;
  naturalWidth?: number;
  sliceTop: number;
  sliceHeight: number;
  backgroundColor?: string;
  textColor?: string;
  fontSizeU?: number;
  borderRadiusU?: number;
}

/**
 * Replaces the baked-in button label inside a PNG button when translated,
 * matching the button's exact fill color without altering button shadows/borders.
 */
export function ButtonLabelMask({
  label,
  rect,
  naturalWidth = 720,
  sliceTop,
  sliceHeight,
  backgroundColor = '#1057a2',
  textColor = '#ffffff',
  fontSizeU = 3.55,
  borderRadiusU = 1.2,
}: ButtonLabelMaskProps) {
  const { isTranslated } = useLanguage();
  if (!isTranslated) return null;

  return (
    <div
      className="pointer-events-none flex items-center justify-center overflow-hidden"
      style={{
        ...toSliceRectStyle(rect, naturalWidth, sliceTop, sliceHeight),
        backgroundColor,
        borderRadius: uCalc(borderRadiusU),
        paddingLeft: uCalc(1.8),
        paddingRight: uCalc(1.8),
      }}
    >
      <span
        className="truncate text-center font-bold"
        style={{
          color: textColor,
          fontSize: uCalc(fontSizeU),
          lineHeight: 1.15,
        }}
      >
        {label}
      </span>
    </div>
  );
}

interface TextLabelMaskProps {
  text: string;
  rect: SliceRect;
  naturalWidth?: number;
  sliceTop: number;
  sliceHeight: number;
  backgroundColor?: string;
  color?: string;
  fontSizeU?: number;
  fontWeight?: 400 | 500 | 600 | 700;
  align?: 'left' | 'center' | 'right';
  paddingLeftU?: number;
  paddingRightU?: number;
  alwaysVisible?: boolean;
  maxLines?: 1 | 2;
}

/**
 * Cleanly masks a baked-in PNG text label with crisp live translated text
 * while keeping adjacent icons, borders, and dividers untouched.
 */
export function TextLabelMask({
  text,
  rect,
  naturalWidth = 720,
  sliceTop,
  sliceHeight,
  backgroundColor = '#ffffff',
  color = '#000000',
  fontSizeU = 3.25,
  fontWeight = 700,
  align = 'left',
  paddingLeftU = 0,
  paddingRightU = 0,
  alwaysVisible = false,
  maxLines = 1,
}: TextLabelMaskProps) {
  const { isTranslated } = useLanguage();
  if (!alwaysVisible && !isTranslated) return null;

  const justifyClass =
    align === 'center'
      ? 'justify-center text-center'
      : align === 'right'
        ? 'justify-end text-right'
        : 'justify-start text-left';

  return (
    <div
      className={`pointer-events-none flex items-center overflow-hidden ${justifyClass}`}
      style={{
        ...toSliceRectStyle(rect, naturalWidth, sliceTop, sliceHeight),
        backgroundColor,
        paddingLeft: uCalc(paddingLeftU),
        paddingRight: uCalc(paddingRightU),
      }}
    >
      <span
        className={maxLines === 1 ? 'truncate' : ''}
        style={{
          color,
          fontSize: uCalc(fontSizeU),
          fontWeight,
          lineHeight: maxLines === 1 ? 1.2 : 1.15,
        }}
      >
        {text}
      </span>
    </div>
  );
}
