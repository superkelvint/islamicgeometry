import { createMemo } from 'solid-js';
import { buildStrandGraph, extractRegions } from '../../geometry/planarGraph.js';

/**
 * Orchestrates the conversion of authored segments into a fully traversable
 * topological network, utilizing the planar graph utilities.
 */
export function createStrandNetwork(snappedSegmentsSignal, snapSignal) {
    return createMemo(() => {
        const segments = snappedSegmentsSignal();
        const snap = snapSignal();

        if (!segments || segments.length === 0) {
            return { strands: [], crossings: [], networkSegments: [], regions: [] };
        }

        // 1. Generate the sub-edges using your planar graph utility
        const networkSegments = buildStrandGraph(segments, snap);

        // 2. Group edges back into continuous Strands
        // The Interlace algorithm needs to know which edges belong to the same original line.
        const strandsMap = new Map();
        for (const edge of networkSegments) {
            if (!strandsMap.has(edge.strandId)) {
                strandsMap.set(edge.strandId, []);
            }
            strandsMap.get(edge.strandId).push(edge);
        }
        const strands = Array.from(strandsMap.values());

        // 3. Extract enclosed regions (faces) using your half-edge utility
        const regions = extractRegions(networkSegments);

        // 4. Identify Crossings for the Interlace algorithm
        // We group edges by the points they share to find where strands cross.
        const nodes = new Map(); // key: "x,y" -> value: { point, edges: [] }

        for (const edge of networkSegments) {
            const keys = [
                `${edge.start.x.toFixed(5)},${edge.start.y.toFixed(5)}`,
                `${edge.end.x.toFixed(5)},${edge.end.y.toFixed(5)}`
            ];

            keys.forEach((key, index) => {
                if (!nodes.has(key)) {
                    // Use the actual snapped object reference for the point
                    nodes.set(key, {
                        point: index === 0 ? edge.start : edge.end,
                        edges: []
                    });
                }
                nodes.get(key).edges.push(edge);
            });
        }

        // Filter nodes to find true crossings.
        // A node is a crossing if it connects edges from DIFFERENT strands.
        // (If it connects two edges from the same strand, it's just a joint on a bent line).
        const crossings = [];
        for (const node of nodes.values()) {
            const uniqueStrandsAtNode = new Set(node.edges.map(e => e.strandId));
            if (uniqueStrandsAtNode.size > 1) {

                // Interlace needs the edges ordered radially around the crossing point
                const radiallySortedEdges = [...node.edges].sort((a, b) => {
                    // Determine the vector pointing AWAY from the crossing for each edge
                    const aOther = a.start === node.point ? a.end : a.start;
                    const bOther = b.start === node.point ? b.end : b.start;

                    const angA = Math.atan2(aOther.y - node.point.y, aOther.x - node.point.x);
                    const angB = Math.atan2(bOther.y - node.point.y, bOther.x - node.point.x);
                    return angA - angB;
                });

                crossings.push({
                    point: node.point,
                    edges: radiallySortedEdges,
                    strands: Array.from(uniqueStrandsAtNode)
                });
            }
        }

        return {
            strands,
            crossings,
            networkSegments,
            regions
        };
    });
}