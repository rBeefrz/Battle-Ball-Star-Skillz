import type { ItemKind } from '../sim/types.ts';
import { type Ctx, INK } from './canvas.ts';
import { artImage } from './art.ts';

/** Shapes are SVG paths on a 100 by 100 grid, painted from first to last. */
interface Shape { path: string; color: string; turn?: number }

const GRID = 100;
const OUTLINE = 12;
const FLAKE_ARM = 'M44 6H56V18L66 10L72 18L56 32V68L72 82L66 90L56 82V94H44V82L34 90L28 82L44 68V32L28 18L34 10L44 18Z';

const ICONS: Record<ItemKind, readonly Shape[]> = {
  fireball: [
    { path: 'M50 4C56 22 80 34 84 60C87 82 70 96 50 96C30 96 13 82 16 60C18 46 28 40 30 26C38 30 42 36 43 42C50 32 52 18 50 4Z', color: '#ff4632' },
    { path: 'M51 36C56 50 72 54 71 72C70 84 61 90 50 90C39 90 30 83 30 71C30 60 38 58 40 48C46 52 52 46 51 36Z', color: '#ff9a1f' },
    { path: 'M50 62C56 68 60 71 59 79C58 86 54 88 50 88C45 88 41 85 41 79C41 72 47 70 50 62Z', color: '#ffe14a' },
  ],
  titan: [
    { path: 'M50 6L90 48H68V94H32V48H10Z', color: '#6ff08a' },
    { path: 'M50 6L90 48H68V94H50Z', color: '#36b859' },
  ],
  shrink: [
    { path: 'M50 94L90 52H68V6H32V52H10Z', color: '#c58bff' },
    { path: 'M50 94L90 52H68V6H50Z', color: '#8f4be0' },
  ],
  freeze: [0, 60, 120].map((turn) => ({ path: FLAKE_ARM, color: '#6fd2ff', turn })),
  slick: [
    { path: 'M8 78C8 64 28 60 50 60C74 60 94 66 92 80C90 92 70 94 48 94C26 94 8 92 8 78Z', color: '#5a4687' },
    { path: 'M50 4C60 22 74 34 74 48C74 62 63 70 50 70C37 70 26 62 26 48C26 34 40 22 50 4Z', color: '#6d57a3' },
    { path: 'M38 46C38 40 42 34 46 30C45 40 45 48 48 56C42 56 38 52 38 46Z', color: '#d9caff' },
  ],
  magnet: [
    { path: 'M12 8H38V52C38 60 43 64 50 64C57 64 62 60 62 52V8H88V52C88 78 72 94 50 94C28 94 12 78 12 52Z', color: '#f0382f' },
    { path: 'M12 8H38V28H12ZM62 8H88V28H62Z', color: '#f2f5fa' },
  ],
  brick: [
    { path: 'M6 16H94V84H6Z', color: '#eadbc4' },
    { path: 'M10 20H48V38H10ZM54 20H90V38H54ZM10 43H28V60H10ZM34 43H68V60H34ZM74 43H90V60H74ZM10 65H48V80H10ZM54 65H90V80H54Z', color: '#cf5a3a' },
  ],
};

export function drawItemIcon(ctx: Ctx, item: ItemKind, x: number, y: number, size: number): void {
  const picture = artImage(`icons/${item}`);
  if (picture) return ctx.drawImage(picture, x - size / 2, y - size / 2, size, size);
  ctx.lineJoin = 'round';
  ctx.lineWidth = OUTLINE;
  ctx.strokeStyle = INK;
  for (const shape of ICONS[item]) withShape(ctx, { shape, x, y, size }, (path) => ctx.stroke(path));
  for (const shape of ICONS[item]) withShape(ctx, { shape, x, y, size }, (path) => ctx.fill(path));
}

interface Placement { shape: Shape; x: number; y: number; size: number }

function withShape(ctx: Ctx, { shape, x, y, size }: Placement, paint: (path: Path2D) => void): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / GRID, size / GRID);
  ctx.rotate(((shape.turn ?? 0) * Math.PI) / 180);
  ctx.translate(-GRID / 2, -GRID / 2);
  ctx.fillStyle = shape.color;
  paint(new Path2D(shape.path));
  ctx.restore();
}
