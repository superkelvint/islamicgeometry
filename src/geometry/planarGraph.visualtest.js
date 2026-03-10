import { registerVisualTest } from '@visual-tests/registry.js';
import { dot, label, grid, annotate, COLORS, sectionTitle, segment, polygon } from '@visual-tests/draw.js';
import { findAllCrossings, buildStrandGraph, extractRegions } from './planarGraph.js';
import { createSnapGrid } from './snapGrid.js';

registerVisualTest({
    id: 'geometry/planarGraph',
    phase: '5A-C',
    title: 'Planar Graph & Regions',
    description: 'Verifies crossing collapse, strand identity, and region extraction.',
    createdAt: '2026-03-09',
    width: 900, height: 400,
    run(ctx, { w, h }) {
        grid(ctx, w, h);

        const snap = createSnapGrid(5);
        
        // 5A: Crossing Collapse
        sectionTitle(ctx, 20, 30, '5A: Crossing Collapse');
        const oA = { x: 150, y: 150 };
        const segsA = [
            { start: { x: -80, y: 0 }, end: { x: 80, y: 0 } },
            { start: { x: 0, y: -80 }, end: { x: 0, y: 80 } },
            { start: { x: -60, y: -60 }, end: { x: 60, y: 60 } } // Almost coincident at center
        ];
        
        segsA.forEach(s => segment(ctx, {x:oA.x+s.start.x, y:oA.y+s.start.y}, {x:oA.x+s.end.x, y:oA.y+s.end.y}, COLORS.textDim));
        const crossings = findAllCrossings(segsA, snap);
        crossings.forEach(p => {
            const cp = { x: oA.x + p.x, y: oA.y + p.y };
            dot(ctx, cp, COLORS.pass, 6);
            label(ctx, cp, 'Collapse');
        });

        // 5B: Strand Identity
        sectionTitle(ctx, 320, 30, '5B: Strand Identity');
        const oB = { x: 450, y: 150 };
        const segsB = [
            { start: { x: -80, y: -40 }, end: { x: 80, y: 40 }, strandId: 0 },
            { start: { x: -80, y: 40 },  end: { x: 80, y: -40 }, strandId: 1 },
            { start: { x: 0, y: -80 },    end: { x: 0, y: 80 },    strandId: 2 }
        ];

        const strandEdges = buildStrandGraph(segsB, snap);
        strandEdges.forEach(e => {
            const start = { x: oB.x + e.start.x, y: oB.y + e.start.y };
            const end = { x: oB.x + e.end.x, y: oB.y + e.end.y };
            segment(ctx, start, end, COLORS.strands[e.strandId % 6], 3);
            dot(ctx, start, COLORS.textDim, 2);
            dot(ctx, end, COLORS.textDim, 2);
        });
        label(ctx, {x: 320, y: 280}, 'Colors show preserved strandId across crossings', COLORS.textDim);

        // 5C: Region Extraction
        sectionTitle(ctx, 620, 30, '5C: Region Extraction');
        const oC = { x: 750, y: 150 };
        
        // Use a triangle with a bisector to create two regions
        const segsC = [
            { start: { x: -60, y: 40 },  end: { x: 60, y: 40 } },
            { start: { x: 60, y: 40 },   end: { x: 0, y: -60 } },
            { start: { x: 0, y: -60 },   end: { x: -60, y: 40 } },
            { start: { x: 0, y: -60 },   end: { x: 0, y: 40 } }  // Vertical bisector
        ];

        const strandEdgesC = buildStrandGraph(segsC, snap);
        const regions = extractRegions(strandEdgesC);
        
        // Draw input segments for 5C faintly
        strandEdgesC.forEach(e => {
            const start = { x: oC.x + e.start.x, y: oC.y + e.start.y };
            const end = { x: oC.x + e.end.x, y: oC.y + e.end.y };
            segment(ctx, start, end, COLORS.textDim, 1);
        });

        regions.forEach((face, i) => {
            const verts = face.vertices.map(v => ({ x: oC.x + v.x, y: oC.y + v.y }));
            polygon(ctx, verts, COLORS.pass, COLORS.strands[i % 6] + '44');
            
            // Label area in center
            const avg = face.vertices.reduce((acc, v) => ({ x: acc.x + v.x, y: acc.y + v.y }), {x:0, y:0});
            const center = { x: oC.x + avg.x / face.vertices.length, y: oC.y + avg.y / face.vertices.length };
            annotate(ctx, center, [`Face ${i}`, `Area: ${Math.abs(face.area).toFixed(0)}`]);
        });

        return crossings.length > 0 && strandEdges.length > 0 && regions.length > 0;
    }
});
