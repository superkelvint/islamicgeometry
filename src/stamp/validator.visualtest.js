import { registerVisualTest } from '@visual-tests/registry.js';
import { dot, label, grid, segment, COLORS, toCanvas, polygon, sectionTitle } from '@visual-tests/draw.js';
import { validateStamp } from './validator.js';
import { WALLPAPER_GROUPS } from '../wallpaperGroups/index.js';

registerVisualTest({
    id: 'stamp/validator',
    phase: 'S2',
    title: 'Stamp Validation',
    description: 'Verifies T-junction and open termination detection.',
    createdAt: '2026-03-09',
    width: 600, height: 400,
    run(ctx, { w, h }) {
        grid(ctx, w, h);

        const group = WALLPAPER_GROUPS.p4m;
        const scale = 200;
        const origin = { x: 50, y: 300 };
        const axes = group.axes.map(a => ({
            from: toCanvas(a.from, origin, scale),
            to:   toCanvas(a.to, origin, scale)
        }));

        const drawCase = (xOffset, title, segments) => {
            const o = { x: origin.x + xOffset, y: origin.y };
            sectionTitle(ctx, o.x - 30, o.y - 250, title);
            
            // Draw axes
            axes.forEach(a => {
                const start = { x: a.from.x + xOffset, y: a.from.y };
                const end = { x: a.to.x + xOffset, y: a.to.y };
                segment(ctx, start, end, COLORS.grid, 1, [2, 2]);
            });

            // Scale segments to canvas for validation/drawing
            const canvasSegs = segments.map(s => ({
                start: { x: o.x + s.start.x * scale, y: o.y + s.start.y * scale },
                end:   { x: o.x + s.end.x * scale, y: o.y + s.end.y * scale }
            }));

            canvasSegs.forEach(s => segment(ctx, s.start, s.end, COLORS.textDim, 2));

            const diagnostics = validateStamp(canvasSegs, axes, scale);
            
            diagnostics.forEach(d => {
                dot(ctx, d.point, d.type === 'T-junction' ? COLORS.fail : '#ffa500', 6);
                label(ctx, d.point, d.type);
            });

            if (diagnostics.length === 0) {
                label(ctx, { x: o.x, y: o.y - 150 }, '✅ Clean', COLORS.pass);
            }
        };

        // Case 1: Clean
        drawCase(0, 'Clean Case', [
            { start: { x: 0, y: 0 }, end: { x: 0.5, y: 0.5 } }, // Axis to Axis
            { start: { x: 0.5, y: 0.5 }, end: { x: 1, y: 0 } }  // Axis to Axis
        ]);

        // Case 2: Errors
        drawCase(300, 'Broken Case', [
            { start: { x: 0, y: 0 }, end: { x: 1, y: 0 } },      // Long segment
            { start: { x: 0.5, y: -0.2 }, end: { x: 0.5, y: 0 } }, // T-junction!
            { start: { x: 0.7, y: 0.2 }, end: { x: 0.9, y: 0.3 } } // Open termination!
        ]);

        return true;
    }
});
