import { BufferAttribute, type BufferGeometry, MeshStandardMaterial, type MeshStandardMaterialParameters } from 'three';

/** What a surface is made of. The shader below looks these up by number. */
const FINISH_NUMBERS = { plain: 0, skin: 1, cloth: 2, knit: 3, hair: 4 } as const;
export type Finish = keyof typeof FINISH_NUMBERS;

export function setFinish(geometry: BufferGeometry, finish: Finish): BufferGeometry {
  const { count } = geometry.getAttribute('position');
  geometry.setAttribute('finish', new BufferAttribute(new Float32Array(count).fill(FINISH_NUMBERS[finish]), 1));
  return geometry;
}

const VERTEX_INPUTS = /* glsl */`
attribute float finish;
varying float vFinish;
varying vec3 vSpot;
varying vec2 vWrap;
`;

const FRAGMENT_INPUTS = /* glsl */`
varying float vFinish;
varying vec3 vSpot;
varying vec2 vWrap;

bool isFinish(float number) { return abs(vFinish - number) < 0.5; }

float hash(vec3 cell) {
  cell = fract(cell * 0.3183099 + 0.1);
  cell *= 17.0;
  return fract(cell.x * cell.y * cell.z * (cell.x + cell.y + cell.z));
}

float noise(vec3 at) {
  vec3 cell = floor(at);
  vec3 f = fract(at);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(cell), hash(cell + vec3(1, 0, 0)), f.x), mix(hash(cell + vec3(0, 1, 0)), hash(cell + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(cell + vec3(0, 0, 1)), hash(cell + vec3(1, 0, 1)), f.x), mix(hash(cell + vec3(0, 1, 1)), hash(cell + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

/** Long soft folds: two sets of wandering waves that take turns, so that no pattern shows. */
float folds() {
  float wander = noise(vSpot * 0.13 + 5.0) * 9.0;
  float rising = 0.5 + 0.5 * sin(vSpot.y * 0.62 + vSpot.x * 0.36 + vSpot.z * 0.2 + wander);
  float falling = 0.5 + 0.5 * sin(vSpot.y * 0.5 - vSpot.x * 0.52 + vSpot.z * 0.3 - wander);
  float turnTaking = smoothstep(0.3, 0.7, noise(vSpot * 0.17 + 21.0));
  return mix(rising, falling, turnTaking);
}

/** Fine lines, which fade out before they get too small to draw cleanly. */
float ribs(float phase) { return sin(phase) * (1.0 - smoothstep(0.8, 2.4, fwidth(phase))); }

/** 0 in the dips and 1 on the bumps. */
float relief() {
  if (isFinish(1.0)) return 0.5 + (noise(vSpot * 1.7) - 0.5) * 0.35;
  if (isFinish(2.0)) return folds();
  if (isFinish(3.0)) return 0.5 + 0.5 * ribs(atan(vSpot.x, vSpot.z) * 26.0);
  if (isFinish(4.0)) return 0.5 + 0.5 * ribs(vWrap.x * 6.2832 * 5.0);
  return 0.5;
}

float bumpHeight() { return isFinish(2.0) ? 0.85 : isFinish(1.0) ? 0.06 : isFinish(3.0) ? 0.22 : isFinish(4.0) ? 0.2 : 0.0; }

/** Tips the surface towards the slope of the relief, as three.js does for bump maps. */
vec3 tipped(vec3 surfaceNormal, float height, float side) {
  vec3 across = dFdx(-vViewPosition);
  vec3 up = dFdy(-vViewPosition);
  vec3 r1 = cross(up, surfaceNormal);
  vec3 r2 = cross(surfaceNormal, across);
  float area = dot(across, r1) * side;
  vec3 slope = sign(area) * (dFdx(height) * r1 + dFdy(height) * r2);
  return normalize(abs(area) * surfaceNormal - slope);
}
`;

const PAINT_COLOR = /* glsl */`
#include <color_fragment>
float surfaceRelief = relief();
if (isFinish(1.0)) {
  float blotch = noise(vSpot * 0.33 + 3.0);
  diffuseColor.rgb *= mix(vec3(1.05, 1.03, 1.0), vec3(1.0, 0.82, 0.78), smoothstep(0.35, 0.8, blotch) * 0.6);
  diffuseColor.rgb *= 1.0 - 0.14 * smoothstep(0.7, 0.82, noise(vSpot * 2.6 + 11.0));
} else if (isFinish(2.0)) {
  diffuseColor.rgb *= mix(0.84, 1.05, surfaceRelief) * (0.96 + 0.08 * noise(vSpot * 5.0));
} else if (isFinish(3.0) || isFinish(4.0)) {
  diffuseColor.rgb *= mix(0.8, 1.1, surfaceRelief);
}
`;

const SET_ROUGHNESS = /* glsl */`
#include <roughnessmap_fragment>
if (isFinish(1.0)) roughnessFactor = 0.42 + 0.22 * noise(vSpot * 0.8);
else if (isFinish(2.0)) roughnessFactor = 0.68;
else if (isFinish(3.0)) roughnessFactor = 0.92;
else if (isFinish(4.0)) roughnessFactor = 0.52;
`;

const TIP_NORMAL = /* glsl */`
#include <normal_fragment_maps>
if (vFinish > 0.5) normal = tipped(normal, surfaceRelief * bumpHeight(), faceDirection);
`;

/** Light bleeds through the edges of skin, and catches the fuzz on cloth. */
const SOFTEN_EDGES = /* glsl */`
float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
if (isFinish(1.0)) outgoingLight += diffuseColor.rgb * vec3(0.5, 0.16, 0.1) * edge;
else if (isFinish(2.0) || isFinish(3.0)) outgoingLight += diffuseColor.rgb * 0.22 * edge;
#include <opaque_fragment>
`;

/** A painted material whose surface follows the `finish` of each part, so a limb of skin and cloth stays a single draw call. */
export function finishedMaterial(options: MeshStandardMaterialParameters = {}): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.43, metalness: 0, ...options });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = VERTEX_INPUTS + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;\nvSpot = position;\nvWrap = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${FRAGMENT_INPUTS}\nvoid main() {`)
      .replace('#include <color_fragment>', PAINT_COLOR)
      .replace('#include <roughnessmap_fragment>', SET_ROUGHNESS)
      .replace('#include <normal_fragment_maps>', TIP_NORMAL)
      .replace('#include <opaque_fragment>', SOFTEN_EDGES);
  };
  return material;
}
