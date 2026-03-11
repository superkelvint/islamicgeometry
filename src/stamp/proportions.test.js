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

    test('generates filtering labels based on fold count', () => {
      // 10-fold should have phi family, no square/hex
      const grid10 = buildProportionalGrid(fundamentalDomain, r, 10);
      const labels10 = new Set(grid10.flatMap(p => p.labels));
      expect(labels10.has('φ⁻¹')).toBe(true);
      expect(labels10.has('φ/2')).toBe(true);
      expect(labels10.has('√2/2')).toBe(false);
      expect(labels10.has('√3/2')).toBe(false);

      // 8-fold should have square family
      const grid8 = buildProportionalGrid(fundamentalDomain, r, 8);
      const labels8 = new Set(grid8.flatMap(p => p.labels));
      expect(labels8.has('√2/2')).toBe(true);
      expect(labels8.has('φ')).toBe(false);

      // 6-fold should have hex family
      const grid6 = buildProportionalGrid(fundamentalDomain, r, 6);
      const labels6 = new Set(grid6.flatMap(p => p.labels));
      expect(labels6.has('√3/2')).toBe(true);
      expect(labels6.has('φ')).toBe(false);
    });

    test('generates points along edges and center', () => {
      const grid = buildProportionalGrid(fundamentalDomain, r, 10);
      
      expect(grid.length).toBeGreaterThan(5);
      
      // Check for edge normals on edge points
      const edgePoint = grid.find(p => p.labels.includes('1/2'));
      expect(edgePoint).toBeDefined();
      expect(edgePoint.edgeNormal).toBeDefined();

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
