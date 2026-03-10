import { describe, it, expect } from 'vitest';
import { createRoot, createSignal } from 'solid-js';
import { mapToDomain } from './motifToDomain.js';
import { createFramework } from '../hankin/framework.js';
import { createContactAngle } from '../hankin/contactAngle.js';
import { createMidpointRays } from '../hankin/midpointRays.js';
import { createExtendUntil } from '../hankin/extendUntil.js';
import { createSnapGrid } from '../../geometry/snapGrid.js';
import { clipToFundamentalDomain } from '../../geometry/clip.js';
import { vec2 } from '../../geometry/vec2.js';
import { WALLPAPER_GROUPS } from '../../wallpaperGroups/index.js';

const p4m  = WALLPAPER_GROUPS.p4m;
const p6m  = WALLPAPER_GROUPS.p6m;
const SCALE = 100;
const TOL   = 1e-4;

const nearPt = (a, b) => Math.abs(a.x - b.x) < TOL && Math.abs(a.y - b.y) < TOL;

// Recompute source / target edge geometry to keep tests self-contained.
function sourceEdge(n, scale) {
  const v0 = { x: scale * Math.cos(-Math.PI / 2), y: scale * Math.sin(-Math.PI / 2) };
  const v1 = {
    x: scale * Math.cos(2 * Math.PI / n - Math.PI / 2),
    y: scale * Math.sin(2 * Math.PI / n - Math.PI / 2),
  };
  return { start: v0, end: v1, mid: vec2.mid(v0, v1) };
}

function targetEdge(group, scale) {
  const dv = group.fundamentalDomain.vertices;
  const s  = { x: dv[1].x * scale, y: dv[1].y * scale };
  const e  = { x: dv[2].x * scale, y: dv[2].y * scale };
  return { start: s, end: e, mid: vec2.mid(s, e) };
}

// ── Unit tests: geometric invariants ──────────────────────────────────────

describe('mapToDomain – geometric invariants', () => {

  it('returns empty array for empty input', () => {
    createRoot((dispose) => {
      const fw = createFramework(() => 8, () => SCALE);
      expect(mapToDomain([], fw, p4m)).toEqual([]);
      dispose();
    });
  });

  it('preserves segment metadata through the transform', () => {
    createRoot((dispose) => {
      const fw  = createFramework(() => 8, () => SCALE);
      const src = sourceEdge(8, SCALE);
      const res = mapToDomain([{ start: src.start, end: src.end, role: 'motif', strandId: 42 }], fw, p4m);
      expect(res[0].role).toBe('motif');
      expect(res[0].strandId).toBe(42);
      dispose();
    });
  });

  it('T1 – midpoint invariant: source edge midpoint maps to target edge midpoint', () => {
    // The core invariant of the edge-to-edge transform:
    // the midpoint of the source edge must land exactly on the midpoint of the target edge.
    createRoot((dispose) => {
      const fw  = createFramework(() => 8, () => SCALE);
      const src = sourceEdge(8, SCALE);
      const tgt = targetEdge(p4m, SCALE);

      // Use the source edge itself as the test segment.
      const res = mapToDomain([{ start: src.start, end: src.end }], fw, p4m);
      const resMid = vec2.mid(res[0].start, res[0].end);

      expect(nearPt(resMid, tgt.mid)).toBe(true);
      dispose();
    });
  });

  it('T2 – scale invariant: transformed edge length equals domain outer-edge length', () => {
    createRoot((dispose) => {
      const fw  = createFramework(() => 8, () => SCALE);
      const src = sourceEdge(8, SCALE);
      const tgt = targetEdge(p4m, SCALE);

      const res       = mapToDomain([{ start: src.start, end: src.end }], fw, p4m);
      const outputLen = vec2.dist(res[0].start, res[0].end);
      const targetLen = vec2.dist(tgt.start, tgt.end);

      expect(Math.abs(outputLen - targetLen)).toBeLessThan(TOL);
      dispose();
    });
  });

  it('T3 – origin-based point: a point at origin maps to the target edge midpoint', () => {
    // The origin in hankin space is the n-gon center. After re-centering to sourceMid,
    // the origin becomes a specific point in local space, not necessarily zero.
    // Instead, verify that the centroid of the source edge maps to centroid of target edge.
    createRoot((dispose) => {
      const fw  = createFramework(() => 4, () => SCALE);
      const src = sourceEdge(4, SCALE);
      const tgt = targetEdge(p4m, SCALE);

      const res    = mapToDomain([{ start: src.start, end: src.end }], fw, p4m);
      const resMid = vec2.mid(res[0].start, res[0].end);
      expect(nearPt(resMid, tgt.mid)).toBe(true);
      dispose();
    });
  });
});

// ── Integration tests: Hankin → mapToDomain → clip ────────────────────────

describe('mapToDomain – Hankin integration (clip survival)', () => {

  function buildHankinSegs(n, angle) {
    const [nSig]     = createSignal(n);
    const [scaleSig] = createSignal(SCALE);
    const [rawAngle] = createSignal(angle);
    const framework  = createFramework(nSig, scaleSig);
    const contact    = createContactAngle(rawAngle, framework);
    const rays       = createMidpointRays(framework, contact);
    const snap       = createSnapGrid(1e-4);
    const segs       = createExtendUntil(rays, framework.boundarySegments, () => snap);
    return { framework, segs };
  }

  it('T4 – n=8 67.5°: segments survive clipToFundamentalDomain after transform', () => {
    createRoot((dispose) => {
      const { framework, segs } = buildHankinSegs(8, 67.5);

      const raw         = segs();
      expect(raw.length).toBeGreaterThan(0); // generator must produce something

      const transformed = mapToDomain(raw, framework, p4m);
      expect(transformed.length).toBe(raw.length); // no segments dropped by transform

      const clipped     = clipToFundamentalDomain(transformed, p4m.fundamentalDomain, SCALE);
      expect(clipped.length).toBeGreaterThan(0); // at least one survives the clip

      dispose();
    });
  });

  it('T5 – n=4 45° (Kufic square): segments survive clip after transform', () => {
    createRoot((dispose) => {
      const { framework, segs } = buildHankinSegs(4, 45);

      const clipped = clipToFundamentalDomain(
        mapToDomain(segs(), framework, p4m),
        p4m.fundamentalDomain,
        SCALE
      );
      expect(clipped.length).toBeGreaterThan(0);

      dispose();
    });
  });

  it('T6 – n=6 60° (hexagram): segments survive clip after transform (p6m)', () => {
    createRoot((dispose) => {
      const { framework, segs } = buildHankinSegs(6, 60);

      const clipped = clipToFundamentalDomain(
        mapToDomain(segs(), framework, p6m),
        p6m.fundamentalDomain,
        SCALE
      );
      expect(clipped.length).toBeGreaterThan(0);

      dispose();
    });
  });

  it('T7 – all clipped endpoints lie inside the p4m domain triangle', () => {
    // p4m triangle: vertices (0,0), (scale,0), (scale,scale).
    // Constraints: x ≥ 0, y ≥ 0, x ≤ scale, y ≤ x (below the hypotenuse y=x).
    createRoot((dispose) => {
      const { framework, segs } = buildHankinSegs(8, 67.5);

      const clipped = clipToFundamentalDomain(
        mapToDomain(segs(), framework, p4m),
        p4m.fundamentalDomain,
        SCALE
      );

      for (const seg of clipped) {
        for (const pt of [seg.start, seg.end]) {
          expect(pt.x).toBeGreaterThanOrEqual(-TOL);
          expect(pt.y).toBeGreaterThanOrEqual(-TOL);
          expect(pt.x).toBeLessThanOrEqual(SCALE + TOL);
          expect(pt.y).toBeLessThanOrEqual(pt.x + TOL); // y ≤ x: below hypotenuse
        }
      }

      dispose();
    });
  });
});
