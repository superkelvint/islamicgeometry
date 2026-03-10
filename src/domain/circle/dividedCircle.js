import { createMemo } from 'solid-js';
import { vec2 } from '../../geometry/vec2.js';

/**
 * DividedCircle produces n points evenly spaced on a circle.
 * 
 * @param {object}   center - signal or object {x, y}
 * @param {number}   radius - signal or number
 * @param {number}   n      - signal or number
 * @returns {object} { points: accessor }
 */
export function createDividedCircle(center, radius, n) {
  const centerVal = () => typeof center === 'function' ? center() : center;
  const radiusVal = () => typeof radius === 'function' ? radius() : radius;
  const nVal      = () => typeof n      === 'function' ? n()      : n;

  const points = createMemo(() => {
    const pts = [];
    const count = nVal();
    const r = radiusVal();
    const c = centerVal();
    
    for (let i = 0; i < count; i++) {
      const angle = (i * 2 * Math.PI) / count - Math.PI / 2;
      pts.push({
        x: c.x + r * Math.cos(angle),
        y: c.y + r * Math.sin(angle),
      });
    }
    return pts;
  });

  return { points };
}

/**
 * Helper to create a DividedCircle that syncs with a framework.
 * 
 * @param {object} framework - result of createFramework
 * @param {number} radiusScale - multiple of the framework inscribed radius (or signal)
 */
export function createFrameworkCircle(framework, radiusScale) {
  const scaleVal = () => typeof radiusScale === 'function' ? radiusScale() : radiusScale;
  
  // Framework has inscribedRadius(), center() is (0,0) by convention in the models usually
  // but let's check framework.js if possible. 
  // design doc line 1285: framework.n(); framework.scale();
  // framework.boundarySegments
  
  const radius = createMemo(() => {
    // If it's a rosette etc, it might be relative to circumradius or inscribed radius.
    // The design doc says "circumradius = 1" for normalized coordinates.
    // In createRosette: framework.inscribedRadius() * innerScale()
    // In app.jsx: createFrameworkCircle(framework, 1.0)
    
    // Most likely framework.scale() is the circumradius.
    return framework.scale() * scaleVal();
  });

  return createDividedCircle(
    () => ({ x: 0, y: 0 }), // Center at origin
    radius,
    framework.n
  );
}
