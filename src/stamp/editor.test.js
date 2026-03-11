import { describe, it, test, expect, vi, beforeEach } from 'vitest';
import { createRoot, createSignal } from 'solid-js';
import { createStampEditor } from './editor.js';
import { WALLPAPER_GROUPS } from '../wallpaperGroups/index.js';

function setupEditor() {
  const [n] = createSignal(8);
  const [scale] = createSignal(100);
  return createStampEditor({ wallpaperGroup: WALLPAPER_GROUPS.p4m, n, scale });
}

describe('Stamp Editor', () => {

  describe('Claim flow', () => {
    test('claiming a segment adds it to authored, suggested keeps it, active contains both. duplicate claims are ignored.', () => createRoot(dispose => {
      const editor = setupEditor();
      const segA = { start: { x: 10, y: 10 }, end: { x: 20, y: 10 } };
      const segB = { start: { x: 30, y: 10 }, end: { x: 40, y: 10 } };
      
      editor.setSuggestion([segA, segB]);
      expect(editor.suggestedSegments().length).toBe(2);
      
      editor.claimSegment(0);
      
      expect(editor.authoredSegments().length).toBe(1);
      expect(editor.authoredSegments()[0].start).toEqual(segA.start);
      expect(editor.suggestedSegments().length).toBe(2);
      
      const active = editor.activeSegments();
      expect(active.length).toBe(2);
      expect(active).toContainEqual(expect.objectContaining({ start: segA.start }));
      expect(active).toContainEqual(expect.objectContaining({ start: segB.start }));
      
      editor.claimSegment(0);
      expect(editor.authoredSegments().length).toBe(1);
      dispose();
    }));

    test('setSuggestion resets claimed but does NOT wipe authoredSegments', () => createRoot(dispose => {
      const editor = setupEditor();
      const segA = { start: { x: 10, y: 10 }, end: { x: 20, y: 10 } };
      editor.setSuggestion([segA]);
      editor.claimSegment(0);
      
      expect(editor.authoredSegments().length).toBe(1);
      
      const newSegs = [{ start: { x: 50, y: 10 }, end: { x: 60, y: 10 } }];
      editor.setSuggestion(newSegs);
      
      expect(editor.claimed().size).toBe(0);
      expect(editor.authoredSegments().length).toBe(1); // survived
      expect(editor.authoredSegments()[0].start).toEqual(segA.start);
      dispose();
    }));
  });

  describe('Add flow', () => {
    test('addSegment with far points adds to authored, active increases', () => createRoot(dispose => {
      const editor = setupEditor();
      const start = { x: 25, y: 10 };
      const end = { x: 45, y: 20 };
      
      editor.addSegment(start, end);
      
      expect(editor.authoredSegments().length).toBe(1);
      expect(editor.authoredSegments()[0].authored).toBe(true);
      expect(editor.activeSegments().length).toBe(1);
      dispose();
    }));

    test('addSegment with degenerate segment (< 8px) is silently rejected', () => createRoot(dispose => {
      const editor = setupEditor();
      const start = { x: 20, y: 20 };
      const end = { x: 20, y: 25 };
      
      editor.addSegment(start, end);
      expect(editor.authoredSegments().length).toBe(0);
      dispose();
    }));

    test('addSegment near proportional grid point snaps to it', () => createRoot(dispose => {
      const editor = setupEditor();
      const gridPoints = editor.proportionalGrid();
      const target = gridPoints.find(p => p.labels.includes('center')).point;
      
      const start = { x: target.x + 3, y: target.y + 4 };
      const end = { x: 80, y: 20 };
      
      editor.addSegment(start, end);
      
      const authored = editor.authoredSegments();
      expect(authored.length).toBe(1);
      expect(authored[0].start).toEqual(target);
      dispose();
    }));
  });

  describe('Move flow', () => {
    test('moveEndpoint snaps the specified point and leaves the other alone', () => createRoot(dispose => {
      const editor = setupEditor();
      editor.addSegment({ x: 10, y: 50 }, { x: 30, y: 50 });

      // Use y: 60 to stay further than 12px away from the x+y=100 axis
      const newPoint = { x: 20, y: 60 };

      editor.moveEndpoint(0, 'start', newPoint);

      expect(editor.authoredSegments()[0].start).toEqual(newPoint);
      expect(editor.authoredSegments()[0].end).toEqual({ x: 30, y: 50 });
      dispose();
    }));

    test('moveEndpoint near symmetry axis snaps to it', () => createRoot(dispose => {
      const editor = setupEditor();
      editor.addSegment({ x: 10, y: 50 }, { x: 30, y: 50 });
      const nearAxis = { x: 20, y: 8 }; // near y=0 axis. Dist = 8 (<12)
      
      const snapResult = editor.moveEndpoint(0, 'start', nearAxis);
      // console.log("nearAxis snap Result:", snapResult);
      expect(snapResult.snapped).toBe('axis');
      expect(editor.authoredSegments()[0].start.y).toBeCloseTo(0);
      expect(editor.authoredSegments()[0].start.x).toBeCloseTo(20);
      dispose();
    }));

    test('moveEndpoint near proportional grid AND near axis picks ratio (priority 1 > 2)', () => createRoot(dispose => {
      const editor = setupEditor();
      editor.addSegment({ x: 10, y: 50 }, { x: 30, y: 50 });
      
      const grid = editor.proportionalGrid();
      const target = grid.find(p => Math.abs(p.point.x - 50) < 1 && Math.abs(p.point.y - 0) < 1);
      // console.log("Found grid point 50,0?", !!target);
      
      const rawNear = { x: 50 + 4, y: 5 }; // within 8px
      
      const snapResult = editor.moveEndpoint(0, 'start', rawNear);
      // console.log("Ratio vs Axis snapResult:", snapResult);
      expect(snapResult.snapped).toBe('ratio');
      expect(editor.authoredSegments()[0].start).toEqual({ x: 50, y: 0 }); 
      dispose();
    }));
  });

  describe('Suggestion -> authored visual distinction', () => {
    test('suggested segments do not have authored: true, claimed ones do', () => createRoot(dispose => {
      const editor = setupEditor();
      editor.setSuggestion([{ start: { x: 10, y: 10 }, end: { x: 20, y: 10 } }]);
      
      expect(editor.suggestedSegments()[0].authored).toBeUndefined();
      
      editor.claimSegment(0);
      
      expect(editor.authoredSegments()[0].authored).toBe(true);
      dispose();
    }));
  });

  describe('Diagnostics reactivity', () => {
    test('diagnostics appear on T-junction edit and vanish on fix', () => createRoot(dispose => {
      const editor = setupEditor();

      // 1. Draw a diagonal segment across the axis-free safe zone
      // (50,25) and (25,0) snap perfectly to their respective axes (dist 0)
      editor.addSegment({ x: 50, y: 25 }, { x: 25, y: 0 });

      // 2. Drop a segment ending precisely on the interior at (37.5, 12.5)
      // This intersection is >12px away from all symmetry axes, so it won't
      // snap to an axis and won't mirror into an X-junction.
      const endOnInterior = { x: 37.5, y: 12.5 };
      editor.addSegment({ x: 37.5, y: 50 }, endOnInterior);

      let diags = editor.diagnostics();
      let tJunctions = diags.filter(d => d.type === 'T-junction');

      expect(tJunctions.length).toBeGreaterThanOrEqual(1);

      // 3. Move the endpoint away to fix the T-junction
      editor.moveEndpoint(1, 'end', { x: 37.5, y: 35 });

      diags = editor.diagnostics();
      tJunctions = diags.filter(d => d.type === 'T-junction');
      expect(tJunctions.length).toBe(0);
      dispose();
    }));
  });

  describe('Micro-edits and Hiding', () => {
    test('hideSuggested adds index to hiddenSuggestions and filters activeSegments', () => createRoot(dispose => {
      const editor = setupEditor();
      const segs = [
          { start: { x: 10, y: 10 }, end: { x: 20, y: 10 } },
          { start: { x: 30, y: 10 }, end: { x: 40, y: 10 } }
      ];
      editor.setSuggestion(segs);
      expect(editor.activeSegments().length).toBe(2);

      editor.hideSuggested(0);
      expect(editor.hiddenSuggestions().has(0)).toBe(true);
      expect(editor.activeSegments().length).toBe(1);
      expect(editor.activeSegments()[0].start).toEqual(segs[1].start);
      dispose();
    }));

    test('clearClaimed resets both claimed and hiddenSuggestions', () => createRoot(dispose => {
      const editor = setupEditor();
      editor.setSuggestion([{ start: { x: 10, y: 10 }, end: { x: 20, y: 10 } }]);
      editor.claimSegment(0);
      editor.hideSuggested(0);
      
      expect(editor.claimed().size).toBe(1);
      expect(editor.hiddenSuggestions().size).toBe(1);
      
      editor.clearClaimed();
      expect(editor.claimed().size).toBe(0);
      expect(editor.hiddenSuggestions().size).toBe(0);
      dispose();
    }));

    test('loadMicroEdits scales authored segments and sets hidden suggestions', () => createRoot(dispose => {
      const editor = setupEditor(); // scale default is 100
      const microEdits = {
        hiddenSuggestedIndices: [5],
        authoredSegments: [
          { start: { x: 0.1, y: 0.1 }, end: { x: 0.5, y: 0.5 } }
        ]
      };

      editor.loadMicroEdits(microEdits);
      
      expect(editor.hiddenSuggestions().has(5)).toBe(true);
      expect(editor.authoredSegments().length).toBe(1);
      // Normalized 0.1 * scale 100 = 10
      expect(editor.authoredSegments()[0].start).toEqual({ x: 10, y: 10 });
      expect(editor.authoredSegments()[0].role).toBe('motif');
      dispose();
    }));

    test('loadMicroEdits(null) clears authored and hidden state', () => createRoot(dispose => {
      const editor = setupEditor();
      editor.loadMicroEdits({ hiddenSuggestedIndices: [1], authoredSegments: [{ start: {x:0, y:0}, end: {x:1, y:1} }] });
      expect(editor.authoredSegments().length).toBe(1);
      
      editor.loadMicroEdits(null);
      expect(editor.authoredSegments().length).toBe(0);
      expect(editor.hiddenSuggestions().size).toBe(0);
      dispose();
    }));
  });

  describe('Undo/Redo', () => {
    test('adding a segment can be undone and redone', () => createRoot(dispose => {
      const editor = setupEditor();
      editor.addSegment({ x: 10, y: 10 }, { x: 50, y: 50 });
      expect(editor.authoredSegments().length).toBe(1);
      
      editor.undo();
      expect(editor.authoredSegments().length).toBe(0);
      
      editor.redo();
      expect(editor.authoredSegments().length).toBe(1);
      dispose();
    }));

    test('claiming and hiding suggestions can be undone', () => createRoot(dispose => {
      const editor = setupEditor();
      editor.setSuggestion([{ start: { x: 10, y: 10 }, end: { x: 20, y: 10 } }]);
      
      editor.claimSegment(0);
      expect(editor.authoredSegments().length).toBe(1);
      
      editor.hideSuggested(0);
      expect(editor.hiddenSuggestions().has(0)).toBe(true);
      
      editor.undo(); // Undo hide
      expect(editor.hiddenSuggestions().size).toBe(0);
      expect(editor.authoredSegments().length).toBe(1);
      
      editor.undo(); // Undo claim
      expect(editor.authoredSegments().length).toBe(0);
      dispose();
    }));

    test('history works with manual pushHistory (simulating move)', () => createRoot(dispose => {
      const editor = setupEditor();
      editor.addSegment({ x: 10, y: 10 }, { x: 50, y: 50 });
      const initialEnd = editor.authoredSegments()[0].end;
      
      // Simulate move (moveEndpoint doesn't push to history automatically to avoid flooding)
      const snapResult = editor.moveEndpoint(0, 'end', { x: 60, y: 60 });
      editor.pushHistory();
      
      expect(editor.authoredSegments()[0].end).toEqual(snapResult.point);
      
      editor.undo();
      expect(editor.authoredSegments()[0].end).toEqual(initialEnd);
      
      editor.redo();
      expect(editor.authoredSegments()[0].end).toEqual(snapResult.point);
      dispose();
    }));

    test('canUndo and canRedo report correctly', () => createRoot(dispose => {
      const editor = setupEditor();
      expect(editor.canUndo()).toBe(false);
      expect(editor.canRedo()).toBe(false);
      
      editor.addSegment({ x: 10, y: 10 }, { x: 50, y: 50 });
      expect(editor.canUndo()).toBe(true);
      expect(editor.canRedo()).toBe(false);
      
      editor.undo();
      expect(editor.canUndo()).toBe(false);
      expect(editor.canRedo()).toBe(true);
      dispose();
    }));
  });

  describe('Snapping Toggle', () => {
    test('snapEndpoint returns raw point when snapping is disabled', () => createRoot(dispose => {
      const [n] = createSignal(10);
      const [scale] = createSignal(100);
      const [snappingEnabled, setSnappingEnabled] = createSignal(false);
      const editor = createStampEditor({
        wallpaperGroup: WALLPAPER_GROUPS.p4m, 
        n, 
        scale, 
        initialAuthoredSegments: [], 
        snappingEnabled 
      });
      
      const target = editor.proportionalGrid().find(p => p.labels.includes('center')).point;
      const near = { x: target.x + 3, y: target.y + 4 };
      
      const result = editor.snapEndpoint(near);
      expect(result.point).toEqual(near);
      expect(result.snapped).toBe(false);
      
      setSnappingEnabled(true);
      const resultSnapped = editor.snapEndpoint(near);
      expect(resultSnapped.point).toEqual(target);
      expect(resultSnapped.snapped).toBe('ratio');
      dispose();
    }));
  });
});

