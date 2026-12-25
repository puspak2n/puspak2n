// The game stage: a side-on scene with a kid who winds up and throws, a
// camera that zooms in and follows the plane, rings to fly through, and
// particles and confetti. World units are feet: x runs along the floor from
// the thrower's hand, y is height above the floor.

import { ringPass } from './physics.js';
import { prefersStill } from './ui.js';
import * as sfx from './sfx.js';

const INK = '#15284A';
const GO = '#E0531C';
const GOOD = '#1B8A5A';
const MAT = '#2E6BE6';
const ROD_RED = '#D8453B';
const SUN = '#F7C92B';
const SKIN = '#B9794F';
const HAIR = '#2A1F1A';
const SHIRT = '#16A394';
const SHORTS = '#1F3A6E';

export const PAINT = {
  white: ['#FFFFFF', '#C7D3E4'], red: ['#F0575C', '#B93238'], orange: ['#F7993A', '#C46A12'],
  yellow: ['#FBD444', '#C79A10'], green: ['#4FBF7C', '#2A8650'], blue: ['#4C8BF0', '#2A5FBF'],
  purple: ['#9D6CE6', '#6A3DB5'], pink: ['#F47FB6', '#C24C86'], black: ['#3A4457', '#1C2433'],
};
const PARTY = ['#F0575C', '#F7993A', '#FBD444', '#4FBF7C', '#4C8BF0', '#9D6CE6', '#F47FB6'];

const DEFAULTS = {
  scene: 'hallway', length: 32, ceiling: 8, launchHeight: 4,
  mark: null, obstacles: [], rings: [], cadet: false, star: null, hops: null,
  guess: null, guessable: false, aim: null,
  design: { wingspan: 4, length: 11 },
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

export class Arena {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scene = { ...DEFAULTS };
    this.insets = { top: 8, bottom: 8 };
    this.cam = { k: 1, tx: 0, ty: 0 };
    this.goal = { k: 1, tx: 0, ty: 0 };
    this.flight = null;
    this.look = { color: 'white' };
    this.simTime = 0;
    this.done = true;
    this.runFlights = [];
    this.ghosts = [];
    this.anim = null;
    this.pose = 'hold';
    this.poseT = 0;
    this.mood = null;
    this.moodAt = 0;
    this.parts = [];
    this.confetti = [];
    this.passed = new Set();
    this.ringTimes = [];
    this.hitDone = false;
    this.shake = 0;
    this.landedAt = 0;
    this.onGuess = null;
    this.w = 0;
    this.h = 0;
    this.frame = 0;
    this.last = performance.now();
    this.now = 0;
    this.dead = false;

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement);
    this.onDown = (e) => this.pointer(e, true);
    this.onMove = (e) => { if (e.buttons) this.pointer(e, false); };
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    this.resize();
    const loop = (now) => {
      if (this.dead) return;
      this.tick(now);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy() {
    this.skip();
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
  }

  // ---- what the screens call ---------------------------------------------

  /** Replace the whole scene and forget old flights. */
  setScene(scene) {
    this.skip();
    this.scene = { ...DEFAULTS, ...scene };
    this.ghosts = [];
    this.runFlights = [];
    this.flight = null;
    this.passed.clear();
    this.mood = null;
    this.look = { color: 'white' };
    this.layout();
    this.cam = { k: 1, tx: 0, ty: 0 };
  }

  set(part) { Object.assign(this.scene, part); }

  /** Space the screen's own panels cover, so the whole room fits between them. */
  setInsets(insets) { this.insets = { ...this.insets, ...insets }; }

  clearFlights() {
    this.skip();
    this.ghosts = [];
    this.runFlights = [];
    this.flight = null;
    this.passed.clear();
    this.mood = null;
  }

  /** Call before each program run: earlier flights fade into ghost trails. */
  beginRun() {
    this.skip();
    const old = [...this.runFlights, ...(this.flight ? [this.flight] : [])];
    this.ghosts = [...this.ghosts, ...old].slice(-4);
    this.runFlights = [];
    this.flight = null;
    this.passed.clear();
    this.mood = null;
  }

  /**
   * Play one flight: wind-up, throw, follow the plane, land.
   * `more` means another throw follows straight away, so the camera stays in.
   */
  play(flight, { rate = 0.5, more = false } = {}) {
    this.skip();
    if (this.flight) this.runFlights.push(this.flight);
    this.flight = flight;
    this.look = flight.look || { color: 'white' };
    this.scene.design = flight.design;
    this.simTime = 0;
    this.done = false;
    this.hitDone = false;
    this.mood = null;
    this.ringTimes = this.scene.rings.map((ring) => ringPass(flight, ring));
    this.sound('windup');
    return new Promise((resolve) => {
      this.anim = { stage: 'windup', start: performance.now(), rate, more, resolve };
    });
  }

  skip() {
    const an = this.anim;
    if (!an) return;
    this.simTime = this.flight.path[this.flight.path.length - 1].t;
    this.ringTimes.forEach((t, i) => { if (t !== null) this.passed.add(i); });
    if (!this.done) this.land(true);
    if (!an.more) { this.goal = { k: 1, tx: 0, ty: 0 }; this.cam = { ...this.goal }; }
    this.finishAnim();
  }

  celebrate() {
    this.mood = 'cheer';
    this.moodAt = this.now;
    if (prefersStill()) return;
    for (let i = 0; i < 110; i++) {
      this.confetti.push({
        x: Math.random() * this.w, y: -20 - Math.random() * this.h * 0.5,
        vx: (Math.random() - 0.5) * 80, vy: 140 + Math.random() * 220,
        spin: Math.random() * 6, turn: (Math.random() - 0.5) * 12,
        size: 6 + Math.random() * 7, color: PARTY[i % PARTY.length], life: 3.4,
      });
    }
  }

  shrug() { this.mood = 'oops'; this.moodAt = this.now; }

  sound(name) { if (!this.quiet) sfx[name](); }

  // ---- input: planting the guess flag -------------------------------------

  pointer(e, isDown) {
    if (this.anim) { if (isDown) this.skip(); return; }
    if (!this.scene.guessable) return;
    const box = this.canvas.getBoundingClientRect();
    const wx = (e.clientX - box.left - this.cam.tx) / this.cam.k;
    const wy = (e.clientY - box.top - this.cam.ty) / this.cam.k;
    if (wy < this.Y(3) || wy > this.y0 + 70) return;
    const ft = Math.round((wx - this.x0) / this.S);
    if (ft < 1 || ft > this.scene.length) return;
    if (ft !== this.scene.guess) {
      this.scene.guess = ft;
      sfx.tick();
      if (this.onGuess) this.onGuess(ft);
    }
  }

  // ---- layout and camera ----------------------------------------------------

  resize() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(50, Math.floor(box.width));
    this.h = Math.max(50, Math.floor(box.height));
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.layout();
  }

  layout() {
    const s = this.scene;
    const elevated = s.launchHeight - 3.6 > 0.5;
    this.leftFt = elevated ? 5.2 : 3.6;
    this.tapeH = s.cadet ? 14 : 16;
    this.top0 = this.insets.top + 4;
    const spanFt = this.leftFt + s.length + 0.8;
    const tallFt = s.ceiling + 0.3;
    const availW = this.w - 12;
    const availH = Math.max(110, this.h - this.top0 - this.insets.bottom - (s.cadet ? 46 : 34));
    this.S = Math.min(availW / spanFt, availH / tallFt);
    this.x0 = 6 + (availW - spanFt * this.S) / 2 + this.leftFt * this.S;
    this.y0 = this.top0 + tallFt * this.S;
    this.kFollow = prefersStill() ? 1 : clamp((this.h * 0.8 - this.top0) / (tallFt * this.S), 1, Math.max(1, this.w / (12 * this.S)));
  }

  X(ft) { return this.x0 + ft * this.S; }
  Y(ft) { return this.y0 - ft * this.S; }

  followCam(xFt) {
    const k = this.kFollow;
    if (k <= 1.03 || this.follow === false) return { k: 1, tx: 0, ty: 0 };
    const s = this.scene;
    const minTx = this.w - (this.X(s.length + 0.8) + 6) * k;
    const maxTx = -(this.X(-this.leftFt) - 6) * k;
    const want = this.w * 0.4 - this.X(xFt) * k;
    const tx = minTx > maxTx ? (minTx + maxTx) / 2 : clamp(want, minTx, maxTx);
    return { k, tx, ty: this.top0 * (1 - k) };
  }

  // ---- time -------------------------------------------------------------------

  tick(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.now = now / 1000;
    this.frame += 1;
    this.layout();
    this.advance(now);

    const quick = this.anim && this.anim.stage === 'fly';
    const a = 1 - Math.exp(-dt / (quick ? 0.09 : 0.2));
    this.cam.k += (this.goal.k - this.cam.k) * a;
    this.cam.tx += (this.goal.tx - this.cam.tx) * a;
    this.cam.ty += (this.goal.ty - this.cam.ty) * a;
    this.shake *= Math.exp(-dt / 0.12);

    for (const p of this.parts) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.g || 0) * dt;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const c of this.confetti) {
      c.life -= dt;
      c.x += (c.vx + Math.sin(this.now * 3 + c.spin) * 40) * dt;
      c.y += c.vy * dt;
      c.spin += c.turn * dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < this.h + 30);

    // When nothing is happening, a slow idle frame rate is plenty.
    const busy = this.anim || this.parts.length || this.confetti.length || this.mood ||
      Math.abs(this.goal.k - this.cam.k) > 0.002 || Math.abs(this.goal.tx - this.cam.tx) > 0.5;
    if (busy || this.frame % 3 === 0) this.draw();
  }

  advance(now) {
    const an = this.anim;
    if (!an) { this.goal = { k: 1, tx: 0, ty: 0 }; return; }
    const still = prefersStill();
    const el = (now - an.start) / 1000;
    const windTime = still ? 0.2 : 0.6;
    if (an.stage === 'windup') {
      this.pose = 'windup';
      this.poseT = Math.min(1, el / windTime);
      this.goal = this.followCam(0);
      if (el >= windTime) {
        an.stage = 'fly';
        an.start = now;
        this.sound('whoosh');
        this.burst('speed', this.X(0.2), this.Y(this.scene.launchHeight));
      }
    } else if (an.stage === 'fly') {
      const total = this.flight.path[this.flight.path.length - 1].t;
      this.simTime = Math.min(total, el * an.rate);
      this.pose = 'follow';
      this.poseT = Math.min(1, el / 0.3);
      const at = this.sampleAt(this.simTime);
      this.goal = this.followCam(at.x);
      this.checkEvents(at);
      if (this.simTime >= total) { this.land(false); an.stage = 'hold'; an.start = now; }
    } else if (an.stage === 'hold') {
      if (el >= (an.more ? 0.5 : 0.9)) { an.stage = 'out'; an.start = now; }
    } else if (an.stage === 'out') {
      if (!an.more) this.goal = { k: 1, tx: 0, ty: 0 };
      if (el >= (an.more || still ? 0.05 : 0.65)) this.finishAnim();
    }
  }

  finishAnim() {
    const an = this.anim;
    this.anim = null;
    this.pose = 'watch';
    if (an) an.resolve();
  }

  checkEvents() {
    const hit = this.flight.events.find((e) => e.type === 'hit');
    if (hit && !this.hitDone && this.simTime >= hit.t) {
      this.hitDone = true;
      this.sound('bonk');
      if (!prefersStill()) this.shake = 1;
      this.burst('bonk', this.X(hit.x), this.Y(hit.y));
    }
    this.ringTimes.forEach((t, i) => {
      if (t !== null && this.simTime >= t && !this.passed.has(i)) {
        this.passed.add(i);
        this.sound('ding');
        const ring = this.scene.rings[i];
        this.burst('sparkle', this.X(ring.x), this.Y(ring.y));
      }
    });
  }

  land(quiet) {
    this.done = true;
    this.landedAt = this.now;
    if (quiet) return;
    this.sound('land');
    const last = this.flight.path[this.flight.path.length - 1];
    this.burst('dust', this.X(this.flight.rawDistance), this.Y(last.y));
  }

  burst(kind, x, y) {
    if (prefersStill()) return;
    const add = (p) => this.parts.push({ x, y, g: 0, ...p });
    if (kind === 'dust') {
      for (let i = 0; i < 9; i++) add({ kind, vx: (Math.random() - 0.3) * 90, vy: -20 - Math.random() * 60, g: 90, life: 0.55, max: 0.55, size: 5 + Math.random() * 6 });
    } else if (kind === 'sparkle') {
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; add({ kind, vx: Math.cos(a) * (60 + Math.random() * 70), vy: Math.sin(a) * (60 + Math.random() * 70), life: 0.6, max: 0.6, size: 4 + Math.random() * 3 }); }
    } else if (kind === 'bonk') {
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.3; add({ kind, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, g: 260, life: 0.6, max: 0.6, size: 8 }); }
    } else if (kind === 'speed') {
      for (let i = 0; i < 5; i++) add({ kind, y: y - 14 + i * 7, vx: -160 - Math.random() * 120, vy: 0, life: 0.3, max: 0.3, size: 18 + Math.random() * 16 });
    }
  }

  sampleAt(time) {
    const path = this.flight.path;
    let i = clamp(Math.floor(time * 60), 0, path.length - 1);
    while (i > 0 && path[i].t > time) i--;
    while (i < path.length - 1 && path[i + 1].t <= time) i++;
    const a = path[i], b = path[Math.min(i + 1, path.length - 1)];
    const span = b.t - a.t;
    const k = span > 0 ? clamp((time - a.t) / span, 0, 1) : 0;
    return { index: i, x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), th: mix(a.th, b.th, k) };
  }

  // ---- drawing ------------------------------------------------------------------

  draw() {
    const ctx = this.ctx;
    const s = this.scene;
    if (!this.w) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.save();
    const jx = this.shake > 0.02 ? (Math.random() - 0.5) * 14 * this.shake : 0;
    const jy = this.shake > 0.02 ? (Math.random() - 0.5) * 14 * this.shake : 0;
    ctx.translate(this.cam.tx + jx, this.cam.ty + jy);
    ctx.scale(this.cam.k, this.cam.k);

    if (s.scene === 'gym') this.drawGym(); else this.drawHallway();
    this.drawFloor();
    this.drawHeightChart();
    this.drawMark();
    this.drawRings(false);
    this.drawObstacles();
    this.drawGuess();

    for (const ghost of this.ghosts) this.drawTrail(ghost, ghost.path.length - 1, 0.12, false);
    for (const f of this.runFlights) {
      this.drawTrail(f, f.path.length - 1, 0.22, false);
      this.drawFlag(f, false);
    }

    const inHand = !this.flight || (this.anim && this.anim.stage === 'windup');
    const j = this.poseNow();
    const winding = this.anim && this.anim.stage === 'windup';
    const aim = winding ? this.flight.launch : (this.anim ? null : s.aim);
    if (aim) this.drawAim(aim);
    // In the hand, the plane is held near its tail, nose forward.
    const reach = (this.planeLen(s.design) / this.S) * 0.72;
    const tiltNow = ((j.tilt + (aim ? clamp(aim.angle, -45, 80) : 0)) * Math.PI) / 180;
    const held = [j.hand[0] + Math.cos(tiltNow) * reach, j.hand[1] + Math.sin(tiltNow) * reach];
    if (inHand) {
      this.held = held;
      this.drawPlane(held[0], held[1], j.tilt + (aim ? clamp(aim.angle, -45, 80) : 0), s.design, false, this.anim ? this.look : { color: 'white' });
      this.drawThrower(j);
    } else {
      this.drawThrower(j);
      const at = this.sampleAt(this.simTime);
      const hit = this.flight.events.find((e) => e.type === 'hit');
      const crumpled = !!hit && this.simTime >= hit.t;
      const landed = this.done && !this.flight.landedOn;
      let px = landed ? this.flight.distance : at.x, py = at.y;
      // For the first moment, slide from where the hand let go onto the real flight path.
      const flying = this.anim && this.anim.stage === 'fly';
      const since = flying ? (performance.now() - this.anim.start) / 1000 : 1;
      if (since < 0.16 && this.held) { const t = ease(since / 0.16); px = mix(this.held[0], px, t); py = mix(this.held[1], py, t); }
      this.drawTrail(this.flight, at.index, 0.34, true);
      this.drawShadow(px, py, this.flight.design);
      this.drawPlane(px, py, at.th, this.flight.design, crumpled, this.look);
      if (this.done) this.drawFlag(this.flight, true);
      else this.drawBubble(at.x, at.y);
    }
    this.drawRings(true);
    this.drawCounting();
    this.drawParts();
    ctx.restore();
    this.drawConfetti();
  }

  drawHallway() {
    const { ctx } = this;
    const s = this.scene;
    const far = this.X(s.length), top = this.Y(s.ceiling), floor = this.y0;
    const left = this.X(-this.leftFt) - 3000;
    // Wall, with a darker band below the rail.
    ctx.fillStyle = '#E3EEF6';
    ctx.fillRect(left, top, far - left, floor - top);
    ctx.fillStyle = '#C9DDEC';
    ctx.fillRect(left, this.Y(3.1), far - left, floor - this.Y(3.1));
    ctx.fillStyle = '#F7B84B';
    ctx.fillRect(left, this.Y(3.3), far - left, 0.2 * this.S);

    const ft = this.S;
    const lockers = (from, count) => {
      for (let i = 0; i < count; i++) {
        const x = from + i * 1.1;
        if (x + 1 > s.length - 0.2) break;
        ctx.fillStyle = i % 2 ? '#4E86D6' : '#3F74C4';
        ctx.fillRect(this.X(x), this.Y(6.3), ft, 6.3 * ft);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        for (let v = 0; v < 3; v++) ctx.fillRect(this.X(x + 0.2), this.Y(5.9 - v * 0.22), 0.6 * ft, Math.max(1, 0.07 * ft));
        ctx.fillStyle = '#F3F6FA';
        ctx.fillRect(this.X(x + 0.72), this.Y(3.5), 0.14 * ft, 0.42 * ft);
        ctx.fillStyle = 'rgba(21, 40, 74, 0.25)';
        ctx.fillRect(this.X(x), this.Y(0.25), ft, 0.25 * ft);
      }
    };
    const door = (x) => {
      if (x + 2.8 > s.length - 0.2) return;
      ctx.fillStyle = '#C8935A';
      ctx.fillRect(this.X(x), this.Y(6.9), 2.8 * ft, 6.9 * ft);
      ctx.fillStyle = '#A97742';
      ctx.fillRect(this.X(x), this.Y(6.9), 2.8 * ft, 0.18 * ft);
      ctx.fillStyle = '#BFE3FA';
      ctx.fillRect(this.X(x + 0.55), this.Y(6.1), 1.7 * ft, 2 * ft);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillRect(this.X(x + 0.7), this.Y(6), 0.35 * ft, 1.8 * ft);
      ctx.fillStyle = '#F3D36B';
      ctx.beginPath();
      ctx.arc(this.X(x + 2.4), this.Y(3.3), Math.max(2, 0.11 * ft), 0, Math.PI * 2);
      ctx.fill();
    };
    lockers(3.6, 7);
    door(12);
    lockers(15.6, 6);
    door(22.8);
    // Notice board with pinned papers.
    if (s.length >= 31) {
      ctx.fillStyle = '#B9814A';
      ctx.fillRect(this.X(26.5), this.Y(6.3), 4.6 * ft, 2.9 * ft);
      ctx.fillStyle = '#E0B77E';
      ctx.fillRect(this.X(26.65), this.Y(6.15), 4.3 * ft, 2.6 * ft);
      [['#F0575C', 26.9, 6], ['#FBD444', 27.9, 5.7], ['#4FBF7C', 28.9, 6], ['#4C8BF0', 29.9, 5.6], ['#F47FB6', 27.4, 4.7], ['#FFFFFF', 29, 4.7]].forEach(([c, x, y]) => {
        ctx.fillStyle = c;
        ctx.fillRect(this.X(x), this.Y(y), 0.75 * ft, 0.9 * ft);
      });
    }
    // Clock.
    const cx = this.X(15.05), cy = this.Y(7.1), r = 0.42 * ft;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, 0.06 * ft);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - r * 0.7); ctx.moveTo(cx, cy); ctx.lineTo(cx + r * 0.5, cy + r * 0.15); ctx.stroke();

    this.drawShell(top, far, floor, left, [5, 13.5, 22, 30]);
  }

  drawGym() {
    const { ctx } = this;
    const s = this.scene;
    const ft = this.S;
    const far = this.X(s.length), top = this.Y(s.ceiling), floor = this.y0;
    const left = this.X(-this.leftFt) - 3000;
    ctx.fillStyle = '#F4ECDD';
    ctx.fillRect(left, top, far - left, floor - top);
    // Blue crash mats along the bottom of the wall.
    for (let x = -8; x < s.length; x += 4) {
      ctx.fillStyle = (Math.round(x / 4) % 2) ? '#3D6FBF' : '#4A7DCE';
      ctx.fillRect(this.X(x), this.Y(6), 4 * ft, 6 * ft);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(left, this.Y(6), far - left, 0.25 * ft);
    // High windows.
    for (let x = 6; x + 9 < s.length; x += 15) {
      if (x > 24 && x < 40) continue; // room for the scoreboard
      ctx.fillStyle = '#BFE3FA';
      ctx.fillRect(this.X(x), this.Y(18.5), 9 * ft, 5 * ft);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, 0.25 * ft);
      ctx.strokeRect(this.X(x), this.Y(18.5), 9 * ft, 5 * ft);
      ctx.beginPath();
      ctx.moveTo(this.X(x + 3), this.Y(18.5)); ctx.lineTo(this.X(x + 3), this.Y(13.5));
      ctx.moveTo(this.X(x + 6), this.Y(18.5)); ctx.lineTo(this.X(x + 6), this.Y(13.5));
      ctx.stroke();
    }
    // Scoreboard: counts the feet live.
    const bx = this.X(27), by = this.Y(18.6), bw = 11 * ft, bh = 5 * ft;
    ctx.fillStyle = '#1C2433';
    roundRect(ctx, bx, by, bw, bh, 0.4 * ft); ctx.fill();
    ctx.fillStyle = '#8FA2C2';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `400 ${Math.max(7, 1.05 * ft)}px Bungee, sans-serif`;
    ctx.fillText('FEET', bx + bw / 2, by + bh * 0.24);
    ctx.fillStyle = SUN;
    ctx.font = `400 ${Math.max(11, 2.5 * ft)}px Bungee, sans-serif`;
    let shown = '--';
    if (this.flight && !(this.anim && this.anim.stage === 'windup')) {
      shown = String(this.done ? this.flight.distance : Math.max(0, Math.round(this.sampleAt(this.simTime).x)));
    }
    ctx.fillText(shown, bx + bw / 2, by + bh * 0.64);
    // Bunting.
    for (let x = 1; x < s.length - 1; x += 1.6) {
      ctx.fillStyle = PARTY[Math.round(x / 1.6) % PARTY.length];
      ctx.beginPath();
      ctx.moveTo(this.X(x), this.Y(21)); ctx.lineTo(this.X(x + 1.3), this.Y(21)); ctx.lineTo(this.X(x + 0.65), this.Y(19.7));
      ctx.closePath(); ctx.fill();
    }
    // Basketball hoop on the far wall, rim at 10 ft like a real one.
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, 0.1 * ft);
    ctx.fillRect(this.X(s.length - 0.4), this.Y(13.2), 0.4 * ft, 3.7 * ft);
    ctx.strokeRect(this.X(s.length - 0.4), this.Y(13.2), 0.4 * ft, 3.7 * ft);
    ctx.strokeStyle = GO;
    ctx.lineWidth = Math.max(2, 0.18 * ft);
    ctx.beginPath(); ctx.moveTo(this.X(s.length - 0.4), this.Y(10)); ctx.lineTo(this.X(s.length - 1.9), this.Y(10)); ctx.stroke();
    ctx.strokeStyle = 'rgba(21, 40, 74, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) { ctx.moveTo(this.X(s.length - 0.5 - i * 0.45), this.Y(10)); ctx.lineTo(this.X(s.length - 0.8 - i * 0.27), this.Y(8.6)); }
    ctx.stroke();

    this.drawShell(top, far, floor, left, [10, 25, 40, 55]);
  }

  /** Ceiling edge, lamps with a soft glow, and the solid far wall. */
  drawShell(top, far, floor, left, lamps) {
    const { ctx } = this;
    const s = this.scene;
    const ft = this.S;
    for (const x of lamps) {
      if (x > s.length - 1) continue;
      const glow = ctx.createLinearGradient(0, top, 0, floor);
      glow.addColorStop(0, 'rgba(255, 244, 196, 0.34)');
      glow.addColorStop(1, 'rgba(255, 244, 196, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(this.X(x - 0.9), top); ctx.lineTo(this.X(x + 0.9), top);
      ctx.lineTo(this.X(x + 3.2), floor); ctx.lineTo(this.X(x - 3.2), floor);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFE9A6';
      ctx.fillRect(this.X(x - 0.9), top, 1.8 * ft, Math.max(3, 0.16 * ft));
    }
    ctx.fillStyle = '#9FB0C8';
    ctx.fillRect(left, top - 0.3 * ft, far - left + 0.8 * ft, 0.3 * ft);
    ctx.fillRect(far, top, 0.8 * ft, floor - top);
    ctx.fillStyle = 'rgba(21, 40, 74, 0.22)';
    ctx.fillRect(far, top, Math.max(2, 0.1 * ft), floor - top);
  }

  drawFloor() {
    const { ctx } = this;
    const s = this.scene;
    const gym = s.scene === 'gym';
    const floor = this.y0, ft = this.S;
    const left = this.X(-this.leftFt) - 3000, right = this.X(s.length + 0.8) + 3000;
    ctx.fillStyle = gym ? '#E3BC7C' : '#E9DCC3';
    ctx.fillRect(left, floor, right - left, 4000);
    // Lines that spread out toward the viewer make the floor look deep.
    ctx.strokeStyle = gym ? 'rgba(140, 92, 30, 0.22)' : 'rgba(120, 100, 70, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    let y = floor + this.tapeH + 6;
    for (let i = 0; i < 14; i++) { ctx.moveTo(left, y); ctx.lineTo(right, y); y += 10 * Math.pow(1.45, i); }
    if (!gym) {
      const vx = this.X(s.length / 2), vy = floor - 7 * ft;
      for (let x = -12; x <= s.length + 12; x += 2) {
        const bx = this.X(x), m = 2600 / (floor + this.tapeH - vy);
        ctx.moveTo(bx, floor + this.tapeH);
        ctx.lineTo(bx + (bx - vx) * m, floor + this.tapeH + 2600);
      }
    }
    ctx.stroke();
    if (gym) {
      ctx.fillStyle = 'rgba(61, 111, 191, 0.5)';
      ctx.fillRect(left, floor + this.tapeH + 20, right - left, 6);
    }

    // The tape measure on the floor.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    if (s.cadet) {
      for (let i = 0; i < s.length; i++) {
        ctx.fillStyle = i % 2 ? MAT : ROD_RED;
        ctx.fillRect(this.X(i), floor, ft, this.tapeH);
      }
      ctx.fillStyle = INK;
      ctx.font = `700 ${clamp(ft * 0.56, 11, 22)}px Andika, sans-serif`;
      for (let i = 0; i <= s.length; i++) ctx.fillText(String(i), this.X(i), floor + this.tapeH + 4);
    } else {
      ctx.fillStyle = SUN;
      ctx.fillRect(this.X(0), floor, s.length * ft, this.tapeH);
      const every = ft >= 22 ? 1 : 5;
      ctx.fillStyle = INK;
      for (let i = 0; i <= s.length; i++) {
        const major = i % 5 === 0;
        ctx.fillRect(this.X(i) - (major ? 1 : 0.5), floor, major ? 2 : 1, major ? this.tapeH : this.tapeH * 0.4);
      }
      ctx.font = `700 ${clamp(ft * 0.5, 11, 15)}px Andika, sans-serif`;
      for (let i = 0; i <= s.length; i += every) {
        if (every === 1 && i % 5 !== 0) ctx.globalAlpha = 0.62;
        ctx.fillText(String(i), this.X(i), floor + this.tapeH + 3);
        ctx.globalAlpha = 1;
      }
    }
    ctx.fillStyle = INK;
    ctx.fillRect(left, floor - 1, right - left, 2);
  }

  /** A height chart on the wall behind the thrower, like the ones kids are measured on. */
  drawHeightChart() {
    const { ctx } = this;
    const s = this.scene;
    if (s.cadet) return;
    const ft = this.S;
    const x = this.X(-this.leftFt + 0.35), step = s.ceiling > 12 ? 5 : 2, upTo = s.ceiling - 0.6;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(x, this.Y(upTo), 0.75 * ft, upTo * ft);
    ctx.fillStyle = INK;
    ctx.font = `700 ${clamp(ft * 0.36, 9, 12)}px Andika, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (let y = 1; y <= upTo; y++) {
      const major = y % step === 0;
      ctx.fillRect(x, this.Y(y), (major ? 0.75 : 0.3) * ft, 1);
      if (major) ctx.fillText(`${y}`, x + 0.4 * ft, this.Y(y) - 1);
    }
  }

  drawMark() {
    const { ctx } = this;
    const s = this.scene;
    const m = s.mark;
    if (m && m.kind === 'mat') {
      const x = this.X(m.from), w = (m.to - m.from) * this.S, t = Math.max(7, 0.36 * this.S);
      ctx.fillStyle = MAT;
      roundRect(ctx, x, this.y0 - t, w, t, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.fillRect(x + 4, this.y0 - t + 2, w - 8, 2);
    }
    if (m && m.kind === 'line') {
      const x = this.X(m.from);
      const pulse = 0.34 + 0.12 * Math.sin(this.now * 3);
      ctx.fillStyle = `rgba(27, 138, 90, ${pulse})`;
      ctx.fillRect(x, this.y0 - Math.max(6, 0.3 * this.S), this.X(s.length) - x, Math.max(6, 0.3 * this.S));
      const poleTop = this.Y(Math.min(3, s.ceiling * 0.32));
      ctx.strokeStyle = GOOD;
      ctx.lineWidth = Math.max(2.5, 0.1 * this.S);
      ctx.beginPath(); ctx.moveTo(x, this.y0); ctx.lineTo(x, poleTop); ctx.stroke();
      // Chequered finish flag.
      const fw = Math.max(18, 0.9 * this.S), fh = fw * 0.66, wave = Math.sin(this.now * 4) * 2;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#FFFFFF' : GOOD;
        ctx.fillRect(x + (i * fw) / 3, poleTop + (j * fh) / 2 + wave * (i / 3), fw / 3, fh / 2);
      }
    }
  }

  /** Rings are drawn in two halves so the plane passes through them. */
  drawRings(front) {
    const { ctx } = this;
    this.scene.rings.forEach((ring, i) => {
      const got = this.passed.has(i);
      const cx = this.X(ring.x), cy = this.Y(ring.y);
      const ry = ring.r * this.S, rx = ry * 0.3;
      const bob = got ? 0 : Math.sin(this.now * 2.4 + i) * 2;
      ctx.lineWidth = Math.max(4, 0.22 * this.S);
      ctx.strokeStyle = got ? '#34C27B' : (front ? '#FFB01F' : '#D98A00');
      ctx.beginPath();
      if (front) ctx.ellipse(cx, cy + bob, rx, ry, 0, -Math.PI / 2, Math.PI / 2);
      else ctx.ellipse(cx, cy + bob, rx, ry, 0, Math.PI / 2, Math.PI * 1.5);
      ctx.stroke();
      if (front && !got) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = Math.max(1.5, 0.07 * this.S);
        ctx.beginPath();
        ctx.ellipse(cx, cy + bob, rx, ry, 0, -0.9, -0.2);
        ctx.stroke();
      }
    });
  }

  drawCounting() {
    const { ctx } = this;
    const s = this.scene;
    if (s.hops && s.hops.to !== s.hops.from) {
      const dir = s.hops.to > s.hops.from ? 1 : -1;
      ctx.strokeStyle = GO;
      ctx.lineWidth = Math.max(3, 0.12 * this.S);
      for (let a = s.hops.from; a !== s.hops.to; a += dir) {
        const x1 = this.X(a), x2 = this.X(a + dir);
        ctx.beginPath();
        ctx.moveTo(x1, this.y0 - 4);
        ctx.quadraticCurveTo((x1 + x2) / 2, this.y0 - 4 - this.S * 0.9, x2, this.y0 - 4);
        ctx.stroke();
      }
    }
    if (s.star) {
      const r = Math.max(12, this.S * 0.45) * (1 + 0.06 * Math.sin(this.now * 4));
      drawStar(ctx, this.X(s.star.at), this.y0 - r - 3, r, SUN, INK);
    }
  }

  drawObstacles() {
    const { ctx } = this;
    for (const o of this.scene.obstacles) {
      const x = this.X(o.x), y = this.Y(o.y + o.h), w = o.w * this.S, hgt = o.h * this.S;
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
        ctx.beginPath(); ctx.rect(x, y, w, hgt); ctx.clip();
        ctx.strokeStyle = SUN;
        ctx.lineWidth = Math.max(3, 0.16 * this.S);
        for (let d = -hgt; d < w + hgt; d += Math.max(10, 0.5 * this.S)) {
          ctx.beginPath(); ctx.moveTo(x + d, y + hgt); ctx.lineTo(x + d + hgt, y); ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, hgt);
      }
    }
  }

  drawGuess() {
    const { ctx } = this;
    const g = this.scene.guess;
    if (g === null || g === undefined || Number.isNaN(g)) return;
    const x = this.X(clamp(g, 0, this.scene.length));
    const top = this.y0 - Math.max(46, 1.9 * this.S);
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(2, 0.08 * this.S);
    ctx.beginPath(); ctx.moveTo(x, this.y0); ctx.lineTo(x, top); ctx.stroke();
    const label = `my guess ${g}`;
    ctx.font = `700 ${clamp(this.S * 0.42, 11, 14)}px Andika, sans-serif`;
    const w = ctx.measureText(label).width + 14, hgt = Math.max(20, 0.72 * this.S);
    ctx.fillStyle = SUN;
    ctx.beginPath();
    ctx.moveTo(x, top); ctx.lineTo(x + w, top); ctx.lineTo(x + w - 7, top + hgt / 2); ctx.lineTo(x + w, top + hgt); ctx.lineTo(x, top + hgt);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, top + hgt / 2 + 0.5);

    // After the landing, a tape shows how far off the guess was.
    if (this.flight && this.done && !this.anim) {
      const lx = this.X(this.flight.distance);
      const off = Math.abs(g - this.flight.distance);
      if (off > 0) {
        const y = this.y0 - Math.max(9, 0.34 * this.S);
        ctx.strokeStyle = GO;
        ctx.lineWidth = Math.max(3, 0.13 * this.S);
        ctx.setLineDash([8, 5]);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lx, y); ctx.stroke();
        ctx.setLineDash([]);
        const text = `off by ${Math.round(off * 10) / 10}`;
        const tw = ctx.measureText(text).width + 12;
        ctx.fillStyle = GO;
        roundRect(ctx, (x + lx) / 2 - tw / 2, y - 22, tw, 18, 5); ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.fillText(text, (x + lx) / 2, y - 12.5);
      }
    }
  }

  /**
   * The aim guide: a protractor at the throwing hand with an arrow along the
   * throw angle, so "angle=20" can be seen as a tilt, not only read as a number.
   */
  drawAim(aim) {
    const { ctx } = this;
    const px = this.X(0.15), py = this.Y(this.scene.launchHeight);
    const R = clamp(3 * this.S, 64, 118);
    const dir = (deg, r) => [px + Math.cos((deg * Math.PI) / 180) * r, py - Math.sin((deg * Math.PI) / 180) * r];
    const angle = clamp(aim.angle, -45, 80);

    // The protractor face, from 45 degrees down to 80 degrees up.
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, R, (45 * Math.PI) / 180, (-80 * Math.PI) / 180, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(21, 40, 74, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = `700 ${clamp(R * 0.13, 9, 13)}px Andika, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let d = -40; d <= 80; d += 10) {
      const big = d % 30 === 0;
      const [x1, y1] = dir(d, R - (big ? 11 : 6)), [x2, y2] = dir(d, R);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      if (big) { const [tx, ty] = dir(d, R - 21); ctx.fillText(String(d), tx, ty); }
    }
    // Flat is the dashed line.
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(...dir(0, R + 12)); ctx.stroke();
    ctx.setLineDash([]);

    // The slice between flat and the throw, then the arrow.
    if (angle !== 0) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, R * 0.62, 0, (-angle * Math.PI) / 180, angle > 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(224, 83, 28, 0.38)';
      ctx.fill();
    }
    const reach = R + 16 + clamp((aim.speed || 10) / 30, 0, 1) * R * 0.45;
    const [ax, ay] = dir(angle, reach);
    ctx.strokeStyle = GO;
    ctx.fillStyle = GO;
    ctx.lineWidth = Math.max(3.5, R * 0.05);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ax, ay); ctx.stroke();
    const [bx, by] = dir(angle + 9, reach - 13), [cx, cy] = dir(angle - 9, reach - 13);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();

    const words = angle === 0 ? '0° flat' : `${Math.abs(angle)}° ${angle > 0 ? 'up' : 'down'}`;
    ctx.font = `700 ${clamp(R * 0.17, 12, 16)}px Andika, sans-serif`;
    const w = ctx.measureText(words).width + 14, hgt = clamp(R * 0.26, 20, 26);
    const [lx, ly] = dir(angle, reach + 8);
    const boxY = clamp(ly - hgt / 2 + (angle < 0 ? 14 : -14), this.Y(this.scene.ceiling) + 2, this.y0 - hgt - 2);
    roundRect(ctx, lx, boxY, w, hgt, 7);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.fillText(words, lx + 7, boxY + hgt / 2 + 1);
  }

  /** Works out the kid's pose: where each joint is, in feet. */
  poseNow() {
    const h = this.scene.launchHeight;
    const feetY = h - 4.05 > 0.5 ? h - 4.05 : 0;
    // Where the throwing hand is, how far the body leans, where the other hand is.
    const POSES = {
      hold: { hand: [0.3, 0.05], lean: 0, other: [-1.55, -1.8] },
      back: { hand: [-2.0, -0.55], lean: -0.26, other: [-0.15, -0.9] },
      release: { hand: [0.05, 0.1], lean: 0.16, other: [-1.7, -1.5] },
      follow: { hand: [0.55, -1.3], lean: 0.28, other: [-1.8, -1.2] },
      watch: { hand: [-0.35, -2.0], lean: 0.04, other: [-1.5, -2.0] },
      cheer: { hand: [-0.3, 1.0], lean: 0, other: [-1.6, 1.0] },
      oops: { hand: [-0.6, 0.35], lean: -0.05, other: [-1.25, 0.35] },
    };
    const blend = (a, b, t) => ({
      hand: [mix(a.hand[0], b.hand[0], t), mix(a.hand[1], b.hand[1], t)],
      lean: mix(a.lean, b.lean, t),
      other: [mix(a.other[0], b.other[0], t), mix(a.other[1], b.other[1], t)],
    });
    let pose = POSES.hold, hop = 0;
    if (this.pose === 'windup') {
      const t = this.poseT;
      pose = t < 0.68 ? blend(POSES.hold, POSES.back, ease(t / 0.68)) : blend(POSES.back, POSES.release, ease((t - 0.68) / 0.32));
    } else if (this.pose === 'follow') {
      pose = blend(POSES.release, POSES.follow, ease(this.poseT));
    } else if (this.mood === 'cheer') {
      pose = POSES.cheer;
      hop = Math.abs(Math.sin((this.now - this.moodAt) * 7)) * 0.55;
    } else if (this.mood === 'oops') {
      pose = POSES.oops;
    } else if (this.flight) {
      pose = POSES.watch;
    }
    const bob = this.anim ? 0 : Math.sin(this.now * 2.2) * 0.03;
    const base = feetY + hop;
    const hip = [-1.0, base + 1.85 + bob];
    const sh = [-1.0 + Math.sin(pose.lean) * 1.45, base + 1.85 + Math.cos(pose.lean) * 1.42 + bob];
    return {
      feetY, base, hip, sh,
      head: [sh[0] + Math.sin(pose.lean) * 0.55 + 0.05, sh[1] + 0.62],
      hand: [pose.hand[0], h + pose.hand[1] + hop + bob],
      other: [pose.other[0], h + pose.other[1] + hop + bob],
      tilt: this.pose === 'windup' ? mix(0, 14, Math.sin(this.poseT * Math.PI)) : 0,
    };
  }

  /** Draws the kid (and the platform, when he stands on one). */
  drawThrower(j) {
    const { ctx } = this;
    const { feetY, base, hip, sh, head, hand, other } = j;
    const P = (x, y) => [this.X(x), this.Y(y)];
    const ft = this.S;

    if (feetY > 0.5) {
      // A wooden platform with a ladder.
      ctx.strokeStyle = '#8A5A2B';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(3, ft * 0.22);
      const l = -this.leftFt + 0.7, r = 0.05;
      ctx.beginPath();
      ctx.moveTo(...P(l + 0.4, feetY)); ctx.lineTo(...P(l + 0.4, 0));
      ctx.moveTo(...P(r - 0.5, feetY)); ctx.lineTo(...P(r - 0.5, 0));
      ctx.moveTo(...P(l + 0.4, 0.4)); ctx.lineTo(...P(r - 0.5, feetY - 0.4));
      ctx.moveTo(...P(l, feetY + 2.4)); ctx.lineTo(...P(l, feetY));
      ctx.stroke();
      ctx.lineWidth = Math.max(1.5, ft * 0.1);
      ctx.beginPath();
      for (let y = 0.9; y < feetY; y += 0.9) { ctx.moveTo(...P(l + 0.4, y)); ctx.lineTo(...P(l + 1.4, y)); }
      ctx.moveTo(...P(l + 1.4, 0)); ctx.lineTo(...P(l + 1.4, feetY));
      ctx.stroke();
      ctx.fillStyle = '#B9814A';
      ctx.fillRect(this.X(l - 0.1), this.Y(feetY), (r - l + 0.2) * ft, Math.max(4, 0.28 * ft));
    }

    const limb = (a, b, bend, colour, width) => {
      // Two-bone arm or leg: find the elbow or knee.
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const d = Math.min(Math.hypot(dx, dy), 1.69);
      const up = Math.sqrt(Math.max(0, 0.85 * 0.85 - (d / 2) * (d / 2)));
      const mx = a[0] + dx / 2, my = a[1] + dy / 2;
      const n = Math.hypot(dx, dy) || 1;
      const joint = [mx + (-dy / n) * up * bend, my + (dx / n) * up * bend];
      ctx.strokeStyle = colour;
      ctx.lineWidth = Math.max(3, width * ft);
      ctx.beginPath();
      ctx.moveTo(...P(...a)); ctx.lineTo(...P(...joint)); ctx.lineTo(...P(...b));
      ctx.stroke();
    };
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    limb(sh, other, 1, SKIN, 0.24);                                   // far arm
    limb(hip, [-1.42, base + 0.12], -0.45, SHORTS, 0.34);             // back leg
    limb(hip, [-0.62, base + 0.12], -0.45, SHORTS, 0.34);             // front leg
    for (const fx of [-1.42, -0.62]) {                                // shoes
      ctx.fillStyle = '#E5484D';
      roundRect(ctx, this.X(fx - 0.2), this.Y(base + 0.26), 0.62 * ft, 0.26 * ft, 0.1 * ft);
      ctx.fill();
    }
    ctx.strokeStyle = SHIRT;                                          // body
    ctx.lineWidth = Math.max(8, 0.78 * ft);
    ctx.beginPath(); ctx.moveTo(...P(hip[0], hip[1] + 0.2)); ctx.lineTo(...P(sh[0], sh[1] - 0.1)); ctx.stroke();
    ctx.strokeStyle = SHORTS;
    ctx.lineWidth = Math.max(8, 0.8 * ft);
    ctx.beginPath(); ctx.moveTo(...P(hip[0], hip[1] + 0.12)); ctx.lineTo(...P(hip[0], hip[1] - 0.05)); ctx.stroke();

    const hr = 0.47 * ft;                                             // head
    const [hx, hy] = P(...head);
    ctx.fillStyle = SKIN;
    ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = HAIR;
    ctx.beginPath(); ctx.arc(hx - hr * 0.08, hy - hr * 0.12, hr * 1.02, Math.PI * 0.92, Math.PI * 1.9); ctx.lineTo(hx + hr * 0.2, hy - hr * 0.35); ctx.closePath(); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(hx + hr * 0.45, hy - hr * 0.02, Math.max(1.3, hr * 0.11), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.3, hr * 0.1);
    ctx.beginPath();
    if (this.mood === 'oops') ctx.arc(hx + hr * 0.42, hy + hr * 0.58, hr * 0.2, Math.PI * 1.15, Math.PI * 1.85);
    else ctx.arc(hx + hr * 0.36, hy + hr * 0.3, hr * (this.mood === 'cheer' ? 0.32 : 0.24), 0.15, Math.PI * 0.8);
    ctx.stroke();

    limb(sh, hand, -1, SKIN, 0.24);                                   // throwing arm
    ctx.strokeStyle = SHIRT;
    ctx.lineWidth = Math.max(4, 0.36 * ft);
    ctx.beginPath(); ctx.moveTo(...P(...sh)); ctx.lineTo(...P(mix(sh[0], hand[0], 0.16), mix(sh[1], hand[1], 0.16))); ctx.stroke();

  }

  drawTrail(flight, upTo, alpha, dots) {
    const { ctx } = this;
    const path = flight.path;
    ctx.beginPath();
    for (let i = 0; i <= upTo; i++) {
      const p = path[i];
      if (i === 0) ctx.moveTo(this.X(p.x), this.Y(p.y)); else ctx.lineTo(this.X(p.x), this.Y(p.y));
    }
    ctx.strokeStyle = `rgba(21, 40, 74, ${alpha})`;
    ctx.lineWidth = dots ? 2.5 : 1.8;
    ctx.setLineDash(dots ? [] : [6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (!dots) return;
    // One dot every tenth of a second: dots close together mean a slow plane.
    ctx.fillStyle = 'rgba(21, 40, 74, 0.55)';
    for (let i = 6; i <= upTo; i += 6) {
      ctx.beginPath();
      ctx.arc(this.X(path[i].x), this.Y(path[i].y), 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Drawn length of the plane: near true size when zoomed in, but never too small to see. */
  planeLen(design) {
    const onScreen = clamp((design.length / 12) * this.S * this.cam.k * 1.5, 46, 120);
    return onScreen / this.cam.k;
  }

  drawShadow(xFt, yFt, design) {
    const { ctx } = this;
    const len = this.planeLen(design);
    const fade = clamp(1 - yFt / 9, 0.15, 1);
    ctx.fillStyle = `rgba(21, 40, 74, ${0.2 * fade})`;
    ctx.beginPath();
    ctx.ellipse(this.X(xFt) - len * 0.4, this.y0 + this.tapeH * 0.5, len * 0.42 * fade, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPlane(xFt, yFt, thDeg, design, crumpled, look) {
    const { ctx } = this;
    const len = this.planeLen(design);
    const wing = 0.1 + 0.022 * design.wingspan;
    const [fill, shade] = PAINT[(look && look.color) || 'white'] || PAINT.white;
    ctx.save();
    ctx.translate(this.X(xFt), this.Y(yFt));
    ctx.rotate((-thDeg * Math.PI) / 180);
    ctx.translate(-0.5 * len, 0); // the nose is the point that gets measured
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(0.5 * len, 0); ctx.lineTo(-0.5 * len, 0); ctx.lineTo(-0.4 * len, 0.17 * len); ctx.lineTo(0.12 * len, 0.1 * len);
    ctx.closePath();
    ctx.fillStyle = shade; ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.5 * len, 0); ctx.lineTo(-0.5 * len, 0); ctx.lineTo(-0.5 * len, -wing * len);
    ctx.closePath();
    ctx.fillStyle = crumpled ? shade : fill; ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /** The live distance, riding above the plane. */
  drawBubble(xFt, yFt) {
    const { ctx } = this;
    const label = `${Math.max(0, Math.round(xFt))} ft`;
    ctx.font = '700 14px Andika, sans-serif';
    const w = ctx.measureText(label).width + 14;
    const x = this.X(xFt) - w / 2, y = this.Y(yFt) - 40;
    ctx.fillStyle = 'rgba(21, 40, 74, 0.86)';
    roundRect(ctx, x, y, w, 22, 11); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + 11.5);
  }

  drawFlag(flight, big) {
    const { ctx } = this;
    const x = this.X(flight.landedOn ? flight.rawDistance : flight.distance);
    const baseY = this.Y(flight.landedOn ? flight.path[flight.path.length - 1].y : 0);
    const label = `${flight.distance} ft`;
    const pop = big ? 1 + 0.35 * Math.max(0, 1 - (this.now - this.landedAt) * 4) : 1;
    const size = (big ? 19 : 13) * pop;
    ctx.font = `700 ${size}px Andika, sans-serif`;
    const w = ctx.measureText(label).width + (big ? 20 : 12), hgt = size + (big ? 12 : 8);
    const boxX = x - w / 2, boxY = baseY - (big ? 74 : 52) - (pop - 1) * 20;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x, boxY + hgt); ctx.stroke();
    ctx.fillStyle = big ? GO : 'rgba(21, 40, 74, 0.78)';
    roundRect(ctx, boxX, boxY, w, hgt, 7); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, boxY + hgt / 2 + 1);
  }

  drawParts() {
    const { ctx } = this;
    for (const p of this.parts) {
      const t = p.life / p.max;
      if (p.kind === 'dust') {
        ctx.fillStyle = `rgba(170, 150, 120, ${0.55 * t})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.4 - t * 0.6), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'sparkle') {
        drawStar(ctx, p.x, p.y, p.size * (0.5 + t), `rgba(255, 196, 40, ${t})`, null);
      } else if (p.kind === 'bonk') {
        drawStar(ctx, p.x, p.y, p.size * (0.6 + t * 0.6), `rgba(240, 100, 40, ${t})`, null);
      } else if (p.kind === 'speed') {
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.8 * t})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.size, p.y); ctx.stroke();
      }
    }
  }

  drawConfetti() {
    const { ctx } = this;
    for (const c of this.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.spin);
      ctx.globalAlpha = Math.min(1, c.life);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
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
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}
