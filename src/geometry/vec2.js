export const vec2 = {
  create: (x, y) => ({ x, y }),
  add:    (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
  sub:    (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
  scale:  (v, s) => ({ x: v.x * s,   y: v.y * s   }),
  dot:    (a, b) => a.x * b.x + a.y * b.y,
  cross:  (a, b) => a.x * b.y - a.y * b.x,
  length:    (v) => Math.sqrt(v.x * v.x + v.y * v.y),
  normalize: (v) => {
    const len = vec2.length(v);
    return len === 0 ? { x: 0, y: 0 } : vec2.scale(v, 1 / len);
  },
  rotate: (v, a) => ({
    x: v.x * Math.cos(a) - v.y * Math.sin(a),
    y: v.x * Math.sin(a) + v.y * Math.cos(a),
  }),
  dist:        (a, b) => vec2.length(vec2.sub(a, b)),
  mid:         (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
  angle:       (v)    => Math.atan2(v.y, v.x),
  nearlyEqual: (a, b, eps = 1e-9) =>
    Math.abs(a.x - b.x) < eps && Math.abs(a.y - b.y) < eps,

  heading: (v) => Math.atan2(v.y, v.x),

  /**
   * Transforms a point from origin space to domain space by aligning 
   * a source reference vector with a target reference vector.
   */
  transformToDomain: (point, sourceRef, targetCenter, targetRef) => {
    const targetVec = vec2.sub(targetRef, targetCenter);
    
    const angleDiff = vec2.heading(targetVec) - vec2.heading(sourceRef);
    const scaleFactor = vec2.length(targetVec) / vec2.length(sourceRef);

    // 1. Scale the origin-based point
    const scaled = vec2.scale(point, scaleFactor);
    // 2. Rotate to match the domain's orientation
    const rotated = vec2.rotate(scaled, angleDiff);
    // 3. Translate to the domain's center
    return vec2.add(rotated, targetCenter);
  },
};
