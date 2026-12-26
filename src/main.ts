import { Sound } from './audio/sound.ts';
import { Input } from './input/input.ts';
import { connectTouch, toView } from './input/touchscreen.ts';
import { loadArt } from './render/art.ts';
import { loadLettering } from './render/lettering.ts';
import { OVERLAY_SHARPNESS, VIEW } from './render/canvas.ts';
import { Portraits } from './scene/portraits.ts';
import { Stage } from './scene/stage.ts';
import type { Point, Screen } from './ui/screen.ts';
import { TitleScreen } from './ui/screens.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
canvas.width = VIEW.width * OVERLAY_SHARPNESS;
canvas.height = VIEW.height * OVERLAY_SHARPNESS;
const ctx = canvas.getContext('2d')!;
ctx.scale(OVERLAY_SHARPNESS, OVERLAY_SHARPNESS);

const input = new Input(window);
const sound = new Sound();
let click: Point | undefined;

window.addEventListener('keydown', (event) => {
  sound.unlock();
  if (event.key.toLowerCase() === 'm' && !event.repeat) sound.toggleMute();
});
connectTouch(input.touch, canvas);
// Phones only allow sound once a finger has been lifted.
window.addEventListener('pointerup', () => sound.unlock());
canvas.addEventListener('pointerdown', (event) => {
  sound.unlock();
  window.focus();
  click = toView(canvas, event);
});

function run(firstScreen: Screen): void {
  let screen = firstScreen;
  let previous = performance.now();
  const frame = (now: number): void => {
    screen = screen.update((now - previous) / 1000, input.takeMenuInput(), click);
    click = undefined;
    previous = now;
    screen.draw(ctx);
    sound.update();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function openStage(): Stage {
  try {
    return new Stage(document.querySelector<HTMLCanvasElement>('#stage')!);
  } catch (error) {
    document.querySelector('#notice')!.textContent = 'This game needs 3D graphics (WebGL), which this browser has switched off.';
    throw error;
  }
}

await Promise.all([loadArt(), loadLettering()]);
const stage = openStage();
run(new TitleScreen({ input, sound, stage, portraits: new Portraits(stage) }));
