import { describe, it, expect } from 'vitest';
import { createRoot, createSignal } from 'solid-js';
import { createDomainHankin } from './domainHankin.js';
import { WALLPAPER_GROUPS } from '../../wallpaperGroups/index.js';
import { vec2 } from '../../geometry/vec2.js';

const p4m = WALLPAPER_GROUPS.p4m;
const p6m = WALLPAPER_GROUPS.p6m;
const SCALE = 100;
const TOL = 1e-4;

describe('createDomainHankin', () => {

  it('D1 – returns exactly 2 segments for a standard 45° angle in p4m', () => {
    createRoot((dispose) => {
      const [group] = createSignal(p4m);
      const contactAngle = { value: () => 45 };
      const [scale] = createSignal(SCALE);

      const segments = createDomainHankin(group, contactAngle, scale);
      const results = segments();

      expect(results.length).toBe(2);
      
      // Outer edge of p4m: (1,0) -> (1,1) in normalized. (100,0) -> (100,100) in scaled.
      // Midpoint: (100, 50).
      for (const seg of results) {
        expect(vec2.dist(seg.start, { x: 100, y: 50 })).toBeLessThan(TOL);
        
        // At 45 deg, inward normal (-1,0) rotated +/-45:
        // Ray 1: (-0.707, 0.707)
        // Ray 2: (-0.707, -0.707)
        // Endpoints should hit (50, 100) and (50, 0) since p4m bounds are x=y and y=0.
        // Let's verify they stay within p4m domain (0,0)-(100,0)-(100,100).
        expect(seg.end.x).toBeGreaterThanOrEqual(-TOL);
        expect(seg.end.y).toBeGreaterThanOrEqual(-TOL);
        expect(seg.end.x).toBeLessThanOrEqual(SCALE + TOL);
        expect(seg.end.y).toBeLessThanOrEqual(seg.end.x + TOL);
      }
      dispose();
    });
  });

  it('D2 – Alhambra: n=8, 67.5° in p4m survives and stays in domain', () => {
    createRoot((dispose) => {
      const [group] = createSignal(p4m);
      const contactAngle = { value: () => 67.5 };
      const [scale] = createSignal(SCALE);

      const segments = createDomainHankin(group, contactAngle, scale);
      const results = segments();

      expect(results.length).toBe(2);
      for (const seg of results) {
        for (const pt of [seg.start, seg.end]) {
          expect(pt.x).toBeGreaterThanOrEqual(-TOL);
          expect(pt.y).toBeGreaterThanOrEqual(-TOL);
          expect(pt.x).toBeLessThanOrEqual(SCALE + TOL);
          expect(pt.y).toBeLessThanOrEqual(pt.x + TOL);
        }
      }
      dispose();
    });
  });

  it('D3 – Star of David: n=6, 60° in p6m survive', () => {
    createRoot((dispose) => {
      const [group] = createSignal(p6m);
      const contactAngle = { value: () => 60 };
      const [scale] = createSignal(SCALE);

      const segments = createDomainHankin(group, contactAngle, scale);
      const results = segments();

      expect(results.length).toBe(2);
      // p6m in normalized: (0,0), (1,0), (1, sqrt(3)/3)
      // boundary y <= x * sqrt(3)/3? No, y <= (sqrt(3)/3) * x.
      const slope = Math.sqrt(3) / 3;
      for (const seg of results) {
          for (const pt of [seg.start, seg.end]) {
              expect(pt.x).toBeLessThanOrEqual(SCALE + TOL);
              expect(pt.y).toBeLessThanOrEqual(pt.x * slope + TOL);
          }
      }
      dispose();
    });
  });

  it('D5 – reactivity: updating contact angle signal updates segments', () => {
    createRoot((dispose) => {
      const [group] = createSignal(p4m);
      const [rawAngleValue, setRawAngleValue] = createSignal(45);
      const contactAngle = { value: () => rawAngleValue() };
      const [scale] = createSignal(SCALE);

      const segments = createDomainHankin(group, contactAngle, scale);
      
      const firstResult = JSON.stringify(segments());
      
      setRawAngleValue(60);
      const secondResult = JSON.stringify(segments());
      
      expect(firstResult).not.toBe(secondResult);
      dispose();
    });
  });

});
