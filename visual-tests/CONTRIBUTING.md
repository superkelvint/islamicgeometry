# Contributing Visual Tests

Visual tests are the primary way to verify that geometric constructions and engine phases are working correctly. Every significant feature should have a `.visualtest.js` file living alongside its source.

## File Naming
Name your test file `[feature].visualtest.js` and place it in the same directory as the code it tests.

## Rules
1. **Labels are Mandatory**: Every dot, line, or computed result must be annotated. Use the `label()` and `annotate()` helpers.
2. **Be Intentional**: The test should answer a specific "Done When" criterion from the design document.
3. **No Config**: Do not edit `main.js` or `index.html`. Discovery is automatic.

## Descriptor API
Call `registerVisualTest({ ... })` with:
- `id` (string): Unique identifier (e.g. `path/to/feature`).
- `phase` (string): The development phase (e.g. `2`, `H`, `S1`). Used for sidebar grouping.
- `title` (string): Concise name of the panel.
- `description` (string): What this panel is verifying.
- `createdAt` (string): ISO date (YYYY-MM-DD). **Set this once when creating the file and never change it.** The runner sorts all tests by this field.
- `width` / `height` (number): Canvas dimensions (default 300).
- `solid` (boolean): Set to `true` if you use SolidJS reactive signals/memos inside `run`.
- `run(ctx, { w, h })` (function): The drawing logic. Returns `true` (pass), `false` (fail), or `null` (no status).

## Shared Helpers (`../visual-tests/draw.js`)
- `COLORS`: Standard palette (strands, pass, fail, neutral).
- `grid(ctx, w, h)`: Draws a background grid.
- `dot(ctx, point, color, radius)`: A filled circle.
- `segment(ctx, a, b, color, width, dash)`: A line segment.
- `arrow(ctx, from, to, color, width)`: A directed arrow.
- `label(ctx, point, text, color)`: Simple one-line label.
- `annotate(ctx, point, lines, color)`: Multi-line value callout.
- `sectionTitle(ctx, x, y, text)`: Header for sub-panels within a canvas.
- `toCanvas(p, origin, scale)`: Converts world coordinates to canvas pixel space.

## Example Template

```javascript
import { registerVisualTest } from '@visual-tests/registry.js';
import { grid, dot, label, COLORS, toCanvas } from '@visual-tests/draw.js';
import { myFeature } from './myFeature.js';

registerVisualTest({
    id: 'my-feature-test',
    phase: '7',
    title: 'My Feature Verification',
    description: 'Ensures that feature X produces result Y.',
    createdAt: '2026-03-09',
    run(ctx, { w, h }) {
        grid(ctx, w, h);
        const origin = { x: w/2, y: h/2 };

        const result = myFeature();
        const p = toCanvas(result.point, origin, 100);

        dot(ctx, p, COLORS.pass);
        label(ctx, p, 'Computed Result');

        return result.isValid;
    }
});
```

## Technical Considerations

### 1. Coordinate Systems & Winding Order
*   **HTML Canvas is Y-down.** Geometry math (like Sutherland-Hodgman in `clip.js`) often assumes Y-up where Counter-Clockwise (CCW) is "inward."
*   In a Y-down system, a CCW vertex list will draw **Clockwise**, flipping the normals outward.
*   **Best Practice:** Use the Canvas API `ctx.clip()` for robust containment. Define your path, call `ctx.clip()`, and then draw your internal elements. This avoids manual clipping math bugs.

### 2. Centering & Alignment
*   Do not assume `(0,0)` is the center of your geometry.
*   For asymmetric objects (like fundamental domain triangles), calculate the **Bounding Box**:
    ```javascript
    const minX = Math.min(...points.map(p => p.x));
    const maxX = Math.max(...points.map(p => p.x));
    const centerX = (minX + maxX) / 2;
    // ... same for Y
    ctx.translate(canvas.width/2 - centerX, canvas.height/2 - centerY);
    ```

### 3. Scaling for Visibility
*   Logic usually works in normalized units (0.0 to 1.0).
*   Canvases work in pixels. Always scale your input data by a `scale` factor (e.g., 100-200px) before drawing.
*   Increase line width and opacity for "faint" elements (like suggested segments) to ensure they are visible on dark backgrounds.

### 4. Mocking Sub-Canvases
If you create a mock canvas to share a single test canvas across multiple panels:
*   Forward **all** used methods: `beginPath`, `moveTo`, `lineTo`, `closePath`, `fill`, `stroke`, `arc`, `clip`, `setLineDash`, `translate`, `save`, `restore`.
*   Ensure properties like `fillStyle`, `strokeStyle`, `lineWidth`, and `font` use getters/setters to sync with the real context.

### 5. Reactive Tests
*   If your renderer uses `createEffect`, you **must** set `solid: true` in the test descriptor.
*   Ensure any `window` event listeners added by your component are cleaned up to prevent memory leaks and cross-test interference.

## Example Template (Advanced)
... [existing example] ...

## Running Tests
... [fixed link] ...
