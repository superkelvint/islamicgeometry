import { registerVisualTest } from '@visual-tests/registry.js';
import { dot, label, grid, COLORS, segment, toCanvas } from '@visual-tests/draw.js';
import { createFramework } from '../hankin/framework.js';
import { createContactAngle } from '../hankin/contactAngle.js';
import { createMidpointRays } from '../hankin/midpointRays.js';
import { createExtendUntil } from '../hankin/extendUntil.js';
import { createSnapGrid } from '../../geometry/snapGrid.js';
import { createStrandNetwork } from './strandNetwork.js';

registerVisualTest({
    id: 'domain/strandNetwork',
    phase: '6',
    title: 'Strand Network Integration',
    description: 'Verifies the full pipeline conversion of authoring segments into a topological network.',
    createdAt: '2026-03-09',
    width: 400, height: 400,
    solid: true,
    run(ctx, { w, h }) {
        grid(ctx, w, h);

        const n = () => 8;
        const scale = () => 160;
        const angle = () => 35;
        const origin = { x: 200, y: 200 };
        const snap = () => createSnapGrid(0.1);

        const framework = createFramework(n, scale);
        const contactAngle = createContactAngle(angle, framework);
        const rays = createMidpointRays(framework, contactAngle);
        const segments = createExtendUntil(rays, framework.boundarySegments, snap);
        
        const network = createStrandNetwork(segments, snap);

        // Draw Network Segments
        const net = network();
        net.networkSegments.forEach((s, i) => {
            const p1 = toCanvas(s.start, origin, 1);
            const p2 = toCanvas(s.end, origin, 1);
            segment(ctx, p1, p2, COLORS.strands[s.strandId % 6], 3);
        });

        // Draw Crossings
        net.crossings.forEach(c => {
            const p = toCanvas(c.point, origin, 1);
            dot(ctx, p, '#fff', 3);
        });

        label(ctx, {x: 10, y: 380}, `Strands: ${net.strands.length} | Crossings: ${net.crossings.length}`, COLORS.textDim);

        return net.crossings.length > 0;
    }
});
