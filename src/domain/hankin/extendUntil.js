import { createMemo } from 'solid-js';
import { vec2 } from '../../geometry/vec2.js';
import { lineLineIntersection } from '../../geometry/intersect.js';

/**
 * ExtendUntil extends the rays until they intersect with the framework's boundary segments.
 * 
 * @param {Function} rays - Signal returning the array of rays { origin, direction }
 * @param {Function} boundarySegments - Signal returning framework edges { start, end }
 * @param {Function} snap - Signal returning the snapGrid instance
 */
export function createExtendUntil(rays, boundarySegments, snap) {
  
  return createMemo(() => {
    const activeRays = rays();
    const boundaries = boundarySegments();
    const s = snap();
    const segments = [];

    for (const ray of activeRays) {
      const p1 = ray.origin;
      const p2 = vec2.add(ray.origin, ray.direction);
      
      let closestDist = Infinity;
      let closestHit = null;

      for (const boundary of boundaries) {
        // Intersect ray (p1, p2) with boundary (start, end)
        // ray is an infinite line here, we need to filter for positive direction
        const hit = lineLineIntersection(p1, p2, boundary.start, boundary.end);
        
        if (hit) {
          const toHit = vec2.sub(hit, p1);
          const dot = vec2.dot(toHit, ray.direction);
          
          if (dot > 1e-6) { // Intersection is in front of the ray
            const dist = vec2.length(toHit);
            if (dist < closestDist) {
              closestDist = dist;
              closestHit = hit;
            }
          }
        }
      }

      if (closestHit) {
        // Canonicalize points through snap grid to avoid vertex duplicates
        const start = s.add(p1);
        const end = s.add(closestHit);
        
        // Only keep visible segments
        if (vec2.dist(start, end) > 1e-6) {
          segments.push({ start, end });
        }
      }
    }

    return segments;
  });
}
