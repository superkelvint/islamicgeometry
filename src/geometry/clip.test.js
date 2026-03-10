import { describe, it, test, expect, vi, beforeEach } from 'vitest';
import { clipSegmentToPolygon, clipToFundamentalDomain } from './clip.js';

describe('clipSegmentToPolygon', () => {
  // P4M fundamental domain: (0,0) -> (1,0) -> (0.5, 0.5)
  const polygon = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0.5, y: 0.5 }
  ];

  test('segment fully inside', () => {
    const start = { x: 0.2, y: 0.1 };
    const end = { x: 0.3, y: 0.1 };
    const result = clipSegmentToPolygon(start, end, polygon);
    expect(result).toEqual({ start, end });
  });

  test('segment fully outside', () => {
    const start = { x: 1.1, y: 0.1 };
    const end = { x: 1.2, y: 0.1 };
    const result = clipSegmentToPolygon(start, end, polygon);
    expect(result).toBeNull();
  });

  test('segment crossing edge (1,0)-(0.5,0.5)', () => {
    // Edge: x + y = 1
    const start = { x: 0.5, y: 0.25 };
    const end = { x: 1.5, y: 0.25 };
    const result = clipSegmentToPolygon(start, end, polygon);
    expect(result.start).toEqual(start);
    expect(result.end.x).toBeCloseTo(0.75);
    expect(result.end.y).toBeCloseTo(0.25);
  });

  test('segment crossing edge (0,0)-(0.5,0.5)', () => {
    // Edge: y = x
    const start = { x: 0.25, y: 0.5 };
    const end = { x: 0.5, y: 0.25 };
    const result = clipSegmentToPolygon(start, end, polygon);
    expect(result.start.x).toBeCloseTo(0.375);
    expect(result.start.y).toBeCloseTo(0.375);
    expect(result.end).toEqual(end);
  });

  test('segment starting outside ending inside', () => {
    const start = { x: -0.1, y: -0.1 };
    const end = { x: 0.1, y: 0.1 };
    const result = clipSegmentToPolygon(start, end, polygon);
    expect(result.start.x).toBeCloseTo(0);
    expect(result.start.y).toBeCloseTo(0);
    expect(result.end).toEqual(end);
  });

  test('zero length result should be rejected', () => {
    const start = { x: 1.1, y: 0.1 };
    const end = { x: 1.1, y: 0.2 };
    const result = clipSegmentToPolygon(start, end, polygon);
    expect(result).toBeNull();
  });
});

describe('clipToFundamentalDomain', () => {
  const fundamentalDomain = {
    vertices: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0.5, y: 0.5 }
    ]
  };

  test('clips and preserves metadata', () => {
    const segments = [
      { start: { x: 50, y: 25 }, end: { x: 150, y: 25 }, role: 'motif' },
      { start: { x: 110, y: 10 }, end: { x: 120, y: 10 }, role: 'suggestion' }
    ];
    const scale = 100;
    const result = clipToFundamentalDomain(segments, fundamentalDomain, scale);

    expect(result.length).toBe(1);
    expect(result[0].role).toBe('motif');
    expect(result[0].start).toEqual({ x: 50, y: 25 });
    expect(result[0].end.x).toBeCloseTo(75);
    expect(result[0].end.y).toBeCloseTo(25);
  });
});
