import { Sound } from './audio/sound.ts';
import { Input } from './input/input.ts';
import { loadArt } from './render/art.ts';
import { VIEW } from './render/canvas.ts';
import { type Point, type Screen, TitleScreen } from './ui/screens.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d')!;
ctx.imageSmoothingEnabled = false;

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

await loadArt();
run(new TitleScreen({ input, sound }));
