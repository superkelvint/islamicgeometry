import { describe, it, test, expect, vi, beforeEach } from 'vitest';
import { WALLPAPER_GROUPS, groupForFold } from './index.js';
import { vec2 } from '../geometry/vec2.js';

describe('Wallpaper Groups', () => {

  test('groupForFold returns correct groups', () => {
    expect(groupForFold(4).key).toBe('p4m');
    expect(groupForFold(8).key).toBe('p4m');
    expect(groupForFold(6).key).toBe('p6m');
    expect(groupForFold(12).key).toBe('p6m');
    expect(groupForFold(3).key).toBe('p3m1');
    expect(groupForFold(10).key).toBe('d10');
    expect(groupForFold(5).key).toBe('d10'); // fallback
  });

  test('p4m fundamental domain vertices', () => {
    const vertices = WALLPAPER_GROUPS.p4m.fundamentalDomain.vertices;
    expect(vertices.length).toBe(3);
    expect(vertices[0]).toEqual({ x: 0, y: 0 });
    expect(vertices[1]).toEqual({ x: 1, y: 0 });
    expect(vertices[2]).toEqual({ x: 1, y: 1 }); // FIXED

    // Check angles: 45-45-90
    const d01 = vec2.dist(vertices[0], vertices[1]); // 1
    const d12 = vec2.dist(vertices[1], vertices[2]); // distance from (1,0) to (1,1) is 1
    const d20 = vec2.dist(vertices[2], vertices[0]); // distance from (1,1) to (0,0) is sqrt(2)

    expect(d01).toBeCloseTo(1);
    expect(d12).toBeCloseTo(1);
    expect(d20).toBeCloseTo(Math.sqrt(2));
  });

  test('p6m fundamental domain vertices (30-60-90)', () => {
    const vertices = WALLPAPER_GROUPS.p6m.fundamentalDomain.vertices;
    expect(vertices[0]).toEqual({ x: 0, y: 0 });
    expect(vertices[1]).toEqual({ x: 1, y: 0 });

    // Vertex 2 should be exactly (1, sqrt(3)/3)
    expect(vertices[2].x).toBeCloseTo(1);
    expect(vertices[2].y).toBeCloseTo(Math.sqrt(3) / 3);

    const d01 = vec2.dist(vertices[0], vertices[1]); // 1
    const d12 = vec2.dist(vertices[1], vertices[2]); // sqrt(3)/3
    const d20 = vec2.dist(vertices[2], vertices[0]); // 2*sqrt(3)/3

    expect(d01).toBeCloseTo(1);
    expect(d12).toBeCloseTo(Math.sqrt(3) / 3);
    expect(d20).toBeCloseTo(2 * Math.sqrt(3) / 3);
  });

  test('p3m1 fundamental domain vertices (kite)', () => {
    const vertices = WALLPAPER_GROUPS.p3m1.fundamentalDomain.vertices;
    expect(vertices.length).toBe(4); // Must be the 4-point kite to tile perfectly
    expect(vertices[0]).toEqual({ x: 0, y: 0 });
    expect(vertices[1]).toEqual({ x: 1, y: 0 });
    expect(vertices[2].x).toBeCloseTo(1);
    expect(vertices[2].y).toBeCloseTo(Math.sqrt(3) / 3);
    expect(vertices[3].x).toBeCloseTo(0.5);
    expect(vertices[3].y).toBeCloseTo(Math.sqrt(3) / 2);
  });

  test('d10 fundamental domain vertices (18 deg)', () => {
    const vertices = WALLPAPER_GROUPS.d10.fundamentalDomain.vertices;
    expect(vertices[0]).toEqual({ x: 0, y: 0 });

    const angle = Math.atan2(vertices[2].y, vertices[2].x);
    expect(angle).toBeCloseTo(Math.PI / 10);

    // Decagon apothem MUST be 1 to tile the bounding box
    expect(vertices[1].x).toBeCloseTo(1);
    expect(vertices[2].x).toBeCloseTo(1);
    expect(vertices[1].y).toBe(0);
  });

});
