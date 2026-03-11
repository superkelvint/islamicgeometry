import { describe, it, test, expect, vi } from 'vitest';
import { createViewport, calculateDomainCenter, reconcileRes } from './viewport.js';

describe('Viewport Math', () => {

  const mockCanvas = {
    clientWidth: 800,
    clientHeight: 600,
    width: 800,
    height: 600,
    getBoundingClientRect: () => ({ left: 10, top: 20 })
  };

  describe('calculateDomainCenter', () => {
    test('handles empty arrays', () => {
      expect(calculateDomainCenter([])).toEqual({ x: 0, y: 0 });
      expect(calculateDomainCenter(null)).toEqual({ x: 0, y: 0 });
    });

    test('calculates correct bounding box centroid', () => {
      // Isosceles triangle
      const vertices = [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 50, y: 100 }
      ];
      // Bounding box: X=[0, 100], Y=[0, 100]. Center should be (50, 50).
      expect(calculateDomainCenter(vertices)).toEqual({ x: 50, y: 50 });
    });
  });

  describe('Canvas Transformations', () => {
    test('applyTransforms issues exact expected context calls', () => {
      const mockCtx = {
        scale: vi.fn(),
        translate: vi.fn()
      };
      
      // Override DPR for this test
      Object.defineProperty(window, 'devicePixelRatio', {
        writable: true,
        value: 2
      });

      const viewport = createViewport(mockCanvas, {
        zoom: 1.5,
        pan: { x: 100, y: -50 },
        domainCenter: { x: 50, y: 50 }
      });

      viewport.applyTransforms(mockCtx);

      // DPR scale
      expect(mockCtx.scale).toHaveBeenNthCalledWith(1, 2, 2);
      
      // Canvas center + pan
      expect(mockCtx.translate).toHaveBeenNthCalledWith(1, 800 / 2 + 100, 600 / 2 - 50);
      
      // Zoom scale
      expect(mockCtx.scale).toHaveBeenNthCalledWith(2, 1.5, 1.5);
      
      // Domain offset
      expect(mockCtx.translate).toHaveBeenNthCalledWith(2, -50, -50);
    });
  });

  describe('Coordinate Mapping (Parity & Reversibility)', () => {
    test('toDomainCoords behaves exactly like original canvasPoint formulas (StampView)', () => {
      // StampView has zoom=1, pan={0,0} by default
      const viewport = createViewport(mockCanvas, {
        zoom: 1,
        pan: { x: 0, y: 0 },
        domainCenter: { x: 100, y: 100 }
      });

      // If user clicks at physical x=400, y=300 (canvas center)
      // Result should exact match domainCenter (100, 100)
      const centerResult = viewport.toDomainCoords(400, 300);
      expect(centerResult.x).toBeCloseTo(100);
      expect(centerResult.y).toBeCloseTo(100);

      // If user clicks at x=500, y=300 (100px right of center)
      // Result should be domainCenter.x + 100
      const offsetResult = viewport.toDomainCoords(500, 300);
      expect(offsetResult.x).toBeCloseTo(200);
      expect(offsetResult.y).toBeCloseTo(100);
    });

    test('toDomainCoords handles complex pan and zoom (PatternView)', () => {
      const viewport = createViewport(mockCanvas, {
        zoom: 2.0,
        pan: { x: 50, y: 50 },
        domainCenter: { x: 100, y: 100 }
      });

      // Canvas point at visual center plus pan (400 + 50, 300 + 50) -> matches domain origin conceptually
      const originResult = viewport.toDomainCoords(450, 350);
      expect(originResult.x).toBeCloseTo(100);
      expect(originResult.y).toBeCloseTo(100);
      
      // Pan back 50px, but scaled by zoom -> should be offset by -50/2 = -25 logical px
      const offsetResult = viewport.toDomainCoords(400, 350);
      expect(offsetResult.x).toBeCloseTo(75);
      expect(offsetResult.y).toBeCloseTo(100);
    });

    test('toScreenCoords perfectly reverses toDomainCoords', () => {
      const viewport = createViewport(mockCanvas, {
        zoom: 3.14,
        pan: { x: -123, y: 456 },
        domainCenter: { x: 77, y: 88 }
      });

      // Start with a raw client coordinate (e.g. from mouse)
      const rawScreenX = 400;
      const rawScreenY = 300;

      // Project into domain
      const logicalPoint = viewport.toDomainCoords(rawScreenX, rawScreenY);

      // Project back out into screen pixels
      const restoredScreen = viewport.toScreenCoords(logicalPoint.x, logicalPoint.y);

      // Expect reversibility
      expect(restoredScreen.x).toBeCloseTo(rawScreenX);
      expect(restoredScreen.y).toBeCloseTo(rawScreenY);
    });
    
    test('extractCanvasPoint correctly accounts for DOM rect bounds', () => {
        const viewport = createViewport(mockCanvas, {
            zoom: 1, pan: {x:0, y:0}, domainCenter: {x:0, y:0}
        });
        
        // MouseEvent with clientX=410, clientY=320. Rect left=10, top=20.
        // So px=400, py=300 (canvas center)
        const mockMouseEvent = { clientX: 410, clientY: 320 };
        const pt = viewport.extractCanvasPoint(mockMouseEvent);
        
        expect(pt.x).toBeCloseTo(0);
        expect(pt.y).toBeCloseTo(0);
    });
  });

  describe('reconcileRes', () => {
      test('safely scales canvas attributes based on DPR without wiping if 0', () => {
        Object.defineProperty(window, 'devicePixelRatio', {
            writable: true,
            value: 2
        });
        
        const canvas = {
            clientWidth: 100,
            clientHeight: 50,
            width: 100,
            height: 50
        };
        
        reconcileRes(canvas);
        
        expect(canvas.width).toBe(200);
        expect(canvas.height).toBe(100);
      });
  });
});
