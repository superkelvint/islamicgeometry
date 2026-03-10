import { registerVisualTest } from '@visual-tests/registry.js';
import { dot, label, grid, annotate, COLORS, sectionTitle, segment } from '@visual-tests/draw.js';
import { lineLineIntersection, segmentSegmentIntersection } from './intersect.js';

registerVisualTest({
    id: 'geometry/intersect',
    phase: '2',
    title: 'Intersection Math',
    description: 'Verifies line-line and segment-segment intersection calculations.',
    createdAt: '2026-03-09',
    width: 600, height: 400,
    run(ctx, { w, h }) {
        grid(ctx, w, h);

        const drawTest = (x, y, title, fn) => {
            sectionTitle(ctx, x + 10, y + 25, title);
            fn({ x: x + 100, y: y + 100 });
        };

        // 1. Line-Line (Infinite)
        drawTest(0, 0, 'Line-Line', (o) => {
            const p1 = { x: -80, y: -80 }, p2 = { x: 80, y: 80 };
            const p3 = { x: -80, y: 80 },  p4 = { x: 80, y: -80 };
            const hit = lineLineIntersection(p1, p2, p3, p4);
            
            segment(ctx, {x: o.x+p1.x, y: o.y+p1.y}, {x: o.x+p2.x, y: o.y+p2.y}, COLORS.textDim);
            segment(ctx, {x: o.x+p3.x, y: o.y+p3.y}, {x: o.x+p4.x, y: o.y+p4.y}, COLORS.textDim);
            
            if (hit) {
                const p = { x: o.x + hit.x, y: o.y + hit.y };
                dot(ctx, p, COLORS.pass, 5);
                label(ctx, p, `Intersection (${hit.x}, ${hit.y})`);
            }
        });

        // 2. Segment-Segment (Hit)
        drawTest(200, 0, 'Segment Hit', (o) => {
            const p1 = { x: -40, y: -40 }, p2 = { x: 40, y: 40 };
            const p3 = { x: -40, y: 40 },  p4 = { x: 40, y: -40 };
            const hit = segmentSegmentIntersection(p1, p2, p3, p4);
            
            segment(ctx, {x: o.x+p1.x, y: o.y+p1.y}, {x: o.x+p2.x, y: o.y+p2.y}, COLORS.strands[0]);
            segment(ctx, {x: o.x+p3.x, y: o.y+p3.y}, {x: o.x+p4.x, y: o.y+p4.y}, COLORS.strands[1]);
            
            if (hit) {
                const p = { x: o.x + hit.x, y: o.y + hit.y };
                dot(ctx, p, COLORS.pass, 5);
                label(ctx, p, `Hit!`);
            }
        });

        // 3. Segment-Segment (Miss)
        drawTest(400, 0, 'Segment Miss', (o) => {
            const p1 = { x: -80, y: -40 }, p2 = { x: -20, y: -40 };
            const p3 = { x: -40, y: -80 }, p4 = { x: -40, y: -20 };
            const hit = segmentSegmentIntersection(p1, p2, p3, p4);
            
            segment(ctx, {x: o.x+p1.x, y: o.y+p1.y}, {x: o.x+p2.x, y: o.y+p2.y}, COLORS.strands[2]);
            segment(ctx, {x: o.x+p3.x, y: o.y+p3.y}, {x: o.x+p4.x, y: o.y+p4.y}, COLORS.strands[3]);
            
            if (!hit) {
                label(ctx, o, 'No intersection', COLORS.fail);
            }
        });

        // 4. Parallel (Infinite)
        drawTest(0, 200, 'Parallel', (o) => {
            const p1 = { x: -60, y: -20 }, p2 = { x: 60, y: -20 };
            const p3 = { x: -60, y: 20 },  p4 = { x: 60, y: 20 };
            const hit = lineLineIntersection(p1, p2, p3, p4);
            
            segment(ctx, {x: o.x+p1.x, y: o.y+p1.y}, {x: o.x+p2.x, y: o.y+p2.y}, COLORS.textDim);
            segment(ctx, {x: o.x+p3.x, y: o.y+p3.y}, {x: o.x+p4.x, y: o.y+p4.y}, COLORS.textDim);
            
            if (!hit) {
                label(ctx, o, 'null (parallel)', COLORS.textDim);
            }
        });

        return true;
    }
});
