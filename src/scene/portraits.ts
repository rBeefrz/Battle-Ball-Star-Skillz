import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene } from 'three';
import type { Character, Kit } from '../data/teams.ts';
import { Bobblehead } from './bobblehead.ts';
import type { Stage } from './stage.ts';

/** Full-length pictures are for the winners, so everybody in them is grinning. */
export type Framing = 'bust' | 'full';

const SIZE: Record<Framing, { width: number; height: number }> = { bust: { width: 270, height: 186 }, full: { width: 260, height: 340 } };

/** Photographs characters once each, so that menus can show them as plain pictures. */
export class Portraits {
  private readonly stage: Stage;
  private readonly album = new Map<string, HTMLCanvasElement>();

  constructor(stage: Stage) {
    this.stage = stage;
  }

  of(character: Character, kit: Kit, framing: Framing): HTMLCanvasElement {
    const key = [character.id, kit.shirt, framing].join('|');
    const picture = this.album.get(key) ?? this.photograph(character, kit, framing);
    this.album.set(key, picture);
    return picture;
  }

  private photograph(character: Character, kit: Kit, framing: Framing): HTMLCanvasElement {
    const { width, height } = SIZE[framing];
    const figure = new Bobblehead({ character, kit, isKeeper: false });
    figure.root.rotation.y = 0.28;
    if (framing === 'full') figure.show('grin');
    figure.arms.forEach((arm, side) => { arm.upper.rotation.z = side === 0 ? -0.3 : 0.3; arm.lower.rotation.x = -0.4; });
    const { renderer, scene: { environment } } = this.stage;
    const { scene, camera } = this.studio(figure, framing, width / height);
    scene.environment = environment;
    scene.environmentIntensity = 0.5;
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);
    renderer.render(scene, camera);
    const picture = document.createElement('canvas');
    picture.width = width;
    picture.height = height;
    picture.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
    this.stage.fitToWindow();
    return picture;
  }

  private studio(figure: Bobblehead, framing: Framing, aspect: number): { scene: Scene; camera: PerspectiveCamera } {
    const scene = new Scene();
    const key = new DirectionalLight('#fff3df', 2.8);
    key.position.set(-40, 80, 90);
    scene.add(figure.root, key, new HemisphereLight('#ffffff', '#8a7f94', 1.1));
    const camera = new PerspectiveCamera(24, aspect, 1, 500);
    const top = figure.standingHeight;
    const [aim, distance] = framing === 'bust' ? [top - 11, 100] : [top / 2 + 3, 205];
    camera.position.set(0, aim + 5, distance);
    camera.lookAt(0, aim, 0);
    return { scene, camera };
  }
}
