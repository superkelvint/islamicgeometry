import { createMemo } from 'solid-js';
import { vec2 } from '../../geometry/vec2.js';

/**
 * MidpointRays generates the rays emanating from the midpoints of the framework edges.
 * For each edge, it produces two rays at the specified contact angle,
 * symmetric about the edge normal.
 * 
 * @param {object} framework - The framework object from createFramework
 * @param {object} contactAngle - The contact angle object from createContactAngle
 */
export function createMidpointRays(framework, contactAngle) {
  
  return createMemo(() => {
    const midpoints = framework.edgeMidpoints();
    const edges = framework.edges();
    const angle = contactAngle.value() * (Math.PI / 180); // To radians
    const rays = [];

    for (let i = 0; i < edges.length; i++) {
      const edge = edges[i];
      const mid = midpoints[i];
      
      // Edge direction vector
      const edgeDir = vec2.normalize(vec2.sub(edge.end, edge.start));
      
      // Inward normal (assuming CCW vertices and center at origin)
      // For CCW, edge (1,0) -> (0,1), normal is (-1,0) which points inward?
      // Wait, if vertices are CCW, (x, y) normal (-y, x) points inward.
      const normal = { x: -edgeDir.y, y: edgeDir.x };
      
      // Two rays at +/- contactAngle relative to the normal
      // Ray 1: angle = normalAngle + contactAngle
      // Ray 2: angle = normalAngle - contactAngle
      // This is equivalent to rotating the normal by +/- contactAngle
      
      const rayDir1 = vec2.rotate(normal, angle);
      const rayDir2 = vec2.rotate(normal, -angle);
      
      rays.push({ origin: mid, direction: rayDir1 });
      rays.push({ origin: mid, direction: rayDir2 });
    }
    
    return rays;
  });
}
