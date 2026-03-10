export const COLORS = {
    bg: '#000000',
    grid: '#ffffff10',
    text: '#ffffff',
    textDim: '#9090a0',
    pass: '#4ade80',
    fail: '#f72585',
    neutral: '#4cc9f0',
    strands: [
        '#4cc9f0', // blue
        '#f72585', // pink
        '#7209b7', // purple
        '#3a0ca3', // indigo
        '#4361ee', // royal
        '#4895ef'  // sky
    ]
};

export function grid(ctx, w, h, size = 20) {
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += size) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
    }
    for (let y = 0; y <= h; y += size) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
    }
    ctx.stroke();
}

export function dot(ctx, p, color, r = 4) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
}

export function segment(ctx, a, b, color, width = 2, dash = []) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
}

export function arrow(ctx, from, to, color, width = 2) {
    const headlen = 10;
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.lineTo(to.x - headlen * Math.cos(angle - Math.PI / 6), to.y - headlen * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - headlen * Math.cos(angle + Math.PI / 6), to.y - headlen * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
}

export function label(ctx, p, text, color = COLORS.text) {
    ctx.fillStyle = color;
    ctx.font = '10px monospace';
    ctx.fillText(text, p.x + 8, p.y + 4);
}

export function annotate(ctx, p, lines, color = COLORS.textDim) {
    ctx.fillStyle = color;
    ctx.font = '9px monospace';
    const x = p.x + 8;
    let y = p.y + 12;
    lines.forEach(line => {
        ctx.fillText(line, x, y);
        y += 12;
    });
}

export function sectionTitle(ctx, x, y, text) {
    ctx.fillStyle = COLORS.accent || '#4cc9f0';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(text.toUpperCase(), x, y);
}

export function polygon(ctx, pts, stroke, fill) {
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
    }
    if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

export function toCanvas(p, origin, scale) {
    return {
        x: origin.x + p.x * scale,
        y: origin.y + p.y * scale
    };
}
