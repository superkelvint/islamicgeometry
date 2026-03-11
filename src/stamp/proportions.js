import { vec2 } from '../geometry/vec2.js';

// The fundamental geometric constants of the tradition.
// All proportional values are expressed as multiples of a reference length r,
// which is the circumradius of the framework polygon.

export const RATIOS = {
  'φ':       (r) => r * (1 + Math.sqrt(5)) / 2,
  'φ⁻¹':    (r) => r * (Math.sqrt(5) - 1) / 2,
  'φ/2':     (r) => r * (1 + Math.sqrt(5)) / 4,
  'φ⁻¹/2':   (r) => r * (Math.sqrt(5) - 1) / 4,
  '√2':      (r) => r * Math.sqrt(2),
  '√2/2':    (r) => r * Math.sqrt(2) / 2,
  '√3':      (r) => r * Math.sqrt(3),
  '√3/2':    (r) => r * Math.sqrt(3) / 2,
  '√5':      (r) => r * Math.sqrt(5),
  '1':       (r) => r,
  '1/2':     (r) => r * 0.5,
};

export const FAMILY_RATIOS = {
  '5':  ['φ', 'φ⁻¹', 'φ/2', 'φ⁻¹/2', '√5', '1', '1/2'],
  '10': ['φ', 'φ⁻¹', 'φ/2', 'φ⁻¹/2', '√5', '1', '1/2'],
  '4':  ['√2', '√2/2', '1', '1/2'],
  '8':  ['√2', '√2/2', '1', '1/2'],
  '3':  ['√3', '√3/2', '1', '1/2'],
  '6':  ['√3', '√3/2', '1', '1/2'],
  '12': ['√3', '√3/2', '1', '1/2'],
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
 * @param {object} fundamentalDomain
 * @param {number} r
 * @param {number} n - the symmetry fold count (used for filtering)
 */
export function buildProportionalGrid(fundamentalDomain, r, n) {
  const { vertices } = fundamentalDomain;
  if (!vertices || vertices.length < 3) return [];
  
  const points = [];

  // Filter ratios by symmetry family
  const allowedRatios = FAMILY_RATIOS[n?.toString()] || RATIO_NAMES;
  const filteredRatios = Object.entries(RATIOS).filter(([name]) => allowedRatios.includes(name));

  // For each pair of vertices, place candidate points at all ratio distances
  // along the edge between them.
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const edgeDir = vec2.normalize(vec2.sub(b, a));
    const edgeLen = vec2.dist(a, b);
    const edgeNormal = vec2.rotate(edgeDir, Math.PI / 2);

    for (const [name, fn] of filteredRatios) {
      const d = fn(r);
      // Use epsilon to include endpoints (floating point stability)
      if (d > edgeLen + 1e-4) continue;

      const p = vec2.add(a, vec2.scale(edgeDir, d));
      
      // Deduplicate points that are extremely close
      let existing = points.find(ep => vec2.dist(ep.point, p) < 1e-4);
      if (existing) {
        if (!existing.labels.includes(name)) existing.labels.push(name);
        // If it's on an edge, it might have multiple normals if it's a vertex,
        // but for notches we just need one or we can average them.
        // For simplicity, we'll just keep the first one we find.
      } else {
        points.push({ point: p, labels: [name], edgeNormal });
      }
    }
  }

  // Also add the center of the fundamental domain
  const cx = vertices.reduce((s, v) => s + v.x, 0) / vertices.length;
  const cy = vertices.reduce((s, v) => s + v.y, 0) / vertices.length;
  const cp = { x: cx, y: cy };
  
  let existingCenter = points.find(ep => vec2.dist(ep.point, cp) < 1e-4);
  if (existingCenter) {
    if (!existingCenter.labels.includes('center')) existingCenter.labels.push('center');
  } else {
    points.push({ point: cp, labels: ['center'] });
  }

  return points;
}
