import { describe, it, vi, expect, beforeEach } from 'vitest';
import { createRoot, createSignal } from 'solid-js';

// 1. Import the function you want to test and the dependency you want to mock
import { createSymmetryField } from './symmetryField.js';
import { groupForFold } from '../../wallpaperGroups/index.js';

// 2. Tell Vitest to hijack this module. It hoists this automatically.
vi.mock('../../wallpaperGroups/index.js', () => ({
    groupForFold: vi.fn()
}));

describe('createSymmetryField', () => {
    const dummyFramework = {
        n: () => 4,
        scale: () => 100
    };

    beforeEach(() => {
        // Clear mock history before every test
        vi.clearAllMocks();

        // 3. Use vi.mocked() to cleanly set the return value for the imported function
        vi.mocked(groupForFold).mockReturnValue({
            symmetryOps: [
                { rotate: 0, reflect: false },
                { rotate: 90, reflect: false }
            ],
            latticeVectors: (scale) => [
                { x: scale * 2, y: 0 },
                { x: 0, y: scale * 2 }
            ]
        });
    });

    it('returns empty array if network is empty', () => {
        createRoot((dispose) => {
            const [woven] = createSignal({});
            const [network] = createSignal({ networkSegments: [] });
            const [size] = createSignal({ width: 800, height: 600 });

            const field = createSymmetryField(woven, network, dummyFramework, size);

            expect(field()).toEqual([]);
            dispose();
        });
    });

    it('applies point group symmetries (local assembly)', () => {
        createRoot((dispose) => {
            const [network] = createSignal({
                networkSegments: [{ start: { x: 0, y: 0 }, end: { x: 10, y: 10 }, strandId: 's1' }]
            });
            const [size] = createSignal({ width: 0, height: 0 });
            const [woven] = createSignal({});

            const field = createSymmetryField(woven, network, dummyFramework, size);
            const segments = field();

            // Bound is Math.ceil(0/100)+1 = 1, so loops run from -1 to 1 (3 steps X, 3 steps Y = 9 cells)
            // 9 cells * 2 symmetry ops * 1 segment = 18 total segments
            expect(segments.length).toBe(18);

            dispose();
        });
    });

    it('tiles the pattern across the requested canvas bounds', () => {
        createRoot((dispose) => {
            const [network] = createSignal({
                networkSegments: [{ start: { x: 50, y: 50 }, end: { x: 100, y: 100 }, strandId: 's1' }]
            });
            const [size] = createSignal({ width: 800, height: 800 });
            const [woven] = createSignal({});

            const field = createSymmetryField(woven, network, dummyFramework, size);
            const segments = field();

            // boundX = Math.ceil(800/100)+1 = 9
            // loops run from -9 to 9 (19 steps X, 19 steps Y = 361 translation cells)
            // 361 cells * 2 symmetry ops * 1 base segment = 722 segments
            expect(segments.length).toBe(722);

            const translatedFarPositive = segments.some(seg => seg.start.x > 800 && seg.start.y > 800);
            const translatedFarNegative = segments.some(seg => seg.start.x < -800 && seg.start.y < -800);

            expect(translatedFarPositive).toBe(true);
            expect(translatedFarNegative).toBe(true);

            dispose();
        });
    });
});