import { describe, it, expect } from 'vitest';
import { createRoot, createSignal } from 'solid-js';
import { createInterlace } from './interlace.js';

describe('createInterlace', () => {

    it('handles empty network gracefully', () => {
        createRoot((dispose) => {
            const [network] = createSignal({ crossings: [], networkSegments: [] });
            const woven = createInterlace(network);

            expect(woven().crossings).toEqual([]);
            expect(woven().isConsistent).toBe(true);
            expect(woven().contradictions).toEqual([]);

            dispose();
        });
    });

    it('assigns opposite elevations to strands at a single crossing', () => {
        createRoot((dispose) => {
            const ptCross = { x: 0, y: 0 };

            const networkSegments = [
                // Strand A (Horizontal)
                { start: { x: -1, y: 0 }, end: ptCross, strandId: 'A' },
                { start: ptCross, end: { x: 1, y: 0 }, strandId: 'A' },
                // Strand B (Vertical)
                { start: { x: 0, y: -1 }, end: ptCross, strandId: 'B' },
                { start: ptCross, end: { x: 0, y: 1 }, strandId: 'B' }
            ];

            const crossings = [
                { point: ptCross, strands: ['A', 'B'] }
            ];

            const [network] = createSignal({ crossings, networkSegments });
            const woven = createInterlace(network);

            const result = woven();
            expect(result.isConsistent).toBe(true);

            const elevations = result.crossings[0].elevation;
            expect(elevations['A']).toBeDefined();
            expect(elevations['B']).toBeDefined();
            expect(elevations['A']).not.toBe(elevations['B']); // One over, one under

            dispose();
        });
    });

    it('alternates elevation consistently along a single strand across multiple crossings', () => {
        createRoot((dispose) => {
            // Strand A runs horizontally and crosses B at x=1, then crosses C at x=2
            const ptCross1 = { x: 1, y: 0 };
            const ptCross2 = { x: 2, y: 0 };

            const networkSegments = [
                // Strand A (Horizontal, length 3)
                { start: { x: 0, y: 0 }, end: ptCross1, strandId: 'A' },
                { start: ptCross1, end: ptCross2, strandId: 'A' },
                { start: ptCross2, end: { x: 3, y: 0 }, strandId: 'A' },

                // Strand B (Vertical, crosses A at ptCross1)
                { start: { x: 1, y: -1 }, end: ptCross1, strandId: 'B' },
                { start: ptCross1, end: { x: 1, y: 1 }, strandId: 'B' },

                // Strand C (Vertical, crosses A at ptCross2)
                { start: { x: 2, y: -1 }, end: ptCross2, strandId: 'C' },
                { start: ptCross2, end: { x: 2, y: 1 }, strandId: 'C' },
            ];

            const crossings = [
                { point: ptCross1, strands: ['A', 'B'] },
                { point: ptCross2, strands: ['A', 'C'] }
            ];

            const [network] = createSignal({ crossings, networkSegments });
            const woven = createInterlace(network);
            const result = woven();

            expect(result.isConsistent).toBe(true);
            expect(result.contradictions.length).toBe(0);

            const elevAtCross1 = result.crossings[0].elevation['A'];
            const elevAtCross2 = result.crossings[1].elevation['A'];

            // RULE 1: Strand A must alternate its own elevation between crossings
            expect(elevAtCross1).toBeDefined();
            expect(elevAtCross2).toBeDefined();
            expect(elevAtCross1).not.toBe(elevAtCross2); // 'over' then 'under' (or vice versa)

            // RULE 2: The intersecting strands (B and C) must be opposite to A at their respective crossings
            expect(result.crossings[0].elevation['B']).toBe(elevAtCross1 === 'over' ? 'under' : 'over');
            expect(result.crossings[1].elevation['C']).toBe(elevAtCross2 === 'over' ? 'under' : 'over');

            dispose();
        });
    });

});