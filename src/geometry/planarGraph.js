import { segmentSegmentIntersection } from './intersect.js';

/**
 * Find all unique crossings (intersections and endpoints) among a set of segments.
 * Uses the provided snap grid to canonicalize coordinates and collapse
 * near-concurrent intersections.
 * 
 * @param {Array} segments - Array of {start, end} objects containing endpoints
 * @param {object} snap - Snap grid instance with .add(point)
 * @returns {Array} Array of canonical point objects
 */
export function findAllCrossings(segments, snap) {
  const points = new Set();

  for (let i = 0; i < segments.length; i++) {
    // Canonicalize and collect endpoints
    const p1 = snap.add(segments[i].start);
    const p2 = snap.add(segments[i].end);
    points.add(p1);
    points.add(p2);

    // Check intersection with all subsequent segments
    for (let j = i + 1; j < segments.length; j++) {
      const intersection = segmentSegmentIntersection(
        segments[i].start, segments[i].end,
        segments[j].start, segments[j].end
      );

      // If segments align perfectly or overlap exactly, we might get multiple crossings or no crossings.
      // But segmentSegmentIntersection gives us a point if they intersect cleanly, and we snap it.
      if (intersection) {
        const canonical = snap.add(intersection);
        points.add(canonical);
      }
    }
  }

  return Array.from(points);
}

/**
 * Convert overlapping full-length segments into non-overlapping graph edges,
 * while keeping track of which original "strand" each edge belongs to.
 * 
 * @param {Array} segments - Array of {start, end, ...} objects
 * @param {object} snap - Snap grid instance with .add(point)
 * @returns {Array} Array of sub-edges {start, end, strandId}
 */
export function buildStrandGraph(segments, snap) {
  // First, canonicalize all crossings
  const allCrossings = findAllCrossings(segments, snap);

  const edges = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const strandId = seg.strandId ?? i; // Default to index if no strandId
    
    // Find all canonical crossings that lie exactly on this segment
    const pointsOnSegment = [];
    
    // A point is on the segment if the distance from start to point 
    // plus distance from point to end equals distance from start to end.
    const start = snap.add(seg.start);
    const end = snap.add(seg.end);
    
    // Calculate full segment length once
    const segLen = Math.sqrt((end.x - start.x)**2 + (end.y - start.y)**2);
    
    for (const p of allCrossings) {
      const d1 = Math.sqrt((p.x - start.x)**2 + (p.y - start.y)**2);
      const d2 = Math.sqrt((end.x - p.x)**2 + (end.y - p.y)**2);
      
      // If the sum of distances is almost exactly the segment length, the point is on the line.
      if (Math.abs((d1 + d2) - segLen) < 1e-6) {
        pointsOnSegment.push({ point: p, dist: d1 });
      }
    }

    // Sort the discovered points by distance from the start point
    pointsOnSegment.sort((a, b) => a.dist - b.dist);

    // Create sub-edges between each adjacent pair of points
    for (let k = 0; k < pointsOnSegment.length - 1; k++) {
      const p1 = pointsOnSegment[k].point;
      const p2 = pointsOnSegment[k+1].point;
      
      // Avoid zero-length edges just in case
      if (p1 !== p2) {
        edges.push({
          start: p1,
          end: p2,
          strandId: strandId
        });
      }
    }
  }

  return edges;
}

// ─── Signed area (shoelace formula) ────────────────────────────────────────
// Positive = CCW, Negative = CW (outer / unbounded face)
function signedArea(vertices) {
  let area = 0;
  const n = vertices.length;
  for (let i = 0; i < n; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

/**
 * Extract the enclosed polygonal faces (regions) from the planar strand graph.
 *
 * Uses a half-edge / DCEL-style face walk:
 *   1. For every edge {start→end}, create a forward and backward half-edge.
 *   2. At each vertex, sort outgoing half-edges by polar angle.
 *   3. Each half-edge's "next" is the successor found by turning as far
 *      clockwise as possible from the arriving direction.
 *   4. Walk every unvisited half-edge chain — each closed walk is a face.
 *   5. Discard the outer (unbounded) face: it has the largest absolute
 *      signed area and will be negative (CW winding).
 *
 * @param {Array} edges - Array of {start, end, strandId} from buildStrandGraph
 * @returns {Array} Array of face objects: { vertices: [{x,y},...], area: number }
 */
export function extractRegions(edges) {
  if (edges.length === 0) return [];

  // ── 1. Build half-edges ─────────────────────────────────────────────────
  // Each half-edge: { from, to, twin, next, visited }
  const halfEdges = [];

  for (const edge of edges) {
    const fwd = { from: edge.start, to: edge.end,   twin: null, next: null, visited: false };
    const bwd = { from: edge.end,   to: edge.start, twin: null, next: null, visited: false };
    fwd.twin = bwd;
    bwd.twin = fwd;
    halfEdges.push(fwd, bwd);
  }

  // ── 2. Build adjacency: vertex → list of outgoing half-edges ───────────
  // Use object identity of vertex points (canonical refs from snap grid)
  const outgoing = new Map();  // vertex ref → [halfEdge, ...]

  for (const he of halfEdges) {
    if (!outgoing.has(he.from)) outgoing.set(he.from, []);
    outgoing.get(he.from).push(he);
  }

  // ── 3. Sort outgoing half-edges at each vertex by polar angle ───────────
  for (const [, hes] of outgoing) {
    hes.sort((a, b) => {
      const angA = Math.atan2(a.to.y - a.from.y, a.to.x - a.from.x);
      const angB = Math.atan2(b.to.y - b.from.y, b.to.x - b.from.x);
      return angA - angB;
    });
  }

  // ── 4. Link "next" pointers (turn-right / clockwise-most successor) ─────
  // After arriving along half-edge `he`, the next half-edge in the face is
  // the outgoing edge from `he.to` that is immediately CCW of the reverse
  // direction we arrived from. In sorted-angle terms: find the twin's angle
  // in the outgoing list at `he.to`, then take the predecessor (mod n).
  for (const he of halfEdges) {
    const vertex = he.to;
    const outs   = outgoing.get(vertex);
    if (!outs || outs.length === 0) continue;

    // The twin of `he` departs from `vertex` back toward `he.from`.
    const twinIdx = outs.indexOf(he.twin);

    // Predecessor in CCW sorted list = next face edge when turning right.
    const nextIdx = (twinIdx - 1 + outs.length) % outs.length;
    he.next = outs[nextIdx];
  }

  // ── 5. Walk face chains ─────────────────────────────────────────────────
  const faces = [];

  for (const start of halfEdges) {
    if (start.visited) continue;

    const faceVertices = [];
    let he = start;

    // Safety: prevent infinite loops from degenerate graphs
    const maxSteps = halfEdges.length + 1;
    let steps = 0;

    do {
      if (he.visited || steps++ > maxSteps) break;
      he.visited = true;
      faceVertices.push(he.from);
      he = he.next;
    } while (he && he !== start);

    if (faceVertices.length >= 3) {
      faces.push({
        vertices: faceVertices,
        area: signedArea(faceVertices),
      });
    }
  }

  // ── 6. Remove outer face ────────────────────────────────────────────────
  // The outer (unbounded) face has the largest absolute area and is CW
  // (negative signed area). Remove exactly one such face.
  if (faces.length === 0) return [];

  let outerIdx = 0;
  for (let i = 1; i < faces.length; i++) {
    if (Math.abs(faces[i].area) > Math.abs(faces[outerIdx].area)) {
      outerIdx = i;
    }
  }

  return faces.filter((_, i) => i !== outerIdx);
}
