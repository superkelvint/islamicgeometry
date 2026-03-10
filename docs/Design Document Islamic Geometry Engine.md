# Design Document: Islamic Geometry Engine

## Implementation Guide for SolidJS

------

# 1. Overview and Philosophy

This document describes exactly what to build, in what order, and how to build it. It is written for a junior engineer who understands JavaScript and has basic familiarity with reactive UI frameworks.

## The Core Idea in Plain English

We are building a tool for artists who work in the Islamic geometric tradition. The artist's creative process moves from macro to micro:

1. **Macro** — choose a symmetry tradition (10-fold Mamluk, 6-fold Persian, 8-fold Abbasid). This constrains everything downstream.
2. **Meso** — navigate the design space within that tradition using parameters (contact angle, step value). Find the general character of the pattern.
3. **Micro** — refine the specific geometry of the fundamental unit (the stamp) using direct manipulation and proportional relationships.

The tool must serve all three levels. It must never force the artist to think at the wrong level of abstraction for what they are doing.

## The Two-Canvas Interface

The screen is always divided into two live views:

**The Stamp** (smaller, left): the fundamental domain — the minimal geometric unit from which the entire pattern is kaleidoscopically derived. This is where the artist draws. It shows symmetry axes, a proportional grid, and the segments the artist has authored. It is interactive.

**The Pattern** (larger, right): the full tiling, rendered with interlacing and symmetry applied. This is where the artist sees consequences. It is read-only.

Both views are always visible. There is no mode switch. Every edit in the stamp propagates to the pattern in real time. The artist makes local decisions and sees global consequences simultaneously.

This is not a feature. It is the fundamental interaction model of the tool.

## The Generator's Role

The Hankin method and the circle method are not primary construction tools — they are **stamp pre-populators**. When the artist selects a preset or adjusts a contact angle, the generator computes a suggested set of segments and places them in the stamp as a starting point. Those segments are rendered in a distinct visual style (faint blue) to indicate they are suggestions, not authorial decisions.

The moment the artist touches a segment — moves an endpoint, adds a new segment, snaps to a proportion — that segment becomes theirs (rendered gold). The generator is no longer in the loop for that segment. The stamp is the truth. The generators are convenient starting points.

## Two Construction Methods, One Pipeline

Both the Hankin method and the circle and compass method produce `Family<Segment>` that feeds into the shared downstream pipeline. The artist never needs to understand this distinction — it is an implementation detail. What they see is: choose a preset, see a pattern, refine it.

```
Generator (Hankin or Circle) → pre-populates stamp
Artist edits stamp            → produces Family<Segment>
                                        ↓
                              clipToFundamentalDomain
                                        ↓
                              SymmetryField (wallpaper group)
                                        ↓
                              StrandNetwork → Interlace
                                        ↓
                              Pattern view renders
```

## Why SolidJS

SolidJS signals give us the reactive dependency graph described in the architecture documents, built and battle-tested. The pattern you will repeat throughout:

```javascript
const [contactAngle, setContactAngle] = createSignal(72);
const rays    = createMemo(() => computeMidpointRays(framework(), contactAngle()));
const network = createMemo(() => buildStrandNetwork(rays()));
```

Change `contactAngle` and everything downstream recomputes automatically, in the right order.

------

# 2. Repository Structure

```
src/
  geometry/
    vec2.js                   # Vector math utilities
    intersect.js              # Line/segment intersection math
    planarGraph.js            # Planar graph, strand extraction, face extraction
    snapGrid.js               # Floating point snap/merge utility
    clip.js                   # Sutherland-Hodgman polygon clip
  domain/
    hankin/
      framework.js            # Framework: polygon scaffold (used by Circle/Rosette)
      contactAngle.js         # ContactAngle: typed, bounded parameter
      domainHankin.js         # DomainHankin: rays from domain outer edge (primary Hankin path)
      midpointRays.js         # MidpointRays: n-gon ray generation (retained, not in main pipeline)
      extendUntil.js          # ExtendUntil: ray extension to boundary (retained, not in main pipeline)
    circle/
      dividedCircle.js        # DividedCircle: n points on a circle
      chordFamily.js          # ChordFamily: {n/k} star polygon segments
      concentricCircles.js    # ConcentricCircles + canonicalRosetteRatio
    shared/
      strandNetwork.js        # StrandNetwork: planar graph
      interlace.js            # Interlace: over/under topology
      symmetryField.js        # SymmetryField: wallpaper group tiling
      motifToDomain.js        # Spatial adapter: n-gon space → domain space (Circle/Rosette only)
  wallpaperGroups/
    index.js                  # Registry of supported groups + fundamental domains
  stamp/
    editor.js                 # Stamp editor: segment authoring + constraints
    proportions.js            # Proportional ratio constants and snap grid
    symmetryAxes.js           # Axis rendering and endpoint snapping
    validator.js              # T-junction and continuity diagnostics
  renderer/
    patternView.js            # Full pattern canvas renderer
    stampView.js              # Stamp canvas renderer
  presets/
    index.js                  # Named (framework, angle/step) pairs
  app.jsx                     # Root component
```

------

# 3. Foundational Math

## `src/geometry/vec2.js`

```javascript
export const vec2 = {
  create: (x, y) => ({ x, y }),
  add:    (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
  sub:    (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
  scale:  (v, s) => ({ x: v.x * s,   y: v.y * s   }),
  dot:    (a, b) => a.x * b.x + a.y * b.y,
  cross:  (a, b) => a.x * b.y - a.y * b.x,
  length:    (v) => Math.sqrt(v.x * v.x + v.y * v.y),
  normalize: (v) => {
    const len = vec2.length(v);
    return len === 0 ? { x: 0, y: 0 } : vec2.scale(v, 1 / len);
  },
  rotate: (v, a) => ({
    x: v.x * Math.cos(a) - v.y * Math.sin(a),
    y: v.x * Math.sin(a) + v.y * Math.cos(a),
  }),
  dist:        (a, b) => vec2.length(vec2.sub(a, b)),
  mid:         (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
  angle:       (v)    => Math.atan2(v.y, v.x),
  nearlyEqual: (a, b, eps = 1e-9) =>
    Math.abs(a.x - b.x) < eps && Math.abs(a.y - b.y) < eps,
};
```

**Write unit tests for every function before moving on.**

------

# 4. Floating Point Safety

Two traps corrupt the planar graph silently. Read before writing any Phase 5+ code.

**Trap 1 — Near-coincident vertices** produce microscopic triangular faces that break half-edge traversal or cause infinite loops.

**Trap 2 — Vertex hits during ray extension** produce duplicate crossings or zero-length segments that break face extraction.

**Mitigation: a shared snap grid canonicalizes all coordinates before they enter the graph.**

## `src/geometry/snapGrid.js`

```javascript
export function createSnapGrid(resolution = 1e-4) {
  const grid = new Map();

  function key(x, y) {
    return `${Math.round(x / resolution)},${Math.round(y / resolution)}`;
  }

  function add(point) {
    const k = key(point.x, point.y);
    if (grid.has(k)) return grid.get(k);
    const ix = Math.round(point.x / resolution);
    const iy = Math.round(point.y / resolution);
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        const neighbor = grid.get(`${ix+dx},${iy+dy}`);
        if (!neighbor) continue;
        const d = Math.sqrt((neighbor.x-point.x)**2 + (neighbor.y-point.y)**2);
        if (d < resolution) return neighbor;
      }
    }
    const canonical = { x: point.x, y: point.y };
    grid.set(k, canonical);
    return canonical;
  }

  return { add };
}
```

Every coordinate entering the planar graph must pass through `snap.add()`. The snap grid is shared across the entire pipeline for one pattern and reset whenever `n` or `scale` changes.

------

# 5. Proportional Ratio System

**Build this before the stamp editor. It is used everywhere in the micro layer.**

Traditional Islamic geometry is constructed with compass and straightedge. The natural constants that emerge from those tools are φ, √2, √3, and √5. A pattern whose lengths are expressed in these terms scales perfectly, maintains mathematical exactitude, and aligns with the tradition. A pattern expressed as raw floats does none of these things.

The proportional system gives the artist a vocabulary of named geometric relationships rather than numbers.

## `src/stamp/proportions.js`

```javascript
// The fundamental geometric constants of the tradition.
// All proportional values are expressed as multiples of a reference length r,
// which is the circumradius of the framework polygon.

export const RATIOS = {
  'φ':       (r) => r * 1.6180339887,   // Golden ratio
  'φ⁻¹':    (r) => r * 0.6180339887,   // Golden ratio conjugate
  '√2':      (r) => r * 1.4142135624,
  '√2/2':    (r) => r * 0.7071067812,
  '√3':      (r) => r * 1.7320508076,
  '√3/2':    (r) => r * 0.8660254038,   // Height of equilateral triangle
  '√5':      (r) => r * 2.2360679775,
  '(√5-1)/2':(r) => r * 0.6180339887,  // Same as φ⁻¹ — named for clarity
  '1':       (r) => r,
  '1/2':     (r) => r * 0.5,
};

export const RATIO_NAMES = Object.keys(RATIOS);

/**
 * Snap a raw distance to the nearest named ratio value.
 * Returns { name, value, distance } for the closest match.
 *
 * @param {number} rawDist  - the distance to snap
 * @param {number} r        - the reference circumradius
 * @param {number} threshold - max distance to snap (in canvas units)
 */
export function snapToRatio(rawDist, r, threshold = 8) {
  let best = null;
  for (const [name, fn] of Object.entries(RATIOS)) {
    const value = fn(r);
    const dist  = Math.abs(rawDist - value);
    if (dist < threshold && (!best || dist < best.distance)) {
      best = { name, value, distance: dist };
    }
  }
  return best; // null if no ratio is close enough
}

/**
 * Build a proportional grid for the stamp view.
 * Returns an array of { point, labels } — candidate snap points
 * at all named ratio intersections within the fundamental domain.
 *
 * The artist sees these as faint dots. Endpoints snap to them gently.
 */
export function buildProportionalGrid(fundamentalDomain, r) {
  const { vertices } = fundamentalDomain;
  const points = [];

  // For each pair of vertices, place candidate points at all ratio distances
  // along the edge between them.
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const edgeDir = vec2.normalize(vec2.sub(b, a));
    const edgeLen = vec2.dist(a, b);

    for (const [name, fn] of Object.entries(RATIOS)) {
      const d = fn(r);
      if (d > edgeLen) continue;
      points.push({
        point:  vec2.add(a, vec2.scale(edgeDir, d)),
        labels: [name],
      });
    }
  }

  // Also add the center of the fundamental domain
  const cx = vertices.reduce((s, v) => s + v.x, 0) / vertices.length;
  const cy = vertices.reduce((s, v) => s + v.y, 0) / vertices.length;
  points.push({ point: { x: cx, y: cy }, labels: ['center'] });

  return points;
}
```

### How Snapping Feels to the Artist

When the artist drags a segment endpoint, the endpoint moves freely until it comes within 8 canvas pixels of a proportional grid point. At that distance it is gently pulled toward the grid point — not a hard snap, but a soft attraction. A small label appears: "φ⁻¹ × r." If the artist releases, the endpoint locks to that proportion. If they continue dragging past the attraction radius, the endpoint breaks free and continues moving freely.

This must feel like the geometry finding its natural home, not the tool refusing the artist.

------

# 6. Wallpaper Group Registry

**This is reference data, not derived math. Look up the values from standard crystallographic tables and encode them directly.**

## `src/wallpaperGroups/index.js`

```javascript
import { vec2 } from '../geometry/vec2.js';

/**
 * Registry of supported wallpaper groups.
 *
 * Each entry defines:
 *   - fundamentalDomain: the vertices of the fundamental domain triangle
 *     in normalized coordinates (circumradius = 1). Scale by framework.scale().
 *   - symmetryOps: the set of isometry operations (rotations + reflections)
 *     that tile the fundamental domain to fill the unit cell.
 *   - latticeVectors: the two translation vectors of the periodic lattice.
 *   - axes: the symmetry axes within the fundamental domain, as line definitions.
 *     Used for endpoint snapping and T-junction prevention.
 *   - folds: which fold counts this group supports.
 */
export const WALLPAPER_GROUPS = {

  // Square-based: 4-fold and 8-fold patterns
  // Fundamental domain: right isosceles triangle, 1/8 of the square cell
  // Angles: 45°-45°-90°
  p4m: {
    folds: [4, 8],
    fundamentalDomain: {
      vertices: [
        { x: 0,   y: 0   },   // center of square cell
        { x: 1,   y: 0   },   // corner of cell
        { x: 0.5, y: 0.5 },   // midpoint of cell edge
      ],
    },
    latticeVectors: (scale) => [
      { x: scale * 2, y: 0          },
      { x: 0,         y: scale * 2  },
    ],
    axes: [
      { from: { x: 0, y: 0 }, to: { x: 1, y: 0   } },  // horizontal
      { from: { x: 0, y: 0 }, to: { x: 1, y: 1   } },  // diagonal
      { from: { x: 1, y: 0 }, to: { x: 0.5, y: 0.5 } }, // perpendicular bisector
    ],
    // 8 symmetry operations: 4 rotations × 2 (with reflection)
    symmetryOps: [
      { rotate: 0,   reflect: false },
      { rotate: 90,  reflect: false },
      { rotate: 180, reflect: false },
      { rotate: 270, reflect: false },
      { rotate: 0,   reflect: true  },
      { rotate: 90,  reflect: true  },
      { rotate: 180, reflect: true  },
      { rotate: 270, reflect: true  },
    ],
  },

  // Hexagonal-based: 6-fold and 12-fold patterns
  // Fundamental domain: 30-60-90 right triangle, 1/12 of the hexagonal cell
  p6m: {
    folds: [6, 12],
    fundamentalDomain: {
      vertices: [
        { x: 0,                  y: 0    },  // center of hexagon
        { x: 1,                  y: 0    },  // vertex of hexagon
        { x: 0.5, y: Math.sqrt(3) / 2   },  // midpoint of hexagon edge
      ],
    },
    latticeVectors: (scale) => [
      { x: scale * 2,        y: 0                    },
      { x: scale,            y: scale * Math.sqrt(3) },
    ],
    axes: [
      { from: { x: 0, y: 0 }, to: { x: 1,   y: 0                } },
      { from: { x: 0, y: 0 }, to: { x: 0.5, y: Math.sqrt(3) / 2 } },
      { from: { x: 1, y: 0 }, to: { x: 0.5, y: Math.sqrt(3) / 2 } },
    ],
    // 12 symmetry operations: 6 rotations × 2 (with reflection)
    symmetryOps: [
      { rotate: 0,   reflect: false },
      { rotate: 60,  reflect: false },
      { rotate: 120, reflect: false },
      { rotate: 180, reflect: false },
      { rotate: 240, reflect: false },
      { rotate: 300, reflect: false },
      { rotate: 0,   reflect: true  },
      { rotate: 60,  reflect: true  },
      { rotate: 120, reflect: true  },
      { rotate: 180, reflect: true  },
      { rotate: 240, reflect: true  },
      { rotate: 300, reflect: true  },
    ],
  },

  // Triangular: 3-fold patterns with reflections
  // Fundamental domain: equilateral triangle, 1/6 of the hexagonal cell
  p3m1: {
    folds: [3],
    fundamentalDomain: {
      vertices: [
        { x: 0,   y: 0                  },
        { x: 1,   y: 0                  },
        { x: 0.5, y: Math.sqrt(3) / 2  },
      ],
    },
    latticeVectors: (scale) => [
      { x: scale * 2, y: 0                    },
      { x: scale,     y: scale * Math.sqrt(3) },
    ],
    axes: [
      { from: { x: 0, y: 0 }, to: { x: 1,   y: 0                } },
      { from: { x: 0, y: 0 }, to: { x: 0.5, y: Math.sqrt(3) / 2 } },
      { from: { x: 1, y: 0 }, to: { x: 0.5, y: Math.sqrt(3) / 2 } },
    ],
    symmetryOps: [
      { rotate: 0,   reflect: false },
      { rotate: 120, reflect: false },
      { rotate: 240, reflect: false },
      { rotate: 0,   reflect: true  },
      { rotate: 120, reflect: true  },
      { rotate: 240, reflect: true  },
    ],
  },

  // 10-fold: uses local D10 symmetry of a single decagonal cell.
  // The fundamental domain is 1/20 of the decagon — a very narrow
  // isosceles triangle. The decagonal cell is then tiled periodically
  // using a rectangular approximation lattice.
  // Note: true 10-fold patterns are aperiodic. This is a standard
  // artistic approximation that matches historical practice.
  d10: {
    folds: [10],
    fundamentalDomain: {
      vertices: [
        { x: 0, y: 0 },
        { x: Math.cos(0),              y: Math.sin(0)              },
        { x: Math.cos(Math.PI / 10),   y: Math.sin(Math.PI / 10)  },
      ],
    },
    latticeVectors: (scale) => [
      { x: scale * 2, y: 0          },
      { x: 0,         y: scale * 2  },
    ],
    axes: [
      { from: { x: 0, y: 0 }, to: { x: Math.cos(0),            y: Math.sin(0)            } },
      { from: { x: 0, y: 0 }, to: { x: Math.cos(Math.PI / 10), y: Math.sin(Math.PI / 10) } },
    ],
    symmetryOps: Array.from({ length: 10 }, (_, i) => ([
      { rotate: i * 36, reflect: false },
      { rotate: i * 36, reflect: true  },
    ])).flat(),
  },
};

/**
 * Get the wallpaper group for a given fold count.
 */
export function groupForFold(n) {
  for (const [key, group] of Object.entries(WALLPAPER_GROUPS)) {
    if (group.folds.includes(n)) return { key, ...group };
  }
  return WALLPAPER_GROUPS.d10; // fallback for exotic fold counts
}
```

------

# 7. Clip to Fundamental Domain

## `src/geometry/clip.js`

Standard Sutherland-Hodgman polygon clip. Takes a set of segments and clips them to the fundamental domain triangle. This is how generator output is converted to stamp contents.

```javascript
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
```

------

# 8. The Stamp Editor

The stamp editor is the heart of the micro-level interaction. It manages the fundamental domain canvas, the artist's segments, endpoint snapping, and constraint enforcement.

## `src/stamp/symmetryAxes.js`

```javascript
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
 * @param {Array}  axes        from WALLPAPER_GROUPS[group].axes (scaled)
 * @param {number} snapRadius  canvas pixels within which snap activates
 */
export function snapToAxis(point, axes, snapRadius = 12) {
  let nearest = null;

  for (let i = 0; i < axes.length; i++) {
    const axis = axes[i];
    const dir  = vec2.normalize(vec2.sub(axis.to, axis.from));
    const t    = vec2.dot(vec2.sub(point, axis.from), dir);
    const proj = vec2.add(axis.from, vec2.scale(dir, t));
    const dist = vec2.dist(point, proj);

    if (dist < snapRadius && (!nearest || dist < nearest.dist)) {
      nearest = { dist, point: proj, axisIndex: i };
    }
  }

  return nearest; // null if no axis is close enough
}
```

## `src/stamp/validator.js`

```javascript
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
          type:          'open-termination',
          segmentIndex:  i,
          point:         endpoint,
          message:       'Strand terminates in open space. ' +
                         'Endpoints must land on a symmetry axis or another strand endpoint.',
        });
      }
    }
  }

  return diagnostics;
}
```

## `src/stamp/editor.js`

```javascript
import { createSignal, createMemo }  from 'solid-js';
import { snapToAxis }                from './symmetryAxes.js';
import { snapToRatio, buildProportionalGrid } from './proportions.js';
import { validateStamp }             from './validator.js';
import { clipToFundamentalDomain }   from '../geometry/clip.js';

/**
 * The stamp editor manages the artist's segment authoring within the
 * fundamental domain.
 *
 * It owns:
 *   - suggestedSegments: segments from the generator (blue, read-only display)
 *   - authoredSegments:  segments the artist has created or modified (gold)
 *   - activeSegments:    the merge of the two, fed into SymmetryField
 *
 * When the artist first touches a suggested segment, it moves from
 * suggested to authored. The generator is no longer involved for that segment.
 *
 * @param {object} wallpaperGroup  from WALLPAPER_GROUPS
 * @param {function} scale         signal: framework circumradius
 */
export function createStampEditor(wallpaperGroup, scale) {
  // Segments from generators — the starting suggestion
  const [suggestedSegments, setSuggestedSegments] = createSignal([]);
  // Segments authored by the artist
  const [authoredSegments,  setAuthoredSegments]  = createSignal([]);
  // Which suggested segments have been "claimed" by the artist
  const [claimed,           setClaimed]           = createSignal(new Set());

  // Proportional grid snap points — recomputed when scale changes
  const proportionalGrid = createMemo(() =>
    buildProportionalGrid(wallpaperGroup.fundamentalDomain, scale())
  );

  // Scaled symmetry axes
  const scaledAxes = createMemo(() =>
    wallpaperGroup.axes.map(axis => ({
      from: { x: axis.from.x * scale(), y: axis.from.y * scale() },
      to:   { x: axis.to.x   * scale(), y: axis.to.y   * scale() },
    }))
  );

  // The active segments that feed into SymmetryField:
  // authored segments + unclaimed suggested segments
  const activeSegments = createMemo(() => [
    ...authoredSegments(),
    ...suggestedSegments().filter((_, i) => !claimed().has(i)),
  ]);

  // Validation diagnostics — rerun whenever active segments change
  const diagnostics = createMemo(() =>
    validateStamp(activeSegments(), scaledAxes(), scale())
  );

  /**
   * Called by the generator when the preset or parameters change.
   * Replaces the suggested segments and resets claimed state.
   * Authored segments are preserved — the artist's work is never overwritten
   * by a generator update.
   */
  function setSuggestion(segments) {
    const clipped = clipToFundamentalDomain(
      segments, wallpaperGroup.fundamentalDomain, scale()
    );
    setSuggestedSegments(clipped);
    setClaimed(new Set()); // reset claimed — new suggestion, fresh start
  }

  /**
   * Snap an endpoint during drag.
   * Priority order:
   *   1. Proportional grid (if within threshold) — soft attraction
   *   2. Symmetry axis (if within threshold) — prevents open termination
   *   3. Other segment endpoints (if within threshold) — ensures connectivity
   *   4. Raw cursor position — free movement
   *
   * Returns { point, label, snapped } where label is the name of the
   * snap target (e.g. "φ⁻¹ × r", "symmetry axis") for display in the stamp.
   */
  function snapEndpoint(rawPoint) {
    const r     = scale();
    const axes  = scaledAxes();
    const grid  = proportionalGrid();
    const segs  = activeSegments();

    // 1. Proportional grid
    let bestRatio = null, bestRatioDist = Infinity;
    for (const { point, labels } of grid) {
      const d = vec2.dist(rawPoint, point);
      if (d < 8 && d < bestRatioDist) {
        bestRatioDist = d;
        bestRatio = { point, label: labels[0] };
      }
    }
    if (bestRatio) return { point: bestRatio.point, label: bestRatio.label, snapped: 'ratio' };

    // 2. Symmetry axis
    const axisSnap = snapToAxis(rawPoint, axes, 12);
    if (axisSnap) return { point: axisSnap.point, label: 'symmetry axis', snapped: 'axis' };

    // 3. Other endpoints
    for (const seg of segs) {
      for (const ep of [seg.start, seg.end]) {
        if (vec2.dist(rawPoint, ep) < 8)
          return { point: ep, label: 'endpoint', snapped: 'endpoint' };
      }
    }

    // 4. Free
    return { point: rawPoint, label: null, snapped: false };
  }

  /**
   * Claim a suggested segment — move it from suggested to authored.
   * Called when the artist first interacts with a suggested segment.
   */
  function claimSegment(index) {
    const seg = suggestedSegments()[index];
    if (!seg) return;
    setClaimed(prev => new Set([...prev, index]));
    setAuthoredSegments(prev => [...prev, { ...seg, authored: true }]);
  }

  /**
   * Add a new segment drawn by the artist.
   */
  function addSegment(start, end) {
    const snappedStart = snapEndpoint(start).point;
    const snappedEnd   = snapEndpoint(end).point;
    setAuthoredSegments(prev => [
      ...prev,
      { start: snappedStart, end: snappedEnd, authored: true, role: 'motif' },
    ]);
  }

  /**
   * Move an endpoint of an authored segment.
   * Called continuously during drag — returns snapped position for cursor display.
   */
  function moveEndpoint(segIndex, endpointKey, rawPoint) {
    const snap = snapEndpoint(rawPoint);
    setAuthoredSegments(prev => prev.map((seg, i) =>
      i === segIndex ? { ...seg, [endpointKey]: snap.point } : seg
    ));
    return snap; // caller uses this to display the snap label
  }

  return {
    suggestedSegments, authoredSegments, activeSegments,
    proportionalGrid, scaledAxes, diagnostics,
    setSuggestion, snapEndpoint, claimSegment, addSegment, moveEndpoint,
  };
}
```

------

# 9. The Hankin and Circle Paths

## 9a. Hankin Path — Domain-Based Ray Generation

**The Hankin method generates rays directly in the fundamental domain's coordinate space.** This is the architecturally correct approach because:

- The fundamental domain outer boundary edge *is* the polygon edge where contact angles are measured
- No coordinate transform from n-gon space to domain space is needed
- Works correctly for all n (4, 6, 8, 10) without special-casing

### Why not the n-gon approach?

An earlier approach generated 2n rays from all n-gon edge midpoints in full polygon space, then tried to rotate/scale them into the domain via `motifToDomain`. This fails because:

1. The rotation needed to align the n-gon edge to the domain edge also rotates the Hankin rays, distorting the contact angle
2. For n=8, octagons do not tile — the square gaps between octagons contain essential secondary star geometry that cannot be generated by octagon-only tiling

### `src/domain/hankin/domainHankin.js`

```javascript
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
 * This generates the 1–2 segments that form the Hankin motif for one
 * fundamental domain. The wallpaper symmetry ops tile the rest.
 *
 * @param {object}   wallpaperGroup  - from WALLPAPER_GROUPS (with .fundamentalDomain)
 * @param {object}   contactAngle    - signal object with .value() in degrees
 * @param {function} scale           - signal returning circumradius
 */
export function createDomainHankin(wallpaperGroup, contactAngle, scale) {
  return createMemo(() => {
    const r    = scale();
    const θ    = contactAngle.value() * (Math.PI / 180);
    const verts = wallpaperGroup.fundamentalDomain.vertices.map(v => ({
      x: v.x * r,
      y: v.y * r,
    }));

    // Outer edge: always vertices[1] → vertices[2]
    const p1  = verts[1];
    const p2  = verts[2];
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

    // Other domain edges (to extend until they hit)
    const otherEdges = [
      { a: verts[0], b: verts[1] },
      { a: verts[2], b: verts[0] },
      // For domains with 4 vertices (p3m1), include edge [2]→[3] and [3]→[0]
      ...( verts.length > 3
        ? [{ a: verts[2], b: verts[3] }, { a: verts[3], b: verts[0] }]
        : []
      ),
    ];

    const segments = [];

    for (const sign of [+1, -1]) {
      const dir = vec2.rotate(normal, sign * θ);
      const p2far = vec2.add(mid, vec2.scale(dir, r * 10)); // far point on ray

      let closestDist = Infinity;
      let closestHit  = null;

      for (const edge of otherEdges) {
        const hit = lineLineIntersection(mid, p2far, edge.a, edge.b);
        if (!hit) continue;
        const toHit = vec2.sub(hit, mid);
        const dot   = vec2.dot(toHit, dir);
        if (dot < 1e-6) continue; // behind the ray
        const dist = vec2.length(toHit);
        if (dist < closestDist) { closestDist = dist; closestHit = hit; }
      }

      if (closestHit) {
        segments.push({ start: mid, end: closestHit });
      }
    }

    return segments;
  });
}
```

## 9b. Circle and Rosette Paths — Spatial Adapter Required

The circle and rosette methods generate geometry **radially from the origin** (chords of a circle centered at the n-gon center). This geometry cannot be expressed as domain-edge rays. These paths **must use `motifToDomain`** as a spatial adapter to map from n-gon space into domain space before clipping.

```javascript
// In app.jsx — per-method branching:
switch (method()) {
  case 'hankin':
    // Domain-native — no spatial adapter needed
    editor.setSuggestion(hankinSegments());
    break;
  case 'circle':
    editor.setSuggestion(mapToDomain(outerChords.segments(), frame, groupDef));
    break;
  case 'rosette':
    editor.setSuggestion(mapToDomain(
      [...outerChords.segments(), ...innerChords.segments()], frame, groupDef
    ));
    break;
}
```

`framework.js`, `midpointRays.js`, and `extendUntil.js` are retained in the codebase for the Circle/Rosette framework and for tests, but are no longer part of the main Hankin pipeline.

------

# 10. Worked Examples

## Classic 10-Pointed Persian Star (Circle Method)

```javascript
import { createSignal, createMemo } from 'solid-js';
import { createSnapGrid }           from '../geometry/snapGrid.js';
import { createFramework }          from '../domain/hankin/framework.js';
import { createFrameworkCircle }    from '../domain/circle/dividedCircle.js';
import { createChordFamily }        from '../domain/circle/chordFamily.js';
import { createStrandNetwork }      from '../domain/shared/strandNetwork.js';
import { createInterlace }          from '../domain/shared/interlace.js';
import { createSymmetryField }      from '../domain/shared/symmetryField.js';
import { createStampEditor }        from '../stamp/editor.js';
import { groupForFold }             from '../wallpaperGroups/index.js';

export function createPersianStar() {
  const [n,    setN]    = createSignal(10);
  const [scale, setScale] = createSignal(200);
  const [step,  setStep]  = createSignal(3);    // {10/3}

  const framework    = createFramework(n, scale);
  const group        = createMemo(() => groupForFold(n()));
  const stampEditor  = createStampEditor(group(), scale);

  const outerCircle  = createFrameworkCircle(framework, 1.0);
  const chords       = createChordFamily(outerCircle, step);

  // When chords change, update the stamp suggestion
  createEffect(() => stampEditor.setSuggestion(chords.segments()));

  const snap = createMemo(() => {
    framework.n(); framework.scale();
    return createSnapGrid(1e-4);
  });

  const snappedSegments = createMemo(() => {
    const s = snap();
    return stampEditor.activeSegments().map(seg => ({
      ...seg, start: s.add(seg.start), end: s.add(seg.end),
    }));
  });

  const network = createStrandNetwork(snappedSegments, snap);
  const woven   = createInterlace(network);
  const pattern = createSymmetryField(woven, network, framework,
                    () => ({ width: 800, height: 800 }));

  return {
    n, setN, step, setStep, scale, setScale,
    stampEditor, group,
    network, woven, pattern,
    diagnostics:    stampEditor.diagnostics,
    isConsistent:   () => woven().isConsistent,
    contradictions: () => woven().contradictions,
  };
}
```

## Rosette with Inner Petal Ring

```javascript
import { canonicalRosetteRatio } from '../domain/circle/concentricCircles.js';

export function createRosette() {
  const [n,          setN]          = createSignal(10);
  const [scale,      setScale]      = createSignal(200);
  const [step,       setStep]       = createSignal(3);
  const [innerScale, setInnerScale] = createSignal(null); // null = canonical

  const framework   = createFramework(n, scale);
  const group       = createMemo(() => groupForFold(n()));
  const stampEditor = createStampEditor(group(), scale);

  const outerCircle = createFrameworkCircle(framework, 1.0);
  const outerChords = createChordFamily(outerCircle, step);

  const innerRadius = createMemo(() =>
    innerScale() !== null
      ? framework.inscribedRadius() * innerScale()
      : canonicalRosetteRatio(framework.inscribedRadius(), n(), step())
  );
  const innerCircle = createFrameworkCircle(framework,
    createMemo(() => innerRadius() / framework.inscribedRadius())
  );
  const innerChords = createChordFamily(innerCircle, () => 1);

  // Merge both chord families into the stamp suggestion.
  // StrandNetwork will find all intersections between them automatically —
  // including the cross-family intersections that produce the petal ring.
  // The rosette structure is not constructed explicitly; it emerges.
  createEffect(() => {
    stampEditor.setSuggestion([
      ...outerChords.segments(),
      ...innerChords.segments(),
    ]);
  });

  const snap = createMemo(() => {
    framework.n(); framework.scale();
    return createSnapGrid(1e-4);
  });

  const snappedSegments = createMemo(() => {
    const s = snap();
    return stampEditor.activeSegments().map(seg => ({
      ...seg, start: s.add(seg.start), end: s.add(seg.end),
    }));
  });

  const network = createStrandNetwork(snappedSegments, snap);
  const woven   = createInterlace(network);
  const pattern = createSymmetryField(woven, network, framework,
                    () => ({ width: 800, height: 800 }));

  return {
    n, setN, step, setStep, scale, setScale,
    innerScale, setInnerScale,
    stampEditor, group,
    network, woven, pattern,
    canonicalInnerRadius: createMemo(() =>
      canonicalRosetteRatio(framework.inscribedRadius(), n(), step())
    ),
    diagnostics:    stampEditor.diagnostics,
    isConsistent:   () => woven().isConsistent,
    contradictions: () => woven().contradictions,
  };
}
```

------

# 11. The Unified Architecture

```
Parameters
  createSignal: n, scale, contactAngle, step, innerScale

── Hankin path ──────────────────────────────────────────────────────
WallpaperGroups registry                  → fundamentalDomain (outer edge = input)
ContactAngle(rawAngle, framework)         → typed, bounded, framework-aware
DomainHankin(wallpaperGroup, contactAngle, scale)
  Shoots 2 rays from outer-edge midpoint at ±θ from inward normal
  Extends to nearest domain boundary edge
  → 1–2 Family<Segment> in domain space (no adapter needed)

── Circle / Rosette path ────────────────────────────────────────────
Framework(n, scale)                       → n-gon scaffold for radial geometry
DividedCircle(center, radius, n)          → Family<Point>
createFrameworkCircle(framework, scale)   → DividedCircle (n in sync)
ChordFamily(dividedCircle, step)          → Family<Segment> in n-gon space
canonicalRosetteRatio(r, n, k)           → Float
mapToDomain(segments, framework, group)  → Family<Segment> in domain space
  (spatial adapter: aligns n-gon edge to domain outer edge)

── Stamp layer ───────────────────────────────────────────────────────
WallpaperGroups registry                  → fundamentalDomain, axes, symmetryOps
clipToFundamentalDomain(segs, group, r)  → Family<Segment>
ProportionalGrid(fundamentalDomain, r)   → snap points at φ, √2, √3, √5
StampEditor
  .suggestedSegments                      → blue, from generators
  .authoredSegments                       → gold, from artist
  .activeSegments                         → merge, feeds downstream
  .snapEndpoint(point)                    → priority: ratio > axis > endpoint > free
  .diagnostics                            → T-junctions, open terminations

── Shared downstream ────────────────────────────────────────────────
StrandNetwork(activeSegments, snap)
  .strands, .crossings, .networkSegments, .regions
Interlace(network)
  .crossings (with elevation), .isConsistent, .contradictions
SymmetryField(interlace, network, framework, canvasSize)
  → Family<Segment> for renderer

── Rendering ────────────────────────────────────────────────────────
StampView: interactive, shows domain triangle, axes, proportional grid,
           blue suggested segments, gold authored segments, diagnostics
PatternView: read-only, full tiling with interlacing
```

------

# 12. Rendering: Two Live Views

## `src/renderer/stampView.js`

The stamp view renders the fundamental domain with all its overlays. It is also the interaction surface for the artist.

```javascript
import { createEffect } from 'solid-js';
import { vec2 }         from '../geometry/vec2.js';

/**
 * Attach the stamp view renderer and interaction handlers to a canvas.
 *
 * Visual layers (bottom to top):
 *   1. Fundamental domain triangle (dark fill, silver border)
 *   2. Proportional grid points (very faint dots)
 *   3. Symmetry axes (faint silver lines)
 *   4. Suggested segments (faint blue — generator output)
 *   5. Authored segments (gold — artist output)
 *   6. Active endpoint (bright highlight + snap label)
 *   7. Diagnostics (orange markers for T-junctions, open terminations)
 *
 * Interaction:
 *   - Click on a suggested segment → claim it (turns gold), begin drag
 *   - Click on empty domain space → begin new segment
 *   - Drag endpoint → live snap feedback, pattern view updates in real time
 *   - Hover over authored segment → highlight, show delete option
 */
export function attachStampView(canvas, stampEditor, wallpaperGroup, scale) {
  const ctx = canvas.getContext('2d');
  let dragState = null; // { type: 'endpoint'|'new', segIndex, endpointKey, currentPoint }

  // ── Render ─────────────────────────────────────────────────────────
  createEffect(() => {
    const suggested    = stampEditor.suggestedSegments();
    const authored     = stampEditor.authoredSegments();
    const axes         = stampEditor.scaledAxes();
    const grid         = stampEditor.proportionalGrid();
    const diagnostics  = stampEditor.diagnostics();
    const s            = scale();

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Center the stamp in the canvas
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);

    // 1. Fundamental domain
    const domain = wallpaperGroup.fundamentalDomain.vertices.map(v =>
      ({ x: v.x * s, y: v.y * s })
    );
    ctx.beginPath();
    ctx.moveTo(domain[0].x, domain[0].y);
    domain.slice(1).forEach(v => ctx.lineTo(v.x, v.y));
    ctx.closePath();
    ctx.fillStyle   = '#1a1008';
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,200,200,0.3)';
    ctx.lineWidth   = 1;
    ctx.stroke();

    // 2. Proportional grid
    ctx.fillStyle = 'rgba(200,200,200,0.15)';
    for (const { point } of grid) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Symmetry axes
    ctx.strokeStyle = 'rgba(180,180,255,0.25)';
    ctx.lineWidth   = 1;
    ctx.setLineDash([4, 4]);
    for (const axis of axes) {
      ctx.beginPath();
      ctx.moveTo(axis.from.x, axis.from.y);
      ctx.lineTo(axis.to.x,   axis.to.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // 4. Suggested segments (blue, faint)
    ctx.strokeStyle = 'rgba(100,150,255,0.4)';
    ctx.lineWidth   = 1.5;
    for (const seg of suggested) {
      ctx.beginPath();
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x,   seg.end.y);
      ctx.stroke();
    }

    // 5. Authored segments (gold)
    ctx.strokeStyle = '#c8a04a';
    ctx.lineWidth   = 2;
    for (const seg of authored) {
      ctx.beginPath();
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x,   seg.end.y);
      ctx.stroke();
      // Endpoint handles
      for (const ep of [seg.start, seg.end]) {
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#c8a04a';
        ctx.fill();
      }
    }

    // 6. Drag state: snap label
    if (dragState?.snapResult?.label) {
      const p = dragState.snapResult.point;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font      = '11px monospace';
      ctx.fillText(dragState.snapResult.label, p.x + 8, p.y - 8);
    }

    // 7. Diagnostics
    for (const d of diagnostics) {
      ctx.beginPath();
      ctx.arc(d.point.x, d.point.y, 6, 0, Math.PI * 2);
      ctx.strokeStyle = d.type === 'T-junction' ? '#ff6b00' : '#ff4444';
      ctx.lineWidth   = 2;
      ctx.stroke();
    }

    ctx.restore();
  });

  // ── Interaction ────────────────────────────────────────────────────
  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left - canvas.width  / 2,
      y: e.clientY - rect.top  - canvas.height / 2,
    };
  }

  canvas.addEventListener('mousedown', e => {
    const pt = canvasPoint(e);
    // Check if clicking an authored segment endpoint
    const authored = stampEditor.authoredSegments();
    for (let i = 0; i < authored.length; i++) {
      for (const key of ['start', 'end']) {
        if (vec2.dist(pt, authored[i][key]) < 8) {
          dragState = { type: 'endpoint', segIndex: i, endpointKey: key };
          return;
        }
      }
    }
    // Otherwise: start a new segment
    const snap = stampEditor.snapEndpoint(pt);
    dragState = { type: 'new', startPoint: snap.point, currentPoint: snap.point };
  });

  canvas.addEventListener('mousemove', e => {
    if (!dragState) return;
    const pt = canvasPoint(e);

    if (dragState.type === 'endpoint') {
      const snapResult = stampEditor.moveEndpoint(
        dragState.segIndex, dragState.endpointKey, pt
      );
      dragState.snapResult = snapResult;
    } else if (dragState.type === 'new') {
      const snapResult    = stampEditor.snapEndpoint(pt);
      dragState.currentPoint = snapResult.point;
      dragState.snapResult   = snapResult;
    }
  });

  canvas.addEventListener('mouseup', e => {
    if (!dragState) return;
    if (dragState.type === 'new') {
      const pt   = canvasPoint(e);
      const snap = stampEditor.snapEndpoint(pt);
      if (vec2.dist(dragState.startPoint, snap.point) > 4) {
        stampEditor.addSegment(dragState.startPoint, snap.point);
      }
    }
    dragState = null;
  });
}
```

## `src/renderer/patternView.js`

```javascript
import { createEffect } from 'solid-js';

export function attachPatternView(canvas, signals) {
  const ctx = canvas.getContext('2d');

  createEffect(() => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1a1008';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const segments = signals.symmetryField();
    ctx.strokeStyle = '#c8a04a';
    ctx.lineWidth   = 1.5;
    ctx.lineCap     = 'round';
    ctx.beginPath();
    for (const seg of segments) {
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x,   seg.end.y);
    }
    ctx.stroke();

    if (signals.showInterlace?.()) {
      const { crossings } = signals.interlace();
      ctx.strokeStyle = '#1a1008';
      ctx.lineWidth   = 5;
      for (const crossing of crossings) {
        const under = Object.entries(crossing.elevation || {})
          .find(([, v]) => v === 'under');
        if (!under) continue;
        ctx.beginPath();
        ctx.arc(crossing.point.x, crossing.point.y, 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Diagnostic overlay: red dots at contradiction crossings
    const contradictions = signals.contradictions?.() ?? [];
    if (contradictions.length > 0) {
      ctx.fillStyle = 'rgba(255,60,60,0.7)';
      for (const c of contradictions) {
        const crossing = signals.interlace().crossings[c.crossingId];
        if (!crossing) continue;
        ctx.beginPath();
        ctx.arc(crossing.point.x, crossing.point.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}
```

------

# 13. Wiring: app.jsx

```jsx
import { createSignal, createMemo, createEffect, onMount, Show, For } from 'solid-js';
import { createSnapGrid }           from './geometry/snapGrid.js';
import { createFramework }          from './domain/hankin/framework.js';
import { createContactAngle, CONTACT_ANGLE_PRESETS }
                                     from './domain/hankin/contactAngle.js';
import { createMidpointRays }       from './domain/hankin/midpointRays.js';
import { createExtendUntil }        from './domain/hankin/extendUntil.js';
import { createFrameworkCircle }    from './domain/circle/dividedCircle.js';
import { createChordFamily }        from './domain/circle/chordFamily.js';
import { canonicalRosetteRatio }    from './domain/circle/concentricCircles.js';
import { createStrandNetwork }      from './domain/shared/strandNetwork.js';
import { createInterlace }          from './domain/shared/interlace.js';
import { createSymmetryField }      from './domain/shared/symmetryField.js';
import { createStampEditor }        from './stamp/editor.js';
import { groupForFold }             from './wallpaperGroups/index.js';
import { attachStampView }          from './renderer/stampView.js';
import { attachPatternView }        from './renderer/patternView.js';
import { PRESETS }                  from './presets/index.js';

export default function App() {
  // ── Shared parameters ────────────────────────────────────────────
  const [n,             setN]             = createSignal(10);
  const [scale,         setScale]         = createSignal(150);
  const [method,        setMethod]        = createSignal('circle');
  const [showInterlace, setShowInterlace] = createSignal(true);

  // ── Hankin parameters ────────────────────────────────────────────
  const [rawAngle,   setRawAngle]   = createSignal(72);

  // ── Circle parameters ────────────────────────────────────────────
  const [step,       setStep]       = createSignal(3);
  const [innerScale, setInnerScale] = createSignal(null);

  // ── Framework and wallpaper group ────────────────────────────────
  const framework = createFramework(n, scale);
  const group     = createMemo(() => groupForFold(n()));

  // ── Stamp editor ─────────────────────────────────────────────────
  const stampEditor = createMemo(() => createStampEditor(group(), scale));

  // ── Snap grid ────────────────────────────────────────────────────
  const snap = createMemo(() => {
    framework.n(); framework.scale();
    return createSnapGrid(1e-4);
  });

  // ── Hankin path ──────────────────────────────────────────────────
  const contactAngle   = createContactAngle(rawAngle, framework);
  const rays           = createMidpointRays(framework, contactAngle);
  const hankinSegments = createExtendUntil(rays, framework.boundarySegments, snap);

  // ── Circle path ──────────────────────────────────────────────────
  const outerCircle = createFrameworkCircle(framework, 1.0);
  const outerChords = createChordFamily(outerCircle, step);

  const innerRadius = createMemo(() =>
    innerScale() !== null
      ? framework.inscribedRadius() * innerScale()
      : canonicalRosetteRatio(framework.inscribedRadius(), n(), step())
  );
  const innerCircle = createFrameworkCircle(framework,
    createMemo(() => innerRadius() / framework.inscribedRadius())
  );
  const innerChords = createChordFamily(innerCircle, () => 1);

  // ── Feed generators into stamp as suggestions ─────────────────────
  createEffect(() => {
    const editor = stampEditor();
    switch (method()) {
      case 'hankin':  editor.setSuggestion(hankinSegments());         break;
      case 'circle':  editor.setSuggestion(outerChords.segments());   break;
      case 'rosette': editor.setSuggestion([
        ...outerChords.segments(), ...innerChords.segments()
      ]);                                                              break;
    }
  });

  // ── Downstream pipeline reads from stamp ──────────────────────────
  const snappedSegments = createMemo(() => {
    const s = snap();
    return stampEditor().activeSegments().map(seg => ({
      ...seg, start: s.add(seg.start), end: s.add(seg.end),
    }));
  });

  const network = createStrandNetwork(snappedSegments, snap);
  const woven   = createInterlace(network);
  const pattern = createSymmetryField(woven, network, framework,
                    () => ({ width: 800, height: 600 }));

  // ── Canvas refs ───────────────────────────────────────────────────
  let stampCanvas, patternCanvas;

  onMount(() => {
    attachStampView(stampCanvas, stampEditor(), group(), scale);
    attachPatternView(patternCanvas, {
      symmetryField: pattern,
      interlace:     woven,
      showInterlace,
      contradictions: () => woven().contradictions,
    });
  });

  const presets = () => CONTACT_ANGLE_PRESETS[n()] || [];

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#111', color: '#eee' }}>

      {/* Left panel: stamp + controls */}
      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px',
                    padding: '16px', width: '360px', 'border-right': '1px solid #333' }}>

        {/* Stamp canvas */}
        <div>
          <div style={{ 'font-size': '11px', color: '#888', 'margin-bottom': '4px' }}>
            Fundamental Domain — edit here
          </div>
          <canvas ref={stampCanvas} width={320} height={320}
                  style={{ background: '#0d0805', cursor: 'crosshair',
                           border: '1px solid #333' }} />
        </div>

        {/* Legend */}
        <div style={{ 'font-size': '11px', color: '#888', display: 'flex', gap: '12px' }}>
          <span style={{ color: 'rgba(100,150,255,0.7)' }}>■</span> Suggested
          <span style={{ color: '#c8a04a' }}>■</span> Authored
        </div>

        {/* Diagnostics */}
        <Show when={stampEditor().diagnostics().length > 0}>
          <div style={{ background: '#1a0a00', padding: '8px', 'border-radius': '4px',
                        'font-size': '11px' }}>
            <For each={stampEditor().diagnostics()}>
              {d => (
                <div style={{ color: d.type === 'T-junction' ? '#ff6b00' : '#ff4444',
                              'margin-bottom': '4px' }}>
                  ⚠ {d.message}
                </div>
              )}
            </For>
          </div>
        </Show>

        {/* Method */}
        <div>
          <div style={{ 'font-size': '11px', color: '#888', 'margin-bottom': '4px' }}>
            Starting Suggestion
          </div>
          <For each={['hankin', 'circle', 'rosette']}>
            {m => (
              <label style={{ display: 'block', 'margin-bottom': '2px' }}>
                <input type="radio" name="method" value={m}
                  checked={method() === m} onChange={() => setMethod(m)} />
                {' '}{m.charAt(0).toUpperCase() + m.slice(1)}
              </label>
            )}
          </For>
        </div>

        {/* Shared */}
        <label style={{ 'font-size': '12px' }}>
          Fold (n): {n()}
          <input type="range" min="3" max="12" step="1" value={n()}
            onInput={e => setN(+e.target.value)} style={{ width: '100%' }} />
        </label>

        {/* Hankin controls */}
        <Show when={method() === 'hankin'}>
          <label style={{ 'font-size': '12px' }}>
            Contact Angle: {contactAngle.value().toFixed(1)}°
            <input type="range"
              min={contactAngle.minAngle()} max={contactAngle.maxAngle()} step="0.5"
              value={contactAngle.value()} onInput={e => setRawAngle(+e.target.value)}
              style={{ width: '100%' }} />
          </label>
          <div style={{ 'font-size': '11px' }}>
            <For each={presets()}>
              {p => (
                <button onClick={() => setRawAngle(p.angle)}
                  style={{ 'margin-right': '4px', 'margin-bottom': '4px' }}>
                  {p.name}
                </button>
              )}
            </For>
          </div>
        </Show>

        {/* Circle controls */}
        <Show when={method() === 'circle' || method() === 'rosette'}>
          <label style={{ 'font-size': '12px' }}>
            Step (k): {step()} — {'{' + n() + '/' + step() + '}'}
            <input type="range" min="1" max={Math.floor(n() / 2) - 1} step="1"
              value={step()} onInput={e => setStep(+e.target.value)}
              style={{ width: '100%' }} />
          </label>
        </Show>

        <Show when={method() === 'rosette'}>
          <label style={{ 'font-size': '12px' }}>
            Inner Radius: {innerScale()?.toFixed(2) ?? 'canonical'}
            <input type="range" min="0.3" max="0.99" step="0.01"
              value={innerScale() ?? innerRadius() / framework.inscribedRadius()}
              onInput={e => setInnerScale(+e.target.value)}
              style={{ width: '100%' }} />
            <button onClick={() => setInnerScale(null)}
              style={{ 'font-size': '11px', 'margin-top': '2px' }}>
              Reset to Canonical
            </button>
          </label>
        </Show>

        <label style={{ 'font-size': '12px' }}>
          <input type="checkbox" checked={showInterlace()}
            onChange={e => setShowInterlace(e.target.checked)} />
          {' '}Show Interlace
        </label>

        <Show when={!woven().isConsistent}>
          <div style={{ color: '#ff4444', 'font-size': '11px' }}>
            ⚠ Interlace contradiction at {woven().contradictions.length} crossing(s)
          </div>
        </Show>
      </div>

      {/* Right panel: pattern view */}
      <div style={{ flex: 1, display: 'flex', 'flex-direction': 'column' }}>
        <div style={{ 'font-size': '11px', color: '#888', padding: '8px 16px' }}>
          Pattern — read only
        </div>
        <canvas ref={patternCanvas} width={800} height={600}
                style={{ width: '100%', height: '100%' }} />
      </div>

    </div>
  );
}
```

------

# 14. Build Order

| Phase | What You Build             | Done When                                                    |
| ----- | -------------------------- | ------------------------------------------------------------ |
| 0     | `vec2.js`                  | Unit tests pass for all functions                            |
| 1     | `snapGrid.js`              | Snap merges points within tolerance                          |
| 2     | `intersect.js`             | Intersection math verified on known cases                    |
| 3     | `proportions.js`           | All ratio values correct; snap returns nearest               |
| 4     | `wallpaperGroups/index.js` | Fundamental domain vertices visually verified for p4m, p6m, p3m1, d10 |
| 5     | `clip.js`                  | Sutherland-Hodgman clips correctly against known triangles   |
| H1–H4 | Hankin path                | Segments terminate at boundary, no vertex duplicates         |
| C1–C3 | Circle path                | `{10/3}` chords correct; rosette canonical radius produces petal intersections |
| S1    | `symmetryAxes.js`          | Endpoints snap to axes within threshold                      |
| S2    | `validator.js`             | T-junction and open termination correctly identified         |
| S3    | `stamp/editor.js`          | Claim, add, move all work; suggestion → authored flow correct |
| 5A    | `findAllCrossings`         | Near-concurrent rays collapse correctly                      |
| 5B    | `buildStrandGraph`         | Strand identity preserved                                    |
| 5C    | `extractRegions`           | Enclosed faces correct, outer face removed                   |
| 6     | `strandNetwork.js`         | Full network renders as line pattern                         |
| 7     | `interlace.js`             | Alternating elevation consistent                             |
| 8     | `symmetryField.js`         | Pattern tiles across canvas                                  |
| 9     | `stampView.js`             | Domain, axes, grid, segments, diagnostics all render         |
| 10    | `patternView.js`           | Interlaced tiled pattern renders                             |
| 11    | `app.jsx`                  | Full session: preset → parameter → stamp edit → live pattern |

------

# 15. The Artist's Session: What This Feels Like

A junior engineer implementing this must understand what they are building at the human level, not just the technical level. Here is what the complete system produces as an artist experience.

**Opening:** The tool opens with a default pattern already rendering — a hexagonal star. Both canvases are live. There is no start screen.

**Macro:** The artist clicks a preset — "Mamluk Rosette {10/3}, 72°." The pattern transitions. The stamp updates to show the fundamental domain sliver of a decagonal pattern with three short blue suggested segments inside it.

**Meso:** They drag the contact angle slider leftward. The pattern morphs continuously. The stamp's blue segments pivot in real time. At 54° they see a tight star; at 72° an open rosette. They return to 72°.

**Micro:** They click one of the blue suggested segments in the stamp. It turns gold — claimed. They drag its endpoint. The proportional grid appears as faint dots. The endpoint is pulled gently toward "φ⁻¹ × r." They release. The label appears. In the pattern view, all 20 copies of that segment shift simultaneously.

**Discovery:** They draw a new segment in the stamp. It creates an unexpected inner star in the pattern view. A small orange circle appears at one endpoint in the stamp — a T-junction warning. The message reads: "Extend through the crossing or terminate on an axis." They drag the endpoint to the axis line. It snaps. The orange marker disappears. The pattern resolves cleanly.

**The invariant that must hold:** Every edit in the stamp produces an immediate visible consequence in the pattern view. There is no delay, no "apply" button, no mode to exit. The stamp and pattern are always in sync. This is not a performance goal — it is the fundamental promise of the tool to the artist.

------

# 16. Known Limitations and Future Work

**Decagonal tiling is approximate.** True 10-fold patterns are aperiodic. The rectangular tiling approximation shows seams at large canvas sizes. Fix with a substitution-based quasi-periodic tiling in a future phase.

**Region fill not rendered.** `StrandNetwork.regions` is computed but ignored by the renderer. Alternating color fills are the next major visual feature after the stamp is stable.

**Compound tilings not supported.** Girih tile compositions (decagon + pentagon + bowtie) require a multi-polygon Framework and Kaplan's inference algorithm. Future phase.

**Touch interaction not implemented.** The stamp interaction uses mouse events only. Touch support for tablet use (the natural device for an artist) is important and should be added after the core interaction is stable.

**Preset library is minimal.** The `CONTACT_ANGLE_PRESETS` object should be expanded to 20+ entries covering the major regional traditions. This is content work, not engineering work.

------

# 17. References

- **Craig Kaplan, "Computer Generated Islamic Star Patterns" (2000)** — foundational. Read before Phase 5.
- **Kaplan & Salesin, "Islamic Star Patterns in Absolute Geometry" (2004)** — compound tiling inference algorithm.
- **TiledPatternMaker** (GitHub, C++/Qt) — read `Map.cpp` for StrandNetwork, `Tiling.cpp` for SymmetryField.
- **Jay Bonner, "Islamic Geometric Patterns" (2017)** — definitive reference for circle and compass method. Read before implementing the circle path.
- **IUCr Crystallographic Tables** — authoritative source for wallpaper group fundamental domains. Use these tables to verify the values in `wallpaperGroups/index.js`.
- **de Berg et al., "Computational Geometry: Algorithms and Applications"** — Chapters 2 and 8 for segment intersection and planar arrangements.