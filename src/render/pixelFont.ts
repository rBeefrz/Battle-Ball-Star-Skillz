/** 5x7 bitmap font. Each glyph is seven rows of five bits, one hex byte per row. */
const GLYPHS: Record<string, string> = {
  A: '0E11111F111111', B: '1E11111E11111E', C: '0E11101010110E', D: '1E11111111111E', E: '1F10101E10101F',
  F: '1F10101E101010', G: '0E11101711110E', H: '1111111F111111', I: '0E04040404040E', J: '0702020202120C',
  K: '11121418141211', L: '1010101010101F', M: '111B1515111111', N: '11191513111111', O: '0E11111111110E',
  P: '1E11111E101010', Q: '0E11111115120D', R: '1E11111E141211', S: '0F10100E01011E', T: '1F040404040404',
  U: '1111111111110E', V: '11111111110A04', W: '11111115151B11', X: '11110A040A1111', Y: '11110A04040404',
  Z: '1F01020408101F', 0: '0E11131519110E', 1: '040C040404040E', 2: '0E11010608101F', 3: '1F02040201110E',
  4: '02060A121F0202', 5: '1F101E0101110E', 6: '0608101E11110E', 7: '1F010204080808', 8: '0E11110E11110E',
  9: '0E11110F01020C', '.': '00000000000C0C', ',': '000000000C0408', '!': '04040404040004', '?': '0E110106040004',
  ':': '000C0C000C0C00', ';': '000C0C000C0408', '-': '0000001F000000', '+': '0004041F040400', '/': '01010204081010',
  "'": '04040800000000', '(': '02040808080402', ')': '08040202020408', '<': '02040810080402', '>': '08040201020408',
  '&': '0C12140815120D', '*': '00150E1F0E1500', '=': '00001F001F0000', '%': '18190204081303', '#': '0A0A1F0A1F0A0A',
};
const GLYPH_WIDTH = 5;
const GLYPH_HEIGHT = 7;
const ADVANCE = GLYPH_WIDTH + 1;

export interface TextStyle {
  color?: string;
  outline?: string;
  scale?: number;
  align?: 'left' | 'center' | 'right';
}

const ALIGN_FACTOR = { left: 0, center: 0.5, right: 1 } as const;
const stamps = new Map<string, HTMLCanvasElement>();

export const textWidth = (text: string, scale = 1): number => (text.length * ADVANCE - 1) * scale;

export function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, style: TextStyle = {}): void {
  const { color = '#ffffff', outline = '', scale = 1, align = 'left' } = style;
  const key = [text, color, outline, scale].join('|');
  let stamp = stamps.get(key);
  if (!stamp) {
    stamp = renderStamp(text.toUpperCase(), { color, outline, scale });
    if (stamps.size > 600) stamps.clear();
    stamps.set(key, stamp);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(stamp, Math.round(x - textWidth(text, scale) * ALIGN_FACTOR[align]) - scale, Math.round(y) - scale);
  ctx.imageSmoothingEnabled = true;
}

function renderStamp(text: string, { color, outline, scale }: { color: string; outline: string; scale: number }): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = textWidth(text, scale) + scale * 2;
  canvas.height = (GLYPH_HEIGHT + 2) * scale;
  const ctx = canvas.getContext('2d')!;
  if (outline) {
    ctx.fillStyle = outline;
    for (let dx = 0; dx <= 2; dx += 1) for (let dy = 0; dy <= 2; dy += 1) fillGlyphs(ctx, text, { dx, dy, scale });
  }
  ctx.fillStyle = color;
  fillGlyphs(ctx, text, { dx: 1, dy: 1, scale });
  return canvas;
}

function fillGlyphs(ctx: CanvasRenderingContext2D, text: string, { dx, dy, scale }: { dx: number; dy: number; scale: number }): void {
  [...text].forEach((letter, index) => {
    const rows = GLYPHS[letter];
    if (!rows) return;
    for (let row = 0; row < GLYPH_HEIGHT; row += 1) {
      const bits = parseInt(rows.slice(row * 2, row * 2 + 2), 16);
      for (let column = 0; column < GLYPH_WIDTH; column += 1) {
        if (!(bits & (1 << (GLYPH_WIDTH - 1 - column)))) continue;
        ctx.fillRect((index * ADVANCE + column + dx) * scale, (row + dy) * scale, scale, scale);
      }
    }
  });
}
