import { describe, it, test, expect, vi, beforeEach } from 'vitest';
import { createSnapGrid } from './snapGrid.js';

describe('createSnapGrid', () => {
  test('should return the same point for identical coordinates', () => {
    const snap = createSnapGrid(0.1);
    const p1 = { x: 10, y: 10 };
    const p2 = { x: 10, y: 10 };
    
    const result1 = snap.add(p1);
    const result2 = snap.add(p2);
    
    expect(result1).toBe(result2);
    expect(result1).toEqual({ x: 10, y: 10 });
  });

  test('should merge points within tolerance', () => {
    const resolution = 0.1;
    const snap = createSnapGrid(resolution);
    const p1 = { x: 10, y: 10 };
    const p2 = { x: 10.05, y: 10.05 }; // Distance is approx 0.07 < 0.1
    
    const result1 = snap.add(p1);
    const result2 = snap.add(p2);
    
    expect(result1).toBe(result2);
  });

  test('should not merge points outside tolerance', () => {
    const resolution = 0.1;
    const snap = createSnapGrid(resolution);
    const p1 = { x: 10, y: 10 };
    const p2 = { x: 10.2, y: 10.2 }; // Distance is approx 0.28 > 0.1
    
    const result1 = snap.add(p1);
    const result2 = snap.add(p2);
    
    expect(result1).not.toBe(result2);
    expect(result2).toEqual({ x: 10.2, y: 10.2 });
  });

  test('should merge points in adjacent grid cells', () => {
    const resolution = 1.0;
    const snap = createSnapGrid(resolution);
    
    // x / resolution = 10.4 -> 10
    // x / resolution = 10.6 -> 11 (different cell)
    const p1 = { x: 10.4, y: 10.0 }; 
    const p2 = { x: 10.6, y: 10.0 }; 
    
    // Distance is 0.2 < resolution (1.0)
    const result1 = snap.add(p1);
    const result2 = snap.add(p2);
    
    expect(result1).toBe(result2);
  });

  test('should use the first point added as the canonical version', () => {
    const snap = createSnapGrid(0.1);
    const p1 = { x: 10, y: 10 };
    const p2 = { x: 10.02, y: 10.02 };
    
    const result1 = snap.add(p1);
    const result2 = snap.add(p2);
    
    expect(result2.x).toBe(10);
    expect(result2.y).toBe(10);
  });
});
