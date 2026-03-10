import { createEffect } from 'solid-js';

/**
 * Attach the pattern view renderer to a canvas.
 * 
 * Provides a read-only view of the full tiled pattern with interlacing.
 * 
 * @param {HTMLCanvasElement} canvas
 * @param {object} signals - Object containing SolidJS signals:
 *   - symmetryField: () => array of { start, end } segments
 *   - interlace: () => { crossings: [] }
 *   - showInterlace: () => boolean
 *   - contradictions: () => array of contradiction objects
 */
export function attachPatternView(canvas, signals) {
  const ctx = canvas.getContext('2d');

  createEffect(() => {
    const dpr = window.devicePixelRatio || 1;
    const logicalWidth = canvas.clientWidth || 800;
    const logicalHeight = canvas.clientHeight || 600;

    if (canvas.width !== logicalWidth * dpr || canvas.height !== logicalHeight * dpr) {
      canvas.width = logicalWidth * dpr;
      canvas.height = logicalHeight * dpr;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1a1008';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.scale(dpr, dpr);
    
    // Center the rendering origin using logical dimensions
    ctx.translate(logicalWidth / 2, logicalHeight / 2);

    const segments = signals.symmetryField() || [];
    
    // 2. Render all segments (Gold)
    ctx.strokeStyle = '#c8a04a';
    ctx.lineWidth   = 1.5;
    ctx.lineCap     = 'round';
    ctx.beginPath();
    for (const seg of segments) {
      if (!seg.start || !seg.end) continue;
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x,   seg.end.y);
    }
    ctx.stroke();

    // 3. Render interlacing (under crossings)
    if (signals.showInterlace?.()) {
      const { crossings = [] } = signals.interlace() || {};
      ctx.strokeStyle = '#1a1008'; // Background color "cutout"
      ctx.lineWidth   = 5;         // DESIGN DOC: 5px width to cut the line
      
      for (const crossing of crossings) {
        if (!crossing.point || !crossing.elevation) continue;
        
        // Find if any strand at this crossing is marked as 'under'
        const under = Object.entries(crossing.elevation)
          .find(([, v]) => v === 'under');
        
        if (!under) continue;
        
        ctx.beginPath();
        // DESIGN DOC: Radius of 4
        ctx.arc(crossing.point.x, crossing.point.y, 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 4. Diagnostic overlay: red dots at contradiction crossings
    const contradictions = signals.contradictions?.() ?? [];
    if (contradictions.length > 0) {
      const { crossings = [] } = signals.interlace() || {};
      ctx.fillStyle = 'rgba(255,60,60,0.7)';
      for (const c of contradictions) {
        const crossing = crossings[c.crossingId];
        if (!crossing || !crossing.point) continue;
        
        ctx.beginPath();
        ctx.arc(crossing.point.x, crossing.point.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    ctx.restore();
  });
}
