import { createMemo } from 'solid-js';

/**
 * Calculates the alternating over/under elevations for all strands at every crossing.
 * * @param {Function} networkSignal - The reactive memo from createStrandNetwork
 * @returns {Object} Reactive memo containing { crossings, isConsistent, contradictions }
 */
export function createInterlace(networkSignal) {
    return createMemo(() => {
        const { crossings, networkSegments } = networkSignal();

        if (!crossings || crossings.length === 0) {
            return { crossings: [], isConsistent: true, contradictions: [] };
        }

        // A fast string key generator for exact point matching (since they are already snapped)
        const ptKey = (p) => `${p.x.toFixed(5)},${p.y.toFixed(5)}`;

        // Map points to their crossing index for fast lookup
        const pointToCrossingIdx = new Map(
            crossings.map((c, i) => [ptKey(c.point), i])
        );

        // Group edges by their endpoints to traverse the graph
        const nodeEdges = new Map();
        networkSegments.forEach(edge => {
            const k1 = ptKey(edge.start);
            const k2 = ptKey(edge.end);
            if (!nodeEdges.has(k1)) nodeEdges.set(k1, []);
            if (!nodeEdges.has(k2)) nodeEdges.set(k2, []);
            nodeEdges.get(k1).push(edge);
            nodeEdges.get(k2).push(edge);
        });

        // ── 1. Build Adjacency Map ────────────────────────────────────────────────
        // For every crossing, find the *next* crossing along each strand.
        // crossingAdjacency[crossingIdx][strandId] = [adjacentCrossingIdx1, ...]
        const crossingAdjacency = crossings.map(() => ({}));

        for (let i = 0; i < crossings.length; i++) {
            const startKey = ptKey(crossings[i].point);

            crossings[i].strands.forEach(strandId => {
                crossingAdjacency[i][strandId] = [];

                // Get the initial edges radiating from this crossing for this strand
                const edgesAtCrossing = (nodeEdges.get(startKey) || []).filter(e => e.strandId === strandId);

                edgesAtCrossing.forEach(startEdge => {
                    let prevKey = startKey;
                    let currEdge = startEdge;
                    // Figure out which direction we are walking
                    let currKey = ptKey(currEdge.start) === prevKey ? ptKey(currEdge.end) : ptKey(currEdge.start);

                    // Walk along the edges of this strand until we hit another crossing
                    while (currKey) {
                        if (pointToCrossingIdx.has(currKey) && pointToCrossingIdx.get(currKey) !== i) {
                            // We hit another crossing! Link them.
                            crossingAdjacency[i][strandId].push(pointToCrossingIdx.get(currKey));
                            break;
                        }

                        // Otherwise, it's just a joint. Find the next edge continuing the strand.
                        const edgesAtJoint = (nodeEdges.get(currKey) || []).filter(e => e.strandId === strandId && e !== currEdge);
                        if (edgesAtJoint.length === 1) {
                            currEdge = edgesAtJoint[0];
                            prevKey = currKey;
                            currKey = ptKey(currEdge.start) === prevKey ? ptKey(currEdge.end) : ptKey(currEdge.start);
                        } else {
                            // Strand ends prematurely, break loop
                            break;
                        }
                    }
                });
            });
        }

        // ── 2. Assign Elevations via BFS ──────────────────────────────────────────
        const elevations = crossings.map(() => ({})); // crossingIdx -> { strandId: 'over'|'under' }
        const contradictions = [];
        const queue = [];

        for (let i = 0; i < crossings.length; i++) {
            // Skip if this crossing is already processed (from a previous BFS component)
            if (Object.keys(elevations[i]).length > 0) continue;

            // Seed the traversal with the first strand at this crossing
            const firstStrand = crossings[i].strands[0];
            queue.push({ crossingIdx: i, strandId: firstStrand, elev: 'over' });

            while (queue.length > 0) {
                const { crossingIdx, strandId, elev } = queue.shift();
                const currentElevs = elevations[crossingIdx];

                // Check for conflicts if already assigned
                if (currentElevs[strandId]) {
                    if (currentElevs[strandId] !== elev) {
                        if (!contradictions.some(c => c.crossingId === crossingIdx)) {
                            contradictions.push({ crossingId: crossingIdx, strands: crossings[crossingIdx].strands });
                        }
                    }
                    continue;
                }

                // Assign the elevation
                currentElevs[strandId] = elev;
                const oppositeElev = elev === 'over' ? 'under' : 'over';

                // 2A. Assign opposite elevation to all OTHER strands at this crossing
                crossings[crossingIdx].strands.forEach(otherStrand => {
                    if (otherStrand !== strandId) {
                        if (!currentElevs[otherStrand]) {
                            currentElevs[otherStrand] = oppositeElev;

                            // Propagate the flip: The next crossing on 'otherStrand' must flip back to 'elev'
                            const neighbors = crossingAdjacency[crossingIdx][otherStrand] || [];
                            neighbors.forEach(nIdx => {
                                queue.push({ crossingIdx: nIdx, strandId: otherStrand, elev: elev });
                            });
                        } else if (currentElevs[otherStrand] !== oppositeElev) {
                            if (!contradictions.some(c => c.crossingId === crossingIdx)) {
                                contradictions.push({ crossingId: crossingIdx, strands: crossings[crossingIdx].strands });
                            }
                        }
                    }
                });

                // 2B. Propagate the flip to neighbors on THIS strand
                const neighbors = crossingAdjacency[crossingIdx][strandId] || [];
                neighbors.forEach(nIdx => {
                    queue.push({ crossingIdx: nIdx, strandId, elev: oppositeElev });
                });
            }
        }

        // ── 3. Package Results ────────────────────────────────────────────────────
        const crossingsWithElevation = crossings.map((c, i) => ({
            ...c,
            elevation: elevations[i]
        }));

        return {
            crossings: crossingsWithElevation,
            isConsistent: contradictions.length === 0,
            contradictions
        };
    });
}