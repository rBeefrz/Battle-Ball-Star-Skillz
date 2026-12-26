import {
  Color, DirectionalLight, HemisphereLight, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Vec } from '../core/vec.ts';
import { VIEW } from '../render/canvas.ts';
import { buildGarden } from './garden.ts';
import { type Projector, toWorld } from './coordinates.ts';

const SLOW_FRAME = 1 / 40;
/** Longer frames than this come from loading or switching tabs, not from drawing. */
const LOADING_HITCH = 0.08;
const FASTEST_ADJUSTMENT = 1.2;
const LOWEST_SHARPNESS = 0.6;
const RIM_OFFSET = new Vector3(120, 160, -300);
const SUN_OFFSET = new Vector3(-190, 420, 210);

/** Owns the WebGL canvas, the garden and the light. Screens add their own actors to `scene`. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(32, VIEW.width / VIEW.height, 20, 2600);
  readonly renderer: WebGLRenderer;
  private readonly sun = new DirectionalLight('#ffedcb', 3.3);
  /** Picks out heads and shoulders against the grass. */
  private readonly rimLight = new DirectionalLight('#cfe4ff', 1.5);
  private sharpness = Math.min(2, window.devicePixelRatio || 1);
  private averageFrame = 1 / 60;
  private sinceAdjustment = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene.background = new Color('#a9d3ee');
    this.scene.environment = new PMREMGenerator(this.renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.36;
    this.scene.add(buildGarden(), new HemisphereLight('#dcefff', '#6d7a45', 0.6), this.rimLight, this.sun, this.sun.target);
    this.rimLight.position.copy(RIM_OFFSET);
    this.prepareShadows();
    this.fitToWindow();
    window.addEventListener('resize', () => this.fitToWindow());
  }

  private prepareShadows(): void {
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.8;
    const { camera } = this.sun.shadow;
    Object.assign(camera, { left: -430, right: 430, top: 380, bottom: -330, near: 50, far: 1100 });
    camera.updateProjectionMatrix();
  }

  fitToWindow(): void {
    const { clientWidth, clientHeight } = this.renderer.domElement;
    this.renderer.setPixelRatio(this.sharpness);
    this.renderer.setSize(clientWidth || VIEW.width, clientHeight || VIEW.height, false);
  }

  /** Points the camera, and centres the shadows on the same spot. */
  look(from: Vector3, at: Vector3): void {
    this.camera.position.copy(from);
    this.camera.lookAt(at);
    this.camera.updateMatrixWorld();
    this.sun.position.copy(at).add(SUN_OFFSET);
    this.sun.target.position.copy(at);
  }

  readonly project: Projector = (spot: Vec, height: number): Vec => {
    const { x, y } = toWorld(spot, height).project(this.camera);
    return { x: ((x + 1) / 2) * VIEW.width, y: ((1 - y) / 2) * VIEW.height };
  };

  render(seconds: number): void {
    this.keepSmooth(seconds);
    this.renderer.render(this.scene, this.camera);
  }

  /** Slower computers get a slightly softer picture instead of a jerky one. */
  private keepSmooth(seconds: number): void {
    if (seconds > LOADING_HITCH) return;
    this.averageFrame += (seconds - this.averageFrame) * 0.05;
    this.sinceAdjustment += seconds;
    if (this.averageFrame < SLOW_FRAME || this.sinceAdjustment < FASTEST_ADJUSTMENT || this.sharpness <= LOWEST_SHARPNESS) return;
    this.sharpness = Math.max(LOWEST_SHARPNESS, this.sharpness * 0.82);
    this.sinceAdjustment = 0;
    this.averageFrame = 1 / 60;
    this.fitToWindow();
  }
}
