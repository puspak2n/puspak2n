// The plane seen from above, on a grid where each square is one inch.
// Pilots can count squares to check the wing area they worked out.

const SHEET_W = 8.5, SHEET_L = 11;

export class Blueprint {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.design = { wingspan: 4, length: 11 };
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(canvas.parentElement);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.draw());
    this.draw();
  }

  destroy() { this.observer.disconnect(); }

  update(design) {
    this.design = design;
    this.draw();
  }

  draw() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(60, Math.floor(box.width)), h = Math.max(60, Math.floor(box.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#1D4E9E';
    ctx.fillRect(0, 0, w, h);

    // Room for the dimension labels on the left and bottom.
    const padL = 44, padR = 14, padT = 14, padB = 34;
    const inch = Math.min((w - padL - padR) / (SHEET_W + 0.5), (h - padT - padB) / SHEET_L);
    const cx = padL + (w - padL - padR) / 2;
    const top = padT + ((h - padT - padB) - SHEET_L * inch) / 2;
    const X = (i) => cx + i * inch;          // inches from the centre line
    const Y = (i) => top + i * inch;         // inches from the nose

    // One-inch grid.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -4; i <= 4; i++) { ctx.moveTo(X(i), Y(0)); ctx.lineTo(X(i), Y(SHEET_L)); }
    for (let j = 0; j <= SHEET_L; j++) { ctx.moveTo(X(-4.25), Y(j)); ctx.lineTo(X(4.25), Y(j)); }
    ctx.stroke();

    // The sheet of paper the plane is folded from.
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.strokeRect(X(-SHEET_W / 2), Y(0), SHEET_W * inch, SHEET_L * inch);
    ctx.setLineDash([]);

    const { wingspan, length } = this.design;
    const tailY = Y(length), half = wingspan / 2;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0));
    ctx.lineTo(X(half), tailY);
    ctx.lineTo(X(-half), tailY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(29, 78, 158, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(0), tailY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Dimension lines.
    ctx.strokeStyle = '#FFD24A';
    ctx.fillStyle = '#FFD24A';
    ctx.lineWidth = 1.5;
    ctx.font = '700 13px "JetBrains Mono", monospace';
    const dimY = Math.min(h - 22, tailY + 12);
    arrowLine(ctx, X(-half), dimY, X(half), dimY);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`wingspan ${wingspan}`, cx, dimY + 5);
    const dimX = Math.max(14, X(-SHEET_W / 2) - 12);
    arrowLine(ctx, dimX, Y(0), dimX, tailY);
    ctx.save();
    ctx.translate(dimX - 6, (Y(0) + tailY) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = 'bottom';
    ctx.fillText(`length ${length}`, 0, 0);
    ctx.restore();
  }
}

function arrowLine(ctx, x1, y1, x2, y2) {
  const a = Math.atan2(y2 - y1, x2 - x1), s = 5;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  for (const [x, y, dir] of [[x1, y1, 1], [x2, y2, -1]]) {
    ctx.moveTo(x + dir * s * Math.cos(a - 0.5), y + dir * s * Math.sin(a - 0.5));
    ctx.lineTo(x, y);
    ctx.lineTo(x + dir * s * Math.cos(a + 0.5), y + dir * s * Math.sin(a + 0.5));
  }
  ctx.stroke();
}
