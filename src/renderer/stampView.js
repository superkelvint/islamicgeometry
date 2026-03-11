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
export function attachStampView(canvas, getStampEditor, getWallpaperGroup, scale, getVisibleRatios, getZoom) {
  const ctx = canvas.getContext('2d');
  const [dragState, setDragState] = createSignal(null); // { type: 'endpoint'|'new', segIndex, endpointKey, currentPoint, snapResult }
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
    const zoom         = getZoom ? getZoom() : 1;
    const drag         = dragState();
    const visibleRatios = getVisibleRatios ? getVisibleRatios() : new Set();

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

    // Center the stamp in the canvas based on its actual geometry, then apply zoom
    ctx.save();
    ctx.translate(logicalWidth / 2, logicalHeight / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-centerX, -centerY);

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

    // 4. Proportional grid
    for (const { point, labels, edgeNormal } of grid) {
      const labelsToShow = labels.filter(l => visibleRatios.has(l));

      // Notch
      if (edgeNormal && labelsToShow.length > 0) {
        ctx.strokeStyle = 'rgba(200,200,200,0.5)';
        ctx.lineWidth   = 1;
        ctx.beginPath();
        const n = vec2.scale(edgeNormal, 4);
        ctx.moveTo(point.x - n.x, point.y - n.y);
        ctx.lineTo(point.x + n.x, point.y + n.y);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(200,200,200,0.15)';
      ctx.beginPath();
      ctx.arc(point.x, point.y, 2, 0, Math.PI * 2);
      ctx.fill();

      // Labels
      if (labelsToShow.length > 0) {
        ctx.fillStyle = '#fff';
        ctx.font = '10px sans-serif';
        ctx.fillText(labelsToShow.join(', '), point.x + 6, point.y - 4);
      }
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
    const hidden = editor.hiddenSuggestions();
    for (let i = 0; i < suggested.length; i++) {
      if (hidden.has(i)) continue;

      const seg = suggested[i];
      const isHovered = hoverState()?.type === 'suggested' && hoverState().index === i;
      
      ctx.strokeStyle = isHovered ? 'rgba(255,100,100,0.8)' : 'rgba(100,150,255,0.6)';
      ctx.lineWidth   = isHovered ? 3 : 2;
      if (isHovered) ctx.setLineDash([4, 2]);

      ctx.beginPath();
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x,   seg.end.y);
      ctx.stroke();
      ctx.setLineDash([]);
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
    if (drag) {
        if (drag.type === 'new') {
            ctx.strokeStyle = '#c8a04a';
            ctx.lineWidth = 2;
            ctx.setLineDash([2, 4]);
            ctx.beginPath();
            ctx.moveTo(drag.startPoint.x, drag.startPoint.y);
            ctx.lineTo(drag.currentPoint.x, drag.currentPoint.y);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        if (drag.snapResult?.label) {
            const p = drag.snapResult.point;
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            ctx.font      = '11px monospace';
            ctx.fillText(drag.snapResult.label, p.x + 8, p.y - 8);
            
            // Highlight snap point
            ctx.beginPath();
            ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }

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
    const zoom = getZoom ? getZoom() : 1;

    return {
      x: (px - logicalWidth / 2) / zoom + centerX,
      y: (py - logicalHeight / 2) / zoom + centerY,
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
          setDragState({ type: 'endpoint', segIndex: i, endpointKey: key });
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
            setDragState({ type: 'endpoint', segIndex: newIndex, endpointKey: key });
            return;
        }
    }

    // 3. Otherwise: start a new segment
    const snap = editor.snapEndpoint(pt);
    setDragState({ type: 'new', startPoint: snap.point, currentPoint: snap.point, snapResult: snap });
    editor.setPreviewSegment({ start: snap.point, end: snap.point, authored: true, role: 'motif' });
  };

  const onMouseMove = e => {
    const pt = canvasPoint(e);
    const editor = getStampEditor();
    const drag = dragState();

    if (drag?.type === 'endpoint') {
      const snapResult = editor.moveEndpoint(
        drag.segIndex, drag.endpointKey, pt
      );
      setDragState({ ...drag, snapResult });
    } else if (drag?.type === 'new') {
      const snapResult    = editor.snapEndpoint(pt);
      setDragState({ ...drag, currentPoint: snapResult.point, snapResult });
      editor.setPreviewSegment({ start: drag.startPoint, end: snapResult.point, authored: true, role: 'motif' });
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

      if (!foundHover) {
        // Check for hover over suggested segments for hiding
        const suggested = editor.suggestedSegments();
        const hidden = editor.hiddenSuggestions();
        for (let i = 0; i < suggested.length; i++) {
          if (hidden.has(i)) continue;
          const seg = suggested[i];
          const dstart = vec2.dist(pt, seg.start);
          const dend = vec2.dist(pt, seg.end);
          const dline = vec2.dist(seg.start, seg.end);
          if (dstart + dend < dline + 2) {
            foundHover = { type: 'suggested', index: i };
            break;
          }
        }
      }

      setHoverState(foundHover);
    }
  };

  const onMouseUp = e => {
    const drag = dragState();
    if (!drag) return;
    const editor = getStampEditor();
    if (drag.type === 'new') {
      const pt   = canvasPoint(e);
      const snap = editor.snapEndpoint(pt);
      if (vec2.dist(drag.startPoint, snap.point) > 4) {
        editor.addSegment(drag.startPoint, snap.point);
      }
    } else if (drag.type === 'endpoint') {
      editor.pushHistory();
    }
    setDragState(null);
    editor.setPreviewSegment(null);
  };

  const onKeyDown = e => {
    if (e.key === 'Backspace' || e.key === 'Delete') {
      const hover = hoverState();
      if (hover?.type === 'segment') {
        getStampEditor().removeSegment(hover.index);
        setHoverState(null);
      } else if (hover?.type === 'suggested') {
        getStampEditor().hideSuggested(hover.index);
        setHoverState(null);
      }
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
