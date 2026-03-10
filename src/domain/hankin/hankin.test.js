import { describe, it, test, expect, vi, beforeEach } from 'vitest';
import { createRoot, createSignal } from 'solid-js';
import { createFramework } from './framework.js';
import { createContactAngle } from './contactAngle.js';
import { createMidpointRays } from './midpointRays.js';
import { createExtendUntil } from './extendUntil.js';
import { createSnapGrid } from '../../geometry/snapGrid.js';
import { vec2 } from '../../geometry/vec2.js';

describe('Hankin Path Integration', () => {
  
  test('H1–H4: segments terminate at boundary, no vertex duplicates', () => {
    createRoot((dispose) => {
      // Setup a square framework
      const [n, setN] = createSignal(4);
      const [scale, setScale] = createSignal(100);
      const [rawAngle, setRawAngle] = createSignal(45);
      
      const framework = createFramework(n, scale);
      const contactAngle = createContactAngle(rawAngle, framework);
      const rays = createMidpointRays(framework, contactAngle);
      
      // We need a stable snap grid for the test
      const snapGrid = createSnapGrid(1e-4);
      const snap = () => snapGrid;
      
      const segments = createExtendUntil(rays, framework.boundarySegments, snap);
      
      const results = segments();
      
      // Expected: 4 edges * 2 rays per edge = 8 segments
      expect(results.length).toBe(8);
      
      // Verify no duplicates in vertices across all segments
      // We check that vertices that are close are the exact same object reference
      const vertexSet = new Set();
      for (const seg of results) {
        vertexSet.add(seg.start);
        vertexSet.add(seg.end);
      }
      
      // For a 45 degree angle in a square, each ray from a midpoint hits 
      // another ray from a neighboring midpoint at the center or another axis.
      // Actually, at 45 degrees, the rays from midpoints point towards the center 
      // and meet there. So they should all share the center vertex.
      
      // Let's check the number of unique vertices.
      // For a 45 degree angle in a square oriented as a diamond, 
      // rays from midpoints hit the midpoints of adjacent edges.
      // 4 midpoints = 4 vertices.
      expect(vertexSet.size).toBe(4);
      
      // Verify each segment starts and ends at a midpoint
      const midpoints = framework.edgeMidpoints();
      for (const seg of results) {
        const startIsMidpoint = midpoints.some(m => vec2.dist(m, seg.start) < 1e-4);
        const endIsMidpoint = midpoints.some(m => vec2.dist(m, seg.end) < 1e-4);
        expect(startIsMidpoint).toBe(true);
        expect(endIsMidpoint).toBe(true);
      }

      dispose();
    });
  });

  test('snapping contact angle to discrete multiples and historical presets', () => {
    createRoot((dispose) => {
      const [n] = createSignal(10); // Decagon
      const [scale] = createSignal(100);
      const [rawAngle, setRawAngle] = createSignal(70); 
      
      const framework = createFramework(n, scale);
      const contactAngle = createContactAngle(rawAngle, framework);
      
      // Multiples for n=10: 18, 36, 54, 72
      // Presets for n=10: 45, 54, 63, 72, 81
      // Unified: 18, 36, 45, 54, 63, 72, 81
      expect(contactAngle.validAngles().length).toBe(7);
      
      const angles = contactAngle.validAngles().map(v => v.angle);
      expect(angles).toContain(18);
      expect(angles).toContain(36);
      expect(angles).toContain(45);
      expect(angles).toContain(54);
      expect(angles).toContain(63);
      expect(angles).toContain(72);
      expect(angles).toContain(81);
      
      // 70 should snap to 72
      expect(contactAngle.value()).toBe(72);
      
      // 47 should snap to 45 (historical preset)
      setRawAngle(47);
      expect(contactAngle.value()).toBe(45);

      // 61 should snap to 63 (historical preset)
      setRawAngle(61);
      expect(contactAngle.value()).toBe(63);
      
      // 80 should snap to 81
      setRawAngle(80);
      expect(contactAngle.value()).toBe(81);
      
      dispose();
    });
  });
});
