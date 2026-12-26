import { createLayer } from './canvas.ts';
import ART_FILES from 'virtual:art';

/** Pictures dropped into /art replace the drawn-in-code versions; see docs/ART_BRIEF.md. */
const images = new Map<string, HTMLCanvasElement>();

export const artImage = (name: string): HTMLCanvasElement | undefined => images.get(name);

export async function loadArt(): Promise<void> {
  await Promise.all(Object.entries(ART_FILES).map(async ([name, url]) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    images.set(name, removeMagenta(image));
  }));
}

/** Image generators rarely give clean transparency, so pure magenta means "see-through". */
function removeMagenta(image: HTMLImageElement): HTMLCanvasElement {
  const layer = createLayer(image.naturalWidth, image.naturalHeight);
  layer.drawImage(image, 0, 0);
  const pixels = layer.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
  const { data } = pixels;
  for (let index = 0; index < data.length; index += 4) {
    const isMagenta = data[index]! > 200 && data[index + 1]! < 90 && data[index + 2]! > 200;
    if (isMagenta) data[index + 3] = 0;
  }
  layer.putImageData(pixels, 0, 0);
  return layer.canvas;
}
