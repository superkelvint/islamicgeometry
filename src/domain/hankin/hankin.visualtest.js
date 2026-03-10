import { registerVisualTest } from '@visual-tests/registry.js';
import { dot, label, grid, annotate, COLORS, sectionTitle, segment, toCanvas } from '@visual-tests/draw.js';
import { createFramework } from './framework.js';
import { createContactAngle } from './contactAngle.js';
import { createMidpointRays } from './midpointRays.js';
import { createExtendUntil } from './extendUntil.js';
import { createSnapGrid } from '../../geometry/snapGrid.js';

registerVisualTest({
    id: 'domain/hankin',
    phase: 'H',
    title: 'Hankin Construction Pipeline',
    description: 'Verifies framework → midpoint rays → extended path segments.',
    createdAt: '2026-03-09',
    width: 400, height: 400,
    solid: true,
    run(ctx, { w, h }) {
        grid(ctx, w, h);

        const n = () => 6;
        const scale = () => 150;
        const angle = () => 30;
        const origin = { x: 200, y: 200 };
        const snap = () => createSnapGrid(1);

        const framework = createFramework(n, scale);
        const contactAngle = createContactAngle(angle, framework);
        const rays = createMidpointRays(framework, contactAngle);
        const pathSegments = createExtendUntil(rays, framework.boundarySegments, snap);

        // Draw Framework
        const verts = framework.vertices();
        verts.forEach((v, i) => {
            const next = verts[(i + 1) % verts.length];
            const p1 = toCanvas(v, origin, 1);
            const p2 = toCanvas(next, origin, 1);
            segment(ctx, p1, p2, COLORS.textDim, 1, [4, 4]);
            dot(ctx, p1, COLORS.textDim, 2);
        });

        // Draw Path Segments
        const segs = pathSegments();
        segs.forEach((s, i) => {
            const p1 = toCanvas(s.start, origin, 1);
            const p2 = toCanvas(s.end, origin, 1);
            segment(ctx, p1, p2, COLORS.strands[i % 6], 3);
            dot(ctx, p1, COLORS.pass, 3);
            dot(ctx, p2, COLORS.pass, 3);
        });

        label(ctx, {x: 10, y: 380}, `N=6, Angle=30°, Segments: ${segs.length}`, COLORS.textDim);

        return segs.length === 12; // 6 edges * 2 rays
    }
});
