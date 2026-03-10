import { describe, it, test, expect, vi, beforeEach } from 'vitest';
import { createRoot, createSignal } from 'solid-js';

// 1. Statically import what you are testing
import { createStrandNetwork } from './strandNetwork.js';

// 2. Statically import the dependencies you are mocking
import { buildStrandGraph, extractRegions } from '../../geometry/planarGraph.js';

// 3. Tell Vitest to mock the file (Vitest automatically hoists this)
vi.mock('../../geometry/planarGraph.js', () => ({
    buildStrandGraph: vi.fn(),
    extractRegions: vi.fn(),
}));

// ───────────────────────────────────────────────────────────────────────────

describe('createStrandNetwork', () => {
    // A dummy snap grid that just returns the point it's given
    const dummySnap = { add: (p) => p };

    beforeEach(() => {
        // Clear mock history between tests
        vi.clearAllMocks();
    });

    it('handles empty segments gracefully', () => {
        createRoot((dispose) => {
            const [segments] = createSignal([]);
            const [snap]     = createSignal(dummySnap);

            const network = createStrandNetwork(segments, snap);

            expect(network().strands).toEqual([]);
            expect(network().crossings).toEqual([]);
            expect(network().networkSegments).toEqual([]);
            expect(network().regions).toEqual([]);

            dispose();
        });
    });

    it('groups edges into continuous strands', () => {
        createRoot((dispose) => {
            const mockEdges = [
                { start: { x: 0, y: 0 }, end: { x: 1, y: 1 }, strandId: 's1' },
                { start: { x: 1, y: 1 }, end: { x: 2, y: 2 }, strandId: 's1' },
                { start: { x: 0, y: 2 }, end: { x: 2, y: 0 }, strandId: 's2' }
            ];

            // 4. Use vi.mocked() to set the return values
            vi.mocked(buildStrandGraph).mockReturnValue(mockEdges);
            vi.mocked(extractRegions).mockReturnValue([]);

            const [segments] = createSignal([{ /* dummy input */ }]);
            const [snap]     = createSignal(dummySnap);

            const network = createStrandNetwork(segments, snap);

            expect(network().strands.length).toBe(2);
            expect(network().strands[0].length).toBe(2); // 's1'
            expect(network().strands[1].length).toBe(1); // 's2'

            dispose();
        });
    });

    it('identifies true crossings and ignores same-strand joints', () => {
        createRoot((dispose) => {
            const ptA     = { x: 0,  y: 0 };
            const ptJoint = { x: 5,  y: 5 }; // Only strand 's1' bends here
            const ptCross = { x: 10, y: 0 }; // 's1' and 's2' meet here
            const ptB     = { x: 15, y: 5 };

            const mockEdges = [
                { start: ptA,     end: ptJoint, strandId: 's1' },
                { start: ptJoint, end: ptCross, strandId: 's1' },
                { start: ptB,     end: ptCross, strandId: 's2' }
            ];

            vi.mocked(buildStrandGraph).mockReturnValue(mockEdges);
            vi.mocked(extractRegions).mockReturnValue([]);

            const [segments] = createSignal([{ /* dummy input */ }]);
            const [snap]     = createSignal(dummySnap);

            const network  = createStrandNetwork(segments, snap);
            const crossings = network().crossings;

            expect(crossings.length).toBe(1);
            expect(crossings[0].point).toBe(ptCross);
            expect(crossings[0].strands).toContain('s1');
            expect(crossings[0].strands).toContain('s2');

            dispose();
        });
    });

    it('maintains SolidJS reactivity when segments change', () => {
        createRoot((dispose) => {
            const mockEdgesInitial = [
                { start: { x: 0, y: 0 }, end: { x: 1, y: 1 }, strandId: 's1' }
            ];
            const mockEdgesUpdated = [
                { start: { x: 0, y: 0 }, end: { x: 1, y: 1 }, strandId: 's1' },
                { start: { x: 1, y: 1 }, end: { x: 2, y: 2 }, strandId: 's2' }
            ];

            vi.mocked(buildStrandGraph).mockReturnValue(mockEdgesInitial);
            vi.mocked(extractRegions).mockReturnValue([]);

            const [segments, setSegments] = createSignal([{ id: 1 }]);
            const [snap]                  = createSignal(dummySnap);

            const network = createStrandNetwork(segments, snap);

            expect(network().networkSegments.length).toBe(1);

            // Trigger reactive update
            vi.mocked(buildStrandGraph).mockReturnValue(mockEdgesUpdated);
            setSegments([{ id: 1 }, { id: 2 }]);

            expect(network().networkSegments.length).toBe(2);

            dispose();
        });
    });
});