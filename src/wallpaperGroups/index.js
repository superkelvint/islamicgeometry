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
        { x: 0,   y: 0   },
        { x: 1,   y: 0   },
        { x: 1,   y: 1   }, // FIXED: Now fills 1/8th of a 2x2 area
      ],
    },
    latticeVectors: (scale) => [
      { x: scale * 2, y: 0          },
      { x: 0,         y: scale * 2  },
    ],
    axes: [
      { from: { x: 0, y: 0 }, to: { x: 1, y: 0   } },
      { from: { x: 0, y: 0 }, to: { x: 1, y: 1   } }, // FIXED: Matches new vertex
      { from: { x: 1, y: 0 }, to: { x: 1, y: 1   } }, // FIXED: Matches new vertex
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
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: Math.sqrt(3) / 3 }, // FIXED
      ],
    },
    latticeVectors: (scale) => [
      { x: scale * 2, y: 0 },
      { x: scale,     y: scale * Math.sqrt(3) },
    ],
    axes: [
      { from: { x: 0, y: 0 }, to: { x: 1, y: 0 } },
      { from: { x: 0, y: 0 }, to: { x: 1, y: Math.sqrt(3) / 3 } },
      { from: { x: 1, y: 0 }, to: { x: 1, y: Math.sqrt(3) / 3 } },
    ],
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
        { x: 0,   y: 0 },
        { x: 1,   y: 0 },
        { x: 1,   y: Math.sqrt(3) / 3 }, // FIXED: Expanded to the Kite
        { x: 0.5, y: Math.sqrt(3) / 2 },
      ],
    },
    latticeVectors: (scale) => [
      { x: scale * 2, y: 0 },
      { x: scale,     y: scale * Math.sqrt(3) },
    ],
    axes: [
      { from: { x: 0, y: 0 }, to: { x: 1,   y: 0 } },
      { from: { x: 0, y: 0 }, to: { x: 0.5, y: Math.sqrt(3) / 2 } },
      { from: { x: 1, y: 0 }, to: { x: 1,   y: Math.sqrt(3) / 3 } },
      { from: { x: 1, y: Math.sqrt(3) / 3 }, to: { x: 0.5, y: Math.sqrt(3) / 2 } },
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
  d10: {
    folds: [10],
    fundamentalDomain: {
      vertices: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: Math.tan(Math.PI / 10) }, // FIXED: Pushed to boundary
      ],
    },
    latticeVectors: (scale) => [
      { x: scale * 2, y: 0 },
      { x: 0,         y: scale * 2 },
    ],
    axes: [
      { from: { x: 0, y: 0 }, to: { x: 1, y: 0 } },
      { from: { x: 0, y: 0 }, to: { x: 1, y: Math.tan(Math.PI / 10) } },
      { from: { x: 1, y: 0 }, to: { x: 1, y: Math.tan(Math.PI / 10) } },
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
  return { key: 'd10', ...WALLPAPER_GROUPS.d10 }; // fallback for exotic fold counts
}
