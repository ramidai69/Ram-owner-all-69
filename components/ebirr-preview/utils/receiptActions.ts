import type { EbirrReceiptData } from '../screens/EbirrReceiptPreview';

const RECEIPT_HISTORY_KEY = 'ebirr_receipt_history_v1';
const MAX_RECEIPT_HISTORY = 100;

export interface StoredEbirrReceipt extends EbirrReceiptData {
  kind: 'p2p' | 'bank';
  bankName?: string;
  amountNumber: number;
  currency: string;
  createdAtMs: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatEbirrReceiptDate(date: Date, kind: 'p2p' | 'bank'): string {
  const dd = pad2(date.getDate());
  const mm = pad2(date.getMonth() + 1);
  const yy = pad2(date.getFullYear() % 100);
  const mins = pad2(date.getMinutes());
  const secs = pad2(date.getSeconds());

  if (kind === 'p2p') {
    const hh24 = pad2(date.getHours());
    return `${dd}/${mm}/${yy} ${hh24}:${mins}:${secs}`;
  }

  const rawHours = date.getHours();
  const suffix = rawHours >= 12 ? 'PM' : 'AM';
  const hh12 = pad2(rawHours % 12 || 12);
  return `${dd}/${mm}/${yy} ${hh12}:${mins}:${secs} ${suffix}`;
}

export function formatEbirrAmountText(rawAmount: string, currency: string): string {
  const curr = currency.trim().toUpperCase() || 'ETB';
  const cleaned = rawAmount.replace(/,/g, '').trim();
  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return `${curr} ${rawAmount.trim()}`;
  }
  const formatted = Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, '');
  return `${curr} ${formatted}`;
}

export function generateEbirrTransferId(): string {
  const suffix = String(Math.floor(10000000 + Math.random() * 90000000));
  return `8030${suffix}`;
}

export function saveEbirrReceiptRecord(record: StoredEbirrReceipt): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(RECEIPT_HISTORY_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(parsed) ? (parsed as StoredEbirrReceipt[]) : [];
    const next = [record, ...list.filter((r) => r?.transferId !== record.transferId)].slice(
      0,
      MAX_RECEIPT_HISTORY,
    );
    window.localStorage.setItem(RECEIPT_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildEbirrShareText(data: EbirrReceiptData): string {
  const lines = [
    'Ebirr — Transaction details',
    `Status: Transfer successful!`,
    `Amount: ${data.amountText}`,
    `From: ${data.senderName}${data.senderNumber ? ` (${data.senderNumber})` : ''}`,
    `To: ${data.receiverName} (${data.receiverValue})`,
    `Date: ${data.dateText}`,
    `Transfer ID: ${data.transferId}`,
  ];
  if (data.description) {
    lines.push(`Description: ${data.description}`);
  }
  return lines.join('\n');
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export async function saveEbirrReceiptImage(data: EbirrReceiptData): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  try {
    const W = 720;
    const H = 1020;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    const font = 'Roboto, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Top green header bar
    ctx.fillStyle = '#3fa151';
    ctx.fillRect(0, 0, W, 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = `500 32px ${font}`;
    ctx.textAlign = 'left';
    ctx.fillText('Transaction details', 36, 57);

    // Success circle & checkmark
    ctx.beginPath();
    ctx.arc(W / 2, 200, 84, 0, Math.PI * 2);
    ctx.fillStyle = '#e7f7ea';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(W / 2 - 36, 202);
    ctx.lineTo(W / 2 - 8, 229);
    ctx.lineTo(W / 2 + 40, 173);
    ctx.strokeStyle = '#19ba46';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Headings
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000000';
    ctx.font = `700 40px ${font}`;
    ctx.fillText('Success!', W / 2, 336);

    ctx.fillStyle = '#9a9a9a';
    ctx.font = `600 24px ${font}`;
    ctx.fillText('Transfer successful!', W / 2, 378);

    // Amount pill box
    ctx.font = `700 36px ${font}`;
    const amtW = Math.max(194, ctx.measureText(data.amountText).width + 72);
    drawRoundedRect(ctx, (W - amtW) / 2, 404, amtW, 74, 18);
    ctx.fillStyle = '#f2f3f5';
    ctx.fill();
    ctx.fillStyle = '#000000';
    ctx.fillText(data.amountText, W / 2, 454);

    // Details rows
    const padX = 36;
    let y = 552;
    const drawPair = (label: string, value: string, bold: boolean, size: number) => {
      ctx.font = `${bold ? 700 : 600} ${size}px ${font}`;
      ctx.fillStyle = bold ? '#000000' : '#9a9a9a';
      ctx.textAlign = 'left';
      ctx.fillText(label, padX, y);
      ctx.textAlign = 'right';
      ctx.fillText(value, W - padX, y);
    };

    drawPair('From :', data.senderName, true, 25);
    y += 34;
    drawPair('Sender number :', data.senderNumber, false, 23);
    y += 50;
    drawPair('To :', data.receiverName, true, 25);
    y += 34;
    drawPair(data.receiverLabel, data.receiverValue, false, 23);
    y += 50;
    drawPair('Date :', data.dateText, true, 25);
    y += 50;
    drawPair('Transfer ID:', data.transferId, true, 25);
    y += 50;

    ctx.font = `700 25px ${font}`;
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'left';
    ctx.fillText('Description :', padX, y);
    if (data.description) {
      y += 34;
      ctx.fillText(data.description, padX, y);
    }

    // Footer Kaafimf-Ebirr banner card
    const bY = H - 122;
    drawRoundedRect(ctx, 32, bY, W - 64, 88, 18);
    ctx.fillStyle = '#f2f3f5';
    ctx.fill();

    const [ebirrImg, kaafiImg] = await Promise.all([
      loadImage('/ebirr-assets/receipt-ebirr-logo.png'),
      loadImage('/ebirr-assets/receipt-kaafi-logo.png'),
    ]);
    if (ebirrImg) {
      ctx.save();
      drawRoundedRect(ctx, 48, bY + 14, 60, 60, 12);
      ctx.clip();
      ctx.drawImage(ebirrImg, 48, bY + 14, 60, 60);
      ctx.restore();
    }
    if (kaafiImg) {
      ctx.save();
      drawRoundedRect(ctx, W - 108, bY + 14, 60, 60, 12);
      ctx.clip();
      ctx.drawImage(kaafiImg, W - 108, bY + 14, 60, 60);
      ctx.restore();
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#000000';
    ctx.font = `700 20px ${font}`;
    ctx.fillText('The service you can always rely on!', 126, bY + 39);
    ctx.fillText('Thanks for using Kaafimf-Ebirr', 126, bY + 66);

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `ebirr-receipt-${data.transferId}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch {
    return false;
  }
}

export async function shareEbirrReceipt(data: EbirrReceiptData): Promise<'shared' | 'copied' | 'failed'> {
  const text = buildEbirrShareText(data);
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `Ebirr Receipt ${data.transferId}`,
        text,
      });
      return 'shared';
    } catch {
      // User cancelled or share unavailable — fall through to clipboard copy
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
  return 'failed';
}
