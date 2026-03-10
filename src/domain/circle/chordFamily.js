import { createMemo } from 'solid-js';

/**
 * ChordFamily takes a DividedCircle and a step value k to produce
 * star polygon segments.
 * 
 * @param {object} dividedCircle - { points: accessor returning Array of {x,y} }
 * @param {number} k             - signal or number: the skip value for contacts
 * @returns {object} { segments: accessor }
 */
export function createChordFamily(dividedCircle, k) {
  const kVal = () => typeof k === 'function' ? k() : k;

  const segments = createMemo(() => {
    const pts = dividedCircle.points();
    const count = pts.length;
    const skip = kVal();
    const result = [];
    
    // For a star polygon {n/k}, we connect point i to (i+k) mod n
    // In Islamic patterns, these are the "primary chords".
    for (let i = 0; i < count; i++) {
      const start = pts[i];
      const end   = pts[(i + skip) % count];
      
      result.push({
        start,
        end,
        role: 'motif', // Standard role for generated lines
        metadata: { index: i, type: 'chord' }
      });
    }
    
    return result;
  });

  return { segments };
}
