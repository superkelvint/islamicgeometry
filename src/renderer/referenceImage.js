import { createSignal, createMemo } from 'solid-js';
import { vec2 } from '../geometry/vec2.js';

export function createReferenceImage(wallpaperGroup, scale, initialState = {}) {
  const [image, setImage] = createSignal(null);
  const [opacity, setOpacity] = createSignal(initialState.refImageOpacity ?? 0.5);
  const [isAnchoring, setIsAnchoring] = createSignal(false);
  const [anchors, setAnchors] = createSignal(initialState.refImageAnchors || []); // [{x,y}, {x,y}] in raw image pixels

  // Manual adjustments (on top of anchor transform)
  const [manualOffset, setManualOffset] = createSignal(initialState.refImageOffset || { x: 0, y: 0 });
  const [manualScale, setManualScale] = createSignal(initialState.refImageScale ?? 1.0);
  const [manualRotation, setManualRotation] = createSignal(initialState.refImageRotation ?? 0);

  // The math: Calculate the affine transform based on the 2 anchors
  const anchorTransform = createMemo(() => {
    const img = image();
    const pts = anchors();
    if (!img || pts.length < 2) return null;

    const p1 = pts[0]; // Maps to pattern origin (0,0)
    const p2 = pts[1]; // Maps to the first lattice vector

    // 1. Get the target vector from the active wallpaper group
    const group = wallpaperGroup();
    if (!group) return null;
    const latticeVectors = group.latticeVectors(scale());
    const targetVec = latticeVectors[0];

    // 2. Get the vector the user drew on the image
    const imgVec = vec2.sub(p2, p1);

    // 3. Compute Scale: target distance / image distance
    const imgDist = vec2.length(imgVec);
    const targetDist = vec2.length(targetVec);
    const scaleFactor = imgDist > 0 ? targetDist / imgDist : 1;

    // 4. Compute Rotation: target angle - image angle
    const imgAngle = vec2.angle(imgVec);
    const targetAngle = vec2.angle(targetVec);
    const rotationAngle = targetAngle - imgAngle;

    return {
      scale: scaleFactor,
      rotation: rotationAngle,
      originX: p1.x,
      originY: p1.y
    };
  });

  const [isMovingImage, setIsMovingImage] = createSignal(false);

  return {
    image, setImage,
    opacity, setOpacity,
    isAnchoring, setIsAnchoring,
    isMovingImage, setIsMovingImage,
    anchors, setAnchors,
    manualOffset, setManualOffset,
    manualScale, setManualScale,
    manualRotation, setManualRotation,
    anchorTransform
  };
}
