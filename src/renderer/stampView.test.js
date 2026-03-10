import { describe, it, expect, vi, beforeEach } from 'vitest';
import { attachStampView } from './stampView.js';

// Mock solid-js
vi.mock('solid-js', async () => {
  const actual = await vi.importActual('solid-js');
  return {
    ...actual,
    createEffect: vi.fn(fn => fn()),
  };
});

// Mock window
global.window = {
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
};

describe('attachStampView', () => {
  let canvas, ctx, stampEditor, wallpaperGroup, scale;

  beforeEach(() => {
    ctx = {
      clearRect: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      arc: vi.fn(),
      clip: vi.fn(),
      setLineDash: vi.fn(),
      scale: vi.fn(),
      fillRect: vi.fn(),
      fillText: vi.fn(),
    };

    canvas = {
      getContext: vi.fn(() => ctx),
      width: 400,
      height: 400,
      getBoundingClientRect: vi.fn(() => ({ left: 0, top: 0 })),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };

    stampEditor = {
      suggestedSegments: vi.fn(() => []),
      authoredSegments: vi.fn(() => []),
      scaledAxes: vi.fn(() => []),
      proportionalGrid: vi.fn(() => []),
      diagnostics: vi.fn(() => []),
      hiddenSuggestions: vi.fn(() => new Set()),
      snapEndpoint: vi.fn((pt) => ({ point: pt, label: null, snapped: false })),
      moveEndpoint: vi.fn((idx, key, pt) => ({ point: pt, label: null, snapped: false })),
      addSegment: vi.fn(),
      claimSegment: vi.fn(),
      hideSuggested: vi.fn(),
      clearClaimed: vi.fn(),
      loadMicroEdits: vi.fn(),
    };

    wallpaperGroup = {
      fundamentalDomain: {
        vertices: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.5, y: 0.5 }]
      }
    };

    scale = vi.fn(() => 100);
  });

  it('initializes and renders fundamental domain', () => {
    attachStampView(canvas, () => stampEditor, () => wallpaperGroup, scale);

    expect(canvas.getContext).toHaveBeenCalledWith('2d');
    expect(ctx.clearRect).toHaveBeenCalled();
    expect(ctx.moveTo).toHaveBeenCalled(); // Part of fundamental domain drawing
    expect(ctx.fill).toHaveBeenCalled();
    expect(ctx.stroke).toHaveBeenCalled();
  });

  it('adds event listeners on attachment', () => {
    attachStampView(canvas, () => stampEditor, () => wallpaperGroup, scale);

    expect(canvas.addEventListener).toHaveBeenCalledWith('mousedown', expect.any(Function));
  });

  it('renders suggested segments when present', () => {
    stampEditor.suggestedSegments.mockReturnValue([
      { start: { x: 10, y: 10 }, end: { x: 20, y: 20 } }
    ]);

    attachStampView(canvas, () => stampEditor, () => wallpaperGroup, scale);

    // Verify stroke was called for the segment
    expect(ctx.stroke).toHaveBeenCalled();
  });

  it('renders diagnostics markers', () => {
    stampEditor.diagnostics.mockReturnValue([
      { point: { x: 5, y: 5 }, type: 'T-junction' }
    ]);

    attachStampView(canvas, () => stampEditor, () => wallpaperGroup, scale);

    expect(ctx.strokeStyle).toBe('#ff6b00');
    expect(ctx.arc).toHaveBeenCalledWith(5, 5, 6, 0, Math.PI * 2);
  });
});
