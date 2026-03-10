import { createMemo } from 'solid-js';
import { groupForFold } from '../../wallpaperGroups/index.js';

/**
 * Transforms the fundamental domain network into a fully tiled geometric pattern.
 * Applies both the local point-group symmetries (rotations/reflections) and
 * the lattice translations (x/y repeating) required to fill the canvas.
 */
export function createSymmetryField(wovenSignal, networkSignal, framework, canvasSizeSignal) {
    return createMemo(() => {
        const network = networkSignal();
        const size = canvasSizeSignal();
        const n = framework.n();
        const scale = framework.scale();

        if (!network || !network.networkSegments || network.networkSegments.length === 0) {
            return [];
        }

        const group = groupForFold(n);
        const ops = group.symmetryOps;
        const [v1, v2] = group.latticeVectors(scale);
        const baseSegments = network.networkSegments;

        const tiledSegments = [];

        // Calculate how many lattice steps we need to fill the canvas bounds.
        // We pad the bounds slightly (+1) to ensure edges aren't clipped.
        const boundX = Math.ceil(size.width / scale) + 1;
        const boundY = Math.ceil(size.height / scale) + 1;

        // Helper to transform a single point
        const transformPoint = (p, op, i, j) => {
            // 1. Point Group: Reflect across X-axis if required
            const refX = p.x;
            const refY = op.reflect ? -p.y : p.y;

            // 2. Point Group: Rotate around origin
            const rad = (op.rotate * Math.PI) / 180;
            const rotX = refX * Math.cos(rad) - refY * Math.sin(rad);
            const rotY = refX * Math.sin(rad) + refY * Math.cos(rad);

            // 3. Space Group: Translate along lattice vectors
            const tx = rotX + (i * v1.x) + (j * v2.x);
            const ty = rotY + (i * v1.y) + (j * v2.y);

            return { x: tx, y: ty };
        };

        // The Tiling Loop
        for (let i = -boundX; i <= boundX; i++) {
            for (let j = -boundY; j <= boundY; j++) {
                for (const op of ops) {
                    for (const seg of baseSegments) {
                        tiledSegments.push({
                            start: transformPoint(seg.start, op, i, j),
                            end: transformPoint(seg.end, op, i, j),
                            strandId: seg.strandId
                        });
                    }
                }
            }
        }

        return tiledSegments;
    });
}