import { registerVisualTest } from '@visual-tests/registry.js';
import { grid, COLORS, segment, toCanvas } from '@visual-tests/draw.js';
import { createFramework } from '../hankin/framework.js';
import { createContactAngle } from '../hankin/contactAngle.js';
import { createMidpointRays } from '../hankin/midpointRays.js';
import { createExtendUntil } from '../hankin/extendUntil.js';
import { createSnapGrid } from '../../geometry/snapGrid.js';
import { createStrandNetwork } from './strandNetwork.js';
import { createInterlace } from './interlace.js';
import { createSymmetryField } from './symmetryField.js';

registerVisualTest({
    id: 'domain/symmetryField',
    phase: '8',
    title: 'Symmetry Field Tiling',
    description: 'Verifies the full canvas tiling using lattice translation vectors.',
    createdAt: '2026-03-09',
    width: 600, height: 400,
    solid: true,
    run(ctx, { w, h }) {
        grid(ctx, w, h);

        const n = () => 4;
        const scale = () => 60;
        const angle = () => 45;
        const origin = { x: w/2, y: h/2 };
        const canvasSize = () => ({ width: w, height: h });
        const snap = () => createSnapGrid(0.1);

        const framework = createFramework(n, scale);
        const contactAngle = createContactAngle(angle, framework);
        const rays = createMidpointRays(framework, contactAngle);
        const segments = createExtendUntil(rays, framework.boundarySegments, snap);
        const network = createStrandNetwork(segments, snap);
        const interlace = createInterlace(network);
        const tiled = createSymmetryField(interlace, network, framework, canvasSize);

        const allSegs = tiled();
        allSegs.forEach(s => {
            const p1 = toCanvas(s.start, origin, 1);
            const p2 = toCanvas(s.end, origin, 1);
            segment(ctx, p1, p2, COLORS.strands[s.strandId % 6], 2);
        });

        return allSegs.length > 0;
    }
});
