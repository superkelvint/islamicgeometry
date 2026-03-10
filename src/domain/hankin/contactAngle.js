import { createMemo } from 'solid-js';

/**
 * Presets for common contact angles based on historical traditions.
 */
export const CONTACT_ANGLE_PRESETS = {
  4:  [ { name: 'Square', angle: 45 } ],
  6:  [ { name: 'Star',   angle: 60 } ],
  8:  [ { name: 'Mamluk', angle: 67.5 } ],
  10: [ { name: 'Persian', angle: 72 }, { name: 'Mamluk', angle: 54 } ],
  12: [ { name: 'Andalusian', angle: 75 } ],
};

/**
 * The ContactAngle represents the angle at which rays emanate from the edge midpoints.
 * It is framework-aware to ensure the angle stays within valid geometric bounds.
 * 
 * @param {Function} rawAngle - Signal returning the desired angle in degrees
 * @param {object} framework - The framework object from createFramework
 */
export function createContactAngle(rawAngle, framework) {
  
  const minAngle = () => 0;
  
  /**
   * The maximum contact angle is set by the internal angle of the n-gon,
   * specifically (1 - 2/n) * 90 degrees, which is (n-2) * 90 / n.
   * Beyond this, rays would never intersect within the cell.
   */
  const maxAngle = createMemo(() => {
    const n = framework.n();
    return (1 - 2 / n) * 90;
  });

  const value = createMemo(() => {
    const angle = rawAngle();
    const max = maxAngle();
    return Math.max(minAngle(), Math.min(angle, max));
  });

  return {
    value,
    minAngle,
    maxAngle,
    presets: createMemo(() => CONTACT_ANGLE_PRESETS[framework.n()] || [])
  };
}
