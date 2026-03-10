import { createMemo } from 'solid-js';
import { vec2 } from '../../geometry/vec2.js';
import { lineLineIntersection } from '../../geometry/intersect.js';

/**
 * Generate Hankin path segments directly in fundamental domain space.
 * 
 * Shoots two rays from the midpoint of the outer boundary edge
 * (domainVerts[1] → domainVerts[2]) at ±contactAngle from the inward
 * normal, and extends each until it hits another domain boundary edge.
 * 
 * @param {object}   wallpaperGroup  - from WALLPAPER_GROUPS
 * @param {object}   contactAngle    - signal object with .value() in degrees
 * @param {function} scale           - signal returning circumradius
 */
export function createDomainHankin(wallpaperGroup, contactAngle, scale) {
  return createMemo(() => {
    const r = scale();
    const θ = contactAngle.value() * (Math.PI / 180);
    const domainDef = wallpaperGroup();
    const verts = domainDef.fundamentalDomain.vertices.map(v => ({
      x: v.x * r,
      y: v.y * r,
    }));

    // Outer edge is always vertices[1] → vertices[2]
    const p1 = verts[1];
    const p2 = verts[2];
    const mid = vec2.mid(p1, p2);

    // Inward normal: compute dynamically from edge geometry
    const edgeVec = vec2.sub(p2, p1);
    let normal = { x: -edgeVec.y, y: edgeVec.x };
    
    // Ensure it points toward the origin (domain interior)
    const toOrigin = vec2.sub({ x: 0, y: 0 }, mid);
    if (vec2.dot(normal, toOrigin) < 0) {
      normal = { x: -normal.x, y: -normal.y };
    }
    normal = vec2.normalize(normal);

    // Other domain edges (the boundaries our rays will hit)
    const otherEdges = [];
    for (let i = 0; i < verts.length; i++) {
        // Skip the outer edge itself (index 1)
        if (i === 1) continue;
        otherEdges.push({ 
            a: verts[i], 
            b: verts[(i + 1) % verts.length] 
        });
    }

    const segments = [];

    for (const sign of [+1, -1]) {
      const dir = vec2.rotate(normal, sign * θ);
      const p2far = vec2.add(mid, vec2.scale(dir, r * 10)); // a point far out along the ray

      let closestDist = Infinity;
      let closestHit = null;

      for (const edge of otherEdges) {
        const hit = lineLineIntersection(mid, p2far, edge.a, edge.b);
        if (!hit) continue;

        const toHit = vec2.sub(hit, mid);
        const dot = vec2.dot(toHit, dir);
        
        // Ray check: must be in the forward direction
        if (dot > 1e-6) {
          const dist = vec2.length(toHit);
          if (dist < closestDist) {
            closestDist = dist;
            closestHit = hit;
          }
        }
      }

      if (closestHit) {
        // Filter out zero-length segments
        if (vec2.dist(mid, closestHit) > 1e-6) {
          segments.push({ start: mid, end: closestHit });
        }
      }
    }

    return segments;
  });
}
