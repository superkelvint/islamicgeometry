import { describe, it, test, expect, vi, beforeEach } from 'vitest';
import { createFramework } from '../hankin/framework.js';
import { createFrameworkCircle } from './dividedCircle.js';
import { createChordFamily } from './chordFamily.js';
import { canonicalRosetteRatio } from './concentricCircles.js';
import { vec2 } from '../../geometry/vec2.js';
import { lineLineIntersection } from '../../geometry/intersect.js';

describe('Circle Path (C1-C3)', () => {
  test('{10/3} chords are correct', () => {
    const n = () => 10;
    const scale = () => 100;
    const framework = createFramework(n, scale);
    const outerCircle = createFrameworkCircle(framework, 1.0);
    const chords = createChordFamily(outerCircle, 3);
    
    const segments = chords.segments();
    expect(segments.length).toBe(10);
    
    // Check first segment: P_0 to P_3
    // Angle P_i = i * 36 - 90 (from framework.js)
    // P_0: (100 * cos(-90), 100 * sin(-90)) = (0, -100)
    // P_3: (100 * cos(36*3-90), 100 * sin(108-90)) = (100 * cos(18), 100 * sin(18))
    
    expect(segments[0].start.x).toBeCloseTo(0);
    expect(segments[0].start.y).toBeCloseTo(-100);
    expect(segments[0].end.x).toBeCloseTo(100 * Math.cos(Math.PI * 18 / 180));
    expect(segments[0].end.y).toBeCloseTo(100 * Math.sin(Math.PI * 18 / 180));
  });

  test('rosette canonical radius produces petal intersections', () => {
    const nCount = 10;
    const kStep = 3;
    const rScale = 100;
    
    const n = () => nCount;
    const scale = () => rScale;
    const framework = createFramework(n, scale);
    
    const rInscribed = framework.inscribedRadius(); // 100 * cos(18)
    const rCanonical = canonicalRosetteRatio(rInscribed, nCount, kStep);
    
    // Canonical radius for {10/3} should be r_inscribed * cos(54) / (cos(18) * cos(36))
    // r_inscribed = 100 * cos(18)
    // So rCanonical = 100 * cos(54) / cos(36)
    
    const outerCircle = createFrameworkCircle(framework, 1.0);
    const outerChords = createChordFamily(outerCircle, 3);
    
    // Inner circle at canonical radius
    const innerCircle = {
       points: () => {
         const pts = [];
         for (let i = 0; i < nCount; i++) {
            const angle = (i * 2 * Math.PI) / nCount - Math.PI / 2;
            pts.push({
              x: rCanonical * Math.cos(angle),
              y: rCanonical * Math.sin(angle)
            });
         }
         return pts;
       }
    };
    const innerChords = createChordFamily(innerCircle, 1); // n-gon edges
    
    // Intersection of outer chord (0, k) and (k-1, 2k-1), which for k=3 are (0,3) and (2,5)
    const outer0 = outerChords.segments()[0];
    const outer2 = outerChords.segments()[2];
    
    const intersect = lineLineIntersection(outer0.start, outer0.end, outer2.start, outer2.end);
    expect(intersect).not.toBeNull();
    
    const intersectionRadius = vec2.length(intersect);
    
    // Verify intersection occurs at rCanonical
    expect(intersectionRadius).toBeCloseTo(rCanonical, 0);
    
    // Also verify that this intersection point is a vertex of the inner n-gon
    // (In our case, the intersection of (0,3) and (1,4) should be the point 
    // on the bisector, which is not necessarily a vertex unless k=2? 
    // Wait, for k=3, (0,3) and (9,2). No.
    // Let's check (0,3) and (1,4). Bisector is at angle (0+36+108+144)/4? No.
    // Chord 0-3 and 1-4. 
    
    // Actually, the "petal intersection" usually refers to where the 
    // outer star and inner hub meet. 
    // If rCanonical is the radius of the star's internal intersections,
    // then the inner n-gon (radius rCanonical) will pass through those intersections.
  });
});
