import { registerVisualTest } from '@visual-tests/registry.js';
import { arrow, dot, label, grid, annotate, COLORS, sectionTitle, segment } from '@visual-tests/draw.js';
import { vec2 } from './vec2.js';

registerVisualTest({
    id: 'geometry/vec2',
    phase: '0',
    title: 'Vector Primitives',
    description: 'Verifies the core vec2.js operations through visual transformations.',
    createdAt: '2026-03-09',
    width: 600, height: 600,
    run(ctx, { w, h }) {
        grid(ctx, w, h);
        
        const drawDemo = (x, y, title, fn) => {
            const origin = { x: x + 80, y: y + 80 };
            sectionTitle(ctx, x + 10, y + 25, title);
            fn(origin);
        };

        // 1. ADD
        drawDemo(0, 0, 'add', (o) => {
            const a = { x: 50, y: 10 };
            const b = { x: 20, y: 40 };
            const sum = vec2.add(a, b);
            arrow(ctx, o, vec2.add(o, a), COLORS.strands[0]);
            arrow(ctx, vec2.add(o, a), vec2.add(o, sum), COLORS.strands[1]);
            arrow(ctx, o, vec2.add(o, sum), COLORS.pass, 3);
            label(ctx, vec2.add(o, sum), 'a+b');
        });

        // 2. SCALE
        drawDemo(200, 0, 'scale', (o) => {
            const v = { x: 30, y: 20 };
            const s2 = vec2.scale(v, 2);
            arrow(ctx, o, vec2.add(o, s2), COLORS.strands[2]);
            arrow(ctx, o, vec2.add(o, v), COLORS.pass, 2);
            label(ctx, vec2.add(o, v), 'v');
            label(ctx, vec2.add(o, s2), 'v * 2');
        });

        // 3. ROTATE
        drawDemo(400, 0, 'rotate', (o) => {
            const v = { x: 50, y: 0 };
            const r = vec2.rotate(v, Math.PI / 4);
            arrow(ctx, o, vec2.add(o, v), COLORS.textDim);
            arrow(ctx, o, vec2.add(o, r), COLORS.accent || COLORS.neutral);
            label(ctx, vec2.add(o, v), '0°');
            label(ctx, vec2.add(o, r), '45°');
        });

        // 4. NORMALIZE
        drawDemo(0, 200, 'normalize', (o) => {
            const v = { x: 100, y: 50 };
            const n = vec2.normalize(v);
            const nScaled = vec2.scale(n, 40); // larger for visibility
            arrow(ctx, o, vec2.add(o, v), COLORS.textDim);
            arrow(ctx, o, vec2.add(o, nScaled), COLORS.pass, 3);
            label(ctx, vec2.add(o, nScaled), 'unit (scaled 40x)');
        });

        // 5. MIDPOINT / DIST
        drawDemo(200, 200, 'mid / dist', (o) => {
            const a = { x: -40, y: -20 };
            const b = { x: 60, y: 40 };
            const mid = vec2.mid(a, b);
            const d = vec2.dist(a, b);
            dot(ctx, vec2.add(o, a), COLORS.strands[0]);
            dot(ctx, vec2.add(o, b), COLORS.strands[1]);
            dot(ctx, vec2.add(o, mid), COLORS.pass);
            arrow(ctx, vec2.add(o, a), vec2.add(o, b), COLORS.textDim, 1);
            annotate(ctx, vec2.add(o, mid), [`midpoint`, `dist: ${d.toFixed(1)}`]);
        });

        // 6. DOT PRODUCT (PROJECTION)
        drawDemo(400, 200, 'dot product', (o) => {
            const v = { x: 70, y: 0 };
            const p = { x: 40, y: 40 };
            const v_norm = vec2.normalize(v);
            const projection_len = vec2.dot(p, v_norm);
            const proj = vec2.scale(v_norm, projection_len);
            
            arrow(ctx, o, vec2.add(o, v), COLORS.textDim);
            arrow(ctx, o, vec2.add(o, p), COLORS.strands[0]);
            arrow(ctx, o, vec2.add(o, proj), COLORS.pass, 3);
            segment(ctx, vec2.add(o, p), vec2.add(o, proj), COLORS.textDim, 1, [2, 2]);
            label(ctx, vec2.add(o, p), 'p');
            label(ctx, vec2.add(o, v), 'v');
            label(ctx, vec2.add(o, proj), 'proj_v(p)');
        });

        return true;
    }
});
