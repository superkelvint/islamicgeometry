import { registerVisualTest } from '@visual-tests/registry.js';
import { dot, label, grid, annotate, COLORS, sectionTitle, segment, toCanvas, polygon } from '@visual-tests/draw.js';
import { RATIOS, snapToRatio, buildProportionalGrid } from './proportions.js';
import { WALLPAPER_GROUPS } from '../wallpaperGroups/index.js';

registerVisualTest({
    id: 'stamp/proportions',
    phase: '3',
    title: 'Geometric Proportions',
    description: 'Verifies named ratio values and the proportional snap grid.',
    createdAt: '2026-03-09',
    width: 600, height: 400,
    run(ctx, { w, h }) {
        grid(ctx, w, h);

        const r = 100;
        const origin = { x: 50, y: 100 };

        // 1. Ratio Ruler
        sectionTitle(ctx, 20, 30, 'Ratio Ruler (r=100px)');
        segment(ctx, origin, { x: origin.x + 250, y: origin.y }, COLORS.textDim);
        
        Object.entries(RATIOS).forEach(([name, fn], i) => {
            const val = fn(r);
            const p = { x: origin.x + val, y: origin.y };
            segment(ctx, { x: p.x, y: p.y - 10 }, { x: p.x, y: p.y + 10 }, COLORS.accent || COLORS.neutral);
            label(ctx, { x: p.x - 5, y: p.y + 25 }, name);
            annotate(ctx, p, [val.toFixed(1)]);
        });

        // 2. Snap Test
        const testDist = 165;
        const snapped = snapToRatio(testDist, r, 20);
        const testP = { x: origin.x + testDist, y: origin.y - 40 };
        dot(ctx, testP, COLORS.textDim);
        label(ctx, testP, `raw: ${testDist}`);
        if (snapped) {
            segment(ctx, testP, { x: origin.x + snapped.value, y: origin.y }, COLORS.pass, 1, [2, 2]);
            annotate(ctx, testP, [`snaps to ${snapped.name}`, `error: ${snapped.distance.toFixed(1)}`]);
        }

        // 3. Proportional Grid
        sectionTitle(ctx, 20, 200, 'Proportional Grid (p4m Domain)');
        const domain = WALLPAPER_GROUPS.p4m.fundamentalDomain;
        const scale = 200;
        const domOrigin = { x: 100, y: 350 };
        
        const verts = domain.vertices.map(v => toCanvas(v, domOrigin, scale));
        polygon(ctx, verts, COLORS.textDim);
        
        const gridPoints = buildProportionalGrid(domain, 1.0); // normalized coords
        gridPoints.forEach(p => {
            const canvasP = toCanvas(p.point, domOrigin, scale);
            dot(ctx, canvasP, COLORS.accent || COLORS.neutral, 2);
            // Label if it's an edge point
            if (p.labels[0] !== 'center') {
                label(ctx, canvasP, p.labels[0], COLORS.textDim);
            } else {
                label(ctx, canvasP, 'center', COLORS.pass);
            }
        });

        return true;
    }
});
