import { createEffect, createSignal } from 'solid-js';
import { vec2 } from '../geometry/vec2.js';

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
  const [dragState, setDragState] = createSignal(null);
  const [hoverState, setHoverState] = createSignal(null);

  createEffect(() => {
    const dpr = window.devicePixelRatio || 1;
    const logicalWidth = canvas.clientWidth || 800;
    const logicalHeight = canvas.clientHeight || 600;

    if (canvas.width !== logicalWidth * dpr || canvas.height !== logicalHeight * dpr) {
      canvas.width = logicalWidth * dpr;
      canvas.height = logicalHeight * dpr;
    }

    const refImage = signals.refImage();
    const refOpacity = signals.refOpacity();
    const refOffset = signals.refOffset();
    const refScale = signals.refScale();
    const isMovingImage = signals.isMovingImage();
    const s = signals.scale();
    const group = signals.group();
    const drag = dragState();
    const signals_scaledAxes = signals.stampEditor().scaledAxes();
    const signals_grid = signals.stampEditor().proportionalGrid();
    const visibleRatios = signals.visibleRatios ? signals.visibleRatios() : new Set();

    const segments = signals.symmetryField() || [];

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Reference Image Layer (before center translate, or centered)
    if (refImage) {
      ctx.save();
      ctx.translate(logicalWidth / 2 + refOffset.x, logicalHeight / 2 + refOffset.y);
      ctx.scale(refScale, refScale);
      ctx.globalAlpha = refOpacity;
      // Center the image itself
      ctx.drawImage(refImage, -refImage.width / 2, -refImage.height / 2);
      ctx.restore();
    }
    
    // Center the rendering origin for everything else
    ctx.translate(logicalWidth / 2, logicalHeight / 2);

    // 2. Fundamental Domain Overlay (Projected)
    const showDomain = signals.showDomain();
    if (group && showDomain) {
      const domain = group.fundamentalDomain.vertices.map(v =>
        ({ x: v.x * s, y: v.y * s })
      );
      ctx.beginPath();
      ctx.moveTo(domain[0].x, domain[0].y);
      domain.slice(1).forEach(v => ctx.lineTo(v.x, v.y));
      ctx.closePath();
      ctx.strokeStyle = 'rgba(200, 160, 74, 0.4)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(200, 160, 74, 0.05)';
      ctx.fill();

      // 2a. Symmetry Axes inside domain
      ctx.strokeStyle = 'rgba(180,180,255,0.15)';
      ctx.lineWidth   = 1;
      ctx.setLineDash([4, 4]);
      for (const axis of signals_scaledAxes) {
        ctx.beginPath();
        ctx.moveTo(axis.from.x, axis.from.y);
        ctx.lineTo(axis.to.x,   axis.to.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 2b. Proportional Grid points
      for (const { point, labels } of signals_grid) {
        ctx.fillStyle = 'rgba(200,200,200,0.2)';
        ctx.beginPath();
        ctx.arc(point.x, point.y, 2, 0, Math.PI * 2);
        ctx.fill();

        const labelsToShow = labels.filter(l => visibleRatios.has(l));
        if (labelsToShow.length > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.4)';
          ctx.font = '9px sans-serif';
          ctx.fillText(labelsToShow.join(', '), point.x + 4, point.y - 4);
        }
      }
    }

    // 3. Render all segments (Gold)
    ctx.strokeStyle = '#c8a04a';
    ctx.lineWidth   = 1.5;
    ctx.lineCap     = 'round';
    
    // Authored segments in the fundamental domain (with hover highlight)
    const editor = signals.stampEditor();
    const authored = editor ? editor.authoredSegments() : [];
    for (let i = 0; i < authored.length; i++) {
        const seg = authored[i];
        const isHovered = hoverState()?.type === 'segment' && hoverState().index === i;
        ctx.strokeStyle = isHovered ? '#ffd770' : '#c8a04a';
        ctx.lineWidth   = isHovered ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(seg.start.x, seg.start.y);
        ctx.lineTo(seg.end.x,   seg.end.y);
        ctx.stroke();
    }

    // All tiled segments (Read-only)
    ctx.strokeStyle = '#c8a04a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const seg of segments) {
      if (!seg.start || !seg.end) continue;
      ctx.moveTo(seg.start.x, seg.start.y);
      ctx.lineTo(seg.end.x,   seg.end.y);
    }
    ctx.stroke();

    // 4. Render interlacing (under crossings)
    if (signals.showInterlace?.()) {
      const { crossings = [] } = signals.interlace() || {};
      ctx.strokeStyle = '#0a0a0a'; 
      ctx.lineWidth   = 5;         
      
      for (const crossing of crossings) {
        if (!crossing.point || !crossing.elevation) continue;
        const under = Object.entries(crossing.elevation).find(([, v]) => v === 'under');
        if (!under) continue;
        ctx.beginPath();
        ctx.arc(crossing.point.x, crossing.point.y, 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 5. Drag/Hover highlights on pattern canvas
    if (drag && !isMovingImage) {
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
        ctx.font = '11px monospace';
        ctx.fillText(drag.snapResult.label, p.x + 8, p.y - 8);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    ctx.restore();
  });

  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    return {
      x: px - canvas.clientWidth / 2,
      y: py - canvas.clientHeight / 2,
    };
  }

  const onMouseDown = e => {
    const pt = canvasPoint(e);
    if (signals.isMovingImage()) {
      setDragState({ type: 'move-image', startMouse: pt, startOffset: { ...signals.refOffset() } });
      return;
    }

    const editor = signals.stampEditor();
    const authored = editor.authoredSegments();
    for (let i = 0; i < authored.length; i++) {
      for (const key of ['start', 'end']) {
        if (vec2.dist(pt, authored[i][key]) < 8) {
          setDragState({ type: 'endpoint', segIndex: i, endpointKey: key });
          return;
        }
      }
    }

    const snap = editor.snapEndpoint(pt);
    setDragState({ type: 'new', startPoint: snap.point, currentPoint: snap.point, snapResult: snap });
    editor.setPreviewSegment({ start: snap.point, end: snap.point, authored: true, role: 'motif' });
  };

  const onMouseMove = e => {
    const pt = canvasPoint(e);
    const drag = dragState();
    if (!drag) return;

    if (drag.type === 'move-image') {
      signals.setRefOffset({
        x: drag.startOffset.x + (pt.x - drag.startMouse.x),
        y: drag.startOffset.y + (pt.y - drag.startMouse.y),
      });
    } else if (drag.type === 'endpoint') {
      const snapResult = signals.stampEditor().moveEndpoint(drag.segIndex, drag.endpointKey, pt);
      setDragState({ ...drag, snapResult });
    } else if (drag.type === 'new') {
      const snapResult = signals.stampEditor().snapEndpoint(pt);
      setDragState({ ...drag, currentPoint: snapResult.point, snapResult });
      signals.stampEditor().setPreviewSegment({ start: drag.startPoint, end: snapResult.point, authored: true, role: 'motif' });
    } else {
      // Hover detection
      let foundHover = null;
      const editor = signals.stampEditor();
      const authored = editor.authoredSegments();
      for (let i = 0; i < authored.length; i++) {
        const seg = authored[i];
        const dstart = vec2.dist(pt, seg.start);
        const dend = vec2.dist(pt, seg.end);
        const dline = vec2.dist(seg.start, seg.end);
        if (dstart > 6 && dend > 6 && dstart + dend < dline + 2) {
          foundHover = { type: 'segment', index: i };
          break;
        }
      }
      setHoverState(foundHover);
    }
  };

  const onMouseUp = e => {
    const drag = dragState();
    if (!drag) return;
    const editor = signals.stampEditor();
    if (drag.type === 'new') {
      const pt = canvasPoint(e);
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

  const onWheel = e => {
    if (!signals.refImage()) return;
    e.preventDefault();
    const zoomSpeed = 0.001;
    const delta = -e.deltaY * zoomSpeed;
    const newScale = Math.max(0.1, Math.min(10, signals.refScale() * (1 + delta)));
    signals.setRefScale(newScale);
    signals.stampEditor().setPreviewSegment(null);
  };

  const onKeyDown = e => {
    if (e.key === 'Backspace' || e.key === 'Delete') {
      const hover = hoverState();
      if (hover?.type === 'segment') {
        signals.stampEditor().removeSegment(hover.index);
        setHoverState(null);
      }
    }
  };

  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  return () => {
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('wheel', onWheel);
  };
}
