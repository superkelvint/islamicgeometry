import { createMemo } from 'solid-js';
import { createDividedCircle } from './dividedCircle.js';

/**
 * ConcentricCircles produces an array of DividedCircle objects
 * sharing a center and n.
 * 
 * @param {object} center - signal or object {x, y}
 * @param {Array}  radii  - signal or array of numbers/signals
 * @param {number} n      - signal or number
 * @returns {Array} Array of { points: accessor }
 */
export function createConcentricCircles(center, radii, n) {
  const radiiVal = () => typeof radii === 'function' ? radii() : radii;
  
  // We can't use createMemo here easily because the length of the array might change
  // and we want to return a stable array of objects if possible, but for simplicity
  // let's just make it a single memo that returns the array of DividerCircle results.
  
  const circles = createMemo(() => {
    return radiiVal().map(r => createDividedCircle(center, r, n));
  });

  return circles;
}

/**
 * Calculate the canonical radius for the inner 'hub' of a rosette
 * given the outer inscribed radius r, fold count n, and star step k.
 * 
 * The canonical radius is the distance from the center to the intersection of 
 * adjacent chords {n/k}. This ensures that the petals of the rosette
 * are perfectly terminated at the star's valleys.
 * 
 * Formula: r_in = r * cos(PI * k / n) / (cos(PI / n) * cos(PI * (k-1) / n))
 * 
 * @param {number} r - inscribed radius of the outer framework
 * @param {number} n - fold count
 * @param {number} k - star step {n/k}
 */
export function canonicalRosetteRatio(r, n, k) {
  // Angle of one half-segment of the n-gon
  const alpha = Math.PI / n;
  
  // k is the number of points skipped. Chord i to i+k.
  // The intersection of (0, k) and (1, k+1) is what we want.
  
  const num = Math.cos(k * alpha);
  const den = Math.cos(alpha) * Math.cos((k - 1) * alpha);
  
  return r * (num / den);
}
