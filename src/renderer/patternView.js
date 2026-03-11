import { createEffect, createSignal, createMemo } from 'solid-js';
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
  const [mousePos, setMousePos] = createSignal({ x: 0, y: 0 });

  // ── View pan/zoom ─────────────────────────────────────────────────
  const [viewZoom, setViewZoom] = createSignal(1);
  const [viewPan,  setViewPan]  = createSignal({ x: 0, y: 0 });
  const [resizeKey, setResizeKey] = createSignal(0);
  const memoCenter = createMemo(() => {
    const s = signals.scale();
    const group = signals.group();
    const domain = group ? group.fundamentalDomain.vertices.map(v =>
      ({ x: v.x * s, y: v.y * s })
    ) : [];
    
    let centerX = 0, centerY = 0;
    if (domain.length > 0) {
      const minX = Math.min(...domain.map(v => v.x));
      const maxX = Math.max(...domain.map(v => v.x));
      const minY = Math.min(...domain.map(v => v.y));
      const maxY = Math.max(...domain.map(v => v.y));
      centerX = (minX + maxX) / 2;
      centerY = (minY + maxY) / 2;
    }
    return { centerX, centerY, domain };
  });

  createEffect(() => {
    resizeKey(); // Re-trigger HDPI check on window resize
    const dpr = window.devicePixelRatio || 1;
    const logicalWidth = canvas.clientWidth || 800;
    const logicalHeight = canvas.clientHeight || 600;

    if (canvas.width !== logicalWidth * dpr || canvas.height !== logicalHeight * dpr) {
      canvas.width = logicalWidth * dpr;
      canvas.height = logicalHeight * dpr;
      // When size changes, we might need a re-render
    }

    const refImageObj = signals.refImageObj;
    const refImage = refImageObj.image();
    const refOpacity = refImageObj.opacity();
    const refOffset = refImageObj.manualOffset();
    const refScale = refImageObj.manualScale();
    const refRotation = refImageObj.manualRotation();
    const isAnchoring = refImageObj.isAnchoring();
    const transform = refImageObj.anchorTransform();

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

    // 1. Get fundamental domain and bounding box for centering
    // This MUST match Stamp View's centering logic to keep coordinates consistent.
    const { centerX, centerY, domain } = memoCenter();

    const vz = viewZoom();
    const vp = viewPan();

    ctx.save();
    ctx.scale(dpr, dpr);
    // Outer: view pan/zoom (centered on canvas)
    ctx.translate(logicalWidth / 2 + vp.x, logicalHeight / 2 + vp.y);
    ctx.scale(vz, vz);
    // Outer context is now at the view center (which matches domain center by default)
    // We will apply domain centering (-centerX) ONLY for pattern layers.

    // 2. Reference Image Layer
    if (refImage) {
      ctx.save();
      ctx.globalAlpha = refOpacity;

      if (transform && !isAnchoring) {
        // Move from view-center space to domain-origin space
        ctx.translate(-centerX, -centerY);

        // Apply manual adjustments in domain space
        ctx.translate(refOffset.x, refOffset.y);
        ctx.scale(refScale, refScale);
        ctx.rotate(refRotation);

        // Apply calculated 2-point mapping
        ctx.rotate(transform.rotation);
        ctx.scale(transform.scale, transform.scale);
        // Translate so Point 1 is at the context origin (which is Pattern Origin)
        ctx.translate(-transform.originX, -transform.originY);
      } else {
        // Fallback: Stay centered on the view center (domain center)
        ctx.translate(refOffset.x, refOffset.y);
        ctx.rotate(refRotation);
        ctx.scale(refScale, refScale);
        ctx.translate(-refImage.width / 2, -refImage.height / 2);
      }

      ctx.drawImage(refImage, 0, 0);
      
      // Draw anchor UI markers on top of the image
      if (isAnchoring) {
        ctx.fillStyle = '#00ffcc';
        refImageObj.anchors().forEach((pt, i) => {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = '12px sans-serif';
          ctx.fillText(`P${i+1}`, pt.x + 8, pt.y - 8);
        });
      }
      ctx.restore();
    }

    // 2. Fundamental Domain Overlay (Projected)
    ctx.save();
    ctx.translate(-centerX, -centerY);

    const showDomain = signals.showDomain();
    if (group && showDomain) {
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
      for (const { point, labels, edgeNormal } of signals_grid) {
        const labelsToShow = labels.filter(l => visibleRatios.has(l));

        // Notch
        if (edgeNormal && labelsToShow.length > 0) {
          ctx.strokeStyle = 'rgba(200,200,200,0.4)';
          ctx.lineWidth   = 1;
          ctx.beginPath();
          const n = vec2.scale(edgeNormal, 4);
          ctx.moveTo(point.x - n.x, point.y - n.y);
          ctx.lineTo(point.x + n.x, point.y + n.y);
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(200,200,200,0.2)';
        ctx.beginPath();
        ctx.arc(point.x, point.y, 2, 0, Math.PI * 2);
        ctx.fill();

        if (labelsToShow.length > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.font = '9px sans-serif';
          ctx.fillText(labelsToShow.join(', '), point.x + 6, point.y - 4);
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

    // 4b. Render contradictions (Always show if present)
    const contradictions = signals.contradictions() || [];
    if (contradictions.length > 0) {
      const { crossings = [] } = signals.interlace() || {};
      ctx.fillStyle = '#ff4444';
      for (const contra of contradictions) {
        const crossing = crossings[contra.crossingId];
        if (crossing && crossing.point) {
          ctx.beginPath();
          ctx.arc(crossing.point.x, crossing.point.y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 5. Drag/Hover highlights on pattern canvas
    if (drag && !refImageObj.isMovingImage()) {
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

    ctx.restore(); // domain transform
    ctx.restore(); // view transform (vz, vp)

    // Anchoring overlay — drawn in screen space (dpr-scaled only)
    if (isAnchoring) {
      const anchors = refImageObj.anchors();
      const prompt = anchors.length === 0
        ? 'STEP 1: Click the center of a main star (Origin)'
        : 'STEP 2: Click an adjacent star in the lattice direction (Scale/Rotate)';

      ctx.save();
      ctx.scale(dpr, dpr);
      // Banner
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(0, 0, logicalWidth, 40);
      ctx.fillStyle = '#00ffcc';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(prompt, logicalWidth / 2, 26);

      // Crosshair — convert domain mousePos → screen
      const m = mousePos(); // domain-space
      const screenMx = (m.x - centerX) * vz + logicalWidth  / 2 + vp.x;
      const screenMy = (m.y - centerY) * vz + logicalHeight / 2 + vp.y;
      ctx.strokeStyle = 'rgba(0, 255, 204, 0.4)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(screenMx, 0);            ctx.lineTo(screenMx, logicalHeight); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, screenMy);            ctx.lineTo(logicalWidth, screenMy);  ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  });


  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    const { centerX, centerY } = memoCenter();
    const vz = viewZoom();
    const vp = viewPan();

    // Invert: domain = (screen - canvasCenter - pan) / zoom + domainCenter
    return {
      x: (px - canvas.clientWidth  / 2 - vp.x) / vz + centerX,
      y: (py - canvas.clientHeight / 2 - vp.y) / vz + centerY,
    };
  }

  const onMouseDown = e => {
    const pt = canvasPoint(e);
    const refImageObj = signals.refImageObj;

    if (refImageObj.isAnchoring()) {
      const img = refImageObj.image();
      if (!img) return;

      if (refImageObj.anchors().length >= 2) {
        refImageObj.setAnchors([]);
      }

      const manualOffset = refImageObj.manualOffset();
      const manualScale = refImageObj.manualScale();
      const manualRotation = refImageObj.manualRotation();
      const { centerX, centerY } = memoCenter();
      const vz = viewZoom();
      const vp = viewPan();

      // 1. Convert back to "un-zoomed, un-panned" space relative to geometry origin (0,0)
      let tx = pt.x - manualOffset.x;
      let ty = pt.y - manualOffset.y;

      // 2. Subtract domain center (where the image is pinned during fallback)
      tx -= centerX;
      ty -= centerY;

      const cos = Math.cos(-manualRotation);
      const sin = Math.sin(-manualRotation);
      const rx = tx * cos - ty * sin;
      const ry = tx * sin + ty * cos;

      const sx = rx / manualScale;
      const sy = ry / manualScale;

      const imgX = sx + (img.width / 2);
      const imgY = sy + (img.height / 2);

      refImageObj.setAnchors(prev => [...prev, { x: imgX, y: imgY }]);

      if (refImageObj.anchors().length === 2) {
        refImageObj.setIsAnchoring(false);
        // Reset manual adjustments after anchoring to prevent jumps/double-scaling
        refImageObj.setManualOffset({ x: 0, y: 0 });
        refImageObj.setManualScale(1.0);
        refImageObj.setManualRotation(0);
      }
      return;
    }

    if (refImageObj.isMovingImage()) {
      setDragState({ type: 'move-image', startMouse: pt, startOffset: { ...refImageObj.manualOffset() } });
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
    setMousePos(pt);
    const drag = dragState();
    const refImageObj = signals.refImageObj;
    
    if (!drag) {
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
      return;
    }

    if (drag.type === 'move-image') {
      refImageObj.setManualOffset({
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
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    if (e.ctrlKey || e.metaKey) {
      // Ctrl+scroll → zoom the view, centered on the mouse cursor
      const zoomFactor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      const oldZoom = viewZoom();
      const newZoom = Math.max(0.25, Math.min(8, oldZoom * zoomFactor));
      // Adjust pan so the point under the cursor stays fixed
      const vp = viewPan();
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dx = mx - w / 2;
      const dy = my - h / 2;
      setViewPan({
        x: dx - (dx - vp.x) * (newZoom / oldZoom),
        y: dy - (dy - vp.y) * (newZoom / oldZoom),
      });
      setViewZoom(newZoom);
    } else {
      // Plain scroll → zoom the reference image (existing behaviour)
      const refImageObj = signals.refImageObj;
      if (!refImageObj.image()) return;
      const zoomSpeed = 0.001;
      const delta = -e.deltaY * zoomSpeed;
      const newScale = Math.max(0.1, Math.min(10, refImageObj.manualScale() * (1 + delta)));
      refImageObj.setManualScale(newScale);
      signals.stampEditor().setPreviewSegment(null);
    }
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

  // Middle-mouse pan
  let midDragStart = null;
  const onMouseDownPan = e => {
    if (e.button === 1) { // middle button
      e.preventDefault();
      midDragStart = { mx: e.clientX, my: e.clientY, pan: { ...viewPan() } };
    }
  };
  const onMouseMovePan = e => {
    if (!midDragStart) return;
    setViewPan({
      x: midDragStart.pan.x + (e.clientX - midDragStart.mx),
      y: midDragStart.pan.y + (e.clientY - midDragStart.my),
    });
  };
  const onMouseUpPan = e => {
    if (e.button === 1) midDragStart = null;
  };

  // Double-click to reset view
  const onDblClick = e => {
    setViewZoom(1);
    setViewPan({ x: 0, y: 0 });
  };

  function resetView() {
    setViewZoom(1);
    setViewPan({ x: 0, y: 0 });
  }

  const onResize = () => {
    setResizeKey(k => k + 1);
  };

  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousedown', onMouseDownPan);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousemove', onMouseMovePan);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mouseup', onMouseUpPan);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('dblclick', onDblClick);

  return {
    cleanup: () => {
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('mousedown', onMouseDownPan);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousemove', onMouseMovePan);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mouseup', onMouseUpPan);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dblclick', onDblClick);
    },
    resetView,
    viewZoom,
  };
}
