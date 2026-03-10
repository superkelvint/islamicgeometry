import { vec2 } from '../../geometry/vec2.js';

/**
 * Maps segments from the origin-based n-gon space to the wallpaper group's
 * fundamental domain space by aligning the n-gon's first edge to the domain's
 * outer boundary edge (vertices[1] → vertices[2]).
 *
 * @param {Array}  segments      - Segments from Hankin/Circle/Rosette (n-gon space)
 * @param {Object} framework     - Framework object (vertices(), scale() signals)
 * @param {Object} wallpaperGroup - Active group from WALLPAPER_GROUPS
 * @returns {Array} Transformed segments in domain space
 */
export function mapToDomain(segments, framework, wallpaperGroup) {
  if (!segments || segments.length === 0) return [];

  const r = framework.scale();
  const vertices = framework.vertices();

  // 1. Source edge: n-gon edge 0 (vertex[0] → vertex[1])
  const sourceStart = vertices[0];
  const sourceEnd   = vertices[1];
  const sourceMid   = vec2.mid(sourceStart, sourceEnd);
  const sourceVec   = vec2.sub(sourceEnd, sourceStart);
  const sourceLen   = vec2.length(sourceVec);

  // 2. Target edge: the domain's OUTER boundary edge (domainVerts[1] → domainVerts[2]).
  //    domainVerts[0] is the origin corner; the outer edge is always the last two vertices.
  const domainVerts = wallpaperGroup.fundamentalDomain.vertices;
  const targetStart = { x: domainVerts[1].x * r, y: domainVerts[1].y * r };
  const targetEnd   = { x: domainVerts[2].x * r, y: domainVerts[2].y * r };
  const targetMid   = vec2.mid(targetStart, targetEnd);
  const targetVec   = vec2.sub(targetEnd, targetStart);
  const targetLen   = vec2.length(targetVec);

  // 3. Transform parameters: rotation + uniform scale
  const angleDiff  = vec2.heading(targetVec) - vec2.heading(sourceVec);
  const scaleFactor = targetLen / sourceLen;

  // 4. Apply edge-to-edge transform to every segment endpoint
  const transform = (p) => {
    // a. Translate so source midpoint is at origin
    const local   = vec2.sub(p, sourceMid);
    // b. Rotate to match target edge orientation
    const rotated = vec2.rotate(local, angleDiff);
    // c. Scale to match target edge length
    const scaled  = vec2.scale(rotated, scaleFactor);
    // d. Translate to target midpoint
    return vec2.add(scaled, targetMid);
  };

  return segments.map(seg => ({
    ...seg,
    start: transform(seg.start),
    end:   transform(seg.end),
  }));
}
