import { createSignal, createMemo }  from 'solid-js';
import { snapToAxis }                from './symmetryAxes.js';
import { snapToRatio, buildProportionalGrid } from './proportions.js';
import { validateStamp }             from './validator.js';
import { clipToFundamentalDomain }   from '../geometry/clip.js';
import { vec2 }                      from '../geometry/vec2.js';

/**
 * The stamp editor manages the artist's segment authoring within the
 * fundamental domain.
 *
 * @param {object} wallpaperGroup  from WALLPAPER_GROUPS
 * @param {function} scale         signal: framework circumradius
 */
export function createStampEditor(wallpaperGroup, scale, initialAuthoredSegments = []) {
  const [suggestedSegments, setSuggestedSegments] = createSignal([]);
  const [authoredSegments,  setAuthoredSegments]  = createSignal(initialAuthoredSegments);
  const [claimed,           setClaimed]           = createSignal(new Set());
  const [previewSegment,    setPreviewSegment]    = createSignal(null);
  const [hiddenSuggestions, setHiddenSuggestions] = createSignal(new Set());

  const proportionalGrid = createMemo(() =>
    buildProportionalGrid({
      ...wallpaperGroup.fundamentalDomain,
      vertices: wallpaperGroup.fundamentalDomain.vertices.map(v => ({
        x: v.x * scale(),
        y: v.y * scale()
      }))
    }, scale())
  );

  const scaledAxes = createMemo(() =>
    wallpaperGroup.axes.map(axis => ({
      from: { x: axis.from.x * scale(), y: axis.from.y * scale() },
      to:   { x: axis.to.x   * scale(), y: axis.to.y   * scale() },
    }))
  );

  const activeSegments = createMemo(() => {
    const s = suggestedSegments();
    const c = claimed();
    const h = hiddenSuggestions();
    const previews = previewSegment() ? [previewSegment()] : [];
    return [
      ...authoredSegments(),
      ...s.filter((_, i) => !c.has(i) && !h.has(i)),
      ...previews,
    ];
  });

  function diagnostics() {
    return validateStamp(activeSegments(), scaledAxes(), scale());
  }

  function setSuggestion(segments) {
    const clipped = clipToFundamentalDomain(
      segments, wallpaperGroup.fundamentalDomain, scale()
    );
    // console.log("CLIPPED in editor.js:", clipped);
    setSuggestedSegments(clipped);
    setClaimed(new Set()); 
  }

  function snapEndpoint(rawPoint) {
    const r     = scale();
    const axes  = scaledAxes();
    const grid  = proportionalGrid();
    const segs  = activeSegments();

    // 1. Proportional grid
    let bestRatio = null, bestRatioDist = Infinity;
    for (const { point, labels } of grid) {
      const d = vec2.dist(rawPoint, point);
      if (d < 8 && d < bestRatioDist) {
        bestRatioDist = d;
        bestRatio = { point, label: labels[0] };
      }
    }
    if (bestRatio) return { point: bestRatio.point, label: bestRatio.label, snapped: 'ratio' };

    // 2. Symmetry axis
    const axisSnap = snapToAxis(rawPoint, axes, 12);
    if (axisSnap) return { point: axisSnap.point, label: 'symmetry axis', snapped: 'axis' };

    // 3. Other endpoints
    for (const seg of segs) {
      for (const ep of [seg.start, seg.end]) {
        if (vec2.dist(rawPoint, ep) < 8)
          return { point: ep, label: 'endpoint', snapped: 'endpoint' };
      }
    }

    // 4. Free
    return { point: rawPoint, label: null, snapped: false };
  }

  function claimSegment(index) {
    if (claimed().has(index)) return;
    const seg = suggestedSegments()[index];
    if (!seg) return;
    
    setClaimed(new Set([...claimed(), index]));
    setAuthoredSegments([...authoredSegments(), { ...seg, authored: true }]);
  }

  function addSegment(start, end) {
    // Prevent adding if the raw user stroke is too small
    if (vec2.dist(start, end) < 8) {
      return;
    }

    const snappedStart = snapEndpoint(start).point;
    const snappedEnd   = snapEndpoint(end).point;

    // Policy: reject degenerate segments (< 8px length) after snapping
    if (vec2.dist(snappedStart, snappedEnd) < 8) {
      return;
    }

    setAuthoredSegments([...authoredSegments(), { start: snappedStart, end: snappedEnd, authored: true, role: 'motif' }]);
  }

  function moveEndpoint(segIndex, endpointKey, rawPoint) {
    const snap = snapEndpoint(rawPoint);
    setAuthoredSegments(authoredSegments().map((seg, i) =>
      i === segIndex ? { ...seg, [endpointKey]: snap.point } : seg
    ));
    return snap; 
  }

  function removeSegment(index) {
    const current = authoredSegments();
    if (index >= 0 && index < current.length) {
      setAuthoredSegments([...current.slice(0, index), ...current.slice(index + 1)]);
    }
  }

  function hideSuggested(index) {
    setHiddenSuggestions(new Set([...hiddenSuggestions(), index]));
  }

  function clearClaimed() {
    setClaimed(new Set());
    setHiddenSuggestions(new Set());
  }

  function loadMicroEdits(microEdits) {
    if (!microEdits) {
      setAuthoredSegments([]);
      setHiddenSuggestions(new Set());
      return;
    }

    const currentScale = scale();

    // Scale the normalized preset coordinates up to the canvas size
    const scaledAuthored = microEdits.authoredSegments.map(seg => ({
      start: { x: seg.start.x * currentScale, y: seg.start.y * currentScale },
      end:   { x: seg.end.x * currentScale,   y: seg.end.y * currentScale },
      authored: true,
      role: 'motif'
    }));

    setAuthoredSegments(scaledAuthored);
    setHiddenSuggestions(new Set(microEdits.hiddenSuggestedIndices));
  }

  return {
    suggestedSegments, authoredSegments, activeSegments, claimed, previewSegment,
    hiddenSuggestions,
    proportionalGrid, scaledAxes, diagnostics,
    setSuggestion, snapEndpoint, claimSegment, addSegment, moveEndpoint, removeSegment, setPreviewSegment,
    hideSuggested, clearClaimed, loadMicroEdits
  };
}
