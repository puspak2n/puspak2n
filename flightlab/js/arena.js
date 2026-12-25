// Draws the room from the side and plays flights back on a canvas.
// World units are feet: x runs along the floor from the thrower's hand,
// y is height above the floor.

import { prefersStill } from './ui.js';

const INK = '#15284A';
const SOFT = '#52627D';
const GO = '#E0531C';
const GOOD = '#1B8A5A';
const MAT = '#2E6BE6';
const ROD_RED = '#D8453B';
const SOLID = '#8E9DB6';

const LOOKS = {
  hallway: { wall: '#E7EEF6', lower: '#D7E1ED', floor: '#C3CFDE' },
  gym: { wall: '#EAEFF3', lower: '#EAEFF3', floor: '#E4C894' },
};

const DEFAULTS = {
  scene: 'hallway', length: 32, ceiling: 8, launchHeight: 4,
  mark: null, obstacles: [], cadet: false, star: null, hops: null,
  design: { wingspan: 4, length: 11 },
};

export class Arena {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scene = { ...DEFAULTS };
    this.ghosts = [];
    this.flight = null;
    this.simTime = 0;
    this.done = true;
    this.finish = null;
    this.raf = 0;
    this.w = 0;
    this.h = 0;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement);
    this.onTap = () => this.skip();
    canvas.addEventListener('pointerdown', this.onTap);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.draw());
    this.resize();
  }

  destroy() {
    this.skip();
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onTap);
  }

  /** Replace the whole scene and forget old flights. */
  setScene(scene) {
    this.skip();
    this.scene = { ...DEFAULTS, ...scene };
    this.ghosts = [];
    this.flight = null;
    this.draw();
  }

  /** Change part of the scene (for example the plane design). */
  set(part) {
    Object.assign(this.scene, part);
    this.draw();
  }

  clearFlights() {
    this.skip();
    this.ghosts = [];
    this.flight = null;
    this.draw();
  }

  resize() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.w = Math.max(50, Math.floor(box.width));
    this.h = Math.max(50, Math.floor(box.height));
    this.dpr = dpr;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.draw();
  }

  /** Play one flight. Resolves when the plane has landed (or the pilot taps to skip). */
  play(flight, rate = 0.6) {
    this.skip();
    if (this.flight) this.ghosts = [...this.ghosts, this.flight].slice(-5);
    this.flight = flight;
    this.simTime = 0;
    this.done = false;
    this.scene.design = flight.design;
    const total = flight.path[flight.path.length - 1].t;
    return new Promise((resolve) => {
      this.finish = () => {
        cancelAnimationFrame(this.raf);
        this.finish = null;
        this.simTime = total;
        this.done = true;
        this.draw();
        resolve();
      };
      if (prefersStill()) { this.finish(); return; }
      const start = performance.now();
      const step = (now) => {
        this.simTime = ((now - start) / 1000) * rate;
        if (this.simTime >= total) { this.finish(); return; }
        this.draw();
        this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    });
  }

  skip() {
    if (this.finish) this.finish();
  }

  // ---- layout ---------------------------------------------------------

  layout() {
    const s = this.scene;
    const elevated = s.launchHeight - 3.6 > 0.5;
    this.leftFt = elevated ? 4.5 : 3;
    this.rulerH = s.cadet ? 44 : 30;
    const padX = 10, padTop = 8;
    const spanFt = this.leftFt + s.length + 0.6;
    const tallFt = s.ceiling + 0.45;
    const availW = this.w - padX * 2, availH = this.h - padTop - this.rulerH;
    this.scale = Math.min(availW / spanFt, availH / tallFt);
    this.x0 = padX + (availW - spanFt * this.scale) / 2 + this.leftFt * this.scale;
    this.y0 = this.h - this.rulerH;
  }

  X(ft) { return this.x0 + ft * this.scale; }
  Y(ft) { return this.y0 - ft * this.scale; }

  // ---- drawing --------------------------------------------------------

  draw() {
    const ctx = this.ctx;
    if (!this.w) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    this.layout();
    this.drawRoom();
    this.drawDecor();
    this.drawGrid();
    this.drawMark();
    this.drawObstacles();
    this.drawRuler();
    this.drawThrower();
    for (const ghost of this.ghosts) this.drawTrail(ghost, ghost.path.length - 1, true);

    if (!this.flight) {
      this.drawCounting();
      const half = Math.max(30, Math.min(72, (this.scene.design.length / 12) * this.scale * 2.3)) / 2 / this.scale;
      this.drawPlane(half, this.scene.launchHeight, 0, this.scene.design, false);
      return;
    }
    const at = this.sampleAt(this.simTime);
    this.drawTrail(this.flight, at.index, false);
    const hit = this.flight.events.find((e) => e.type === 'hit');
    const crumpled = !!hit && this.simTime >= hit.t;
    if (hit && crumpled) this.drawBonk(hit.x, hit.y);
    const landed = this.done && !this.flight.landedOn;
    this.drawPlane(landed ? this.flight.distance : at.x, at.y, at.th, this.flight.design, crumpled);
    if (this.done) this.drawFlag(this.flight);
    this.drawCounting();
  }

  sampleAt(time) {
    const path = this.flight.path;
    let i = Math.min(path.length - 1, Math.max(0, Math.floor(time * 60)));
    while (i > 0 && path[i].t > time) i--;
    while (i < path.length - 1 && path[i + 1].t <= time) i++;
    const a = path[i], b = path[Math.min(i + 1, path.length - 1)];
    const span = b.t - a.t;
    const k = span > 0 ? Math.min(1, Math.max(0, (time - a.t) / span)) : 0;
    return { index: i, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, th: a.th + (b.th - a.th) * k };
  }

  drawRoom() {
    const { ctx } = this;
    const s = this.scene;
    const look = LOOKS[s.scene] || LOOKS.hallway;
    const left = this.X(-this.leftFt), right = this.X(s.length);
    const top = this.Y(s.ceiling), floor = this.Y(0);
    ctx.fillStyle = look.wall;
    ctx.fillRect(left, top, right - left, floor - top);
    if (s.scene === 'hallway') {
      ctx.fillStyle = look.lower;
      ctx.fillRect(left, this.Y(3), right - left, floor - this.Y(3));
      ctx.fillStyle = 'rgba(21, 40, 74, 0.10)';
      ctx.fillRect(left, this.Y(3) - 2, right - left, 2);
    }
    // The ceiling and the far wall are solid: planes bounce off them.
    ctx.fillStyle = SOLID;
    ctx.fillRect(left, this.Y(s.ceiling + 0.45), this.X(s.length + 0.6) - left, 0.45 * this.scale);
    ctx.fillRect(right, top, 0.6 * this.scale, floor - top);
    ctx.fillStyle = 'rgba(21, 40, 74, 0.25)';
    ctx.fillRect(left, top - 1.5, right - left, 1.5);
    ctx.fillRect(right, top, 1.5, floor - top);
  }

  drawDecor() {
    const { ctx } = this;
    const s = this.scene;
    const clear = (from, to) => !s.obstacles.some((o) => o.x < to + 0.5 && o.x + o.w > from - 0.5);
    if (s.scene === 'hallway') {
      for (const x of [11.5, 23.5]) {
        if (x + 3 > s.length || !clear(x, x + 3)) continue;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.strokeStyle = 'rgba(21, 40, 74, 0.16)';
        ctx.lineWidth = 1.5;
        const dx = this.X(x), dy = this.Y(6.8), dw = 3 * this.scale, dh = 6.8 * this.scale;
        ctx.fillRect(dx, dy, dw, dh);
        ctx.strokeRect(dx, dy, dw, dh);
        ctx.beginPath();
        ctx.arc(dx + dw - 0.4 * this.scale, this.Y(3.2), Math.max(2, 0.1 * this.scale), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(21, 40, 74, 0.3)';
        ctx.fill();
      }
      for (const x of [6, 17, 28]) {
        if (x > s.length - 1 || !clear(x - 1, x + 1)) continue;
        ctx.fillStyle = '#FFE7A1';
        ctx.fillRect(this.X(x - 0.9), this.Y(s.ceiling), 1.8 * this.scale, Math.max(3, 0.18 * this.scale));
      }
    } else if (s.scene === 'gym') {
      ctx.strokeStyle = 'rgba(21, 40, 74, 0.14)';
      ctx.lineWidth = 1.5;
      for (let x = 7; x + 8 < s.length; x += 14) {
        const wx = this.X(x), wy = this.Y(19), ww = 8 * this.scale, wh = 5.5 * this.scale;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.fillRect(wx, wy, ww, wh);
        ctx.strokeRect(wx, wy, ww, wh);
        ctx.beginPath();
        ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh);
        ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2);
        ctx.stroke();
      }
      // Basketball hoop on the far wall, rim at 10 ft like a real one.
      const bx = this.X(s.length - 0.35);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = 'rgba(21, 40, 74, 0.5)';
      ctx.fillRect(bx, this.Y(13), 0.35 * this.scale, 3.5 * this.scale);
      ctx.strokeRect(bx, this.Y(13), 0.35 * this.scale, 3.5 * this.scale);
      ctx.strokeStyle = GO;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(bx, this.Y(10)); ctx.lineTo(this.X(s.length - 1.85), this.Y(10));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(21, 40, 74, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) {
        const tx = s.length - 0.45 - i * 0.45;
        ctx.moveTo(this.X(tx), this.Y(10)); ctx.lineTo(this.X(s.length - 0.75 - i * 0.27), this.Y(8.7));
      }
      ctx.stroke();
    }
  }

  drawGrid() {
    const { ctx } = this;
    const s = this.scene;
    if (s.cadet) return;
    const step = s.ceiling > 12 ? 5 : 2;
    ctx.font = '12px Andika, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    for (let y = step; y < s.ceiling; y += step) {
      ctx.fillStyle = 'rgba(21, 40, 74, 0.09)';
      ctx.fillRect(this.X(-this.leftFt), this.Y(y), (s.length + this.leftFt) * this.scale, 1);
      ctx.fillStyle = SOFT;
      ctx.fillText(`${y} ft`, this.X(-this.leftFt) + 5, this.Y(y) - 8);
    }
  }

  drawMark() {
    const { ctx } = this;
    const s = this.scene;
    const m = s.mark;
    if (m && m.kind === 'mat') {
      const x = this.X(m.from), w = (m.to - m.from) * this.scale, t = Math.max(6, 0.32 * this.scale);
      ctx.fillStyle = MAT;
      roundRect(ctx, x, this.Y(0) - t, w, t, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(x + 3, this.Y(0) - t + 2, w - 6, 2);
    }
    if (m && m.kind === 'line') {
      const x = this.X(m.from);
      const glow = Math.max(5, 0.22 * this.scale);
      ctx.fillStyle = 'rgba(27, 138, 90, 0.4)';
      ctx.fillRect(x, this.Y(0) - glow, this.X(s.length) - x, glow);
      const poleTop = this.Y(Math.min(2.6, s.ceiling * 0.3));
      ctx.strokeStyle = GOOD;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, this.Y(0)); ctx.lineTo(x, poleTop);
      ctx.stroke();
      ctx.fillStyle = GOOD;
      ctx.beginPath();
      ctx.moveTo(x, poleTop); ctx.lineTo(x + 16, poleTop + 6); ctx.lineTo(x, poleTop + 12);
      ctx.closePath();
      ctx.fill();
    }
  }

  /** The star and the orange jumps for counting missions, drawn above the plane. */
  drawCounting() {
    const { ctx } = this;
    const s = this.scene;
    if (s.hops && s.hops.to !== s.hops.from) {
      const dir = s.hops.to > s.hops.from ? 1 : -1;
      ctx.strokeStyle = GO;
      ctx.lineWidth = 3;
      for (let a = s.hops.from; a !== s.hops.to; a += dir) {
        const x1 = this.X(a), x2 = this.X(a + dir);
        ctx.beginPath();
        ctx.moveTo(x1, this.Y(0) - 4);
        ctx.quadraticCurveTo((x1 + x2) / 2, this.Y(0) - 4 - this.scale * 0.9, x2, this.Y(0) - 4);
        ctx.stroke();
      }
    }
    if (s.star) {
      const r = Math.max(11, this.scale * 0.42);
      drawStar(ctx, this.X(s.star.at), this.Y(0) - r - 3, r, '#F5B81B', INK);
    }
  }

  drawObstacles() {
    const { ctx } = this;
    for (const o of this.scene.obstacles) {
      const x = this.X(o.x), y = this.Y(o.y + o.h), w = o.w * this.scale, hgt = o.h * this.scale;
      if (o.name === 'boxes') {
        const count = Math.max(1, Math.round(o.h / 1.9));
        const each = hgt / count;
        for (let i = 0; i < count; i++) {
          const inset = (i % 2) * 0.12 * w;
          ctx.fillStyle = '#DDB77C';
          ctx.strokeStyle = '#8A6A3B';
          ctx.lineWidth = 1.5;
          ctx.fillRect(x + inset, y + i * each, w - inset, each);
          ctx.strokeRect(x + inset, y + i * each, w - inset, each);
          ctx.fillStyle = '#C39A58';
          ctx.fillRect(x + inset + (w - inset) / 2 - 2, y + i * each, 4, each);
        }
      } else {
        ctx.fillStyle = '#6F7F99';
        ctx.fillRect(x, y, w, hgt);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, hgt);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 2;
        for (let d = -hgt; d < w + hgt; d += 8) {
          ctx.beginPath();
          ctx.moveTo(x + d, y + hgt); ctx.lineTo(x + d + hgt, y);
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, hgt);
      }
    }
  }

  drawRuler() {
    const { ctx } = this;
    const s = this.scene;
    const look = LOOKS[s.scene] || LOOKS.hallway;
    const floor = this.Y(0);
    const left = this.X(-this.leftFt), right = this.X(s.length + 0.6);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    if (s.cadet) {
      // Red and blue feet, like number rods.
      const band = 12;
      ctx.fillStyle = look.floor;
      ctx.fillRect(left, floor, right - left, band);
      for (let i = 0; i < s.length; i++) {
        ctx.fillStyle = i % 2 ? MAT : ROD_RED;
        ctx.fillRect(this.X(i), floor, this.scale, band);
      }
      ctx.fillStyle = INK;
      ctx.font = `700 ${Math.max(11, Math.min(19, this.scale * 0.56))}px Andika, sans-serif`;
      for (let i = 0; i <= s.length; i++) ctx.fillText(String(i), this.X(i), floor + band + 4);
    } else {
      ctx.fillStyle = look.floor;
      ctx.fillRect(left, floor, right - left, this.rulerH - 2);
      const labelStep = this.scale >= 13 ? 5 : 10;
      ctx.font = '700 13px Andika, sans-serif';
      for (let i = 0; i <= s.length; i++) {
        const major = i % 5 === 0;
        ctx.fillStyle = major ? INK : 'rgba(21, 40, 74, 0.45)';
        ctx.fillRect(this.X(i) - (major ? 1 : 0.5), floor, major ? 2 : 1, major ? 9 : 5);
        if (i % labelStep === 0) ctx.fillText(i === 0 ? '0 ft' : String(i), this.X(i), floor + 11);
      }
    }
    ctx.fillStyle = INK;
    ctx.fillRect(left, floor - 1, right - left, 2);
  }

  drawThrower() {
    const { ctx } = this;
    const h = this.scene.launchHeight;
    const feetY = h - 3.6;
    const P = (x, y) => [this.X(x), this.Y(y)];
    if (feetY > 0.5) {
      // A platform: deck, legs, cross-brace and ladder.
      ctx.strokeStyle = 'rgba(21, 40, 74, 0.55)';
      ctx.lineWidth = Math.max(2, this.scale * 0.14);
      ctx.lineCap = 'round';
      const l = -this.leftFt + 0.5, r = -0.15;
      ctx.beginPath();
      ctx.moveTo(...P(l, feetY)); ctx.lineTo(...P(r, feetY));
      ctx.moveTo(...P(l + 0.3, feetY)); ctx.lineTo(...P(l + 0.3, 0));
      ctx.moveTo(...P(r - 0.3, feetY)); ctx.lineTo(...P(r - 0.3, 0));
      ctx.moveTo(...P(l + 0.3, 0)); ctx.lineTo(...P(r - 0.3, feetY));
      ctx.moveTo(...P(l, feetY)); ctx.lineTo(...P(l, feetY + 2.6));
      ctx.stroke();
      ctx.lineWidth = Math.max(1, this.scale * 0.07);
      ctx.beginPath();
      for (let y = 1; y < feetY; y += 1) { ctx.moveTo(...P(l + 0.3, y)); ctx.lineTo(...P(l + 1.2, y)); }
      ctx.moveTo(...P(l + 1.2, 0)); ctx.lineTo(...P(l + 1.2, feetY));
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, this.scale * 0.2);
    ctx.beginPath();
    ctx.moveTo(...P(-0.85, h - 0.25)); ctx.lineTo(...P(-0.95, h - 1.9));   // body
    ctx.lineTo(...P(-1.3, feetY));                                          // back leg
    ctx.moveTo(...P(-0.95, h - 1.9)); ctx.lineTo(...P(-0.6, feetY));        // front leg
    ctx.moveTo(...P(-0.85, h - 0.3)); ctx.lineTo(...P(-0.35, h - 0.45)); ctx.lineTo(...P(-0.08, h - 0.05)); // arm
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(this.X(-0.88), this.Y(h + 0.32), Math.max(4, this.scale * 0.36), 0, Math.PI * 2);
    ctx.fill();
  }

  drawTrail(flight, upTo, ghost) {
    const { ctx } = this;
    const path = flight.path;
    ctx.beginPath();
    for (let i = 0; i <= upTo; i++) {
      const p = path[i];
      if (i === 0) ctx.moveTo(this.X(p.x), this.Y(p.y));
      else ctx.lineTo(this.X(p.x), this.Y(p.y));
    }
    ctx.strokeStyle = ghost ? 'rgba(21, 40, 74, 0.13)' : 'rgba(21, 40, 74, 0.28)';
    ctx.lineWidth = ghost ? 1.5 : 2;
    ctx.setLineDash(ghost ? [5, 5] : []);
    ctx.stroke();
    ctx.setLineDash([]);
    if (ghost) return;
    // One dot every tenth of a second: dots close together mean a slow plane.
    ctx.fillStyle = 'rgba(21, 40, 74, 0.5)';
    for (let i = 6; i <= upTo; i += 6) {
      ctx.beginPath();
      ctx.arc(this.X(path[i].x), this.Y(path[i].y), 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPlane(xFt, yFt, thDeg, design, crumpled) {
    const { ctx } = this;
    const len = Math.max(30, Math.min(72, (design.length / 12) * this.scale * 2.3));
    const wing = 0.1 + 0.022 * design.wingspan;
    ctx.save();
    ctx.translate(this.X(xFt), this.Y(yFt));
    ctx.rotate((-thDeg * Math.PI) / 180);
    ctx.translate(-0.5 * len, 0); // the nose is the point that gets measured
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    // Body fold (in shadow), then the wing.
    ctx.beginPath();
    ctx.moveTo(0.5 * len, 0);
    ctx.lineTo(-0.5 * len, 0);
    ctx.lineTo(-0.4 * len, 0.17 * len);
    ctx.lineTo(0.12 * len, 0.1 * len);
    ctx.closePath();
    ctx.fillStyle = crumpled ? '#C9D2E0' : '#C7D3E4';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.5 * len, 0);
    ctx.lineTo(-0.5 * len, 0);
    ctx.lineTo(-0.5 * len, -wing * len);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawBonk(xFt, yFt) {
    const { ctx } = this;
    const x = this.X(xFt), y = this.Y(yFt);
    ctx.strokeStyle = GO;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      ctx.moveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8);
      ctx.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16);
    }
    ctx.stroke();
  }

  drawFlag(flight) {
    const { ctx } = this;
    const x = this.X(flight.landedOn ? flight.rawDistance : flight.distance);
    const baseY = this.Y(flight.landedOn ? flight.path[flight.path.length - 1].y : 0);
    const label = `${flight.distance} ft`;
    ctx.font = '700 15px Andika, sans-serif';
    const w = ctx.measureText(label).width + 16;
    const boxX = Math.max(4, Math.min(this.w - w - 4, x - w / 2));
    const boxY = baseY - 62;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, baseY); ctx.lineTo(x, boxY + 24);
    ctx.stroke();
    ctx.fillStyle = INK;
    roundRect(ctx, boxX, boxY, w, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, boxX + w / 2, boxY + 13.5);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar(ctx, cx, cy, r, fill, stroke) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.45 : r;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
}
