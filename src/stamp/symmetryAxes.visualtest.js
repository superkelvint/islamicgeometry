import { registerVisualTest } from '@visual-tests/registry.js';
import { dot, label, grid, arrow, segment, COLORS, toCanvas, polygon } from '@visual-tests/draw.js';
import { snapToAxis } from './symmetryAxes.js';
import { WALLPAPER_GROUPS } from '../wallpaperGroups/index.js';

registerVisualTest({
    id: 'stamp/symmetryAxes',
    phase: 'S1',
    title: 'Symmetry Axis Snapping',
    description: 'Verifies soft snapping of endpoints to fundamental domain symmetry axes.',
    createdAt: '2026-03-09',
    width: 400, height: 400,
    run(ctx, { w, h }) {
        grid(ctx, w, h);

        const group = WALLPAPER_GROUPS.p4m;
        const origin = { x: 100, y: 300 };
        const scale = 200;
        const snapRadius = 15;

        // Draw Domain & Axes
        const verts = group.fundamentalDomain.vertices.map(v => toCanvas(v, origin, scale));
        polygon(ctx, verts, COLORS.textDim, '#ffffff05');
        
        const axes = group.axes.map(a => ({
            from: toCanvas(a.from, origin, scale),
            to:   toCanvas(a.to, origin, scale)
        }));
        axes.forEach(a => segment(ctx, a.from, a.to, COLORS.accent || COLORS.neutral, 1, [4, 4]));

        // Test Points
        const testPoints = [
            { x: 0.45, y: 0.05 }, // Near horizontal axis
            { x: 0.48, y: 0.48 }, // Near diagonal axis
            { x: 0.20, y: 0.50 }  // Far from any axis
        ];

        testPoints.forEach((p, i) => {
            const canvasP = toCanvas(p, origin, scale);
            const snapped = snapToAxis(canvasP, axes, snapRadius);

            dot(ctx, canvasP, COLORS.textDim, 3);
            
            if (snapped) {
                arrow(ctx, canvasP, snapped.point, COLORS.pass, 2);
                dot(ctx, snapped.point, COLORS.pass, 5);
                label(ctx, snapped.point, `Snapped (axis ${snapped.axisIndex})`);
            } else {
                label(ctx, canvasP, 'No snap (too far)');
            }
        });

        label(ctx, {x: 10, y: 380}, `Snap radius: ${snapRadius}px. Dashed lines = axes.`, COLORS.textDim);

        return true;
    }
});
