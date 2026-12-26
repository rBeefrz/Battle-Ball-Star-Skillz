import type { Vec } from '../core/vec.ts';
import { VIEW } from '../render/canvas.ts';
import type { TouchControls } from './touch.ts';

export const TOUCH_FIRST = '(pointer: coarse)';
export const HELD_UPRIGHT = '(orientation: portrait) and (pointer: coarse)';

/** Where a pointer is on the VIEW grid. Beside the picture counts too, so thumbs can rest on the black bars. */
export function toView(canvas: HTMLCanvasElement, { clientX, clientY }: PointerEvent): Vec {
  const box = canvas.getBoundingClientRect();
  return { x: ((clientX - box.left) / box.width) * VIEW.width, y: ((clientY - box.top) / box.height) * VIEW.height };
}

export function connectTouch(controls: TouchControls, canvas: HTMLCanvasElement): void {
  const onTouch = (type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', react: (event: PointerEvent) => void): void =>
    window.addEventListener(type, (event) => {
      if (event.pointerType === 'touch') react(event);
    });
  onTouch('pointerdown', (event) => controls.press(event.pointerId, toView(canvas, event)));
  onTouch('pointermove', (event) => controls.drag(event.pointerId, toView(canvas, event)));
  onTouch('pointerup', ({ pointerId }) => controls.release(pointerId));
  onTouch('pointercancel', ({ pointerId }) => controls.release(pointerId));
  // A finger resting on the screen would otherwise open the browser's menu.
  window.addEventListener('contextmenu', (event) => {
    if (controls.isInUse) event.preventDefault();
  });
  window.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'touch') void fillScreen();
  }, { once: true });
}

/** iPhones do not allow this for web pages, and the game plays fine without it. */
async function fillScreen(): Promise<void> {
  const orientation = screen.orientation as ScreenOrientation & { lock?(side: string): Promise<void> };
  try {
    await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    await orientation?.lock?.('landscape');
  } catch (error) {
    console.info('Playing without full screen', error);
  }
}
