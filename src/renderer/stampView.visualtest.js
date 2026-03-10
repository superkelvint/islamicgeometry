import { createSignal } from 'solid-js';
import { registerVisualTest } from '@visual-tests/registry.js';
import { grid as drawGrid, sectionTitle } from '@visual-tests/draw.js';
import { attachStampView } from './stampView.js';
import { WALLPAPER_GROUPS } from '../wallpaperGroups/index.js';
import { clipToFundamentalDomain } from '../geometry/clip.js';

registerVisualTest({
    id: 'renderer/stampView',
    phase: '9',
    title: 'Stamp View Renderer',
    description: 'Verifies the rendering of all stamp layers: domain sliver, symmetry axes, suggested/authored segments, and diagnostics.',
    createdAt: '2026-03-09',
    width: 800, height: 600,
    solid: true, // Enable SolidJS root for createEffect
    run(ctx, { w, h }) {
        const canvas = ctx.canvas;

        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, 0, w, h);
        drawGrid(ctx, w, h);

        const renderPanel = (centerX, centerY, title, config) => {
            const panelSize = 250;
            const x = centerX - panelSize / 2;
            const y = centerY - panelSize / 2;

            ctx.save();
            ctx.strokeStyle = '#222';
            ctx.strokeRect(x, y, panelSize, panelSize);
            sectionTitle(ctx, centerX, y - 15, title);

            const mockCanvas = {
                getContext: () => {
                    const subCtx = canvas.getContext('2d');
                    return {
                        ...subCtx,
                        clearRect: () => {},
                        save: () => subCtx.save(),
                        restore: () => subCtx.restore(),
                        // Move origin to panel center
                        translate: (tx, ty) => subCtx.translate(x + tx, y + ty),

                        beginPath: (...args) => subCtx.beginPath(...args),
                        moveTo: (...args) => subCtx.moveTo(...args),
                        lineTo: (...args) => subCtx.lineTo(...args),
                        closePath: (...args) => subCtx.closePath(...args),
                        fill: (...args) => subCtx.fill(...args),
                        stroke: (...args) => subCtx.stroke(...args),
                        arc: (...args) => subCtx.arc(...args),
                        clip: (...args) => subCtx.clip(...args),
                        setLineDash: (...args) => subCtx.setLineDash(...args),
                        fillText: (...args) => subCtx.fillText(...args),
                        get fillStyle() { return subCtx.fillStyle; },
                        set fillStyle(v) { subCtx.fillStyle = v; },
                        get strokeStyle() { return subCtx.strokeStyle; },
                        set strokeStyle(v) { subCtx.strokeStyle = v; },
                        get lineWidth() { return subCtx.lineWidth; },
                        set lineWidth(v) { subCtx.lineWidth = v; },
                        get font() { return subCtx.font; },
                        set font(v) { subCtx.font = v; },
                    };
                },
                width: panelSize,
                height: panelSize,
                getBoundingClientRect: () => ({ left: 0, top: 0 }),
                addEventListener: () => {},
            };

            const scaleValue = config.scale || 100;
            const [scale] = createSignal(scaleValue);
            const group = WALLPAPER_GROUPS[config.group || 'p4m'];

            const prepareSegments = (segs) => {
                if (!segs) return [];
                const scaled = segs.map(s => ({
                    ...s,
                    start: { x: s.start.x * scaleValue, y: s.start.y * scaleValue },
                    end:   { x: s.end.x   * scaleValue, y: s.end.y   * scaleValue }
                }));
                return clipToFundamentalDomain(scaled, group.fundamentalDomain, scaleValue);
            };

            const editor = {
                suggestedSegments: () => prepareSegments(config.suggested),
                authoredSegments:  () => prepareSegments(config.authored),
                scaledAxes: () => group.axes.map(a => ({
                    from: { x: a.from.x * scale(), y: a.from.y * scale() },
                    to:   { x: a.to.x   * scale(), y: a.to.y   * scale() },
                })),
                proportionalGrid: () => (config.grid || []).map(g => ({
                    ...g,
                    point: { x: g.point.x * scaleValue, y: g.point.y * scaleValue }
                })),
                diagnostics: () => (config.diagnostics || []).map(d => ({
                    ...d,
                    point: { x: d.point.x * scaleValue, y: d.point.y * scaleValue }
                })),
                snapEndpoint: (pt) => ({ point: pt, label: null, snapped: false }),
                claimSegment: () => {},
                addSegment: () => {},
                moveEndpoint: () => ({ point: {x:0, y:0}, label: null, snapped: false }),
            };

            attachStampView(mockCanvas, editor, group, scale);
            ctx.restore();
        };

        // 1. Basic p4m domain (square)
        renderPanel(200, 160, '1. p4m Domain', {
            group: 'p4m',
            scale: 100
        });

        // 2. Suggestions (d10) - more robust coordinates
        renderPanel(600, 160, '2. d10 Suggestions', {
            group: 'd10',
            scale: 120,
            suggested: [
                { start: { x: 0.1, y: 0.05 }, end: { x: 0.9, y: 0.05 } },
                { start: { x: 0.5, y: 0 },    end: { x: 0.8, y: 0.2 } }
            ]
        });

        // 3. Authored + Diagnostics (p6m)
        renderPanel(200, 440, '3. Authored + Diagnostics', {
            group: 'p6m',
            scale: 100,
            authored: [
                { start: { x: 0.2, y: 0.1 }, end: { x: 0.6, y: 0.3 } }
            ],
            diagnostics: [
                { point: { x: 0.6, y: 0.3 }, type: 'open-termination', message: 'Ends in space' }
            ]
        });

        // 4. Proportional Grid (p4m)
        renderPanel(600, 440, '4. Proportional Grid', {
            group: 'p4m',
            scale: 100,
            grid: [
                { point: { x: 0.382, y: 0.1 }, labels: ['φ⁻¹'] },
                { point: { x: 0.707, y: 0.2 }, labels: ['√2/2'] }
            ]
        });

        return true;
    }
});
