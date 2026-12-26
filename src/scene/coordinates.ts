import { Vector3 } from 'three';
import type { Vec } from '../core/vec.ts';

/** Turns a spot on the pitch, and a height above it, into a place on the 640x360 overlay. */
export type Projector = (at: Vec, height: number) => Vec;

/** The simulation's flat x/y plane becomes the ground (x/z) of the 3D world; up is y. */
export const toWorld = ({ x, y }: Vec, height = 0): Vector3 => new Vector3(x, height, y);

/** Characters are modelled looking along +z. */
export const headingOf = ({ x, y }: Vec): number => Math.atan2(x, y);
