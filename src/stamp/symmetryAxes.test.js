import { describe, it, test, expect, vi, beforeEach } from 'vitest';
import { snapToAxis } from './symmetryAxes.js';

describe('snapToAxis', () => {
  const axes = [
    { from: { x: 0, y: 0 }, to: { x: 100, y: 0 } },   // Horizontal
    { from: { x: 0, y: 0 }, to: { x: 0, y: 100 } },   // Vertical
    { from: { x: 0, y: 0 }, to: { x: 100, y: 100 } }, // Diagonal
  ];

  test('snaps to horizontal axis', () => {
    const point = { x: 50, y: 5 };
    const result = snapToAxis(point, axes, 10);
    expect(result).not.toBeNull();
    expect(result.point.x).toBeCloseTo(50);
    expect(result.point.y).toBeCloseTo(0);
    expect(result.axisIndex).toBe(0);
  });

  test('snaps to vertical axis', () => {
    const point = { x: -5, y: 50 };
    const result = snapToAxis(point, axes, 10);
    expect(result).not.toBeNull();
    expect(result.point.x).toBeCloseTo(0);
    expect(result.point.y).toBeCloseTo(50);
    expect(result.axisIndex).toBe(1);
  });

  test('snaps to diagonal axis', () => {
    // Point (55, 45) is near diagonal x=y
    const point = { x: 55, y: 45 };
    const result = snapToAxis(point, axes, 10);
    expect(result).not.toBeNull();
    // Projection of (55, 45) onto x=y is (50, 50)
    expect(result.point.x).toBeCloseTo(50);
    expect(result.point.y).toBeCloseTo(50);
    expect(result.axisIndex).toBe(2);
  });

  test('returns null if outside snap radius', () => {
    const point = { x: 50, y: 20 };
    const result = snapToAxis(point, axes, 10);
    expect(result).toBeNull();
  });

  test('snaps to the nearest axis if multiple are within range', () => {
    // Point (2, 1) is closer to horizontal (dist 1) than diagonal (approx dist 0.7)
    // Actually (2, 1) to y=0 is 1. (2, 1) to x=y: projection is (1.5, 1.5), dist is sqrt(0.5^2 + 0.5^2) = 0.707
    const point = { x: 2, y: 1 };
    const result = snapToAxis(point, axes, 10);
    expect(result.axisIndex).toBe(2); // Diagonal is closer
  });

  test('handles points far along the line (infinite line behavior as per design doc)', () => {
    // Design doc says: "projected onto that axis"
    // The implementation uses t = dot(p - a, dir) and proj = a + dir * t
    // This is projection onto the infinite line.
    const point = { x: 150, y: 5 };
    const result = snapToAxis(point, axes, 10);
    expect(result).not.toBeNull();
    expect(result.point.x).toBeCloseTo(150);
    expect(result.point.y).toBeCloseTo(0);
    expect(result.axisIndex).toBe(0);
  });
});
