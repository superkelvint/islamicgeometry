import { createMemo } from 'solid-js';

// ─── CONTACT_ANGLE_PRESETS (per-fold named angles) ────────────────────────────
//
// These populate the quick-access buttons beneath the contact angle slider
// when method === 'hankin'. They are a curated subset for fast navigation.
/**
 * Contact angle reference (Hankin method):
 * The valid range for n-fold symmetry is roughly (90 − 180/n)° to 90°.
 * Lower angles produce tighter, more acute star points.
 * Higher angles produce more open, rounded forms.
 *
 * n=4:  45° – 89°   n=5:  54° – 89°   n=6:  30° – 89°
 * n=8:  45° – 89°   n=10: 36° – 89°   n=12: 45° – 89°
 */
export const CONTACT_ANGLE_PRESETS = {
  4: [
    { name: 'Kufic',      angle: 45   },   // rectilinear meander
    { name: 'Cross-Star', angle: 67.5 },   // Anatolian cross-octagram
  ],

  5: [
    { name: 'Pentagon',   angle: 54   },   // proportional pentagram star
    { name: 'Tight',      angle: 72   },   // acute pentagram
  ],

  6: [
    { name: 'Acute',      angle: 30   },   // Persian Girih
    { name: 'Abbasid',    angle: 45   },   // early Islamic open hexagonal
    { name: 'Classic',    angle: 60   },   // universal hexagram
    { name: 'Ottoman',    angle: 75   },   // tight Iznik / Bursa style
  ],

  8: [
    { name: 'Seal',       angle: 45   },   // Seal of Solomon
    { name: 'Samarra',    angle: 52.5 },   // Abbasid / early Islamic
    { name: 'Córdoba',    angle: 60   },   // Umayyad / Andalusian open
    { name: 'Alhambra',   angle: 67.5 },   // Nasrid / canonical Andalusian
    { name: 'Mughal',     angle: 75   },   // Mughal jali / Moroccan zellige
  ],

  10: [
    { name: 'Moroccan',   angle: 45   },   // tight / elongated kite infill
    { name: 'Mamluk',     angle: 54   },   // acute blade-like arms
    { name: 'Seljuk',     angle: 63   },   // balanced Anatolian / Timurid
    { name: 'Classic',    angle: 72   },   // standard Girih / Persian
    { name: 'Muqarnas',   angle: 81   },   // very open, wide-armed
  ],

  12: [
    { name: 'Acute',      angle: 45   },   // deep spike star
    { name: 'Khorasan',   angle: 60   },   // open Khorasan / Seljuk form
    { name: 'Fatimid',    angle: 67.5 },   // medium Cairo / Mamluk
    { name: 'Isfahan',    angle: 75   },   // classic Safavid / Moroccan
    { name: 'Iznik',      angle: 82.5 },   // tight Ottoman
  ],
};
/**
 * The ContactAngle represents the angle at which rays emanate from the edge midpoints.
 * It is framework-aware and constrained to discrete valid geometric options
 * (multiples of 180/n) that align with historical patterns.
 * 
 * @param {Function} rawAngle - Signal returning the desired angle in degrees
 * @param {object} framework - The framework object from createFramework
 */
export function createContactAngle(rawAngle, framework) {
  
  /**
   * Valid contact angles in the Islamic tradition are typically multiples
   * of (180/n), which ensures that rays meet at significant geometric points.
   */
  const validAngles = createMemo(() => {
    const n = framework.n();
    const base = 180 / n;
    const count = Math.floor(n / 2) - 1;
    
    // 1. Generate standard geometric multiples
    const multiples = Array.from({ length: count }, (_, i) => ({
      angle: (i + 1) * base,
      label: `${i + 1} × (180/n)`
    }));

    // 2. Get historical presets for this fold-count
    const presets = CONTACT_ANGLE_PRESETS[n] || [];

    // 3. Merge them
    const combined = [...multiples];
    for (const p of presets) {
      const existing = combined.find(c => Math.abs(c.angle - p.angle) < 0.1);
      if (existing) {
        // Enhance label of existing geometric multiple if it matches a preset
        existing.label = `${p.name} (${existing.label})`;
      } else {
        // Add unique historical angle
        combined.push({
          angle: p.angle,
          label: p.name
        });
      }
    }

    return combined.sort((a, b) => a.angle - b.angle);
  });

  const value = createMemo(() => {
    const angle = rawAngle();
    const valid = validAngles();
    if (valid.length === 0) return 0;

    // Snap to nearest valid angle
    let best = valid[0];
    let minDist = Math.abs(angle - best.angle);

    for (let i = 1; i < valid.length; i++) {
      const dist = Math.abs(angle - valid[i].angle);
      if (dist < minDist) {
        minDist = dist;
        best = valid[i];
      }
    }
    return best.angle;
  });

  return {
    value,
    validAngles,
  };
}
