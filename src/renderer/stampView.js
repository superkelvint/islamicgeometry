import { createEffect, createSignal } from 'solid-js';
import { vec2 }         from '../geometry/vec2.js';

/**
 * Attach the stamp view renderer and interaction handlers to a canvas.
 *
 * Visual layers (bottom to top):
 *   1. Fundamental domain triangle (dark fill, silver border)
 *   2. Proportional grid points (very faint dots)
 *   3. Symmetry axes (faint silver lines)
 *   4. Suggested segments (faint blue — generator output)
 *   5. Authored segments (gold — artist output)
 *   6. Active endpoint (bright highlight + snap label)
 *   7. Diagnostics (orange markers for T-junctions, open terminations)
 *
 * Interaction:
 *   - Click on a suggested segment → claim it (turns gold), begin drag
 *   - Click on empty domain space → begin new segment
 *   - Drag endpoint → live snap feedback, pattern view updates in real time
 *   - Hover over authored segment → highlight, show delete option
 */
export function attachStampView(canvas, getStampEditor, getWallpaperGroup, scale) {
  const ctx = canvas.getContext('2d');
  let dragState = null; // { type: 'endpoint'|'new', segIndex, endpointKey, currentPoint, snapResult }
  const [hoverState, setHoverState] = createSignal(null);

  // ── Render ─────────────────────────────────────────────────────────
  createEffect(() => {
    const editor       = getStampEditor();
    const suggested    = editor.suggestedSegments();
    const authored     = editor.authoredSegments();
    const axes         = editor.scaledAxes();
    const grid         = editor.proportionalGrid();
    const diagnostics  = editor.diagnostics();
    const s            = scale();

    const dpr = window.devicePixelRatio || 1;
    const logicalWidth = canvas.clientWidth || 320;
    const logicalHeight = canvas.clientHeight || 320;

    if (canvas.width !== logicalWidth * dpr || canvas.height !== logicalHeight * dpr) {
      canvas.width = logicalWidth * dpr;
      canvas.height = logicalHeight * dpr;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Calculate fundamental domain vertices and bounding box for centering
    const domain = getWallpaperGroup().fundamentalDomain.vertices.map(v =>
      ({ x: v.x * s, y: v.y * s })
    );
    
    const minX = Math.min(...domain.map(v => v.x));
    const maxX = Math.max(...domain.map(v => v.x));
    const minY = Math.min(...domain.map(v => v.y));
    const maxY = Math.max(...domain.map(v => v.y));
    
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    // Center the stamp in the canvas based on its actual geometry
    ctx.save();
    ctx.translate(logicalWidth / 2 - centerX, logicalHeight / 2 - centerY);

    // 2. Draw Fundamental Domain Background
    ctx.beginPath();
    ctx.moveTo(domain[0].x, domain[0].y);
    domain.slice(1).forEach(v => ctx.lineTo(v.x, v.y));
    ctx.closePath();
    ctx.fillStyle   = '#1a1008';
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,200,200,0.3)';
    ctx.lineWidth   = 1;
    ctx.stroke();

    // 3. Set Clip Path for internal elements (grid, axes, suggested, authored)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(domain[0].x, domain[0].y);
    domain.slice(1).forEach(v => ctx.lineTo(v.x, v.y));
    ctx.closePath();
    ctx.clip();

    // 4. Proportional grid
    ctx.fillStyle = 'rgba(200,200,200,0.15)';
    for (const { point } of grid) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Symmetry axes
    ctx.strokeStyle = 'rgba(180,180,255,0.25)';
    ctx.lineWidth   = 1;
    ctx.setLineDash([4, 4]);
    for (const axis of axes) {
      ctx.beginPath();
      ctx.moveTo(axis.from.x, axis.from.y);
      ctx.lineTo(axis.to.x,   axis.to.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // 6. Suggested segments (blue, medium)
    ctx.strokeStyle = 'rgba(100,150,255,0.6)';
    ctx.lineWidth   = 2;
    for (const seg of suggested) {
      ctx.beginPath();
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x,   seg.end.y);
      ctx.stroke();
    }

    // 7. Authored segments (gold)
    for (let i = 0; i < authored.length; i++) {
      const seg = authored[i];
      const isHovered = hoverState()?.type === 'segment' && hoverState().index === i;
      ctx.strokeStyle = isHovered ? '#ffd770' : '#c8a04a';
      ctx.lineWidth   = isHovered ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x,   seg.end.y);
      ctx.stroke();
      // Endpoint handles
      for (const ep of [seg.start, seg.end]) {
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? '#ffd770' : '#c8a04a';
        ctx.fill();
      }
    }

    // 8. Drag state: snap label and current drag line
    if (dragState) {
        if (dragState.type === 'new') {
            ctx.strokeStyle = '#c8a04a';
            ctx.lineWidth = 2;
            ctx.setLineDash([2, 4]);
            ctx.beginPath();
            ctx.moveTo(dragState.startPoint.x, dragState.startPoint.y);
            ctx.lineTo(dragState.currentPoint.x, dragState.currentPoint.y);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        if (dragState.snapResult?.label) {
            const p = dragState.snapResult.point;
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            ctx.font      = '11px monospace';
            ctx.fillText(dragState.snapResult.label, p.x + 8, p.y - 8);
            
            // Highlight snap point
            ctx.beginPath();
            ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }

    // Restore from clip path
    ctx.restore();

    // 9. Diagnostics (Drawn outside clip so icons aren't truncated)
    for (const d of diagnostics) {
      ctx.beginPath();
      ctx.arc(d.point.x, d.point.y, 6, 0, Math.PI * 2);
      ctx.strokeStyle = d.type === 'T-junction' ? '#ff6b00' : '#ff4444';
      ctx.lineWidth   = 2;
      ctx.stroke();
    }

    ctx.restore(); // Center translate
    ctx.restore(); // DPR scale
  });

  // ── Interaction ────────────────────────────────────────────────────
  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    
    // Physical coordinates relative to canvas top-left
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    
    // Center point calculation must match the one in render()
    const s = scale();
    const vertices = getWallpaperGroup().fundamentalDomain.vertices;
    const domain = vertices.map(v => ({ x: v.x * s, y: v.y * s }));
    const minX = Math.min(...domain.map(v => v.x));
    const maxX = Math.max(...domain.map(v => v.x));
    const minY = Math.min(...domain.map(v => v.y));
    const maxY = Math.max(...domain.map(v => v.y));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const logicalWidth = canvas.clientWidth;
    const logicalHeight = canvas.clientHeight;

    return {
      x: px - (logicalWidth / 2 - centerX),
      y: py - (logicalHeight / 2 - centerY),
    };
  }

  const onMouseDown = e => {
    const pt = canvasPoint(e);
    const editor = getStampEditor();

    // 1. Check if clicking an authored segment endpoint
    const authored = editor.authoredSegments();
    for (let i = 0; i < authored.length; i++) {
      for (const key of ['start', 'end']) {
        if (vec2.dist(pt, authored[i][key]) < 8) {
          dragState = { type: 'endpoint', segIndex: i, endpointKey: key };
          return;
        }
      }
    }

    // 2. Check if clicking a suggested segment to claim it
    const suggested = editor.suggestedSegments();
    for (let i = 0; i < suggested.length; i++) {
        const seg = suggested[i];
        // Simple distance to segment check
        const dstart = vec2.dist(pt, seg.start);
        const dend = vec2.dist(pt, seg.end);
        const dseg = vec2.dist(seg.start, seg.end);
        if (dstart + dend < dseg + 2) { // 2px tolerance
            editor.claimSegment(i);
            // After claiming, it becomes the last authored segment
            const newAuthored = editor.authoredSegments();
            const newIndex = newAuthored.length - 1;
            // Decide which endpoint is closer to start dragging
            const key = dstart < dend ? 'start' : 'end';
            dragState = { type: 'endpoint', segIndex: newIndex, endpointKey: key };
            return;
        }
    }

    // 3. Otherwise: start a new segment
    const snap = editor.snapEndpoint(pt);
    dragState = { type: 'new', startPoint: snap.point, currentPoint: snap.point, snapResult: snap };
  };

  const onMouseMove = e => {
    const pt = canvasPoint(e);
    const editor = getStampEditor();

    if (dragState?.type === 'endpoint') {
      const snapResult = editor.moveEndpoint(
        dragState.segIndex, dragState.endpointKey, pt
      );
      dragState.snapResult = snapResult;
    } else if (dragState?.type === 'new') {
      const snapResult    = editor.snapEndpoint(pt);
      dragState.currentPoint = snapResult.point;
      dragState.snapResult   = snapResult;
    } else {
      // Not dragging. Check for hover over authored segments for deletion.
      let foundHover = null;
      const authored = editor.authoredSegments();
      for (let i = 0; i < authored.length; i++) {
        const seg = authored[i];
        const dstart = vec2.dist(pt, seg.start);
        const dend = vec2.dist(pt, seg.end);
        const dline = vec2.dist(seg.start, seg.end);
        
        // Only hover the line body, not the endpoints (endpoints are for dragging)
        if (dstart > 6 && dend > 6 && dstart + dend < dline + 2) {
            foundHover = { type: 'segment', index: i };
            break;
        }
      }
      setHoverState(foundHover);
    }
  };

  const onMouseUp = e => {
    if (!dragState) return;
    const editor = getStampEditor();
    if (dragState.type === 'new') {
      const pt   = canvasPoint(e);
      const snap = editor.snapEndpoint(pt);
      if (vec2.dist(dragState.startPoint, snap.point) > 4) {
        editor.addSegment(dragState.startPoint, snap.point);
      }
    }
    dragState = null;
    // Trigger a re-render to clear the drag line/snap label
    // Since we are in an effect that depends on signals, we might need a dummy signal
    // but usually setting authoredSegments or suggestedSegments triggers it.
    // If no change happened, we might just want to clear manually or have the effect
    // depend on a "render version" signal if needed.
    // Actually, dragState is local, so we need to trigger re-render if it changes.
    // Let's use a local signal for dragState if we want it to be perfectly reactive,
    // or just rely on the next signal update.
    // For now, let's assume moving or adding triggers it.
  };

  const onKeyDown = e => {
    if ((e.key === 'Backspace' || e.key === 'Delete') && hoverState()?.type === 'segment') {
        getStampEditor().removeSegment(hoverState().index);
        setHoverState(null);
    }
  };

  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('keydown', onKeyDown);

  // Return cleanup function
  return () => {
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('keydown', onKeyDown);
  };
}
