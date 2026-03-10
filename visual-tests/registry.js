export const registry = [];

/**
 * Register a visual test panel.
 */
export function registerVisualTest(descriptor) {
    registry.push(descriptor);
}
