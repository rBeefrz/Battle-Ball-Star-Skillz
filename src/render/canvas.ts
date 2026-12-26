export const VIEW = { width: 640, height: 360 };
/** Menus are laid out on the VIEW grid but drawn at this many times that. */
export const OVERLAY_SHARPNESS = 3;
/** The dark purple of every outline. */
export const INK = '#180e26';
/** Sideways slant of big letters and scoreboard plates. */
export const LEAN = -0.16;

export type Ctx = CanvasRenderingContext2D;

export function createLayer(width: number, height: number): Ctx {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

export function shade(hex: string, factor: number): string {
  const channel = (start: number): string =>
    Math.min(255, Math.round(parseInt(hex.slice(start, start + 2), 16) * factor)).toString(16).padStart(2, '0');
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}
