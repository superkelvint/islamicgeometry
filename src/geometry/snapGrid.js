export function createSnapGrid(resolution = 1e-4) {
  const grid = new Map();

  function key(x, y) {
    return `${Math.round(x / resolution)},${Math.round(y / resolution)}`;
  }

  function add(point) {
    const k = key(point.x, point.y);
    if (grid.has(k)) return grid.get(k);
    const ix = Math.round(point.x / resolution);
    const iy = Math.round(point.y / resolution);
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        const neighbor = grid.get(`${ix+dx},${iy+dy}`);
        if (!neighbor) continue;
        const d = Math.sqrt((neighbor.x-point.x)**2 + (neighbor.y-point.y)**2);
        if (d < resolution) return neighbor;
      }
    }
    const canonical = { x: point.x, y: point.y };
    grid.set(k, canonical);
    return canonical;
  }

  return { add };
}
