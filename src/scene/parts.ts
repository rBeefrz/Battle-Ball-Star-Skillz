import {
  BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Mesh, Quaternion, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Finish, finishedMaterial, setFinish } from './finishes.ts';

type Triple = readonly [number, number, number];
export interface Placement { at?: Triple; turn?: Triple; size?: Triple | number; finish?: Finish }

/** All painted parts share one material, so a whole limb costs a single draw call. */
export const PAINTED = finishedMaterial();

/** Colours, moves and scales a shape so that it can be merged with others. */
export function part(geometry: BufferGeometry, color: string, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, finish = 'plain' }: Placement = {}): BufferGeometry {
  const scale = typeof size === 'number' ? new Vector3(size, size, size) : new Vector3(...size);
  geometry.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), scale));
  const { r, g, b } = new Color(color);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let vertex = 0; vertex < count; vertex += 1) colors.set([r, g, b], vertex * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return setFinish(geometry, finish);
}

export function assemble(parts: readonly BufferGeometry[]): Mesh {
  const geometry = mergeGeometries([...parts]);
  if (!geometry) throw new Error('These parts cannot be merged: their attributes differ');
  const mesh = new Mesh(geometry, PAINTED);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
