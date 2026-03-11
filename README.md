# Islamic Geometry Engine

*The Mathematics of Beauty: A digital compass and straightedge for the Islamic geometric tradition.* 🕌✨

The **Islamic Geometry Engine** is a specialized, web-based creative tool designed for artists, designers, and enthusiasts who want to explore and draft traditional Islamic star patterns.

We are not building a general-purpose vector editor, nor are we building a fully automated "click to generate" toy. This engine is designed to be a bridge between the mathematical purity of Islamic geometric traditions and the pragmatic needs of a working artist. It understands the underlying math—spatial grids, planar graphs, and wallpaper groups—so that the artist can stay in a state of flow.

## 🎨 For Artists & Creators

Welcome. This tool was built to get out of your way and let you find the natural flow of the geometry.

At its heart, Islamic geometric art is an expression of **creativity within profound mathematical constraint**. The infinite variety of the Alhambra wasn't born from an empty canvas, but from discovering the hidden symphonies within strict geometric grids. 

If you have ever tried to draw a 10-fold Mamluk star in standard vector software, you know the pain: managing rotational symmetries, doing trig math to find intersections, and manually weaving over-and-under strands. The Islamic Geometry Engine does that math for you invisibly. It enforces the mathematical constraints perfectly, so your creativity is suddenly free to explore the boundless space *within* those walls.

### The Creative Flow: Macro to Micro

Your workflow moves naturally from the highest level of structure down to the finest detail:

1. **Macro (The Tradition):** You start by choosing the structural DNA of your pattern—the symmetry group. Will you explore the 6-fold symmetries of the Persian tradition, the 8-fold stars of the Abbasid era, or the complex 10-fold geometry of the Mamluks? This choice sets the hidden scaffolding of your canvas.
2. **Meso (The Character):** Dial in the exact character of the star using parameters like "contact angle" or "step value." Want a tight, sharp star or an open, blooming rosette? The system instantly generates a mathematically perfect foundation for you to start from. 
3. **Micro (The Hand of the Artist):** This is where drawing happens. You work exclusively in the **Stamp**, the fundamental "slice" of the pattern that repeats and tiles. Every segment you draw, stretch, or snap in this tiny slice instantly propagates across the entire pattern next to it. 

### Features That Feel Like Magic

- **The Two-Canvas Interface:** You never have to switch modes. You draw locally in the small *Stamp* view on the left (or directly on the projected fundamental domain on the main pattern), and watch the global consequences bloom in the massive *Pattern* view on the right.
  
  ![Interface Overview](assets/interface-overview.png)
  
- **Sacred Proportional Snapping:** Forget floating-point numbers or arbitrary pixel grids. In this engine, when you drag a line, it is magnetically drawn to the historical constants of the tradition: the Golden Ratio (φ), exactly √2, or exactly √3. Your digital lines snap into place just as they would with a physical compass.

  ![Stamp Details](assets/stamp-details.png)

  

- **Reference Overlays:** Upload photos of historical tiles from the Alhambra or Topkapi palace to reverse-engineer masterpieces. Instead of endlessly wrestling to manually scale and position the image, you use our magic **Alignment Anchors**. Simply select the center of two recurring patterns horizontally, and the engine automatically calibrates and aligns the image perfectly to your fundamental domain.

  ![Reference Image Overlay](assets/reference-image.png)

### How to Get Started

1. Open the application in your browser.
2. Select a classical preset from the top menu to populate the board.
3. Look at the **Stamp** canvas. You'll see faint blue lines—these are the engine's *suggestions*.
4. Click and drag an endpoint of a blue line. It instantly turns gold, meaning you are now the author.
5. Create new lines by clicking in the empty space of the Stamp. Watch the pattern weave itself on the right canvas.

---

## 💻 For Developers & Contributors

Welcome under the hood! The Islamic Geometry Engine is built with SolidJS and relies on a bespoke, hyper-reactive computational geometry engine. 

### Understanding the Architecture

To keep the tool fast, responsive, and mathematically sound, the engine relies on a unified pipeline:
1. **The Stamp (Fundamental Domain):** The engine operates only on the smallest slice of symmetry required to tile the plane, utilizing crystallographic **Wallpaper Groups** (p4m, p6m, p3m1, d10).
2. **Floating-Point Defense:** To prevent microscopic geometric errors from corrupting the planar graph, all lines pass through a strict spatial hash map (`snapGrid.js`) that canonicalizes near-coincident coordinates.
3. **Planar Graphs & Topology:** The generic line segments are resolved into a mathematically strict planar graph. We extract strands and run them through a custom interlace algorithm (`interlace.js`) to derive the over/under elevation at each crossing.
4. **The Viewport Layer:** Canvas matrices (zooming, panning, auto-alignment, HDPI pixel scaling) are abstracted into a central `Viewport` class, ensuring that mapping from DOM pixels to geometric domain space is flawlessly unified across both the Stamp and Pattern views.

### Dive Deeper

If you want to understand the exact mechanisms like how we map radial motifs back into fundamental domains (`motifToDomain.js`) or how the reactive graph resolves intersections—please read our comprehensive **[Design Document & Implementation Guide](docs/Design%20Document%20Islamic%20Geometry%20Engine.md)**. It breaks down the math, the philosophy, and the code step-by-step.

### Quick Start (Local Setup)

Want to run the engine locally, run the test suite, or contribute?
1. Ensure you have Node.js installed.
2. Clone this repository.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the SolidJS development server:
   ```bash
   npm run dev
   ```
5. Open your browser to the local port (usually `http://localhost:5173`) and the world of periodic tiling is yours!

