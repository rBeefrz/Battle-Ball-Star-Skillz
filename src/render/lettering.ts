import FONT_FILE from '@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2';
import { createLayer, type Ctx, INK, LEAN, OVERLAY_SHARPNESS, shade } from './canvas.ts';

const FONT = 'Battle Lettering';
/** How much of the font size a capital letter fills. */
const CAPITAL_SHARE = 0.71;
/** Letters this tall or taller lean, shine and stand off the page. */
const DISPLAY_SIZE = 20;
const ALIGN_FACTOR = { left: 0, center: 0.5, right: 1 } as const;
const MOST_STAMPS = 600;

export interface TextStyle {
  color?: string;
  /** Height of a capital letter. */
  size?: number;
  align?: keyof typeof ALIGN_FACTOR;
}

/** Text that has already been drawn once, because outlining letters is slow. */
interface Stamp { canvas: HTMLCanvasElement; textWidth: number; margin: number }

const stamps = new Map<string, Stamp>();
const ruler = createLayer(1, 1);
/** The game's typeface, for painting straight on to something. */
export const fontOf = (size: number): string => `${size / CAPITAL_SHARE}px "${FONT}"`;

export async function loadLettering(): Promise<void> {
  document.fonts.add(await new FontFace(FONT, `url(${FONT_FILE})`).load());
}

export function widthOf(text: string, size: number): number {
  ruler.font = fontOf(size);
  return ruler.measureText(text.toUpperCase()).width;
}

/** Draws outlined capitals with their top edge at `y`. */
export function drawText(ctx: Ctx, text: string, x: number, y: number, style: TextStyle = {}): void {
  const { color = '#ffffff', size = 8, align = 'left' } = style;
  const { canvas, textWidth, margin } = stampOf(text.toUpperCase(), color, size);
  const left = x - textWidth * ALIGN_FACTOR[align] - margin;
  ctx.drawImage(canvas, left, y - margin, canvas.width / OVERLAY_SHARPNESS, canvas.height / OVERLAY_SHARPNESS);
}

function stampOf(text: string, color: string, size: number): Stamp {
  const key = [text, color, size].join('|');
  const existing = stamps.get(key);
  if (existing) return existing;
  if (stamps.size > MOST_STAMPS) stamps.clear();
  const stamp = renderStamp(text, color, size);
  stamps.set(key, stamp);
  return stamp;
}

function renderStamp(text: string, color: string, size: number): Stamp {
  const textWidth = widthOf(text, size);
  const isDisplay = size >= DISPLAY_SIZE;
  const outline = Math.max(1.3, size * 0.11);
  const drop = size * (isDisplay ? 0.12 : 0.07);
  const margin = Math.ceil(outline + drop + size * 0.3);
  const ctx = createLayer(Math.ceil((textWidth + margin * 2) * OVERLAY_SHARPNESS), Math.ceil((size + margin * 2) * OVERLAY_SHARPNESS));
  ctx.scale(OVERLAY_SHARPNESS, OVERLAY_SHARPNESS);
  ctx.translate(margin, margin + size);
  if (isDisplay) ctx.transform(1, 0, LEAN, 1, -LEAN * -size * 0.5, 0);
  ctx.font = fontOf(size);
  ctx.lineJoin = 'round';
  ctx.lineWidth = outline * 2;
  ctx.strokeStyle = INK;
  for (let depth = drop; depth >= 0; depth -= 0.5) ctx.strokeText(text, 0, depth);
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = isDisplay ? shinyPaint(ctx, color, size) : color;
  ctx.fillText(text, 0, 0);
  return { canvas: ctx.canvas, textWidth, margin };
}

/** Bright on top with a hard edge across the middle, like an enamel badge. */
function shinyPaint(ctx: Ctx, color: string, size: number): CanvasGradient {
  const paint = ctx.createLinearGradient(0, -size, 0, 0);
  paint.addColorStop(0, shade(color, 1.35));
  paint.addColorStop(0.5, shade(color, 1.12));
  paint.addColorStop(0.52, shade(color, 0.96));
  paint.addColorStop(1, shade(color, 0.8));
  return paint;
}
