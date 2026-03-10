import { describe, it, test, expect, vi, beforeEach } from 'vitest';
import { vec2 } from './vec2.js';

describe('vec2', () => {
  test('create(x, y)', () => {
    expect(vec2.create(3, 4)).toEqual({ x: 3, y: 4 });
  });

  test('add(a, b)', () => {
    const a = { x: 1, y: 2 };
    const b = { x: 3, y: 4 };
    expect(vec2.add(a, b)).toEqual({ x: 4, y: 6 });
  });

  test('sub(a, b)', () => {
    const a = { x: 5, y: 7 };
    const b = { x: 2, y: 3 };
    expect(vec2.sub(a, b)).toEqual({ x: 3, y: 4 });
  });

  test('scale(v, s)', () => {
    const v = { x: 2, y: 3 };
    expect(vec2.scale(v, 3)).toEqual({ x: 6, y: 9 });
  });

  test('dot(a, b)', () => {
    const a = { x: 1, y: 2 };
    const b = { x: 3, y: 4 };
    expect(vec2.dot(a, b)).toBe(1 * 3 + 2 * 4);
  });

  test('cross(a, b)', () => {
    const a = { x: 1, y: 2 };
    const b = { x: 3, y: 4 };
    expect(vec2.cross(a, b)).toBe(1 * 4 - 2 * 3);
  });

  test('length(v)', () => {
    expect(vec2.length({ x: 3, y: 4 })).toBe(5);
    expect(vec2.length({ x: 0, y: 0 })).toBe(0);
  });

  test('normalize(v)', () => {
    const v = { x: 3, y: 4 };
    const normalized = vec2.normalize(v);
    expect(normalized.x).toBeCloseTo(0.6);
    expect(normalized.y).toBeCloseTo(0.8);
    expect(vec2.length(normalized)).toBeCloseTo(1);
    
    expect(vec2.normalize({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
  });

  test('rotate(v, a)', () => {
    const v = { x: 1, y: 0 };
    const rotated = vec2.rotate(v, Math.PI / 2);
    expect(rotated.x).toBeCloseTo(0);
    expect(rotated.y).toBeCloseTo(1);
    
    const rotated45 = vec2.rotate(v, Math.PI / 4);
    expect(rotated45.x).toBeCloseTo(Math.SQRT2 / 2);
    expect(rotated45.y).toBeCloseTo(Math.SQRT2 / 2);
  });

  test('dist(a, b)', () => {
    const a = { x: 1, y: 2 };
    const b = { x: 4, y: 6 };
    expect(vec2.dist(a, b)).toBe(5);
  });

  test('mid(a, b)', () => {
    const a = { x: 1, y: 2 };
    const b = { x: 3, y: 4 };
    expect(vec2.mid(a, b)).toEqual({ x: 2, y: 3 });
  });

  test('angle(v)', () => {
    expect(vec2.angle({ x: 1, y: 0 })).toBe(0);
    expect(vec2.angle({ x: 0, y: 1 })).toBe(Math.PI / 2);
    expect(vec2.angle({ x: -1, y: 0 })).toBe(Math.PI);
    expect(vec2.angle({ x: 0, y: -1 })).toBe(-Math.PI / 2);
  });

  test('nearlyEqual(a, b, eps)', () => {
    const a = { x: 0.1, y: 0.2 };
    const b = { x: 0.1 + 1e-10, y: 0.2 - 1e-10 };
    const c = { x: 0.11, y: 0.2 };
    
    expect(vec2.nearlyEqual(a, b)).toBe(true);
    expect(vec2.nearlyEqual(a, c)).toBe(false);
    expect(vec2.nearlyEqual(a, c, 0.1)).toBe(true);
  });
});
