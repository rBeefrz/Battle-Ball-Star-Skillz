import type { ItemKind } from '../sim/types.ts';
import { createLayer, type Ctx, outlineLayer } from './canvas.ts';
import { artImage } from './art.ts';

const COLORS: Record<string, string> = {
  r: '#ff4632', o: '#ff9a1f', y: '#ffe14a', w: '#ffffff', b: '#4fc3ff', d: '#2d5fd6', g: '#5fe37a',
  p: '#b06bff', k: '#33254d', n: '#a5532e', s: '#c7cfe0',
};
const ICONS: Record<ItemKind, readonly string[]> = {
  fireball: ['....r.....', '...rr..r..', '..rro.rr..', '..roorro..', '.rrooooor.', '.rooyyoor.', '.royyyyor.', '.royywyor.', '..royyor..', '...rrrr...'],
  titan: ['....gg....', '...gggg...', '..gggggg..', '.gggggggg.', 'gggggggggg', '...gggg...', '...gggg...', '...gggg...', '...gggg...', '...gggg...'],
  shrink: ['...pppp...', '...pppp...', '...pppp...', '...pppp...', '...pppp...', 'pppppppppp', '.pppppppp.', '..pppppp..', '...pppp...', '....pp....'],
  freeze: ['....bb....', '.b..bb..b.', '..b.bb.b..', '...bwwb...', 'bbbwwwwbbb', 'bbbwwwwbbb', '...bwwb...', '..b.bb.b..', '.b..bb..b.', '....bb....'],
  slick: ['....k.....', '...kk.....', '...kkk....', '..kkkkk...', '..kpkkk...', '..kpkkk...', '...kkk....', '..........', '.kkkkkkkk.', 'kkkpppkkkk'],
  magnet: ['.rrr..rrr.', '.rrr..rrr.', '.www..www.', '..........', '.rrr..rrr.', '.rrr..rrr.', '.rrr..rrr.', '.rrrrrrrr.', '..rrrrrr..', '...rrrr...'],
  brick: ['nnnnsnnnnn', 'nnnnsnnnnn', 'ssssssssss', 'nnsnnnnsnn', 'nnsnnnnsnn', 'ssssssssss', 'nnnnnsnnnn', 'nnnnnsnnnn', 'ssssssssss', 'nnsnnnnsnn'],
};
const ICON_SIZE = 12;
const cache = new Map<ItemKind, HTMLCanvasElement>();

export function drawItemIcon(ctx: Ctx, item: ItemKind, x: number, y: number, size = ICON_SIZE): void {
  const image = artImage(`icons/${item}`) ?? proceduralIcon(item);
  ctx.drawImage(image, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
}

function proceduralIcon(item: ItemKind): HTMLCanvasElement {
  const cached = cache.get(item);
  if (cached) return cached;
  const layer = createLayer(ICON_SIZE, ICON_SIZE);
  ICONS[item].forEach((row, y) => [...row].forEach((code, x) => {
    const color = COLORS[code];
    if (!color) return;
    layer.fillStyle = color;
    layer.fillRect(x + 1, y + 1, 1, 1);
  }));
  outlineLayer(layer, [24, 14, 38]);
  cache.set(item, layer.canvas);
  return layer.canvas;
}
