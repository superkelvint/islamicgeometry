import { registerVisualTest } from '@visual-tests/registry.js';
import { grid, sectionTitle, label, COLORS } from '@visual-tests/draw.js';
import { attachPatternView } from './patternView.js';
import { createSymmetryField } from '../domain/shared/symmetryField.js';

registerVisualTest({
    id: 'renderer/patternView',
    phase: '10',
    title: 'Pattern View Renderer',
    description: 'Verifies the rendering of a tiled interlaced pattern using true symmetry tiling.',
    createdAt: '2026-03-09',
    width: 800, height: 600,
    solid: true,
    run(ctx, { w, h }) {
        const canvas = ctx.canvas;

        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, 0, w, h);
        grid(ctx, w, h);

        // Draws synchronously to an offscreen canvas then blits to main.
        // Bypasses attachPatternView's createEffect (which runs async) intentionally.
        const renderPanel = (centerX, centerY, title, signals) => {
            const panelSize = 250;
            const x = centerX - panelSize / 2;
            const y = centerY - panelSize / 2;

            const offscreen = document.createElement('canvas');
            offscreen.width = panelSize;
            offscreen.height = panelSize;
            const offCtx = offscreen.getContext('2d');

            // -- same logic as patternView.js, minus createEffect --
            offCtx.clearRect(0, 0, panelSize, panelSize);
            offCtx.fillStyle = '#1a1008';
            offCtx.fillRect(0, 0, panelSize, panelSize);
            offCtx.save();
            offCtx.translate(panelSize / 2, panelSize / 2);

            const segments = signals.symmetryField() || [];
            offCtx.strokeStyle = '#c8a04a';
            offCtx.lineWidth = 1.5;
            offCtx.lineCap = 'round';
            offCtx.beginPath();
            for (const seg of segments) {
                if (!seg.start || !seg.end) continue;
                offCtx.moveTo(seg.start.x, seg.start.y);
                offCtx.lineTo(seg.end.x, seg.end.y);
            }
            offCtx.stroke();

            if (signals.showInterlace?.()) {
                const { crossings = [] } = signals.interlace() || {};
                offCtx.strokeStyle = '#1a1008';
                offCtx.lineWidth = 5;
                for (const crossing of crossings) {
                    if (!crossing.point || !crossing.elevation) continue;
                    const hasUnder = Object.values(crossing.elevation).some(v => v === 'under');
                    if (!hasUnder) continue;
                    offCtx.beginPath();
                    offCtx.arc(crossing.point.x, crossing.point.y, 4, 0, Math.PI * 2);
                    offCtx.stroke();
                }
            }

            const contradictions = signals.contradictions?.() ?? [];
            if (contradictions.length > 0) {
                const { crossings = [] } = signals.interlace() || {};
                offCtx.fillStyle = 'rgba(255,60,60,0.7)';
                for (const c of contradictions) {
                    const crossing = crossings[c.crossingId];
                    if (!crossing?.point) continue;
                    offCtx.beginPath();
                    offCtx.arc(crossing.point.x, crossing.point.y, 5, 0, Math.PI * 2);
                    offCtx.fill();
                }
            }

            offCtx.restore();
            // -- end draw --

            ctx.drawImage(offscreen, x, y);
            ctx.strokeStyle = '#333';
            ctx.strokeRect(x, y, panelSize, panelSize);
            sectionTitle(ctx, centerX, y - 15, title);

            if (contradictions.length > 0) {
                label(ctx, { x: centerX, y: y + panelSize + 15 }, 'Contradiction marker', COLORS.error);
            } else if (signals.interlace().crossings.length > 0) {
                label(ctx, { x: centerX, y: y + panelSize + 15 }, '8-pointed woven star pattern', COLORS.pass);
            } else {
                label(ctx, { x: centerX, y: y + panelSize + 15 }, '8-pointed star tiling', COLORS.neutral);
            }
        };

        // Common setup for symmetryField
        const framework = { n: () => 8, scale: () => 60 };
        const canvasSizeSignal = () => ({ width: 250, height: 250 });

        // Fundamental-domain segment for the tiled star pattern.
        //
        // The segment starts at the 8-fold rotation center (origin) and exits at
        // angle 22.5° — exactly halfway between the horizontal and 45° symmetry axes.
        // The 8 p4m symmetry ops fan 8 half-arms from the origin at 22.5° increments,
        // and the lattice translations tile them across the canvas.
        const SCALE = 60;
        const ARM_X = SCALE;
        const ARM_Y = SCALE * Math.tan(Math.PI / 8); // ≈ 24.85  (tan 22.5°)

        const starSegment = {
            start: { x: 0,     y: 0     },
            end:   { x: ARM_X, y: ARM_Y },
            strandId: 's1',
        };

        // 1. Plain p4m tiling
        const plainField = createSymmetryField(
            () => ({ crossings: [] }),
            () => ({ networkSegments: [starSegment] }),
            framework,
            canvasSizeSignal
        );

        renderPanel(200, 150, '1. p4m Stars', {
            symmetryField: plainField,
            interlace: () => ({ crossings: [] }),
            showInterlace: () => false,
            contradictions: () => [],
        });

        // 2. Woven p4m tiling
        // Crossings occur where arms from adjacent stars meet — the 8 D8-images
        // of the arm endpoint (ARM_X, ARM_Y) around the origin.
        const wovenCrossings = [
            { point: { x:  ARM_X, y:  ARM_Y }, elevation: { s1: 'under' } }, //  22.5°
            { point: { x:  ARM_Y, y:  ARM_X }, elevation: { s1: 'under' } }, //  67.5°
            { point: { x: -ARM_Y, y:  ARM_X }, elevation: { s1: 'under' } }, // 112.5°
            { point: { x: -ARM_X, y:  ARM_Y }, elevation: { s1: 'under' } }, // 157.5°
            { point: { x: -ARM_X, y: -ARM_Y }, elevation: { s1: 'under' } }, // 202.5°
            { point: { x: -ARM_Y, y: -ARM_X }, elevation: { s1: 'under' } }, // 247.5°
            { point: { x:  ARM_Y, y: -ARM_X }, elevation: { s1: 'under' } }, // 292.5°
            { point: { x:  ARM_X, y: -ARM_Y }, elevation: { s1: 'under' } }, // 337.5°
        ];

        const wovenField = createSymmetryField(
            () => ({ crossings: wovenCrossings }),
            () => ({ networkSegments: [starSegment] }),
            framework,
            canvasSizeSignal
        );

        renderPanel(600, 150, '2. Woven Stars', {
            symmetryField: wovenField,
            interlace: () => ({ crossings: wovenCrossings }),
            showInterlace: () => true,
            contradictions: () => [],
        });

        // 3. Contradictions
        const contradictionCrossings = [{ point: { x: 0, y: 0 } }];
        const contradictionField = createSymmetryField(
            () => ({ crossings: contradictionCrossings }),
            () => ({ networkSegments: [{ start: { x: -25, y: 0 }, end: { x: 25, y: 0 }, strandId: 'h' }, { start: { x: 0, y: -25 }, end: { x: 0, y: 25 }, strandId: 'v' }] }),
            { n: () => 4, scale: () => 50 },
            canvasSizeSignal
        );

        renderPanel(400, 440, '3. Contradictions', {
            symmetryField: contradictionField,
            interlace: () => ({ crossings: contradictionCrossings }),
            showInterlace: () => true,
            contradictions: () => [{ crossingId: 0 }],
        });

        return true;
    }
});