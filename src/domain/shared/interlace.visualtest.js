import { registerVisualTest } from '@visual-tests/registry.js';
import { dot, label, grid, COLORS, segment, toCanvas, annotate } from '@visual-tests/draw.js';
import { createFramework } from '../hankin/framework.js';
import { createContactAngle } from '../hankin/contactAngle.js';
import { createMidpointRays } from '../hankin/midpointRays.js';
import { createExtendUntil } from '../hankin/extendUntil.js';
import { createSnapGrid } from '../../geometry/snapGrid.js';
import { createStrandNetwork } from './strandNetwork.js';
import { createInterlace } from './interlace.js';
import { vec2 } from '../../geometry/vec2.js';

registerVisualTest({
    id: 'domain/interlace',
    phase: '7',
    title: 'Interlace Weaving',
    description: 'Verifies alternating elevations (over/under) at crossings.',
    createdAt: '2026-03-09',
    width: 400, height: 400,
    solid: true,
    run(ctx, { w, h }) {
        grid(ctx, w, h);

        const n = () => 8;
        const scale = () => 160;
        const angle = () => 40;
        const origin = { x: 200, y: 200 };
        const snap = () => createSnapGrid(0.1);

        const framework = createFramework(n, scale);
        const contactAngle = createContactAngle(angle, framework);
        const rays = createMidpointRays(framework, contactAngle);
        const segments = createExtendUntil(rays, framework.boundarySegments, snap);
        const network = createStrandNetwork(segments, snap);
        const interlace = createInterlace(network);

        const { crossings, isConsistent } = interlace();

        // 1. Draw all strands
        const net = network();
        net.networkSegments.forEach(s => {
            const p1 = toCanvas(s.start, origin, 1);
            const p2 = toCanvas(s.end, origin, 1);
            segment(ctx, p1, p2, COLORS.strands[s.strandId % 6], 5);
        });

        // 2. Overlay the "Over" gaps at crossings
        crossings.forEach(c => {
            const p = toCanvas(c.point, origin, 1);
            
            // For each strand at this crossing
            c.strands.forEach(strandId => {
                const elev = c.elevation[strandId];
                if (elev === 'over') {
                    // Find edges for this strand at this crossing and draw a thick "over" stroke
                    const edges = c.edges.filter(e => e.strandId === strandId);
                    edges.forEach(e => {
                        const other = e.start.x === c.point.x && e.start.y === c.point.y ? e.end : e.start;
                        const dir = vec2.normalize(vec2.sub(other, c.point));
                        const shortEnd = vec2.add(c.point, vec2.scale(dir, 12)); // 12px over-draw
                        segment(ctx, p, toCanvas(shortEnd, origin, 1), COLORS.strands[strandId % 6], 5);
                    });
                } else {
                    // Draw the white "under" gap
                    dot(ctx, p, COLORS.bg, 6);
                }
            });
        });

        label(ctx, {x: 10, y: 380}, `Consistent: ${isConsistent} | Crossings: ${crossings.length}`, isConsistent ? COLORS.pass : COLORS.fail);

        return isConsistent;
    }
});
