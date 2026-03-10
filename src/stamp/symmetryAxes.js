import { vec2 } from '../geometry/vec2.js';

/**
 * Snap an endpoint to the nearest symmetry axis of the fundamental domain.
 *
 * Behavior:
 *   - If the point is within snapRadius pixels of an axis, it is projected
 *     onto that axis. This enforces clean crossings and prevents T-junctions
 *     at the axis boundary.
 *   - The snap is soft: return { snapped, point, axisIndex } so the caller
 *     can apply a gentle attraction rather than a hard lock.
 *
 * @param {object} point       { x, y } — the raw endpoint position
 * @param {Array}  axes        array of {from, to} edges (scaled)
 * @param {number} snapRadius  canvas pixels within which snap activates
 */
export function snapToAxis(point, axes, snapRadius = 12) {
  let nearest = null;

  for (let i = 0; i < axes.length; i++) {
    const axis = axes[i];
    const dir  = vec2.normalize(vec2.sub(axis.to, axis.from));
    const t    = vec2.dot(vec2.sub(point, axis.from), dir);
    // Project point onto the infinite line containing the axis segment
    const proj = vec2.add(axis.from, vec2.scale(dir, t));
    const dist = vec2.dist(point, proj);

    if (dist < snapRadius && (!nearest || dist < nearest.dist)) {
      nearest = { dist, point: proj, axisIndex: i };
    }
  }

  return nearest; // null if no axis is close enough
}
