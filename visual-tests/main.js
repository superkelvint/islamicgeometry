import { createRoot } from 'solid-js';
import { registry } from './registry.js';

// 1. Discover all test files
// import.meta.glob is a Vite feature
const modules = import.meta.glob('../src/**/*.visualtest.{js,jsx}', { eager: true });

// 2. Render everything
function init() {
    const container = document.getElementById('panels');
    const nav = document.getElementById('nav');

    // Sort by createdAt ascending
    const sorted = [...registry].sort((a, b) => {
        const dateA = new Date(a.createdAt || '1970-01-01');
        const dateB = new Date(b.createdAt || '1970-01-01');
        return dateA - dateB;
    });

    // Group by phase for navigation
    const phases = {};
    sorted.forEach(test => {
        const p = test.phase || 'Misc';
        if (!phases[p]) phases[p] = [];
        phases[p].push(test);
    });

    // Create sidebar and panels
    Object.keys(phases).sort().forEach(phase => {
        // Nav Section
        const section = document.createElement('div');
        section.className = 'nav-section';
        section.textContent = `Phase ${phase}`;
        nav.appendChild(section);

        phases[phase].forEach(test => {
            // Nav Item
            const item = document.createElement('a');
            item.className = 'nav-item';
            item.href = `#${test.id}`;
            item.textContent = test.title;
            nav.appendChild(item);

            // Panel Card
            const card = document.createElement('div');
            card.id = test.id;
            card.className = 'panel-card';
            
            const header = document.createElement('div');
            header.className = 'panel-header';
            
            const info = document.createElement('div');
            info.className = 'panel-info';
            info.innerHTML = `<h2>${test.title} <span style="color:#9090a0; font-size: 0.8rem; font-weight: normal;">(Phase ${phase})</span></h2><p>${test.description}</p>`;
            
            const status = document.createElement('div');
            status.className = 'panel-status status-none';
            status.textContent = 'Running...';
            
            header.appendChild(info);
            header.appendChild(status);
            card.appendChild(header);

            const body = document.createElement('div');
            body.className = 'panel-body';
            
            const canvas = document.createElement('canvas');
            const logicalWidth = test.width || 300;
            const logicalHeight = test.height || 300;
            const dpr = window.devicePixelRatio || 1;

            canvas.width = logicalWidth * dpr;
            canvas.height = logicalHeight * dpr;
            canvas.style.width = `${logicalWidth}px`;
            canvas.style.height = `${logicalHeight}px`;

            body.appendChild(canvas);
            card.appendChild(body);

            const footer = document.createElement('div');
            footer.className = 'panel-footer';
            footer.textContent = `Created: ${test.createdAt || 'unknown'}`;
            card.appendChild(footer);

            container.appendChild(card);

            // Execute draw
            const ctx = canvas.getContext('2d');
            ctx.scale(dpr, dpr);

            const runTest = () => {
                try {
                    const result = test.run(ctx, { w: logicalWidth, h: logicalHeight });
                    if (result === true) {
                        status.textContent = 'PASS';
                        status.className = 'panel-status status-pass';
                    } else if (result === false) {
                        status.textContent = 'FAIL';
                        status.className = 'panel-status status-fail';
                    } else {
                        status.textContent = 'CHECK';
                        status.className = 'panel-status status-none';
                    }
                } catch (e) {
                    console.error(`Error in test ${test.id}:`, e);
                    status.textContent = 'ERROR';
                    status.className = 'panel-status status-fail';
                }
            };

            if (test.solid) {
                createRoot(() => runTest());
            } else {
                runTest();
            }
        });
    });

    // Handle initial hash
    if (window.location.hash) {
        const id = window.location.hash.substring(1);
        const el = document.getElementById(id);
        if (el) el.scrollIntoView();
    }
}

// Ensure modules are loaded before init
window.addEventListener('load', init);
