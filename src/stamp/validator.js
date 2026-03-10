import { vec2 } from '../geometry/vec2.js';

/**
 * Validate the stamp segments for common construction errors.
 *
 * Returns an array of { type, segmentIndex, point, message } diagnostics.
 * Empty array = clean construction.
 *
 * Checks:
 *   1. T-junctions: a segment endpoint lands on the interior of another segment.
 *      This breaks interlacing and is the most common beginner error.
 *   2. Premature termination: a segment endpoint is not on a symmetry axis
 *      and not on another segment endpoint. This creates a strand that
 *      terminates in open space, which the interlace algorithm cannot handle.
 */
export function validateStamp(segments, axes, scale) {
  const diagnostics = [];
  const EPS = 1e-4 * scale;

  for (let i = 0; i < segments.length; i++) {
    for (const endpoint of [segments[i].start, segments[i].end]) {

      // Check for T-junction against all other segments
      for (let j = 0; j < segments.length; j++) {
        if (i === j) continue;
        const seg = segments[j];
        const dir = vec2.sub(seg.end, seg.start);
        const len = vec2.length(dir);
        if (len < EPS) continue;
        const t = vec2.dot(vec2.sub(endpoint, seg.start), vec2.normalize(dir)) / len;
        if (t < EPS || t > 1 - EPS) continue; // at endpoint, not interior
        const proj = vec2.add(seg.start, vec2.scale(vec2.normalize(dir), t * len));
        if (vec2.dist(endpoint, proj) < EPS) {
          diagnostics.push({
            type:          'T-junction',
            segmentIndex:  i,
            point:         endpoint,
            message:       'Strand endpoint lands on the interior of another strand. ' +
                           'Extend through the crossing or terminate on an axis.',
          });
        }
      }

      // Check for open termination (not on axis, not on another endpoint)
      const onAxis = axes.some(axis => {
        const dir  = vec2.normalize(vec2.sub(axis.to, axis.from));
        const proj = vec2.add(axis.from,
          vec2.scale(dir, vec2.dot(vec2.sub(endpoint, axis.from), dir)));
        return vec2.dist(endpoint, proj) < EPS;
      });

      const onEndpoint = segments.some((seg, j) => {
        if (i === j) return false;
        return vec2.dist(endpoint, seg.start) < EPS ||
               vec2.dist(endpoint, seg.end)   < EPS;
      });

      if (!onAxis && !onEndpoint) {
        diagnostics.push({
          type:          'warning-open',
          segmentIndex:  i,
          point:         endpoint,
          message:       'Strand terminates in open space. ' +
                         'This is allowed for artistic patterns, but can cause interlacing issues if it doesn\'t connect to another tile.',
        });
      }
    }
  }

  return diagnostics;
}
