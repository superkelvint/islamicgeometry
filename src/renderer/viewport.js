/**
 * Encapsulates the canvas coordinate transformations (pan, zoom, and centering)
 * to ensure rendering and mouse interactions share the exact same mathematical space.
 */
export function createViewport(canvas, config = {}) {
  const {
    zoom = 1,
    pan = { x: 0, y: 0 },
    domainCenter = { x: 0, y: 0 },
  } = config;

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const dpr = window.devicePixelRatio || 1;

  /**
   * Applies the required sequence of transformations to the canvas context
   * so that (0,0) in drawing space maps to the domain origin.
   * 
   * WARNING: this applies devicePixelRatio scaling too. You should call
   * this immediately after ctx.clearRect() and save().
   */
  function applyTransforms(ctx) {
    // Correct for high-DPI displays
    ctx.scale(dpr, dpr);

    // 1. Move to canvas visual center (plus any active panning)
    ctx.translate(width / 2 + pan.x, height / 2 + pan.y);
    
    // 2. Apply zoom level
    ctx.scale(zoom, zoom);
    
    // 3. Offset by the centroid of the fundamental domain
    //    so the domain bounds are perfectly centered in the view.
    ctx.translate(-domainCenter.x, -domainCenter.y);
  }

  /**
   * Inverse transformation: maps a pixel coordinate from the raw DOM MouseEvent
   * into the logical fundamental domain coordinate space.
   * 
   * @param {number} px - The clientX relative to the canvas bounding rect
   * @param {number} py - The clientY relative to the canvas bounding rect
   * @returns {{x: number, y: number}} The logical geometry coordinate
   */
  function toDomainCoords(px, py) {
    return {
      x: (px - width / 2 - pan.x) / zoom + domainCenter.x,
      y: (py - height / 2 - pan.y) / zoom + domainCenter.y,
    };
  }
  
  /**
   * Helper matrix to get screen space from domain space, used for things like overlay UI.
   * Note this returns coordinates in logical pixels (ignores dpr), matching CSS pixels.
   */
  function toScreenCoords(dx, dy) {
    return {
      x: (dx - domainCenter.x) * zoom + width / 2 + pan.x,
      y: (dy - domainCenter.y) * zoom + height / 2 + pan.y,
    };
  }

  /**
   * Helper to extract the exact logical coordinate point from a mouse event,
   * accounting for canvas CSS layout relative bounds.
   */
  function extractCanvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return toDomainCoords(e.clientX - rect.left, e.clientY - rect.top);
  }

  return {
    width,
    height,
    dpr,
    applyTransforms,
    toDomainCoords,
    toScreenCoords,
    extractCanvasPoint
  };
}

/**
 * Utility to calculate the bounding box center of a polygon (e.g. fundamental domain)
 * Vertices should already be scaled by the current global scale factor.
 */
export function calculateDomainCenter(scaledVertices) {
  if (!scaledVertices || scaledVertices.length === 0) return { x: 0, y: 0 };
  const minX = Math.min(...scaledVertices.map(v => v.x));
  const maxX = Math.max(...scaledVertices.map(v => v.x));
  const minY = Math.min(...scaledVertices.map(v => v.y));
  const maxY = Math.max(...scaledVertices.map(v => v.y));
  return {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2
  };
}

/**
 * Helper to reconcile physical resolution with logical resolution
 */
export function reconcileRes(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  // Ensure w and h are not zero to avoid implicitly destroying the context
  if (w > 0 && h > 0 && (canvas.width !== w * dpr || canvas.height !== h * dpr)) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
}
