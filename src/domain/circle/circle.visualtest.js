import { registerVisualTest } from '@visual-tests/registry.js';
import { dot, label, grid, annotate, COLORS, segment, toCanvas } from '@visual-tests/draw.js';
import { createDividedCircle } from './dividedCircle.js';
import { createChordFamily } from './chordFamily.js';
import { findAllCrossings } from '../../geometry/planarGraph.js';
import { createSnapGrid } from '../../geometry/snapGrid.js';

registerVisualTest({
    id: 'domain/circle',
    phase: 'C',
    title: 'Circle / Chord Construction',
    description: 'Verifies star polygon {10/3} chords and self-intersections.',
    createdAt: '2026-03-09',
    width: 400, height: 400,
    solid: true,
    run(ctx, { w, h }) {
        grid(ctx, w, h);

        const n = () => 10;
        const radius = () => 150;
        const origin = { x: 200, y: 200 };
        const k = () => 3; // {10/3} star
        const snap = createSnapGrid(1);

        const circle = createDividedCircle(() => ({x:0, y:0}), radius, n);
        const star = createChordFamily(circle, k);

        // Draw Circle Points
        const pts = circle.points();
        pts.forEach((p, i) => {
            const cp = toCanvas(p, origin, 1);
            dot(ctx, cp, COLORS.textDim, 3);
            label(ctx, cp, i.toString());
        });

        // Draw Chords
        const segs = star.segments();
        segs.forEach((s, i) => {
            const p1 = toCanvas(s.start, origin, 1);
            const p2 = toCanvas(s.end, origin, 1);
            segment(ctx, p1, p2, COLORS.strands[i % 6], 2);
        });

        // Find and highlight intersections
        const crossings = findAllCrossings(segs, snap);
        crossings.forEach(p => {
            // Filter out endpoints (they are in circle.points)
            const isEndpoint = pts.some(cp => Math.abs(cp.x - p.x) < 1e-4 && Math.abs(cp.y - p.y) < 1e-4);
            if (!isEndpoint) {
                const cp = toCanvas(p, origin, 1);
                dot(ctx, cp, COLORS.pass, 5);
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        });

        label(ctx, {x: 10, y: 380}, `{10/3} Star Polygon. Green dots = self-intersections.`, COLORS.textDim);

        return crossings.length > 0;
    }
});
