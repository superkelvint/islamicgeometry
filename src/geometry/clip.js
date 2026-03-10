import { vec2 } from './vec2.js';

/**
 * Clip a line segment to a convex polygon using Sutherland-Hodgman.
 * Returns the clipped segment { start, end } or null if fully outside.
 *
 * @param {object} segStart   { x, y }
 * @param {object} segEnd     { x, y }
 * @param {Array}  polygon    Array of { x, y } vertices (convex, CCW winding)
 */
export function clipSegmentToPolygon(segStart, segEnd, polygon) {
  let start = segStart, end = segEnd;

  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];

    // Edge normal (pointing inward for CCW polygon)
    const edgeDir  = vec2.sub(b, a);
    const normal   = { x: -edgeDir.y, y: edgeDir.x };

    const dStart = vec2.dot(vec2.sub(start, a), normal);
    const dEnd   = vec2.dot(vec2.sub(end,   a), normal);

    if (dStart < 0 && dEnd < 0) return null;  // fully outside this edge
    if (dStart >= 0 && dEnd >= 0) continue;   // fully inside this edge

    // Compute intersection with edge line
    const t = dStart / (dStart - dEnd);
    const intersection = vec2.add(start, vec2.scale(vec2.sub(end, start), t));

    if (dStart < 0) start = intersection;
    else            end   = intersection;
  }

  // Reject zero-length results
  if (vec2.dist(start, end) < 1e-6) return null;
  return { start, end };
}

/**
 * Clip an array of segments to the fundamental domain.
 * Scales the domain vertices by the framework scale before clipping.
 *
 * @param {Array}  segments          Array of { start, end, ...metadata }
 * @param {object} fundamentalDomain { vertices: [{x,y}] } in normalized coords
 * @param {number} scale             framework circumradius
 */
export function clipToFundamentalDomain(segments, fundamentalDomain, scale) {
  const polygon = fundamentalDomain.vertices.map(v => ({
    x: v.x * scale, y: v.y * scale,
  }));

  return segments.flatMap(seg => {
    const clipped = clipSegmentToPolygon(seg.start, seg.end, polygon);
    if (!clipped) return [];
    return [{ ...seg, start: clipped.start, end: clipped.end }];
  });
}
