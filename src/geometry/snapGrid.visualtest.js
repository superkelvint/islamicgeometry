import { registerVisualTest } from '@visual-tests/registry.js';
import { dot, label, grid, annotate, COLORS } from '@visual-tests/draw.js';
import { createSnapGrid } from './snapGrid.js';

registerVisualTest({
    id: 'geometry/snapGrid',
    phase: '1',
    title: 'Snap Grid Deduplication',
    description: 'Verifies that points within the threshold collapse to a single canonical reference.',
    createdAt: '2026-03-09',
    width: 400, height: 400,
    run(ctx, { w, h }) {
        grid(ctx, w, h);
        
        const snap = createSnapGrid(15); // Large threshold for visibility (15px)
        const rawPoints = [];
        const clusters = [
            { x: 100, y: 100 },
            { x: 300, y: 150 },
            { x: 150, y: 300 }
        ];

        // Generate near-duplicate points around each cluster center
        clusters.forEach((c, clusterIdx) => {
            rawPoints.push(c);
            for (let i = 0; i < 5; i++) {
                rawPoints.push({
                    x: c.x + (Math.random() - 0.5) * 20,
                    y: c.y + (Math.random() - 0.5) * 20,
                    clusterIdx
                });
            }
        });

        // Draw original raw points as small dim dots
        rawPoints.forEach(p => {
            dot(ctx, p, COLORS.textDim, 2);
        });

        // Add to snap grid and draw canonical results
        const canonicalPoints = new Set();
        rawPoints.forEach(p => {
            const canonical = snap.add(p);
            canonicalPoints.add(canonical);
            
            // Draw a faint line connecting raw point to its canonical center
            if (p !== canonical) {
                ctx.strokeStyle = COLORS.grid;
                ctx.setLineDash([2, 4]);
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(canonical.x, canonical.y);
                ctx.stroke();
                ctx.setLineDash([]);
            }
        });

        // Draw the resulting canonical points
        Array.from(canonicalPoints).forEach((p, i) => {
            dot(ctx, p, COLORS.strands[i % 6], 6);
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1;
            ctx.stroke();
            annotate(ctx, p, [`Canonical`, `x:${p.x.toFixed(0)} y:${p.y.toFixed(0)}`]);
        });

        label(ctx, {x: 10, y: 380}, 'Small dots: raw input | Large circles: canonical result', COLORS.textDim);

        return canonicalPoints.size === clusters.length;
    }
});
