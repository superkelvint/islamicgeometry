import { createMemo } from 'solid-js';
import { vec2 } from '../../geometry/vec2.js';

/**
 * The framework is the scaffold upon which the Hankin construction is built.
 * It provides the vertices, edges, and midpoints of a regular n-gon.
 * 
 * @param {Function} n - Signal returning the fold count (number of vertices)
 * @param {Function} scale - Signal returning the circumradius
 */
export function createFramework(n, scale) {
  
  const vertices = createMemo(() => {
    const pts = [];
    const count = n();
    const r = scale();
    // Start at -PI/2 (top) to align with standard artistic practice
    for (let i = 0; i < count; i++) {
      const angle = (i * 2 * Math.PI) / count - Math.PI / 2;
      pts.push({
        x: r * Math.cos(angle),
        y: r * Math.sin(angle)
      });
    }
    return pts;
  });

  const edges = createMemo(() => {
    const verts = vertices();
    return verts.map((v, i) => ({
      start: v,
      end: verts[(i + 1) % verts.length]
    }));
  });

  const edgeMidpoints = createMemo(() => {
    return edges().map(edge => vec2.mid(edge.start, edge.end));
  });

  const inscribedRadius = createMemo(() => {
    return scale() * Math.cos(Math.PI / n());
  });

  // boundarySegments are the edges that the rays will extend until they hit.
  const boundarySegments = edges;

  /**
   * Diagonals are segments connecting non-adjacent vertices.
   * Useful for certain types of Islamic geometric constructions.
   */
  const diagonals = createMemo(() => {
    const verts = vertices();
    const diags = [];
    for (let i = 0; i < verts.length; i++) {
      for (let j = i + 2; j < verts.length; j++) {
        // Skip consecutive vertices and the last-first wrapping pair
        if (i === 0 && j === verts.length - 1) continue;
        diags.push({ start: verts[i], end: verts[j] });
      }
    }
    return diags;
  });

  return {
    n,
    scale,
    vertices,
    edges,
    edgeMidpoints,
    inscribedRadius,
    boundarySegments,
    diagonals
  };
}
