import { describe, it, expect, vi, beforeEach } from 'vitest';
import { validateStamp } from './validator.js';

describe('validator', () => {
  const scale = 100;
  const axes = [
    { from: { x: 0, y: 0 }, to: { x: 100, y: 0 } }, // horizontal axis
    { from: { x: 0, y: 0 }, to: { x: 0, y: 100 } }, // vertical axis
  ];

  it('identifies T-junctions', () => {
    const segments = [
      { start: { x: 50, y: -50 }, end: { x: 50, y: 50 } }, // vertical line crossing y=0 at x=50
      { start: { x: 10, y: 0 }, end: { x: 50, y: 0 } },  // horizontal line ending exactly on the interior of the first
    ];
    // Adding extra segment to end the horizontal line properly, otherwise it will also trigger open termination
    // Wait, let's just use segments that don't trigger open termination otherwise
    // We can just rely on the output

    const diagnostics = validateStamp(segments, axes, scale);
    
    const tJunctions = diagnostics.filter(d => d.type === 'T-junction');
    expect(tJunctions).toHaveLength(1);
    expect(tJunctions[0].segmentIndex).toBe(1);
    expect(tJunctions[0].point.x).toBeCloseTo(50);
    expect(tJunctions[0].point.y).toBeCloseTo(0);
  });

  it('identifies open terminations', () => {
    const segments = [
      { start: { x: 50, y: 50 }, end: { x: 75, y: 75 } }, // floating segment not on any axis or other endpoint
    ];

    const diagnostics = validateStamp(segments, axes, scale);
    
    const openTerminations = diagnostics.filter(d => d.type === 'open-termination');
    expect(openTerminations.length).toBeGreaterThan(0); // Should be 2 (one for each endpoint)
    expect(openTerminations[0].segmentIndex).toBe(0);
  });

  it('returns empty for clean construction', () => {
    // Two segments meeting at an endpoint, other ends on axes
    const segments = [
      { start: { x: 50, y: 0 }, end: { x: 50, y: 50 } }, // starts on horizontal axis
      { start: { x: 50, y: 50 }, end: { x: 0, y: 50 } }, // ends on vertical axis, meets previous segment at (50, 50)
    ];

    const diagnostics = validateStamp(segments, axes, scale);
    
    expect(diagnostics).toHaveLength(0);
  });
});
