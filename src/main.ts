import { Sound } from './audio/sound.ts';
import { Input } from './input/input.ts';
import { loadArt } from './render/art.ts';
import { VIEW } from './render/canvas.ts';
import { Portraits } from './scene/portraits.ts';
import { Stage } from './scene/stage.ts';
import { type Point, type Screen, TitleScreen } from './ui/screens.ts';

/** Menus are laid out on a 640x360 grid but drawn at three times that. */
const OVERLAY_SHARPNESS = 3;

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
canvas.addEventListener('pointerdown', (event) => {
  sound.unlock();
  window.focus();
  const box = canvas.getBoundingClientRect();
  click = {
    x: ((event.clientX - box.left) / box.width) * VIEW.width,
    y: ((event.clientY - box.top) / box.height) * VIEW.height,
  };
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

await loadArt();
const stage = openStage();
run(new TitleScreen({ input, sound, stage, portraits: new Portraits(stage) }));
