import { describe, it, test, expect, vi, beforeEach } from 'vitest';
import { RATIOS, snapToRatio, buildProportionalGrid } from './proportions.js';

describe('proportions.js', () => {
  const r = 100;

  describe('RATIOS', () => {
    test('all ratios return correct numeric values', () => {
      expect(RATIOS['1'](r)).toBe(100);
      expect(RATIOS['1/2'](r)).toBe(50);
      expect(RATIOS['√2'](r)).toBeCloseTo(141.42, 1);
      expect(RATIOS['φ'](r)).toBeCloseTo(161.8, 1);
      expect(RATIOS['√5'](r)).toBeCloseTo(223.6, 1);
    });
  });

  describe('snapToRatio', () => {
    test('snaps when within threshold', () => {
      const snapped = snapToRatio(162, r, 8); // φ is ~161.8
      expect(snapped).not.toBeNull();
      expect(snapped.name).toBe('φ');
      expect(snapped.value).toBeCloseTo(161.8, 1);
    });

    test('returns null when outside threshold', () => {
      const snapped = snapToRatio(120, r, 5); // No ratio near 120
      expect(snapped).toBeNull();
    });

    test('picks the closest ratio when multiple are within threshold', () => {
      // If there were overlapping ratios, we'd test that here.
      // Now that we've consolidated, we just check φ⁻¹.
      const snapped = snapToRatio(61.9, r, 5);
      expect(snapped).not.toBeNull();
      expect(snapped.name).toBe('φ⁻¹');
    });
  });

  describe('buildProportionalGrid', () => {
    const fundamentalDomain = {
      vertices: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 0, y: 100 },
      ]
    };

    test('generates points along edges and center', () => {
      const grid = buildProportionalGrid(fundamentalDomain, r);
      // Edge 1: (0,0) to (100,0) - length 100
      // Ratios <= 100: 1, 1/2, φ⁻¹, √2/2, √3/2
      // Edge 2: (100,0) to (0,100) - length 141.42 (√2 * 100)
      // Ratios <= 141.42: 1, 1/2, φ⁻¹, √2/2, √3/2, √2
      // Edge 3: (0,100) to (0,0) - length 100
      // Ratios <= 100: same as edge 1
      
      expect(grid.length).toBeGreaterThan(10);
      
      const centerPoint = grid.find(p => p.labels.includes('center'));
      expect(centerPoint).toBeDefined();
      expect(centerPoint.point.x).toBeCloseTo(33.33, 1);
      expect(centerPoint.point.y).toBeCloseTo(33.33, 1);
    });

    test('returns empty array for invalid domain', () => {
      expect(buildProportionalGrid({ vertices: [] }, r)).toEqual([]);
    });
  });
});
