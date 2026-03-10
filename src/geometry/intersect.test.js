import { describe, it, test, expect, vi, beforeEach } from 'vitest';
import { lineLineIntersection, segmentSegmentIntersection } from './intersect.js';

describe('Intersection Math', () => {
  describe('lineLineIntersection', () => {
    test('Standard intersection', () => {
      const p1 = { x: 0, y: 0 };
      const p2 = { x: 1, y: 1 };
      const p3 = { x: 0, y: 1 };
      const p4 = { x: 1, y: 0 };
      const result = lineLineIntersection(p1, p2, p3, p4);
      expect(result).toEqual({ x: 0.5, y: 0.5 });
    });

    test('Parallel lines (no intersection)', () => {
      const p1 = { x: 0, y: 0 };
      const p2 = { x: 1, y: 1 };
      const p3 = { x: 0, y: 1 };
      const p4 = { x: 1, y: 2 };
      const result = lineLineIntersection(p1, p2, p3, p4);
      expect(result).toBeNull();
    });

    test('Floating point precision', () => {
      const p1 = { x: 0, y: 0 };
      const p2 = { x: 1, y: 1 };
      const p3 = { x: 0, y: 0.0000000001 };
      const p4 = { x: 1, y: 1.0000000001 };
      const result = lineLineIntersection(p1, p2, p3, p4);
      expect(result).toBeNull();
    });
  });

  describe('segmentSegmentIntersection', () => {
    test('Standard intersection', () => {
      const p1 = { x: 0, y: 0 };
      const p2 = { x: 1, y: 1 };
      const p3 = { x: 0, y: 1 };
      const p4 = { x: 1, y: 0 };
      const result = segmentSegmentIntersection(p1, p2, p3, p4);
      expect(result).toEqual({ x: 0.5, y: 0.5 });
    });

    test('Segments that don\'t intersect', () => {
      const p1 = { x: 0, y: 0 };
      const p2 = { x: 0.4, y: 0.4 };
      const p3 = { x: 1, y: 1 };
      const p4 = { x: 0.6, y: 0.6 };
      const result = segmentSegmentIntersection(p1, p2, p3, p4);
      expect(result).toBeNull();
    });

    test('Segments touching at endpoints', () => {
      const p1 = { x: 0, y: 0 };
      const p2 = { x: 1, y: 1 };
      const p3 = { x: 1, y: 1 };
      const p4 = { x: 2, y: 0 };
      const result = segmentSegmentIntersection(p1, p2, p3, p4);
      expect(result).toEqual({ x: 1, y: 1 });
    });

    test('Collinear non-overlapping segments', () => {
        const p1 = { x: 0, y: 0 };
        const p2 = { x: 1, y: 1 };
        const p3 = { x: 2, y: 2 };
        const p4 = { x: 3, y: 3 };
        const result = segmentSegmentIntersection(p1, p2, p3, p4);
        expect(result).toBeNull();
    });

    test('Collinear overlapping segments', () => {
        const p1 = { x: 0, y: 0 };
        const p2 = { x: 2, y: 2 };
        const p3 = { x: 1, y: 1 };
        const p4 = { x: 3, y: 3 };
        const result = segmentSegmentIntersection(p1, p2, p3, p4);
        // segmentSegmentIntersection current implementation handles simple intersection.
        // Parallel or collinear cases are currently returned as null.
        expect(result).toBeNull();
    });
  });
});
