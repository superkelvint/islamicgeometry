import { vec2 } from '../geometry/vec2.js';

// The fundamental geometric constants of the tradition.
// All proportional values are expressed as multiples of a reference length r,
// which is the circumradius of the framework polygon.

export const RATIOS = {
  'φ':       (r) => r * 1.6180339887,   // Golden ratio
  'φ⁻¹':    (r) => r * 0.6180339887,   // Golden ratio conjugate
  '√2':      (r) => r * 1.4142135624,
  '√2/2':    (r) => r * 0.7071067812,
  '√3':      (r) => r * 1.7320508076,
  '√3/2':    (r) => r * 0.8660254038,   // Height of equilateral triangle
  '√5':      (r) => r * 2.2360679775,
  '(√5-1)/2':(r) => r * 0.6180339887,  // Same as φ⁻¹ — named for clarity
  '1':       (r) => r,
  '1/2':     (r) => r * 0.5,
};

export const RATIO_NAMES = Object.keys(RATIOS);

/**
 * Snap a raw distance to the nearest named ratio value.
 * Returns { name, value, distance } for the closest match.
 *
 * @param {number} rawDist  - the distance to snap
 * @param {number} r        - the reference circumradius
 * @param {number} threshold - max distance to snap (in canvas units)
 */
export function snapToRatio(rawDist, r, threshold = 8) {
  let best = null;
  for (const [name, fn] of Object.entries(RATIOS)) {
    const value = fn(r);
    const dist  = Math.abs(rawDist - value);
    if (dist < threshold && (!best || dist < best.distance)) {
      best = { name, value, distance: dist };
    }
  }
  return best; // null if no ratio is close enough
}

/**
 * Build a proportional grid for the stamp view.
 * Returns an array of { point, labels } — candidate snap points
 * at all named ratio intersections within the fundamental domain.
 *
 * The artist sees these as faint dots. Endpoints snap to them gently.
 */
export function buildProportionalGrid(fundamentalDomain, r) {
  const { vertices } = fundamentalDomain;
  if (!vertices || vertices.length < 3) return [];
  
  const points = [];

  // For each pair of vertices, place candidate points at all ratio distances
  // along the edge between them.
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const edgeDir = vec2.normalize(vec2.sub(b, a));
    const edgeLen = vec2.dist(a, b);

    for (const [name, fn] of Object.entries(RATIOS)) {
      const d = fn(r);
      if (d > edgeLen) continue;
      points.push({
        point:  vec2.add(a, vec2.scale(edgeDir, d)),
        labels: [name],
      });
    }
  }

  // Also add the center of the fundamental domain
  const cx = vertices.reduce((s, v) => s + v.x, 0) / vertices.length;
  const cy = vertices.reduce((s, v) => s + v.y, 0) / vertices.length;
  points.push({ point: { x: cx, y: cy }, labels: ['center'] });

  return points;
}
