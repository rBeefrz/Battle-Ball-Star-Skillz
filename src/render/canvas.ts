export const VIEW = { width: 640, height: 360 };

export type Ctx = CanvasRenderingContext2D;

export function createLayer(width: number, height: number): Ctx {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

export function fillEllipse(ctx: Ctx, x: number, y: number, radiusX: number, radiusY: number): void {
  for (let row = -Math.floor(radiusY); row <= Math.floor(radiusY); row += 1) {
    const half = Math.round(radiusX * Math.sqrt(Math.max(0, 1 - (row / (radiusY + 0.5)) ** 2)));
    ctx.fillRect(Math.round(x) - half, Math.round(y) + row, half * 2, 1);
  }
}

export function shade(hex: string, factor: number): string {
  const channel = (start: number): string =>
    Math.min(255, Math.round(parseInt(hex.slice(start, start + 2), 16) * factor)).toString(16).padStart(2, '0');
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/** Surrounds everything already drawn on the layer with a one-pixel outline. */
export function outlineLayer(ctx: Ctx, [red, green, blue]: [number, number, number]): void {
  const { width, height } = ctx.canvas;
  const image = ctx.getImageData(0, 0, width, height);
  const source = new Uint8ClampedArray(image.data);
  const isSolid = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < width && y < height && source[(y * width + x) * 4 + 3]! > 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (isSolid(x, y)) continue;
      if (isSolid(x - 1, y) || isSolid(x + 1, y) || isSolid(x, y - 1) || isSolid(x, y + 1)) {
        image.data.set([red, green, blue, 255], (y * width + x) * 4);
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}
