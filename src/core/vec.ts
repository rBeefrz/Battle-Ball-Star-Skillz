export interface Vec { x: number; y: number }

export const vec = (x: number, y: number): Vec => ({ x, y });
export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
export const subtract = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec, factor: number): Vec => ({ x: a.x * factor, y: a.y * factor });
export const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y;
export const magnitude = (a: Vec): number => Math.hypot(a.x, a.y);
export const distance = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

export function normalize(a: Vec): Vec {
  const size = magnitude(a);
  return size === 0 ? { x: 0, y: 0 } : { x: a.x / size, y: a.y / size };
}

export const directionTo = (from: Vec, to: Vec): Vec => normalize(subtract(to, from));

export function limitLength(a: Vec, longest: number): Vec {
  return magnitude(a) > longest ? scale(normalize(a), longest) : { ...a };
}

export function approach(current: Vec, target: Vec, maxChange: number): Vec {
  return add(current, limitLength(subtract(target, current), maxChange));
}
