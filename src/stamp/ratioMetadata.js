/**
 * Metadata for the geometric constants used in the Islamic Geometry Engine.
 * Descriptions are based on historical and mathematical context.
 */
export const RATIO_METADATA = {
  'φ': {
    symbol: 'φ',
    name: 'The Golden Ratio',
    descriptions: {
      default: 'The Golden Ratio (≈ 1.618) — a proportion so pervasive in nature and art that the ancient Greeks called it the "divine section." From the spiral of a nautilus to the façade of the Parthenon, it marks the boundary between mathematical order and organic life.',
      '5': 'In a regular pentagon, the diagonal is exactly φ times the side length — a relationship that cascades inward so that every new pentagon formed by the diagonals is a perfect scaled copy of the last. Medieval Persian geometers exploited this infinite self-similarity to create 5-fold rosettes whose interior complexity rewards the eye the closer it looks.',
      '10': 'The governing ratio of 10-fold symmetry: the arms of a 10-pointed star and the bands of Girih strapwork are spaced by φ, ensuring the pattern scales inward and outward without ever drifting from alignment. It is why the decagonal panels of the Darb-i Imam shrine in Isfahan — constructed in 1453 — remain mathematically perfect across their entire surface.'
    }
  },
  'φ⁻¹': {
    symbol: 'φ⁻¹',
    name: 'Inverse Golden Ratio',
    descriptions: {
      default: 'The inverse of the Golden Ratio (≈ 0.618) — and, remarkably, equal to φ − 1, making it the only number whose reciprocal and whose integer subtraction yield the same result. This self-referential elegance is why patterns built on φ⁻¹ feel simultaneously restrained and inexhaustible.',
      '5': 'The exact ratio of a pentagon\'s side to its diagonal, born from the intersections of a pentagram — a figure revered across ancient cultures from Babylon to Baghdad. Islamic geometers used it to anchor 5-fold rosettes whose proportions have never required revision across a thousand years of continuous practice.',
      '10': 'In a 10-pointed star, every segment of every interlaced band relates to its neighbour by φ⁻¹, creating the recursive scaling that gives Girih tiling its quality of infinite depth. The Timurid masters of 15th-century Persia understood this intuitively: follow this single ratio faithfully, and the compass does the rest.'
    }
  },
  'φ/2': {
    symbol: 'φ/2',
    name: 'The Radial Golden Ratio',
    descriptions: {
      default: 'Half of the Golden Ratio (≈ 0.809), and the cosine of 36°. It is the radial distance that defines the inner vertices of a decagram.',
      '10': 'The key radial angle of a decagon: cos(36°) determines the precise spacing of the primary radial axes in a 10-fold pattern. It is the measure that ensures the star\'s points remain sharp and perfectly aligned with the outer framework.'
    }
  },
  'φ⁻¹/2': {
    symbol: 'φ⁻¹/2',
    name: 'Half Inverse Golden Ratio',
    descriptions: {
      default: 'Half the inverse Golden Ratio (≈ 0.309), and the sine of 18°. It is the distance that defines the width of a decagon\'s side on a unit circle.',
      '10': 'The measure that defines the decagon side length on a unit circle (sin 18°). In 10-fold geometry, this ratio governs the "width" of the star arms, providing the structural counterpoint to the long diagonals of the pattern.'
    }
  },
  '√2': {
    symbol: '√2',
    name: 'The Diagonal of the Square',
    descriptions: {
      default: 'The diagonal of a unit square (≈ 1.414) — the first irrational number ever proved to exist, a discovery so unsettling to the Pythagoreans that legend says they drowned the man who revealed it. Islamic architects turned this "impossible" length into the cornerstone of their most rational and balanced designs.',
      '4': 'The engine of 4-fold geometry: the diagonal of the unit square is √2, and every nested square in an ad quadratum grid is rotated 45° and scaled by this ratio relative to the one before. Medieval builders laid out square mosque courtyards and muqarnas vaults using nothing but this relationship — one compass setting, endlessly compounded.',
      '8': 'The ratio that transforms a square into a regular octagon: bisect each side of a unit square, connect the bisection points, and every measurement of the resulting octagon is governed by √2. The 8-pointed star built from this construction appears from the carved stucco of Samarra to the tilework of Mamluk Cairo — a single compass operation reproduced across centuries.'
    }
  },
  '√2/2': {
    symbol: '√2/2',
    name: 'Half Diagonal of the Square',
    descriptions: {
      default: 'Half the diagonal of a unit square (≈ 0.707), and simultaneously the sine and cosine of 45°. It is the coordinate of every point on a unit circle that aligns to a diagonal axis — the quiet constant that keeps all square-based grids honest.',
      '4': 'In 4-fold geometry, √2/2 is the exact distance from the centre of a unit square to the midpoint of any side — the measurement that allows one square to nest inside another at 45°, creating the endlessly repeating orthogonal layers that characterise classical square-grid tilework. Abbasid craftsmen produced this length with a single arc; no ruler required.',
      '8': 'The coordinates of every vertex of a regular octagon on the unit circle are ±√2/2 — meaning this single value places all eight points exactly. It is what allows 8-fold star patterns to expand ring by ring with each new layer landing precisely on the centre points of the shapes before it, the structural certainty that distinguishes great geometric programmes from merely decorative ones.'
    }
  },
  '√3': {
    symbol: '√3',
    name: '√3',
    descriptions: {
      default: 'The long diagonal of a rhombus formed by two equilateral triangles (≈ 1.732), and the algebraic signature of 60° — the angle at which circles pack most tightly. It is the number that makes all hexagonal geometry exact and gap-free.',
      '3': 'In a 3-fold triangular grid, √3 is the distance between opposite vertices of the rhombus formed by two equilateral triangles — the long span that sets the scale of the whole lattice. Fatimid craftsmen in 11th-century Cairo derived entire surface programmes from this single length, using it to set out triangular interlace across domes and mihrabs with a single compass arc.',
      '6': 'In a regular hexagon with unit side length, the distance between two opposite vertices is exactly √3 — the long diagonal that determines the full span of the tile and governs how 6-fold grids repeat across a surface. The seamless 6-fold zellige programmes of medieval Morocco depend on this exact proportion to keep every ring of hexagons perfectly aligned.',
      '12': 'In 12-fold geometry, √3 governs the spacing between the six radial axes that lie at 30° intervals — the triangular skeleton on which 12-pointed stars are hung. The great stucco rosette programmes of Ilkhanid Persia use this ratio to reconcile the triangular and square grids that must coincide for 12-fold symmetry to close without error.'
    }
  },
  '√3/2': {
    symbol: '√3/2',
    name: 'Height of the Equilateral Triangle',
    descriptions: {
      default: 'The height of a unit equilateral triangle (≈ 0.866) and the sine of 60°. It is the most-used constant in Islamic surface decoration — the number that makes hexagonal packing exact, and that bees independently discovered is the most efficient way to fill a flat plane.',
      '3': 'The altitude of the equilateral triangle, √3/2 sets the row spacing of a 3-fold triangular grid: each row of triangles sits exactly this distance above the last, ensuring every vertex and every edge aligns without measurement. When craftsmen at the Umayyad Mosque set out 3-fold interlace in carved stucco, this single compass height governed the entire composition.',
      '6': 'In a 6-fold hexagonal grid, √3/2 is the perpendicular distance between any two parallel sides of a unit hexagon — the offset that stacks rows of hexagons into a seamless plane-filling arrangement. This is why 6-pointed star patterns tile without gaps: the altitude of the equilateral triangle and the spacing of the hexagonal grid are the same number.',
      '12': 'In a 12-fold rosette, √3/2 is the radial distance from the centre to the midpoint of each of the twelve outer edges — the measurement that determines how tightly the star\'s points are packed and how its surrounding ring of shapes locks into place. The magnificent 12-fold panels of the Sultan Han caravanserai in Anatolia are governed by this single altitude.'
    }
  },
  '√5': {
    symbol: '√5',
    name: '√5',
    descriptions: {
      default: 'The diagonal of a 2×1 rectangle (≈ 2.236) and the geometric seed from which the Golden Ratio grows: bisect a unit square, swing its half-diagonal to the baseline with a compass, and √5 is the arc that produces φ. Without this construction — transmitted to Islamic geometers through Euclid\'s Elements — the entire world of pentagonal and decagonal pattern would be unreachable by compass alone.'
    }
  },
  '1': {
    symbol: '1',
    name: 'The Unit',
    descriptions: {
      default: 'The radius of the founding circle — the single compass setting from which all other lengths in the construction are derived. In the classical tradition, the geometer chose this length freely and everything else followed by ratio, which is why the patterns scale perfectly to any size: the unit is arbitrary, but the proportional relationships are eternal.'
    }
  },
  '1/2': {
    symbol: '1/2',
    name: 'One Half',
    descriptions: {
      default: 'The bisection of the unit — the most elementary compass operation and the first step in almost every classical construction. From this single subdivision, the geometer can locate circle centres, divide arcs, and derive every higher ratio in this list; it is the humble origin of extraordinary complexity.'
    }
  }
};
/**
 * Gets the description for a ratio based on the current symmetry fold count.
 */
export function getRatioDescription(ratio, n) {
  const meta = RATIO_METADATA[ratio];
  if (!meta) return '';
  return meta.descriptions[n.toString()] || meta.descriptions.default;
}

export const MATHEMATICS_OF_BEAUTY_TEXT = `
### The Mathematics of Beauty
The proportions built into this app are not arbitrary. They are the same numbers that master craftsmen in Persia, Moorish Spain, and across the Islamic world relied upon for over a thousand years — not as decimal values, but as living lengths drawn with a compass and a straightedge.

Every ratio in this app is a direct algebraic translation of those compass constructions. They are quadratic surds, meaning they solve simple equations like x² = n. This ensures that intersecting lines always land on exact, rational relationships, and patterns close perfectly without gaps.
`;
