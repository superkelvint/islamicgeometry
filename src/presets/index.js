/**
 * Registry of named presets for the Islamic Geometry Engine.
 */
export const PRESETS = [
  {
    id: 'hex-star',
    name: 'Hexagonal Star (Default)',
    n: 6,
    method: 'hankin',
    params: {
      rawAngle: 60,
    }
  },
  {
    id: 'mamluk-rosette',
    name: 'Mamluk Rosette {10/3}',
    n: 10,
    method: 'rosette',
    params: {
      step: 3,
      rawAngle: 72,
      innerScale: null, // null = canonical
    }
  },
  {
    id: 'persian-star',
    name: 'Persian Star {10/3}',
    n: 10,
    method: 'circle',
    params: {
      step: 3,
    }
  },
  {
    id: 'andalusian-8',
    name: 'Andalusian 8-fold',
    n: 8,
    method: 'hankin',
    params: {
      rawAngle: 67.5,
    }
  },
  {
    id: 'square-kufic',
    name: 'Square Kufic Lattice',
    n: 4,
    method: 'hankin',
    params: {
      rawAngle: 45,
    }
  }
];

export const DEFAULT_PRESET = PRESETS[0];
