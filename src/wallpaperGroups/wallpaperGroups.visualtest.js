import { registerVisualTest } from '@visual-tests/registry.js';
import { label, grid, COLORS, sectionTitle, segment, toCanvas, polygon, dot } from '@visual-tests/draw.js';
import { WALLPAPER_GROUPS } from './index.js';

registerVisualTest({
    id: 'wallpaperGroups/domains',
    phase: '4',
    title: 'Wallpaper Group Domains',
    description: 'Verifies fundamental domain triangles and symmetry axes for all groups.',
    createdAt: '2026-03-09',
    width: 800, height: 400,
    run(ctx, { w, h }) {
        grid(ctx, w, h);

        const groups = Object.entries(WALLPAPER_GROUPS);
        const scale = 150;
        
        groups.forEach(([name, group], i) => {
            const x = 50 + (i % 2) * 350;
            const y = 80 + Math.floor(i / 2) * 180;
            const origin = { x, y };

            sectionTitle(ctx, x - 30, y - 50, `${name} (folds: ${group.folds.join(',')})`);

            // Draw domain
            const verts = group.fundamentalDomain.vertices.map(v => toCanvas(v, origin, scale));
            polygon(ctx, verts, COLORS.accent || COLORS.neutral, '#ffffff05');

            // Draw and label vertices
            group.fundamentalDomain.vertices.forEach((v, idx) => {
                const p = toCanvas(v, origin, scale);
                dot(ctx, p, COLORS.strands[idx % 6]);
                label(ctx, p, `v${idx}: (${v.x.toFixed(2)}, ${v.y.toFixed(2)})`);
            });

            // Draw symmetry axes
            if (group.axes) {
                group.axes.forEach(axis => {
                    const start = toCanvas(axis.from, origin, scale);
                    const end = toCanvas(axis.to, origin, scale);
                    segment(ctx, start, end, COLORS.textDim, 1, [4, 4]);
                });
            }
        });

        return true;
    }
});
