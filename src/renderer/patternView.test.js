import { describe, it, expect, vi, beforeEach } from 'vitest';
import { attachPatternView } from './patternView.js';
import { createSignal } from 'solid-js';

// Mock solid-js to make createEffect synchronous for testing
vi.mock('solid-js', async () => {
  const actual = await vi.importActual('solid-js');
  return {
    ...actual,
    createEffect: vi.fn(fn => fn()),
  };
});

describe('patternView', () => {
  let canvas;
  let ctx;

  beforeEach(() => {
    ctx = {
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      setLineDash: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      strokeStyle: '#000000',
      fillStyle: '#000000',
      lineWidth: 1,
      lineCap: 'butt',
      font: '10px sans-serif',
    };
    canvas = {
      getContext: vi.fn(() => ctx),
      width: 800,
      height: 600,
      clientWidth: 800,
      clientHeight: 600,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
  });

  const createMockRefImageObj = () => ({
    image: () => null,
    opacity: () => 0.5,
    manualOffset: () => ({ x: 0, y: 0 }),
    manualScale: () => 1.0,
    manualRotation: () => 0,
    isAnchoring: () => false,
    anchorTransform: () => null,
    anchors: () => [],
  });

  const createMockStampEditor = () => ({
    scaledAxes: () => [],
    proportionalGrid: () => [],
    authoredSegments: () => [],
  });

  it('renders segments from symmetryField', () => {
    const [segments] = createSignal([
      { start: { x: 0, y: 0 }, end: { x: 10, y: 10 } }
    ]);
    const signals = {
      symmetryField: segments,
      interlace: () => ({ crossings: [] }),
      showInterlace: () => false,
      contradictions: () => [],
      refImageObj: createMockRefImageObj(),
      stampEditor: createMockStampEditor,
      scale: () => 150,
      group: () => null,
      showDomain: () => false,
    };

    attachPatternView(canvas, signals);
    
    expect(ctx.clearRect).toHaveBeenCalled();
    expect(ctx.fillRect).toHaveBeenCalled();
    expect(ctx.moveTo).toHaveBeenCalledWith(0, 0);
    expect(ctx.lineTo).toHaveBeenCalledWith(10, 10);
    expect(ctx.stroke).toHaveBeenCalled();
  });

  it('renders interlacing under crossings when showInterlace is true', () => {
    const signals = {
      symmetryField: () => [],
      interlace: () => ({
        crossings: [
          {
            point: { x: 50, y: 50 },
            elevation: { 'strand1': 'under' }
          }
        ]
      }),
      showInterlace: () => true,
      contradictions: () => [],
      refImageObj: createMockRefImageObj(),
      stampEditor: createMockStampEditor,
      scale: () => 150,
      group: () => null,
      showDomain: () => false,
    };

    attachPatternView(canvas, signals);
    
    // Should draw an arc for the 'under' crossing
    expect(ctx.arc).toHaveBeenCalledWith(50, 50, 4, 0, Math.PI * 2);
  });

  it('renders contradictions', () => {
    const signals = {
      symmetryField: () => [],
      interlace: () => ({
        crossings: [
          { point: { x: 100, y: 100 } }
        ]
      }),
      showInterlace: () => false,
      contradictions: () => [{ crossingId: 0 }],
      refImageObj: createMockRefImageObj(),
      stampEditor: createMockStampEditor,
      scale: () => 150,
      group: () => null,
      showDomain: () => false,
    };

    attachPatternView(canvas, signals);
    
    // Should draw a fill circle for contradiction
    expect(ctx.arc).toHaveBeenCalledWith(100, 100, 5, 0, Math.PI * 2);
    expect(ctx.fill).toHaveBeenCalled();
  });
});
