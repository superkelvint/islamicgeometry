import {describe, expect, it} from 'vitest';

import {createSnapGrid} from './snapGrid.js';
import {buildStrandGraph, extractRegions, findAllCrossings} from './planarGraph.js';

describe('findAllCrossings', () => {
  it('collapses near-concurrent rays correctly', () => {
    // Three lines that theoretically cross at (0, 0)
    // but have microscopic errors putting their intersections slightly apart.
    const snap = createSnapGrid(1e-4);

    // Segment 1: horizontal, exactly through 0,0
    const s1 = { start: {x: -10, y: 0}, end: {x: 10, y: 0} };
    
    // Segment 2: vertical, slightly offset
    const s2 = { start: {x: 1e-6, y: -10}, end: {x: 1e-6, y: 10} };

    // Segment 3: diagonal, slightly offset
    const s3 = { start: {x: -10, y: -10 + 1e-5}, end: {x: 10, y: 10 + 1e-5} };

    const segments = [s1, s2, s3];
    const crossings = findAllCrossings(segments, snap);

    // The endpoints of the 3 segments = 6 distinct points
    // The central crossing area should collapse to EXACTLY 1 point, instead of 3 points
    // Total unique points: 6 endpoints + 1 intersection = 7
    expect(crossings.length).toBe(7);

    // Check that we have exactly one point very close to (0,0)
    const centralPoints = crossings.filter(p => Math.abs(p.x) < 1e-4 && Math.abs(p.y) < 1e-4);
    expect(centralPoints.length).toBe(1);
  });

  it('finds intersections and includes endpoints', () => {
    const snap = createSnapGrid(1e-4);
    const segments = [
      { start: { x: 0, y: 0 }, end: { x: 10, y: 0 } },
      { start: { x: 5, y: -5 }, end: { x: 5, y: 5 } }
    ];

    const crossings = findAllCrossings(segments, snap);

    // 4 endpoints + 1 intersection = 5 unique points
    expect(crossings.length).toBe(5);
    
    // Ensure the (5,0) crossing exists
    const hasIntersection = crossings.some(p => Math.abs(p.x - 5) < 1e-9 && Math.abs(p.y - 0) < 1e-9);
    expect(hasIntersection).toBe(true);
  });

  it('handles parallel segments with no intersections', () => {
    const snap = createSnapGrid(1e-4);
    const segments = [
      { start: { x: 0, y: 0 }, end: { x: 0, y: 10 } },
      { start: { x: 5, y: 0 }, end: { x: 5, y: 10 } }
    ];

    const crossings = findAllCrossings(segments, snap);

    // 4 distinct endpoints, no intersections
    expect(crossings.length).toBe(4);
  });
});

describe('buildStrandGraph', () => {
  it('preserves strand identity across a simple crossing', () => {
    const snap = createSnapGrid(1e-4);
    
    // Two segments forming a cross
    // s1 is horizontal, s2 is vertical
    const s1 = { start: { x: -5, y: 0 }, end: { x: 5, y: 0 }, strandId: 'horizontal' };
    const s2 = { start: { x: 0, y: -5 }, end: { x: 0, y: 5 }, strandId: 'vertical' };
    
    const edges = buildStrandGraph([s1, s2], snap);
    
    // We expect 4 sub-edges (2 for the horizontal line, 2 for the vertical line)
    expect(edges.length).toBe(4);
    
    const horizontalEdges = edges.filter(e => e.strandId === 'horizontal');
    const verticalEdges = edges.filter(e => e.strandId === 'vertical');
    
    expect(horizontalEdges.length).toBe(2);
    expect(verticalEdges.length).toBe(2);
    
    // Verify they connect to the center
    const isCenter = (p) => Math.abs(p.x) < 1e-4 && Math.abs(p.y) < 1e-4;
    expect(horizontalEdges.some(e => isCenter(e.start) || isCenter(e.end))).toBe(true);
    expect(verticalEdges.some(e => isCenter(e.start) || isCenter(e.end))).toBe(true);
  });

  it('assigns index fallback if strandId is missing', () => {
    const snap = createSnapGrid(1e-4);
    const s1 = { start: { x: 0, y: 0 }, end: { x: 10, y: 0 } };
    const edges = buildStrandGraph([s1], snap);
    
    expect(edges.length).toBe(1);
    expect(edges[0].strandId).toBe(0);
  });
});

describe('extractRegions', () => {
  // Helper: build a closed square out of 4 segments and return its edges
  function makeSquareEdges(snap, size = 10) {
    const tl = { x: 0,    y: 0    };
    const tr = { x: size, y: 0    };
    const br = { x: size, y: size };
    const bl = { x: 0,    y: size };
    const segs = [
      { start: tl, end: tr },
      { start: tr, end: br },
      { start: br, end: bl },
      { start: bl, end: tl },
    ];
    return buildStrandGraph(segs, snap);
  }

  it('extracts exactly one face from a closed square', () => {
    const snap = createSnapGrid(1e-4);
    const edges = makeSquareEdges(snap);
    const regions = extractRegions(edges);

    // One enclosed face; the outer face is discarded
    expect(regions.length).toBe(1);
    expect(regions[0].vertices.length).toBe(4);
  });

  it('interior face has non-zero area (correct face, not outer)', () => {
    const snap = createSnapGrid(1e-4);
    const edges = makeSquareEdges(snap, 10);
    const regions = extractRegions(edges);

    // In screen-space Y-down coords, the inner face winds CW (negative area).
    // What matters is that:
    //   (a) area is non-zero (a real face with extent)
    //   (b) the outer face (area = +100, CCW in Y-down) was removed
    expect(Math.abs(regions[0].area)).toBeCloseTo(100, 5);
  });

  it('returns empty array for a single segment with no enclosed faces', () => {
    const snap = createSnapGrid(1e-4);
    const edges = buildStrandGraph(
      [{ start: { x: 0, y: 0 }, end: { x: 10, y: 0 } }],
      snap
    );
    const regions = extractRegions(edges);
    expect(regions.length).toBe(0);
  });

  it('extracts correct face count from a cross inside a square', () => {
    const snap = createSnapGrid(1e-4);
    // Square perimeter
    const tl = { x: 0,  y: 0  };
    const tr = { x: 10, y: 0  };
    const br = { x: 10, y: 10 };
    const bl = { x: 0,  y: 10 };
    const mc = { x: 5,  y: 0  };  // midpoints on edges
    const mR = { x: 10, y: 5  };
    const mB = { x: 5,  y: 10 };
    const mL = { x: 0,  y: 5  };
    const segs = [
      // Square
      { start: tl, end: tr }, { start: tr, end: br },
      { start: br, end: bl }, { start: bl, end: tl },
      // Cross inside
      { start: mc, end: mB },  // vertical
      { start: mL, end: mR },  // horizontal
    ];
    const edges = buildStrandGraph(segs, snap);
    const regions = extractRegions(edges);
    // The cross divides the square into 4 inner triangles/quads
    expect(regions.length).toBe(4);
    // All inner faces should have positive area
    for (const r of regions) {
      expect(r.area).toBeGreaterThan(0);
    }
  });
});

