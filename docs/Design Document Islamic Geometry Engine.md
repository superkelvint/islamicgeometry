# Design Document: Islamic Geometry Engine

## Implementation Guide for SolidJS

------

# 1. Overview and Philosophy

This document describes exactly what to build, in what order, and how to build it. It is written for a junior engineer who understands JavaScript and has basic familiarity with reactive UI frameworks.

## The Core Idea in Plain English

We are building a tool for artists who work in the Islamic geometric tradition. The artist's creative process moves from macro to micro:

1. **Macro** — choose a symmetry tradition (10-fold Mamluk, 6-fold Persian, 8-fold Abbasid). This constrains everything downstream.
2. **Meso** — navigate the design space within that tradition using parameters (contact angle, step value). Find the general character of the pattern.
3. **Micro** — refine the specific geometry of the fundamental unit (the stamp) using direct manipulation and proportional relationships.

The tool must serve all three levels. It must never force the artist to think at the wrong level of abstraction for what they are doing.

## How We Think About This Problem (Scope & Vision)

This engine is designed to be a bridge between the mathematical purity of Islamic geometric traditions and the pragmatic needs of a working artist.

**Our Core Philosophy:**
- **Math as a Medium, Not a Master:** We use precise computational geometry (spatial grids, planar graphs, wallpaper groups) to ensure the patterns are mathematically sound and tile seamlessly. However, the math must remain invisible downstream. The interface should feel like drafting, not programming.
- **Immediate Visual Feedback:** Every micro-edit must instantly reflect in the macro-pattern. The artist should inhabit a state of flow, making local decisions while observing global consequences in real time.
- **Rooted in Tradition:** We prioritize historical accuracy and traditional construction methods (Hankin, Circle/Rosette) over arbitrary generative noise. The tools provided—like proportional soft-snapping to φ, √2, √3—are the digital equivalent of the artist's compass and straightedge.

**What This Tool Is Not:**
- **Not a General-Purpose Vector Editor:** We are not building Adobe Illustrator or AutoCAD. If a feature does not directly serve the creation of symmetric Islamic geometric patterns, it does not belong here.
- **Not a Fully Automated Generator:** We reject the "click a button to get art" model. The system provides mathematically sound starting points (blue suggestions), but the final tapestry is fundamentally authored and refined by the human artist (gold edits).
- **Not an Aperiodic Tiling Engine (Yet):** While we approximate 10-fold symmetry using specialized domains, true Penrose or generalized aperiodic tilings are beyond the initial scope. Our focus is strictly on classical periodic wallpaper groups (p4m, p6m, p3m1) and their historical applications.

## Key Abstractions & Mental Models

If you are new to Islamic geometry, understanding these concepts is crucial before reading the rest of the architecture:

- **The Fundamental Domain (The "Stamp"):** Imagine cutting a tiny wedge out of a larger pattern, such that if you apply a specific set of mirrors and rotations (a wallpaper group), that wedge perfectly reconstructs the entire infinite pattern. This wedge is the *fundamental domain*. The artist never draws the whole pattern; they only draw inside this wedge.
- **Symmetry Group / Wallpaper Group:** The mathematical rulebook that defines how the "Stamp" is copied, mirrored, and rotated to fill the canvas. Changing from a 6-fold group to an 8-fold group fundamentally changes the grid and allowable angles.
- **Strand & Crossing (Interlacing):** Islamic patterns aren't just flat polygons; they are woven ribbons. Where two lines intersect, one must go "over" and the other "under." The computational graph tracks these lines as "strands" and intersections as "crossings" to automatically calculate the over/under topology.
- **Contact Angle:** In traditional Hankin methods, this refers to the fixed angle at which a pattern line reflects off the edge of the underlying polygonal framework. It determines whether the resulting star is "tight" (sharp points) or "open" (resembling a rosette).
- **Proportional Geometry:** Islamic geometric art does not use arbitrary floating-point numbers like "width = 10.5". It relies on sacred proportions derived from circles and straightedges: √2, √3, the Golden Ratio (φ). Our grid system snaps coordinates to these precise irrational ratios.

## The Two-Canvas Interface

The screen is always divided into two live views:

**The Stamp** (smaller, left): the fundamental domain — the minimal geometric unit from which the entire pattern is kaleidoscopically derived. This is where the artist draws. It shows symmetry axes, a proportional grid, and the segments the artist has authored. It is interactive.

**The Pattern** (larger, right): the full tiling, rendered with interlacing and symmetry applied. This is where the artist sees consequences. It is read-only.

Both views are always visible. There is no mode switch. Every edit in the stamp propagates to the pattern in real time. The artist makes local decisions and sees global consequences simultaneously.

This is not a feature. It is the fundamental interaction model of the tool.

## The Generator's Role

The Hankin method and the circle method are not primary construction tools — they are **stamp pre-populators**. When the artist selects a preset or adjusts a contact angle, the generator computes a suggested set of segments and places them in the stamp as a starting point. Those segments are rendered in a distinct visual style (faint blue) to indicate they are suggestions, not authorial decisions.

The moment the artist touches a segment — moves an endpoint, adds a new segment, snaps to a proportion — that segment becomes theirs (rendered gold). The generator is no longer in the loop for that segment. The stamp is the truth. The generators are convenient starting points.

## Two Construction Methods, One Pipeline

Both the Hankin method and the circle and compass method produce `Family<Segment>` that feeds into the shared downstream pipeline. The artist never needs to understand this distinction — it is an implementation detail. What they see is: choose a preset, see a pattern, refine it.

```
Generator (Hankin or Circle) → pre-populates stamp
Artist edits stamp            → produces Family<Segment>
                                        ↓
                              clipToFundamentalDomain
                                        ↓
                              SymmetryField (wallpaper group)
                                        ↓
                              StrandNetwork → Interlace
                                        ↓
                              Pattern view renders
```

## Why SolidJS

SolidJS signals give us the reactive dependency graph described in the architecture documents, built and battle-tested. The pattern you will repeat throughout:

```javascript
const [contactAngle, setContactAngle] = createSignal(72);
const rays    = createMemo(() => computeMidpointRays(framework(), contactAngle()));
const network = createMemo(() => buildStrandNetwork(rays()));
```

Change `contactAngle` and everything downstream recomputes automatically, in the right order.

------

# 2. Repository Structure

```
src/
  geometry/
    vec2.js                   # Vector math utilities
    intersect.js              # Line/segment intersection math
    planarGraph.js            # Planar graph, strand extraction, face extraction
    snapGrid.js               # Floating point snap/merge utility
    clip.js                   # Sutherland-Hodgman polygon clip
  domain/
    hankin/
      framework.js            # Framework: polygon scaffold (used by Circle/Rosette)
      contactAngle.js         # ContactAngle: typed, bounded parameter
      domainHankin.js         # DomainHankin: rays from domain outer edge (primary Hankin path)
      midpointRays.js         # MidpointRays: n-gon ray generation (retained, not in main pipeline)
      extendUntil.js          # ExtendUntil: ray extension to boundary (retained, not in main pipeline)
    circle/
      dividedCircle.js        # DividedCircle: n points on a circle
      chordFamily.js          # ChordFamily: {n/k} star polygon segments
      concentricCircles.js    # ConcentricCircles + canonicalRosetteRatio
    shared/
      strandNetwork.js        # StrandNetwork: planar graph
      interlace.js            # Interlace: over/under topology
      symmetryField.js        # SymmetryField: wallpaper group tiling
      motifToDomain.js        # Spatial adapter: n-gon space → domain space (Circle/Rosette only)
  wallpaperGroups/
    index.js                  # Registry of supported groups + fundamental domains
  stamp/
    editor.js                 # Stamp editor: segment authoring + constraints
    proportions.js            # Proportional ratio constants and snap grid
    symmetryAxes.js           # Axis rendering and endpoint snapping
    validator.js              # T-junction and continuity diagnostics
  renderer/
    patternView.js            # Full pattern canvas renderer
    stampView.js              # Stamp canvas renderer
  presets/
    index.js                  # Named (framework, angle/step) pairs
  app.jsx                     # Root component
```

------

# 3. Foundational Math

## `src/geometry/vec2.js`

Contains pure functional vector math utilities (create, add, sub, scale, dot, cross, length, normalize, rotate, dist, mid, angle, nearlyEqual). Every function is strictly unit tested.

**Write unit tests for every function before moving on.**

------

# 4. Floating Point Safety

Two traps corrupt the planar graph silently. Read before writing any Phase 5+ code.

**Trap 1 — Near-coincident vertices** produce microscopic triangular faces that break half-edge traversal or cause infinite loops.

**Trap 2 — Vertex hits during ray extension** produce duplicate crossings or zero-length segments that break face extraction.

**Mitigation: a shared snap grid canonicalizes all coordinates before they enter the graph.**

## `src/geometry/snapGrid.js`

Implements a spatial hash map to snap floating point coordinates to a canonical grid. This mitigates microscopic triangular faces (Trap 1) and duplicate vertex hits (Trap 2) that silently corrupt the planar graph. All coordinates entering the graph must pass through `snap.add()`.

Every coordinate entering the planar graph must pass through `snap.add()`. The snap grid is shared across the entire pipeline for one pattern and reset whenever `n` or `scale` changes.

------

# 5. Proportional Ratio System

**Build this before the stamp editor. It is used everywhere in the micro layer.**

Traditional Islamic geometry is constructed with compass and straightedge. The natural constants that emerge from those tools are φ, √2, √3, and √5. A pattern whose lengths are expressed in these terms scales perfectly, maintains mathematical exactitude, and aligns with the tradition. A pattern expressed as raw floats does none of these things.

The proportional system gives the artist a vocabulary of named geometric relationships rather than numbers.

## `src/stamp/proportions.js`

Defines fundamental geometric constants (φ, √2, √3, √5, etc.) as multipliers of the reference circumradius. Provides `snapToRatio` to find the nearest named ratio within a threshold, and `buildProportionalGrid` to generate snap points along the fundamental domain edges and center for soft snapping during drawing. We also include specific UI labels/notches to give artists spatial intuition.

### How Snapping Feels to the Artist

When the artist drags a segment endpoint, the endpoint moves freely until it comes within 8 canvas pixels of a proportional grid point. At that distance it is gently pulled toward the grid point — not a hard snap, but a soft attraction. A small label appears: "φ⁻¹ × r." If the artist releases, the endpoint locks to that proportion. If they continue dragging past the attraction radius, the endpoint breaks free and continues moving freely.

This must feel like the geometry finding its natural home, not the tool refusing the artist.

------

# 6. Wallpaper Group Registry

**This is reference data, not derived math. Look up the values from standard crystallographic tables and encode them directly.**

## `src/wallpaperGroups/index.js`

Reference data registry for supported symmetry groups (p4m, p6m, p3m1, d10). Each entry defines the fundamental domain vertices, periodic lattice vectors, symmetry axes (for endpoint snapping and T-junction prevention), and the complete set of rotation/reflection isometric operations required to tile the fundamental cell.

------

# 7. Clip to Fundamental Domain

## `src/geometry/clip.js`

Implements a standard Sutherland-Hodgman polygon clipping algorithm. Used to clip lines/segments to the convex fundamental domain. (Note: standard clipping has been adapted/removed in certain stamp contexts to allow out-of-domain patterns and live previews).

------

# 8. The Stamp Editor

The stamp editor is the heart of the micro-level interaction. It manages the fundamental domain canvas, the artist's segments, endpoint snapping, and constraint enforcement.

## `src/stamp/symmetryAxes.js`

Provides `snapToAxis` logic, allowing endpoints to be gently pulled to the nearest symmetry axis during drag. This enforces clean crossings and prevents T-junctions at the boundaries of the domain.

## `src/stamp/validator.js`

Runs diagnostics over artist-created segments to detect common construction errors, specifically T-junctions (endpoints landing on segment interiors) and open terminations (terminating in open space instead of on an axis or another endpoint).

## `src/stamp/editor.js`

Manages the artist's segment authoring state within the domain, blending suggested segments (from generators, read-only/blue) and authored segments (user-modified, gold). Handles snapping endpoints (priority: ratio > axis > endpoint > free) and claiming suggestions into authored state. Recently updated to support Hasba constructive operations and immediate authoring.

------

# 9. The Hankin and Circle Paths

## 9a. Hankin Path — Domain-Based Ray Generation

**The Hankin method generates rays directly in the fundamental domain's coordinate space.** This is the architecturally correct approach because:

- The fundamental domain outer boundary edge *is* the polygon edge where contact angles are measured
- No coordinate transform from n-gon space to domain space is needed
- Works correctly for all n (4, 6, 8, 10) without special-casing

### Why not the n-gon approach?

An earlier approach generated 2n rays from all n-gon edge midpoints in full polygon space, then tried to rotate/scale them into the domain via `motifToDomain`. This fails because:

1. The rotation needed to align the n-gon edge to the domain edge also rotates the Hankin rays, distorting the contact angle
2. For n=8, octagons do not tile — the square gaps between octagons contain essential secondary star geometry that cannot be generated by octagon-only tiling

### `src/domain/hankin/domainHankin.js`

Generates Hankin path segments directly in the fundamental domain space extending two rays from the midpoint of the outer boundary edge at ±contactAngle. This domain-native approach avoids distortion issues found in full n-gon space adaptations.

## 9b. Circle and Rosette Paths — Spatial Adapter Required

The circle and rosette methods generate geometry **radially from the origin** (chords of a circle centered at the n-gon center). This geometry cannot be expressed as domain-edge rays. These paths **must use `motifToDomain`** as a spatial adapter to map from n-gon space into domain space before clipping.

```javascript
// In app.jsx — per-method branching:
switch (method()) {
  case 'hankin':
    // Domain-native — no spatial adapter needed
    editor.setSuggestion(hankinSegments());
    break;
  case 'circle':
    editor.setSuggestion(mapToDomain(outerChords.segments(), frame, groupDef));
    break;
  case 'rosette':
    editor.setSuggestion(mapToDomain(
      [...outerChords.segments(), ...innerChords.segments()], frame, groupDef
    ));
    break;
}
```

`framework.js`, `midpointRays.js`, and `extendUntil.js` are retained in the codebase for the Circle/Rosette framework and for tests, but are no longer part of the main Hankin pipeline.

------

# 10. Worked Examples

## Classic 10-Pointed Persian Star (Circle Method)

Demonstration of setting up the SolidJS reactive graph linking `createFramework`, `createChordFamily`, the `stampEditor`, and downstream `StrandNetwork` and `Interlace`. Intersections resolve implicitly.

## Rosette with Inner Petal Ring

Demonstration of merging multiple chord families in the stamp suggestion. StrandNetwork automagically handles cross-family intersections, producing emergent structures like the petal ring without explicit geometric scaffolding.

------

# 11. The Unified Architecture

```
Parameters
  createSignal: n, scale, contactAngle, step, innerScale

── Hankin path ──────────────────────────────────────────────────────
WallpaperGroups registry                  → fundamentalDomain (outer edge = input)
ContactAngle(rawAngle, framework)         → typed, bounded, framework-aware
DomainHankin(wallpaperGroup, contactAngle, scale)
  Shoots 2 rays from outer-edge midpoint at ±θ from inward normal
  Extends to nearest domain boundary edge
  → 1–2 Family<Segment> in domain space (no adapter needed)

── Circle / Rosette path ────────────────────────────────────────────
Framework(n, scale)                       → n-gon scaffold for radial geometry
DividedCircle(center, radius, n)          → Family<Point>
createFrameworkCircle(framework, scale)   → DividedCircle (n in sync)
ChordFamily(dividedCircle, step)          → Family<Segment> in n-gon space
canonicalRosetteRatio(r, n, k)           → Float
mapToDomain(segments, framework, group)  → Family<Segment> in domain space
  (spatial adapter: aligns n-gon edge to domain outer edge)

── Stamp layer ───────────────────────────────────────────────────────
WallpaperGroups registry                  → fundamentalDomain, axes, symmetryOps
clipToFundamentalDomain(segs, group, r)  → Family<Segment>
ProportionalGrid(fundamentalDomain, r)   → snap points at φ, √2, √3, √5
StampEditor
  .suggestedSegments                      → blue, from generators
  .authoredSegments                       → gold, from artist
  .activeSegments                         → merge, feeds downstream
  .snapEndpoint(point)                    → priority: ratio > axis > endpoint > free
  .diagnostics                            → T-junctions, open terminations

── Shared downstream ────────────────────────────────────────────────
StrandNetwork(activeSegments, snap)
  .strands, .crossings, .networkSegments, .regions
Interlace(network)
  .crossings (with elevation), .isConsistent, .contradictions
SymmetryField(interlace, network, framework, canvasSize)
  → Family<Segment> for renderer

── Rendering ────────────────────────────────────────────────────────
StampView: interactive, shows domain triangle, axes, proportional grid,
           blue suggested segments, gold authored segments, diagnostics
PatternView: read-only, full tiling with interlacing
```

------

# 12. Rendering: Two Live Views

## `src/renderer/stampView.js`

Renders the interactive fundamental domain. Layers include the domain triangle, faint proportional grid dots, symmetry axes, blue suggested segments, gold authored segments, and diagnostic markers. It handles drag/drop endpoint snapping. (Note: Canvas transformation math has since been refactored into a reusable `Viewport` class module to handle HDPI, zoom, and pan uniformly).

## `src/renderer/patternView.js`

Renders the full tiled, read-only interlace pattern resulting from symmetry multiplication of the fundamental domain. Also benefits from the centralized `Viewport` math for zooming and scaling.

------

# 13. Wiring: app.jsx

Sets up the high-level reactive variables (n, scale, method, etc.), instantiates the core pipelines (Hankin and Circle/Rosette domains), and renders the unified dual-panel UI with SolidJS. Connects user interaction in the control panel to the live generators.

------

# 14. Build Order

| Phase | What You Build             | Done When                                                    |
| ----- | -------------------------- | ------------------------------------------------------------ |
| 0     | `vec2.js`                  | Unit tests pass for all functions                            |
| 1     | `snapGrid.js`              | Snap merges points within tolerance                          |
| 2     | `intersect.js`             | Intersection math verified on known cases                    |
| 3     | `proportions.js`           | All ratio values correct; snap returns nearest               |
| 4     | `wallpaperGroups/index.js` | Fundamental domain vertices visually verified for p4m, p6m, p3m1, d10 |
| 5     | `clip.js`                  | Sutherland-Hodgman clips correctly against known triangles   |
| H1–H4 | Hankin path                | Segments terminate at boundary, no vertex duplicates         |
| C1–C3 | Circle path                | `{10/3}` chords correct; rosette canonical radius produces petal intersections |
| S1    | `symmetryAxes.js`          | Endpoints snap to axes within threshold                      |
| S2    | `validator.js`             | T-junction and open termination correctly identified         |
| S3    | `stamp/editor.js`          | Claim, add, move all work; suggestion → authored flow correct |
| 5A    | `findAllCrossings`         | Near-concurrent rays collapse correctly                      |
| 5B    | `buildStrandGraph`         | Strand identity preserved                                    |
| 5C    | `extractRegions`           | Enclosed faces correct, outer face removed                   |
| 6     | `strandNetwork.js`         | Full network renders as line pattern                         |
| 7     | `interlace.js`             | Alternating elevation consistent                             |
| 8     | `symmetryField.js`         | Pattern tiles across canvas                                  |
| 9     | `stampView.js`             | Domain, axes, grid, segments, diagnostics all render         |
| 10    | `patternView.js`           | Interlaced tiled pattern renders                             |
| 11    | `app.jsx`                  | Full session: preset → parameter → stamp edit → live pattern |

------

# 15. The Artist's Session: What This Feels Like

A junior engineer implementing this must understand what they are building at the human level, not just the technical level. Here is what the complete system produces as an artist experience.

**Opening:** The tool opens with a default pattern already rendering — a hexagonal star. Both canvases are live. There is no start screen.

**Macro:** The artist clicks a preset — "Mamluk Rosette {10/3}, 72°." The pattern transitions. The stamp updates to show the fundamental domain sliver of a decagonal pattern with three short blue suggested segments inside it.

**Meso:** They drag the contact angle slider leftward. The pattern morphs continuously. The stamp's blue segments pivot in real time. At 54° they see a tight star; at 72° an open rosette. They return to 72°.

**Micro:** They click one of the blue suggested segments in the stamp. It turns gold — claimed. They drag its endpoint. The proportional grid appears as faint dots. The endpoint is pulled gently toward "φ⁻¹ × r." They release. The label appears. In the pattern view, all 20 copies of that segment shift simultaneously.

**Discovery:** They draw a new segment in the stamp. It creates an unexpected inner star in the pattern view. A small orange circle appears at one endpoint in the stamp — a T-junction warning. The message reads: "Extend through the crossing or terminate on an axis." They drag the endpoint to the axis line. It snaps. The orange marker disappears. The pattern resolves cleanly.

**The invariant that must hold:** Every edit in the stamp produces an immediate visible consequence in the pattern view. There is no delay, no "apply" button, no mode to exit. The stamp and pattern are always in sync. This is not a performance goal — it is the fundamental promise of the tool to the artist.

------

# 16. Known Limitations and Future Work

**Decagonal tiling is approximate.** True 10-fold patterns are aperiodic. The rectangular tiling approximation shows seams at large canvas sizes. Fix with a substitution-based quasi-periodic tiling in a future phase.

**Region fill not rendered.** `StrandNetwork.regions` is computed but ignored by the renderer. Alternating color fills are the next major visual feature after the stamp is stable.

**Compound tilings not supported.** Girih tile compositions (decagon + pentagon + bowtie) require a multi-polygon Framework and Kaplan's inference algorithm. Future phase.

**Touch interaction not implemented.** The stamp interaction uses mouse events only. Touch support for tablet use (the natural device for an artist) is important and should be added after the core interaction is stable.

**Preset library is minimal.** The `CONTACT_ANGLE_PRESETS` object should be expanded to 20+ entries covering the major regional traditions. This is content work, not engineering work.

------

# 17. References

- **Craig Kaplan, "Computer Generated Islamic Star Patterns" (2000)** — foundational. Read before Phase 5.
- **Kaplan & Salesin, "Islamic Star Patterns in Absolute Geometry" (2004)** — compound tiling inference algorithm.
- **TiledPatternMaker** (GitHub, C++/Qt) — read `Map.cpp` for StrandNetwork, `Tiling.cpp` for SymmetryField.
- **Jay Bonner, "Islamic Geometric Patterns" (2017)** — definitive reference for circle and compass method. Read before implementing the circle path.
- **IUCr Crystallographic Tables** — authoritative source for wallpaper group fundamental domains. Use these tables to verify the values in `wallpaperGroups/index.js`.
- **de Berg et al., "Computational Geometry: Algorithms and Applications"** — Chapters 2 and 8 for segment intersection and planar arrangements.

# 18. Engineering Learnings & Ongoing Evolution

As the system matured beyond the initial prototypes, our architecture and assumptions encountered reality. The commit history reflects several core learnings:

### Centralized Viewport Transformations
Initially, both `stampView` and `patternView` duplicated complex math for bounding boxes, HDPI pixel scaling, and inverse pan/zoom affine mapping. This boilerplate proved brittle and was refactored out into a central `src/renderer/viewport.js` module, making canvas-to-domain space mapping uniform and testable. Canvases now reliably support semantic zoom, drag-to-pan, and HDPI displays without bespoke math in every view.

### The "Cookie-Cutter" Motif Mapping
We learned that radial geometries (Circle/Rosette) naturally construct in a global motif space, but the editor expects strict fundamental domain space. We introduced a formal spatial adapter pipeline (`motifToDomain.js`) to slice n-gon motifs into the fundamental domain safely, handling rotation and scaling cleanly without distorting Hankin contact angles. 

### Reference Image Alignment
When allowing artists to upload reference images, we discovered that image coordinates rapidly desynced from the geometric grid upon zooming/panning. We introduced a robust alignment anchor system to keep reference images pinned precisely to the fundamental domain projection, regardless of canvas transformation state.

### Evolving the Interaction Model: Hasba Mode
We realized that pure generative modes (like Hankin) are powerful but not sufficient for detailed, deliberate design. We introduced "Hasba mode" to transition from a generative system into a constructive, step-by-step drafting workflow. In this mode, the system defaults to "authored" states, highlights base measures, and utilizes classic angle-constrained soft snaps to aid in deliberate drafting rather than parameter tweaking. 

### Floating-Point and Grid Relaxations
Strict clipping and bounding inside the fundamental domain felt restrictive for artists wanting to draw sweeping lines or explore patterns that bleed outside the pure cell. We relaxed the strict domain clipping rules in the stamp editor to support "out-of-domain" patterns, enabling more expressive freedom while retaining the symmetry engine's power. Furthermore, floating point edge cases continue to require vigilance—the snap grid serves as our primary defense mechanism against microscopic triangles breaking the planar graph.
