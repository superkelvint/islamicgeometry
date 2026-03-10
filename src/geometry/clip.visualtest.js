import { registerVisualTest } from '@visual-tests/registry.js';
import { label, grid, COLORS, sectionTitle, segment, toCanvas, polygon, dot, annotate } from '@visual-tests/draw.js';
import { clipSegmentToPolygon } from './clip.js';

registerVisualTest({
    id: 'geometry/clip',
    phase: '5',
    title: 'Sutherland-Hodgman Clipping',
    description: 'Verifies clipping of segments against a convex polygon boundary.',
    createdAt: '2026-03-09',
    width: 400, height: 400,
    run(ctx, { w, h }) {
        grid(ctx, w, h);

        const origin = { x: 100, y: 100 };
        const scale = 200;

        // Clip region: a simple triangle
        const poly = [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
            { x: 0.5, y: 0.866 }
        ];
        const canvasPoly = poly.map(v => toCanvas(v, origin, scale));
        polygon(ctx, canvasPoly, COLORS.textDim, '#ffffff05');
        label(ctx, canvasPoly[0], 'Clip Region');

        const testSegments = [
            // Fully inside
            { start: { x: 0.4, y: 0.2 }, end: { x: 0.6, y: 0.2 }, label: 'inside' },
            // Fully outside
            { start: { x: 1.1, y: 0.1 }, end: { x: 1.3, y: 0.5 }, label: 'outside' },
            // Partially inside (crossing one edge)
            { start: { x: -0.2, y: 0.1 }, end: { x: 0.4, y: 0.1 }, label: 'partial-1' },
            // Partially inside (crossing two edges)
            { start: { x: -0.1, y: 0.4 }, end: { x: 1.1, y: 0.4 }, label: 'partial-2' }
        ];

        testSegments.forEach((s, i) => {
            const start = toCanvas(s.start, origin, scale);
            const end = toCanvas(s.end, origin, scale);
            
            // Draw original segment (dim)
            segment(ctx, start, end, COLORS.textDim, 1, [2, 2]);
            dot(ctx, start, COLORS.textDim, 2);
            dot(ctx, end, COLORS.textDim, 2);

            // Clip
            const clipped = clipSegmentToPolygon(s.start, s.end, poly);

            if (clipped) {
                const cStart = toCanvas(clipped.start, origin, scale);
                const cEnd = toCanvas(clipped.end, origin, scale);
                segment(ctx, cStart, cEnd, COLORS.strands[i % 6], 3);
                dot(ctx, cStart, COLORS.pass, 4);
                dot(ctx, cEnd, COLORS.pass, 4);
                annotate(ctx, cStart, [`clipped ${s.label}`]);
            } else {
                annotate(ctx, start, [`rejected ${s.label}`]);
            }
        });

        return true;
    }
});
