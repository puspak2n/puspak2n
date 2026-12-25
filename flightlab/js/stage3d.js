// The 3D stage. A real 3D room (hallway or gym), a kid who winds up and
// throws, folded-paper plane models, rings, boxes and a chase camera.
// It offers the same calls as the flat stage in arena.js, which is still
// used on devices that cannot draw 3D.
//
// World units are feet: x along the floor from the thrower's hand, y up,
// z toward the viewer. The flight itself stays in the z = 0 plane.

import * as THREE from '../vendor/three.js';
import { ringPass } from './physics.js';
import { prefersStill } from './ui.js';
import * as sfx from './sfx.js';
import { SHAPES, PAINT } from './paperplane.js';

const INK = '#15284A';
const PARTY = [0xF0575C, 0xF7993A, 0xFBD444, 0x4FBF7C, 0x4C8BF0, 0x9D6CE6, 0xF47FB6];
const DEFAULTS = {
  scene: 'hallway', length: 32, ceiling: 8, launchHeight: 4,
  mark: null, obstacles: [], rings: [], cadet: false, star: null, hops: null,
  guess: null, guessable: false, aim: null, look: null,
  design: { wingspan: 4, length: 11 },
};
const BACK = -6, FRONT = 8;          // the room runs from z = BACK (far wall) to FRONT
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const DEG = Math.PI / 180;

export function canDraw3D() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

const mat = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...more });
function box(w, h, d, material, x, y, z, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** A text label that always faces the camera. `tall` is its height in feet. */
function label(text, { bg = INK, fg = '#FFFFFF', tall = 0.8 } = {}) {
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = '700 72px Andika, sans-serif';
  const w = Math.ceil(probe.measureText(text).width) + 56;
  const tex = paint(w, 112, (g) => {
    g.fillStyle = bg;
    g.beginPath(); g.roundRect(2, 2, w - 4, 108, 28); g.fill();
    g.fillStyle = fg;
    g.font = '700 72px Andika, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, 60);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  s.scale.set((w / 112) * tall, tall, 1);
  s.renderOrder = 10;
  s.userData.text = text;
  return s;
}

export class Stage3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.three = new THREE.Scene();
    this.three.background = new THREE.Color(INK);
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.5, 6000);
    this.cam = { pos: new THREE.Vector3(10, 5, 40), tgt: new THREE.Vector3(10, 4, 0), bottom: 0 };
    this.room = new THREE.Group();
    this.props = new THREE.Group();
    this.dynamic = new THREE.Group();
    this.three.add(this.room, this.props, this.dynamic);

    this.scene = { ...DEFAULTS };
    this.insets = { top: 8, bottom: 8 };
    this.flight = null;
    this.look = { color: 'white', style: 'dart', paper: 'plain' };
    this.simTime = 0;
    this.done = true;
    this.runFlights = [];
    this.ghosts = [];
    this.anim = null;
    this.pose = 'hold';
    this.poseT = 0;
    this.mood = null;
    this.moodAt = 0;
    this.passed = new Set();
    this.ringTimes = [];
    this.hitDone = false;
    this.shake = 0;
    this.onGuess = null;
    this.now = 0;
    this.last = performance.now();
    this.dead = false;
    this.key = '';

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement);
    this.onDown = (e) => this.pointer(e, true);
    this.onMove = (e) => { if (e.buttons) this.pointer(e, false); };
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    this.resize();
    this.build();
    const loop = (now) => {
      if (this.dead) return;
      this.tick(now);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!this.dead) this.build(); });
  }

  destroy() {
    this.skip();
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.three.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
    });
    this.renderer.dispose();
  }

  // ---- what the screens call ------------------------------------------------

  setScene(scene) {
    this.skip();
    this.scene = { ...DEFAULTS, ...scene };
    this.ghosts = []; this.runFlights = []; this.flight = null;
    this.passed.clear(); this.mood = null;
    if (this.scene.look) this.look = { ...this.look, ...this.scene.look };
    this.build();
    this.snapCamera();
  }

  set(part) {
    Object.assign(this.scene, part);
    if (part.look) { this.look = { ...this.look, ...part.look }; this.makePlane(); }
    if ('aim' in part) { this.makeAim(); this.makeLauncher(); }
    if ('guess' in part) this.makeGuess();
    if ('hops' in part || 'star' in part) this.makeCounting();
  }

  setInsets(insets) { this.insets = { ...this.insets, ...insets }; }

  clearFlights() {
    this.skip();
    this.ghosts = []; this.runFlights = []; this.flight = null;
    this.passed.clear(); this.mood = null;
    this.makeTrails();
    this.syncRings();
  }

  beginRun() {
    this.skip();
    this.ghosts = [...this.ghosts, ...this.runFlights, ...(this.flight ? [this.flight] : [])].slice(-4);
    this.runFlights = []; this.flight = null;
    this.passed.clear(); this.mood = null;
    this.makeTrails();
    this.syncRings();
  }

  play(flight, { rate = 0.5, more = false } = {}) {
    this.skip();
    if (this.flight) this.runFlights.push(this.flight);
    this.flight = flight;
    this.look = { ...this.look, ...(flight.look || {}) };
    this.scene.design = flight.design;
    this.simTime = 0;
    this.done = false;
    this.hitDone = false;
    this.mood = null;
    this.ringTimes = this.scene.rings.map((ring) => ringPass(flight, ring));
    this.makePlane();
    this.makeTrails();
    this.makeAim();
    this.makeLauncher();
    return new Promise((resolve) => {
      this.anim = { stage: 'windup', start: performance.now(), rate, more, resolve };
    });
  }

  skip() {
    const an = this.anim;
    if (!an) return;
    this.simTime = this.flight.path[this.flight.path.length - 1].t;
    this.ringTimes.forEach((t, i) => { if (t !== null) this.passed.add(i); });
    this.syncRings();
    if (!this.done) this.land(true);
    this.anim = null;
    this.pose = 'watch';
    if (!an.more) this.snapCamera();
    an.resolve();
  }

  celebrate() {
    this.mood = 'cheer';
    this.moodAt = this.now;
    if (prefersStill()) return;
    const n = 140, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const c = new THREE.Color();
    const mid = this.cam.tgt;
    this.confettiSpeed = [];
    for (let i = 0; i < n; i++) {
      pos.set([mid.x + (Math.random() - 0.5) * 30, mid.y + 4 + Math.random() * 10, (Math.random() - 0.3) * 8], i * 3);
      c.setHex(PARTY[i % PARTY.length]);
      col.set([c.r, c.g, c.b], i * 3);
      this.confettiSpeed.push(2 + Math.random() * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (this.confetti) this.three.remove(this.confetti);
    this.confetti = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.32, vertexColors: true }));
    this.confettiLife = 3.5;
    this.three.add(this.confetti);
  }

  shrug() { this.mood = 'oops'; this.moodAt = this.now; }
  sound(name) { if (!this.quiet) sfx[name](); }

  // ---- building the world -----------------------------------------------------

  build() {
    const s = this.scene;
    this.leftFt = s.launchHeight - 3.6 > 0.5 ? 5.5 : 4;
    this.room.clear();
    const gym = s.scene === 'gym';
    const field = s.scene === 'field';
    const yard = s.scene === 'yard' || field;
    this.outdoor = yard;
    this.topFt = yard ? 15 : s.ceiling;   // how much height the camera frames
    this.three.background = new THREE.Color(yard ? '#9FD3F5' : INK);
    const near = Math.min(s.length, field ? 360 : yard ? 120 : s.length);   // the part drawn in detail
    this.nearFt = near;
    const x0 = -this.leftFt - (yard ? 30 : 3), x1 = near + (yard ? 30 : 0.9), wide = x1 - x0, cx = (x0 + x1) / 2, deep = FRONT - BACK;

    this.three.add(this.lightRig());

    // Floor, with the tape measure painted on it just in front of the flight line.
    const pxFt = Math.min(110, 4096 / wide);
    const floorTex = paint(Math.round(wide * pxFt), Math.round(deep * pxFt), (g, W, H) => {
      const X = (ft) => (ft - x0) * pxFt, Z = (ft) => (ft - BACK) * pxFt;
      g.fillStyle = yard ? '#7CC168' : gym ? '#E0B877' : '#E9DCC3';
      g.fillRect(0, 0, W, H);
      if (yard && !field) { g.fillStyle = 'rgba(60, 140, 60, 0.35)'; for (let x = 0; x < W; x += pxFt * 4) g.fillRect(x, 0, pxFt * 2, H); }
      if (field) {
        // End zones, a white line every 5 yards, and the yard numbers, as on a real field.
        g.fillStyle = '#2F6FCE'; g.fillRect(X(0), 0, 30 * pxFt, H); g.fillRect(X(330), 0, 30 * pxFt, H);
        g.fillStyle = 'rgba(60, 140, 60, 0.35)'; for (let x = 30; x < 330; x += 30) g.fillRect(X(x), 0, 15 * pxFt, H);
        g.fillStyle = '#FFFFFF';
        for (let x = 30; x <= 330; x += 15) g.fillRect(X(x) - 2, 0, 4, H);
        g.font = `700 ${Math.round(pxFt * 9)}px Bungee, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let yd = 10; yd <= 90; yd += 10) g.fillText(String(yd <= 50 ? yd : 100 - yd), X(30 + yd * 3), Z(-2.5));
      }
      g.strokeStyle = gym ? 'rgba(130, 84, 26, 0.28)' : 'rgba(120, 100, 70, 0.3)';
      g.lineWidth = 2;
      if (yard) { /* mown stripes only */ } else if (gym) { for (let z = BACK; z < FRONT; z += 0.5) { g.beginPath(); g.moveTo(0, Z(z)); g.lineTo(W, Z(z)); g.stroke(); } }
      else {
        for (let z = BACK; z < FRONT; z += 2) { g.beginPath(); g.moveTo(0, Z(z)); g.lineTo(W, Z(z)); g.stroke(); }
        for (let x = Math.ceil(x0 / 2) * 2; x < x1; x += 2) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), H); g.stroke(); }
      }
      if (gym) { g.strokeStyle = 'rgba(61, 111, 191, 0.7)'; g.lineWidth = 8; g.strokeRect(X(2), Z(-4.5), (s.length - 4) * pxFt, 9 * pxFt); }
      const t0 = Z(1.0), th = 0.62 * pxFt;
      g.textAlign = 'center'; g.textBaseline = 'top';
      if (s.cadet) {
        for (let i = 0; i < s.length; i++) { g.fillStyle = i % 2 ? '#2E6BE6' : '#D8453B'; g.fillRect(X(i), t0, pxFt, th); }
      } else {
        g.fillStyle = '#F7C92B';
        g.fillRect(X(0), t0, near * pxFt, th);
        g.fillStyle = INK;
        for (let i = 0; i <= near; i++) { const big = i % 5 === 0; g.fillRect(X(i) - (big ? 3 : 1.5), t0, big ? 6 : 3, big ? th : th * 0.45); }
      }
      const every = near > 200 ? 30 : s.cadet || pxFt > 70 ? 1 : 5;
      g.fillStyle = INK;
      for (let i = 0; i <= near; i += every) {
        const big = i % 5 === 0 || s.cadet;
        g.globalAlpha = big ? 1 : 0.6;
        g.font = `700 ${Math.round(pxFt * (near > 200 ? 5 : s.cadet ? 0.7 : i % 5 === 0 ? 1.25 : 0.5))}px Andika, sans-serif`;
        g.fillText(String(i), X(i), t0 + th + 6);
      }
      g.globalAlpha = 1;
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(wide, deep), mat(0xffffff, { map: floorTex }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, (BACK + FRONT) / 2);
    if (yard && s.length > near) {
      // Open ground beyond the marked part, with a distance sign every 100 ft so a long flight can be read.
      const far = new THREE.Mesh(new THREE.PlaneGeometry(s.length - near + 400, 400), mat(0x74B862));
      far.rotation.x = -Math.PI / 2;
      far.position.set(near + (s.length - near + 400) / 2 - 30, -0.05, -150);
      far.receiveShadow = true;
      this.room.add(far);
      const under = new THREE.Mesh(new THREE.PlaneGeometry(near + 200, 400), mat(0x74B862));
      under.rotation.x = -Math.PI / 2;
      under.position.set(near / 2 - 30, -0.06, -150);
      this.room.add(under);
      for (let x = Math.ceil((near + 1) / 100) * 100; x <= s.length; x += 100) {
        this.room.add(box(0.5, 0.06, deep, new THREE.MeshBasicMaterial({ color: 0xFFFFFF }), x, 0.02, (BACK + FRONT) / 2, false));
        this.room.add(box(0.3, 7, 0.3, mat(0x6F7F99), x, 3.5, BACK + 1));
        const sign = label(`${x} ft`, { bg: '#15284A', tall: 3 });
        sign.position.set(x, 9, BACK + 1);
        this.room.add(sign);
      }
    }
    floor.receiveShadow = true;
    this.room.add(floor);

    if (yard) {
      // A long fence, some trees, and a windsock that shows the wind.
      this.room.add(box(s.length + 120 - x0, 4.5, 0.25, mat(0xC9A26B), (x0 + s.length + 120) / 2, 2.25, BACK - 0.2));
      for (let x = Math.ceil(x0 / 14) * 14; x < s.length + 60; x += x < near ? 14 : 42) {
        this.room.add(box(0.9, 7, 0.9, mat(0x7A5230), x + 5, 3.5, BACK - 3));
        const crown = new THREE.Mesh(new THREE.SphereGeometry(4.2, 14, 10), mat(0x3E9B4F));
        crown.position.set(x + 5, 9.5, BACK - 3);
        this.room.add(crown);
      }
      const wind = s.wind || 0;
      this.room.add(box(0.14, 9, 0.14, mat(0x6F7F99), 6, 4.5, BACK + 1.2));
      const sock = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.2, 16, 1, true), mat(0xF0575C, { side: THREE.DoubleSide }));
      const droop = clamp(1 - Math.abs(wind) / 6, 0, 1) * 1.2;
      sock.rotation.z = (wind < 0 ? 1 : -1) * (Math.PI / 2 - droop);
      sock.position.set(6 + (wind < 0 ? -1.5 : 1.5) * Math.cos(droop), 8.6 - 1.5 * Math.sin(droop), BACK + 1.2);
      this.room.add(sock);
      const words = wind === 0 ? 'No wind' : `Wind ${Math.abs(wind)} ft/s ${wind < 0 ? 'against you' : 'behind you'}`;
      const sign = label(words, { bg: wind === 0 ? 'rgba(21,40,74,0.8)' : '#E0531C', tall: 1.1 });
      sign.position.set(6, 10.8, BACK + 1.2);
      this.room.add(sign);
    }
    // Walls and ceiling.
    const wallColor = gym ? 0xFBF3E2 : 0xEAF3FA;
    if (!yard) {
      this.room.add(box(wide, s.ceiling, 0.4, mat(wallColor), cx, s.ceiling / 2, BACK - 0.2, false));
      this.room.add(box(0.8, s.ceiling, deep, mat(0x9FB0C8), s.length + 0.4, s.ceiling / 2, (BACK + FRONT) / 2, false));
      this.room.add(box(wide, 0.3, 7.5, mat(0xC9D5E3), cx, s.ceiling + 0.15, BACK + 3.75, false));
    }
    for (let x = 5; !yard && x < s.length - 1; x += gym ? 15 : 8.5) {
      this.room.add(box(1.8, 0.12, 0.9, new THREE.MeshBasicMaterial({ color: 0xFFF1BD }), x, s.ceiling - 0.07, -1.5, false));
    }

    if (gym) {
      for (let x = Math.floor(x0); x < s.length; x += 4) this.room.add(box(3.9, 6, 0.35, mat((Math.round(x / 4) % 2) ? 0x3D6FBF : 0x4A7DCE), x + 2, 3, BACK + 0.2, false));
      for (let x = 6; x + 9 < s.length; x += 15) if (x < 24 || x > 40) this.room.add(box(9, 5, 0.1, new THREE.MeshBasicMaterial({ color: 0xBFE3FA }), x + 4.5, 16, BACK + 0.06, false));
      for (let x = 1; x < s.length - 1; x += 1.6) {
        const flag = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.3, 3), new THREE.MeshBasicMaterial({ color: PARTY[Math.round(x / 1.6) % PARTY.length] }));
        flag.rotation.z = Math.PI;
        flag.scale.z = 0.05;
        flag.position.set(x, s.ceiling - 1.6, BACK + 0.5);
        this.room.add(flag);
      }
      this.board = new THREE.Mesh(new THREE.PlaneGeometry(11, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      this.board.position.set(32.5, 16, BACK + 0.25);
      this.room.add(this.board);
      this.boardText = null;
      this.room.add(box(0.3, 3.7, 5, mat(0xFFFFFF), s.length - 0.2, 11.3, 0, false));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 8, 24), mat(0xE0531C));
      rim.rotation.x = Math.PI / 2;
      rim.position.set(s.length - 1.15, 10, 0);
      this.room.add(rim);
    } else if (yard) {
      this.board = null;
    } else {
      this.board = null;
      this.room.add(box(wide, 0.2, 0.06, mat(0xF7B84B), cx, 3.3, BACK + 0.05, false));
      const lockers = (from, count) => {
        for (let i = 0; i < count; i++) {
          const x = from + i * 1.1;
          if (x + 1 > s.length - 0.3) return;
          this.room.add(box(1, 6.3, 1.1, mat(i % 2 ? 0x4E86D6 : 0x3F74C4), x + 0.5, 3.15, BACK + 0.6));
          this.room.add(box(0.12, 0.4, 0.06, mat(0xF3F6FA), x + 0.8, 3.4, BACK + 1.18, false));
        }
      };
      const door = (x) => {
        if (x + 2.8 > s.length - 0.3) return;
        this.room.add(box(2.8, 6.9, 0.2, mat(0xC8935A), x + 1.4, 3.45, BACK + 0.15, false));
        this.room.add(box(1.7, 2, 0.06, new THREE.MeshBasicMaterial({ color: 0xBFE3FA }), x + 1.4, 5.1, BACK + 0.28, false));
      };
      lockers(3.6, 7); door(12); lockers(15.6, 6); door(22.8);
      if (s.length >= 31) this.room.add(box(4.6, 2.9, 0.15, mat(0xD9A866), 28.8, 4.85, BACK + 0.12, false));
    }

    this.buildProps();
    this.makeKid();
    this.makePlane();
    this.makeTrails();
    this.makeAim();
    this.makeGuess();
    this.makeCounting();
  }

  lightRig() {
    if (this.lights) this.three.remove(this.lights);
    const s = this.scene;
    const rig = new THREE.Group();
    rig.add(new THREE.HemisphereLight(0xffffff, 0xd8c8a8, 1.9));
    const sun = new THREE.DirectionalLight(0xfff4dd, 1.5);
    sun.position.set(Math.min(s.length, 400) * 0.35, Math.min(s.ceiling, 22) + 22, 16);
    sun.target.position.set(Math.min(s.length, 400) * 0.5, 0, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const c = sun.shadow.camera;
    const reach = Math.min(s.length, 400); c.left = -reach * 0.75; c.right = reach * 0.75; c.top = 14; c.bottom = -14; c.near = 1; c.far = 90;
    sun.shadow.bias = -0.0008;
    rig.add(sun, sun.target);
    this.lights = rig;
    return rig;
  }

  buildProps() {
    const s = this.scene;
    this.props.clear();
    this.ringMeshes = s.rings.map((ring) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(ring.r, 0.1, 12, 48), mat(0xFFB01F, { emissive: 0x553300, roughness: 0.4 }));
      m.rotation.y = Math.PI / 2;
      m.position.set(ring.x, ring.y, 0);
      m.castShadow = true;
      this.props.add(m);
      return m;
    });
    for (const o of s.obstacles) {
      if (o.name === 'boxes') {
        const n = Math.max(1, Math.round(o.h / 1.9)), each = o.h / n;
        for (let i = 0; i < n; i++) {
          const b = box(o.w - (i % 2) * 0.2, each - 0.03, 2.4 - (i % 2) * 0.3, mat(0xDDB77C), o.x + o.w / 2, o.y + each * (i + 0.5), 0);
          b.rotation.y = (i % 2 ? 0.08 : -0.05);
          this.props.add(b);
          this.props.add(box(0.12, each - 0.02, 2.42 - (i % 2) * 0.3, mat(0xC39A58), o.x + o.w / 2, o.y + each * (i + 0.5), 0, false));
        }
      } else {
        const stripes = paint(64, 64, (g) => { g.fillStyle = '#6F7F99'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#F7C92B'; g.lineWidth = 12; for (let d = -64; d < 128; d += 32) { g.beginPath(); g.moveTo(d, 64); g.lineTo(d + 64, 0); g.stroke(); } });
        stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping;
        stripes.repeat.set(1, 3);
        this.props.add(box(o.w, o.h, 7, mat(0xffffff, { map: stripes }), o.x + o.w / 2, o.y + o.h / 2, BACK + 3.6));
      }
    }
    const m = s.mark;
    if (m && m.kind === 'mat') this.props.add(box(m.to - m.from, 0.3, 4.4, mat(0x2E6BE6), (m.from + m.to) / 2, 0.15, 0));
    if (m && m.kind === 'line') {
      const zoneEnd = Math.min(s.length, Math.max(m.from + 40, this.nearFt || s.length));
      const zone = new THREE.Mesh(new THREE.PlaneGeometry(zoneEnd - m.from, 5), new THREE.MeshBasicMaterial({ color: 0x1B8A5A, transparent: true, opacity: 0.32 }));
      zone.rotation.x = -Math.PI / 2;
      zone.position.set((m.from + zoneEnd) / 2, 0.03, -1.6);
      if (this.outdoor) zone.material.color.setHex(0xFFF27A);
      this.props.add(zone);
      this.zone = zone;
      const poleH = 3;
      this.props.add(box(0.1, poleH, 0.1, mat(0x1B8A5A), m.from, poleH / 2, -1.2));
      const check = paint(96, 64, (g) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#FFFFFF' : '#1B8A5A'; g.fillRect(i * 32, j * 32, 32, 32); } });
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.72), new THREE.MeshBasicMaterial({ map: check, side: THREE.DoubleSide }));
      flag.position.set(m.from + 0.6, poleH - 0.36, -1.2);
      this.props.add(flag);
    } else this.zone = null;
  }

  syncRings() {
    (this.ringMeshes || []).forEach((m, i) => {
      const got = this.passed.has(i);
      m.material.color.setHex(got ? 0x34C27B : 0xFFB01F);
      m.material.emissive.setHex(got ? 0x0b3d22 : 0x553300);
    });
  }

  /** The kid, built from simple rounded parts with a shoulder that swings. */
  makeKid() {
    if (this.kid) this.dynamic.remove(this.kid);
    const s = this.scene;
    const feet = s.launchHeight - 4.05 > 0.5 ? s.launchHeight - 4.05 : 0;
    const kid = new THREE.Group();
    const skin = mat(0xB9794F), shirt = mat(0x16A394), shorts = mat(0x1F3A6E);
    const part = (geo, m, x, y, z = 0) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.castShadow = true; return p; };
    for (const z of [-0.26, 0.26]) {
      kid.add(part(new THREE.CapsuleGeometry(0.17, 1.35, 4, 10), shorts, 0, 0.95, z));
      kid.add(part(new THREE.BoxGeometry(0.62, 0.24, 0.3), mat(0xE5484D), 0.14, 0.12, z));
    }
    const body = new THREE.Group();
    body.position.y = 1.85;
    body.add(part(new THREE.CapsuleGeometry(0.36, 0.75, 6, 14), shirt, 0, 0.72));
    body.add(part(new THREE.SphereGeometry(0.47, 20, 16), skin, 0.05, 1.98));
    const hair = part(new THREE.SphereGeometry(0.5, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(0x2A1F1A), 0.0, 2.03);
    hair.rotation.z = 0.25;
    body.add(hair);
    body.add(part(new THREE.SphereGeometry(0.05, 8, 8), mat(0x15284A), 0.48, 2.02, 0.17));
    const arm = (z) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, 1.38, z);
      pivot.add(part(new THREE.CapsuleGeometry(0.115, 1.25, 4, 10), skin, 0, -0.72));
      pivot.add(part(new THREE.CapsuleGeometry(0.16, 0.3, 4, 10), shirt, 0, -0.2));
      const hand = new THREE.Object3D();
      hand.position.y = -1.45;
      pivot.add(hand);
      body.add(pivot);
      return { pivot, hand };
    };
    this.armNear = arm(0.42);
    this.armFar = arm(-0.42);
    kid.add(body);
    this.kidBody = body;
    kid.position.set(-1.0, feet, 0);
    this.kidFeet = feet;
    if (feet > 0.5) {
      const wood = mat(0xB9814A);
      const deck = box(this.leftFt - 0.6, 0.25, 3.4, wood, -this.leftFt / 2 + 0.1, feet - 0.13, 0);
      this.dynamic.add(deck);
      this.platform = [deck];
      for (const [x, z] of [[-this.leftFt + 0.7, -1.4], [-this.leftFt + 0.7, 1.4], [-0.5, -1.4], [-0.5, 1.4]]) {
        const leg = box(0.22, feet, 0.22, mat(0x8A5A2B), x, feet / 2, z);
        this.dynamic.add(leg);
        this.platform.push(leg);
      }
    }
    this.kid = kid;
    this.dynamic.add(kid);
  }

  /** The folded plane as a 3D model: wing panels, body fold and tail fins. */
  makePlane() {
    if (this.plane) { this.dynamic.remove(this.plane); this.plane.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    const design = this.scene.design, look = this.look;
    const shape = SHAPES[look.style] || SHAPES.dart;
    const L = clamp((design.length / 12) * 3.1, 2, 3.4);
    const wide = clamp(((design.wingspan / design.length) / (4 / 11)) ** 0.7, 0.65, 2.1);
    const half = shape.half * wide * L;
    const [paperHex, shadeHex] = PAINT[look.color] || PAINT.white;
    const tex = paint(512, 512, (g) => {
      g.fillStyle = paperHex; g.fillRect(0, 0, 512, 512);
      if (look.paper === 'lined' || look.paper === 'grid') {
        g.strokeStyle = 'rgba(66, 118, 214, 0.75)'; g.lineWidth = 3;
        for (let y = 20; y < 512; y += 36) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
        if (look.paper === 'grid') for (let x = 20; x < 512; x += 36) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
        else { g.strokeStyle = 'rgba(232, 96, 120, 0.8)'; g.beginPath(); g.moveTo(96, 0); g.lineTo(96, 512); g.stroke(); }
      }
    });
    // Paper glows a little by itself, so it reads as bright paper from every angle.
    const top = mat(0xffffff, { map: tex, side: THREE.DoubleSide, roughness: 0.95, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.42 });
    const under = mat(shadeHex, { side: THREE.DoubleSide, roughness: 0.95, emissive: shadeHex, emissiveIntensity: 0.3 });
    const group = new THREE.Group();
    const DIHEDRAL = 0.2;
    const flat = (points, to3, material, uv) => {
      const contour = points.map(([a, b]) => new THREE.Vector2(a, b));
      const tris = THREE.ShapeUtils.triangulateShape(contour, []);
      const pos = [], uvs = [];
      for (const [a, b] of points) { pos.push(...to3(a, b)); uvs.push(...uv(a, b)); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(tris.flat());
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, material);
      m.castShadow = true;
      group.add(m);
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x15284A, transparent: true, opacity: 0.45 }));
      group.add(edge);
    };
    for (const side of [1, -1]) {
      const wing = (u, v) => [u * L, Math.abs(v) * half * DIHEDRAL, v * side * half];
      const uv = (u, v) => [u + 0.5, 0.5 + v * side * 0.5];
      for (const p of [...shape.wings, ...shape.tails]) flat(p, wing, top, uv);
    }
    flat(shape.keel, (u, w) => [u * L, w * L, 0], under, () => [0.5, 0.5]);
    for (const f of shape.fins) flat(f.shape, (u, w) => [u * L, w * L + Math.abs(f.at) * half * DIHEDRAL, f.at * half], top, (u, w) => [u + 0.5, 0.5 + w]);
    if (design.motor > 0) {
      const prop = new THREE.Group();
      prop.add(box(0.05, L * 0.34, 0.07, mat(0x2B3345), 0, 0, 0, false));
      prop.add(box(0.05, 0.07, L * 0.34, mat(0x2B3345), 0, 0, 0, false));
      prop.position.set(0.52 * L, 0, 0);
      group.add(prop);
      group.add(box(0.18 * L, 0.07 * L, 0.07 * L, mat(0xE0531C), 0.4 * L, -0.03 * L, 0, false));
      this.prop = prop;
    } else this.prop = null;
    // The model is built around its middle; move it so its nose is the origin (the point that gets measured).
    const holder = new THREE.Group();
    group.position.x = -0.5 * L;
    holder.add(group);
    holder.userData.L = L;
    this.plane = holder;
    this.dynamic.add(holder);
  }

  makeTrails() {
    if (this.trails) this.dynamic.remove(this.trails);
    const g = new THREE.Group();
    const line = (flight, opacity) => {
      const pts = flight.path.map((p) => new THREE.Vector3(p.x, p.y, 0));
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x15284A, transparent: true, opacity }));
      g.add(l);
      return l;
    };
    for (const f of this.ghosts) line(f, 0.16);
    for (const f of this.runFlights) { line(f, 0.3); g.add(this.flagFor(f, false)); }
    if (this.flight) {
      this.trailLine = line(this.flight, 0.55);
      const dots = this.flight.path.filter((_, i) => i > 0 && i % 6 === 0).map((p) => new THREE.Vector3(p.x, p.y, 0));
      this.trailDots = new THREE.Points(new THREE.BufferGeometry().setFromPoints(dots), new THREE.PointsMaterial({ color: 0x15284A, size: 0.16 }));
      g.add(this.trailDots);
    }
    this.landFlag = null;
    this.bubble = null;
    this.trails = g;
    this.dynamic.add(g);
  }

  flagFor(flight, big) {
    const g = new THREE.Group();
    const x = flight.landedOn ? flight.rawDistance : flight.distance;
    const y = flight.landedOn ? flight.path[flight.path.length - 1].y : 0;
    const tall = big ? 2.3 : 1.6;
    g.add(box(0.07, tall, 0.07, mat(0x15284A), x, y + tall / 2, 0.02, false));
    const l = label(`${flight.distance} ft`, { bg: big ? '#E0531C' : 'rgba(21,40,74,0.82)', tall: big ? 0.95 : 0.6 });
    l.position.set(x, y + tall + (big ? 0.45 : 0.3), 0.02);
    g.add(l);
    return g;
  }

  /** The protractor at the hand: arc, arrow and "20° up". */
  makeAim() {
    if (this.aimMesh) { this.dynamic.remove(this.aimMesh); this.aimMesh = null; }
    const winding = this.anim && this.anim.stage === 'windup';
    const aim = winding ? this.flight.launch : (this.anim ? null : this.scene.aim);
    if (!aim) return;
    const angle = clamp(aim.angle, -45, 80);
    const R = 3.1, px = 150, size = Math.round((R + 2.4) * 2 * px / 2);
    const tex = paint(size, size, (g) => {
      const cx = size * 0.3, cy = size * 0.62, r = R * px / 2;
      const dir = (d, len) => [cx + Math.cos(d * DEG) * len, cy - Math.sin(d * DEG) * len];
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, 45 * DEG, -80 * DEG, true); g.closePath();
      g.fillStyle = 'rgba(255,255,255,0.72)'; g.fill();
      g.strokeStyle = 'rgba(21,40,74,0.6)'; g.lineWidth = 3; g.stroke();
      g.fillStyle = INK; g.font = '700 26px Andika, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let d = -40; d <= 80; d += 10) {
        const big = d % 30 === 0;
        g.beginPath(); g.moveTo(...dir(d, r - (big ? 22 : 12))); g.lineTo(...dir(d, r)); g.stroke();
        if (big) g.fillText(String(d), ...dir(d, r - 42));
      }
      g.setLineDash([10, 8]); g.beginPath(); g.moveTo(cx, cy); g.lineTo(...dir(0, r + 24)); g.stroke(); g.setLineDash([]);
      if (angle !== 0) { g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r * 0.62, 0, -angle * DEG, angle > 0); g.closePath(); g.fillStyle = 'rgba(224,83,28,0.4)'; g.fill(); }
      const reach = r + 30 + clamp((aim.speed || 10) / 30, 0, 1) * r * 0.4;
      g.strokeStyle = '#E0531C'; g.fillStyle = '#E0531C'; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(...dir(angle, reach)); g.stroke();
      g.beginPath(); g.moveTo(...dir(angle, reach + 8)); g.lineTo(...dir(angle + 9, reach - 22)); g.lineTo(...dir(angle - 9, reach - 22)); g.closePath(); g.fill();
      const words = angle === 0 ? '0° flat' : `${Math.abs(angle)}° ${angle > 0 ? 'up' : 'down'}`;
      g.font = '700 34px Andika, sans-serif';
      const w = g.measureText(words).width + 26;
      const [lx, ly] = dir(angle, reach + 14);
      const by = clamp(ly + (angle < 0 ? 8 : -52), 4, size - 50), bx = Math.min(lx, size - w - 4);
      g.beginPath(); g.roundRect(bx, by, w, 46, 12); g.fill();
      g.fillStyle = '#FFFFFF'; g.textAlign = 'left'; g.fillText(words, bx + 13, by + 25);
    });
    const side = size / (px / 2);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(side, side), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    m.position.set(0.15 + side * 0.2, this.scene.launchHeight + side * 0.12, -0.6);
    m.renderOrder = 5;
    this.aimMesh = m;
    this.dynamic.add(m);
  }

  /** How far the band is pulled right now (inches), or 0 when the plane is thrown by hand. */
  pullNow() {
    const winding = this.anim && this.anim.stage === 'windup';
    const from = winding || (this.anim && this.flight) ? this.flight.launch : this.scene.aim;
    return from && from.pull ? { pull: from.pull, angle: clamp(from.angle, -45, 80) } : null;
  }

  /** The rubber-band launcher: a ramp that tilts to the angle, two posts, and the band. */
  makeLauncher() {
    const now = this.pullNow();
    const key = now ? `${now.angle}` : '';
    if (key === this.launcherKey && (this.launcher || !now)) return;
    this.launcherKey = key;
    if (this.launcher) { this.dynamic.remove(this.launcher); this.launcher = null; this.band = null; }
    if (!now) return;
    const h = this.scene.launchHeight, a = now.angle * DEG;
    const g = new THREE.Group();
    const wood = mat(0xB9814A), dark = mat(0x7A5230);
    const rail = new THREE.Group();
    rail.position.set(0.2, h - 0.25, 0);
    rail.rotation.z = a;
    rail.add(box(4.2, 0.14, 0.9, wood, -1.9, 0, 0));
    for (const z of [-0.55, 0.55]) rail.add(box(0.14, 0.9, 0.14, dark, 0.1, 0.4, z));
    g.add(rail);
    const foot = h > 4.5 ? h - 4.05 : 0;
    for (const x of [-2.6, -0.3]) g.add(box(0.16, Math.max(0.4, h - 0.3 - foot + Math.sin(a) * (x + 0.2)), 0.16, dark, x, foot + Math.max(0.4, h - 0.3 - foot + Math.sin(a) * (x + 0.2)) / 2, 0));
    this.band = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xE0531C, linewidth: 3 }));
    g.add(this.band);
    const tag = label('launcher', { bg: 'rgba(21,40,74,0.8)', tall: 0.45 });
    tag.position.set(-1.6, foot + 0.5, 1);
    g.add(tag);
    this.launcher = g;
    this.dynamic.add(g);
  }

  makeGuess() {
    if (this.guessMesh) { this.dynamic.remove(this.guessMesh); this.guessMesh = null; }
    const g = this.scene.guess;
    if (g === null || g === undefined || Number.isNaN(g)) return;
    const grp = new THREE.Group();
    const x = clamp(g, 0, this.scene.length);
    grp.add(box(0.08, 2.2, 0.08, mat(0x15284A), x, 1.1, 0.6, false));
    const l = label(`my guess ${g}`, { bg: '#F7C92B', fg: INK, tall: 0.6 });
    l.position.set(x, 2.5, 0.6);
    grp.add(l);
    if (this.flight && this.done && !this.anim) {
      const off = Math.round(Math.abs(g - this.flight.distance) * 10) / 10;
      if (off > 0) {
        const mid = (x + this.flight.distance) / 2;
        const tape = new THREE.Mesh(new THREE.PlaneGeometry(off, 0.3), new THREE.MeshBasicMaterial({ color: 0xE0531C }));
        tape.rotation.x = -Math.PI / 2;
        tape.position.set(mid, 0.05, 0.6);
        grp.add(tape);
        const t = label(`off by ${off}`, { bg: '#E0531C', tall: 0.55 });
        t.position.set(mid, 0.75, 0.7);
        grp.add(t);
      }
    }
    this.guessMesh = grp;
    this.dynamic.add(grp);
  }

  makeCounting() {
    if (this.countMesh) { this.dynamic.remove(this.countMesh); this.countMesh = null; }
    const s = this.scene;
    if (!s.star && !s.hops) return;
    const grp = new THREE.Group();
    if (s.hops && s.hops.to !== s.hops.from) {
      const dir = s.hops.to > s.hops.from ? 1 : -1;
      for (let a = s.hops.from; a !== s.hops.to; a += dir) {
        const hop = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 8, 20, Math.PI), new THREE.MeshBasicMaterial({ color: 0xE0531C }));
        hop.position.set(a + dir * 0.5, 0.05, 0.9);
        grp.add(hop);
      }
    }
    if (s.star) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), mat(0xF7C92B, { emissive: 0x6b5200 }));
      star.position.set(s.star.at, 0.75, 0.9);
      grp.add(star);
      this.starMesh = star;
    }
    this.countMesh = grp;
    this.dynamic.add(grp);
  }

  // ---- input: planting the guess flag -------------------------------------------

  pointer(e, isDown) {
    if (this.anim) { if (isDown) this.skip(); return; }
    if (!this.scene.guessable) return;
    const box2 = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - box2.left) / box2.width) * 2 - 1, -((e.clientY - box2.top) / box2.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return;
    if (hit.z < BACK + 1 || hit.z > FRONT) return;
    const ft = Math.round(hit.x);
    if (ft < 1 || ft > this.scene.length || ft === this.scene.guess) return;
    this.scene.guess = ft;
    this.makeGuess();
    if (this.onGuess) this.onGuess(ft);
  }

  // ---- camera ------------------------------------------------------------------------

  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect();
    this.w = Math.max(50, Math.floor(r.width));
    this.h = Math.max(50, Math.floor(r.height));
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.w, this.h, false);
  }

  /** Where the camera wants to be: the whole room, or chasing the plane. */
  cameraGoal() {
    const s = this.scene;
    const an = this.anim;
    const follow = an && an.stage !== 'out' && this.follow !== false && !prefersStill();
    const vis = Math.max(120, this.h - this.insets.top - (follow ? 0 : this.insets.bottom));
    const aspect = this.w / vis;
    const tanV = Math.tan((this.camera.fov / 2) * DEG);
    if (!follow) {
      // Outdoors the range is long, so frame as far as the last landing (at least 45 ft).
      const far = this.outdoor ? clamp(Math.max(45, ...[this.flight, ...this.runFlights].filter(Boolean).map((f) => f.distance + 8), (s.mark ? s.mark.from : 0) + 10), 45, s.length) : s.length;
      const span = this.leftFt + far + 1.2, tall = this.topFt + 1.6;
      const dist = Math.max(span / 2 / (tanV * aspect), tall / 2 / tanV) * 1.04 + 2;
      const cx = (far + 0.6 - this.leftFt) / 2;
      return { tgt: new THREE.Vector3(cx, this.topFt * 0.46, 0), pos: new THREE.Vector3(cx - span * 0.05, this.topFt * 0.46 + dist * 0.16, dist), bottom: this.insets.bottom };
    }
    const at = an.stage === 'windup' ? { x: 0, y: s.launchHeight } : this.sampleAt(this.simTime);
    const viewTall = Math.min(this.topFt + 0.5, 11);
    const dist = viewTall / 2 / tanV + 1;
    const tx = clamp(at.x + 2.5, 1, s.length - 2);
    // In a tall room, keep some floor in view below the plane so its height can be judged.
    if (this.outdoor) {
      // Keep the plane and the ground both in the picture: the higher it flies, the further back the camera sits.
      const tall = Math.max(viewTall, at.y * 1.25 + 4);
      const back = tall / 2 / tanV + 1;
      const tgtX = clamp(at.x + 2.5 + tall * 0.1, 1, s.length - 2);
      return { tgt: new THREE.Vector3(tgtX, tall * 0.42, 0), pos: new THREE.Vector3(tgtX - back * 0.35, tall * 0.42 + back * 0.12, back * 0.92), bottom: 0 };
    }
    const ty = this.topFt <= 12 ? this.topFt * 0.46 : clamp(at.y * 0.62 + 1.2, viewTall * 0.4, Math.max(viewTall * 0.4, s.ceiling - viewTall * 0.4));
    return { tgt: new THREE.Vector3(tx, ty, 0), pos: new THREE.Vector3(tx - dist * 0.42, ty + dist * 0.16, dist * 0.9), bottom: 0 };
  }

  snapCamera() {
    const goal = this.cameraGoal();
    this.cam.pos.copy(goal.pos); this.cam.tgt.copy(goal.tgt); this.cam.bottom = goal.bottom;
  }

  // ---- time ------------------------------------------------------------------------------

  tick(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.now = now / 1000;
    this.advance(now);

    const goal = this.cameraGoal();
    const k = 1 - Math.exp(-dt / (this.anim && this.anim.stage === 'fly' ? 0.16 : 0.28));
    this.cam.pos.lerp(goal.pos, k);
    this.cam.tgt.lerp(goal.tgt, k);
    this.cam.bottom += (goal.bottom - this.cam.bottom) * k;
    this.shake *= Math.exp(-dt / 0.12);
    const vis = Math.max(120, this.h - this.insets.top - this.cam.bottom);
    this.camera.aspect = this.w / vis;
    this.camera.setViewOffset(this.w, vis, 0, -this.insets.top, this.w, this.h);
    this.camera.position.copy(this.cam.pos);
    if (this.shake > 0.02) this.camera.position.add(new THREE.Vector3((Math.random() - 0.5) * 0.5 * this.shake, (Math.random() - 0.5) * 0.5 * this.shake, 0));
    this.camera.lookAt(this.cam.tgt);
    this.camera.updateProjectionMatrix();

    this.poseKid();
    this.placePlane();
    (this.ringMeshes || []).forEach((m, i) => { m.rotation.z = this.now * 0.6 + i; m.scale.setScalar(this.passed.has(i) ? 1 : 1 + 0.03 * Math.sin(this.now * 3 + i)); });
    if (this.zone) this.zone.material.opacity = 0.26 + 0.1 * Math.sin(this.now * 3);
    if (this.starMesh) this.starMesh.rotation.y = this.now * 1.5;
    if (this.confetti) {
      this.confettiLife -= dt;
      const p = this.confetti.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - this.confettiSpeed[i] * dt);
      p.needsUpdate = true;
      if (this.confettiLife <= 0) { this.three.remove(this.confetti); this.confetti = null; }
    }
    this.updateBoard();
    this.renderer.render(this.three, this.camera);
  }

  advance(now) {
    const an = this.anim;
    if (!an) return;
    const still = prefersStill();
    const el = (now - an.start) / 1000;
    const windTime = still ? 0.2 : 0.65;
    if (an.stage === 'windup') {
      this.pose = 'windup';
      this.poseT = Math.min(1, el / windTime);
      if (el >= windTime) { an.stage = 'fly'; an.start = now; this.sound(this.flight.launch.pull ? 'twang' : 'whoosh'); this.makeAim(); }
    } else if (an.stage === 'fly') {
      const total = this.flight.path[this.flight.path.length - 1].t;
      this.simTime = Math.min(total, el * an.rate);
      this.pose = 'follow';
      this.poseT = Math.min(1, el / 0.3);
      this.checkEvents();
      if (this.simTime >= total) { this.land(false); an.stage = 'hold'; an.start = now; }
    } else if (an.stage === 'hold') {
      if (el >= (an.more ? 0.5 : 0.9)) { an.stage = 'out'; an.start = now; }
    } else if (an.stage === 'out') {
      if (el >= (an.more || still ? 0.05 : 0.75)) {
        this.anim = null;
        this.pose = 'watch';
        this.makeAim();
        this.makeGuess();
        an.resolve();
      }
    }
  }

  checkEvents() {
    const hit = this.flight.events.find((e) => e.type === 'hit');
    if (hit && !this.hitDone && this.simTime >= hit.t) {
      this.hitDone = true;
      this.sound('bonk');
      if (!prefersStill()) this.shake = 1;
    }
    this.ringTimes.forEach((t, i) => {
      if (t !== null && this.simTime >= t && !this.passed.has(i)) { this.passed.add(i); this.sound('ding'); this.syncRings(); }
    });
  }

  land(quiet) {
    this.done = true;
    if (!quiet) this.sound('land');
    if (this.bubble) { this.trails.remove(this.bubble); this.bubble = null; }
    this.landFlag = this.flagFor(this.flight, true);
    this.trails.add(this.landFlag);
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

  poseKid() {
    // Arm angles are measured from straight down, swinging forward and up.
    const POSES = {
      hold: { arm: 1.95, lean: 0, other: 0.25 }, back: { arm: 3.7, lean: -0.25, other: 1.3 },
      release: { arm: 1.75, lean: 0.16, other: -0.5 }, follow: { arm: 0.7, lean: 0.28, other: -0.8 },
      watch: { arm: 0.2, lean: 0.03, other: 0.15 }, cheer: { arm: 2.9, lean: 0, other: 2.9 }, oops: { arm: 2.5, lean: -0.06, other: 2.5 },
    };
    const blend = (a, b, t) => ({ arm: mix(a.arm, b.arm, t), lean: mix(a.lean, b.lean, t), other: mix(a.other, b.other, t) });
    let p = POSES.hold, hop = 0;
    const onLauncher = !!this.pullNow();
    this.kid.position.x = onLauncher ? -4.1 : -1.0;   // step back from the launcher
    if (onLauncher && !this.mood) p = this.anim && this.anim.stage === 'fly' ? POSES.cheer : POSES.watch;
    else if (this.pose === 'windup' && this.anim) {
      const t = this.poseT;
      p = t < 0.68 ? blend(POSES.hold, POSES.back, ease(t / 0.68)) : blend(POSES.back, POSES.release, ease((t - 0.68) / 0.32));
    } else if (this.pose === 'follow' && this.anim) p = blend(POSES.release, POSES.follow, ease(this.poseT));
    else if (this.mood === 'cheer') { p = POSES.cheer; hop = Math.abs(Math.sin((this.now - this.moodAt) * 7)) * 0.55; }
    else if (this.mood === 'oops') p = POSES.oops;
    else if (this.flight) p = POSES.watch;
    this.kid.position.y = this.kidFeet + hop;
    this.kidBody.rotation.z = -p.lean;
    this.armNear.pivot.rotation.z = p.arm;
    this.armFar.pivot.rotation.z = p.other;
  }

  placePlane() {
    const plane = this.plane;
    const inHand = !this.flight || (this.anim && this.anim.stage === 'windup');
    const L = plane.userData.L;
    const shot = this.pullNow();
    if (this.band) {
      // The band runs from one post, round the tail of the plane, to the other post.
      const a = (shot ? shot.angle : 0) * DEG, h = this.scene.launchHeight;
      const post = (z) => new THREE.Vector3(0.2 + Math.cos(a) * 0.1 - Math.sin(a) * 0.55, h - 0.25 + Math.sin(a) * 0.1 + Math.cos(a) * 0.55, z);
      let back = 0;
      if (shot && inHand) {
        const t = this.anim ? this.poseT : 0;
        // Stretched while waiting; in the last moment it snaps forward.
        back = shot.pull * 0.13 * (t < 0.75 ? 1 + 0.08 * Math.sin(this.now * 30) * (this.anim ? 1 : 0) : 1 - ease((t - 0.75) / 0.25));
      }
      const tail = new THREE.Vector3(0.2 - Math.cos(a) * back, h - 0.1 - Math.sin(a) * back, 0);
      this.band.geometry.setFromPoints([post(-0.55), tail, post(0.55)]);
      if (inHand && shot) {
        plane.position.set(tail.x + Math.cos(a) * L, tail.y + Math.sin(a) * L + 0.12, 0);
        plane.rotation.set(0, 0, a);
        this.held = plane.position.clone();
        return;
      }
    }
    if (inHand) {
      const hand = new THREE.Vector3();
      this.armNear.hand.getWorldPosition(hand);
      const winding = this.anim && this.anim.stage === 'windup';
      const aim = winding ? this.flight.launch : this.scene.aim;
      const tilt = (aim ? clamp(aim.angle, -45, 80) : 0) * DEG;
      plane.position.set(hand.x + Math.cos(tilt) * L * 0.7, hand.y + Math.sin(tilt) * L * 0.7, 0.25);
      plane.rotation.set(0, 0, tilt);
      this.held = plane.position.clone();
      return;
    }
    if (this.prop) this.prop.rotation.x += this.flight && !this.done && this.simTime < (this.flight.burn || 0) ? 0.9 : 0;
    const at = this.sampleAt(this.simTime);
    const landed = this.done && !this.flight.landedOn;
    let px = landed ? this.flight.distance : at.x, py = at.y;
    const flying = this.anim && this.anim.stage === 'fly';
    const since = flying ? (performance.now() - this.anim.start) / 1000 : 1;
    if (since < 0.16 && this.held) { const t = ease(since / 0.16); px = mix(this.held.x, px, t); py = mix(this.held.y, py, t); }
    plane.position.set(px, Math.max(py, 0.06), 0);
    // A little roll in the air makes the wings and fins catch the light.
    plane.rotation.set(flying ? Math.sin(this.now * 5) * 0.12 : (this.done ? 0.5 : 0), 0, at.th * DEG);
    if (this.trailLine) {
      this.trailLine.geometry.setDrawRange(0, at.index + 1);
      this.trailDots.geometry.setDrawRange(0, Math.floor(at.index / 6));
    }
    if (!this.done) {
      const text = `${Math.max(0, Math.round(at.x))} ft`;
      if (!this.bubble || this.bubble.userData.text !== text) {
        if (this.bubble) this.trails.remove(this.bubble);
        this.bubble = label(text, { bg: 'rgba(21,40,74,0.86)', tall: 0.7 });
        this.trails.add(this.bubble);
      }
      this.bubble.position.set(px, py + 1.4, 0.1);
    }
  }

  updateBoard() {
    if (!this.board) return;
    let shown = '--';
    if (this.flight && !(this.anim && this.anim.stage === 'windup')) shown = String(this.done ? this.flight.distance : Math.max(0, Math.round(this.sampleAt(this.simTime).x)));
    if (shown === this.boardText) return;
    this.boardText = shown;
    if (this.board.material.map) this.board.material.map.dispose();
    this.board.material.map = paint(440, 200, (g) => {
      g.fillStyle = '#1C2433'; g.fillRect(0, 0, 440, 200);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#8FA2C2'; g.font = '400 40px Bungee, sans-serif'; g.fillText('FEET', 220, 46);
      g.fillStyle = '#F7C92B'; g.font = '400 100px Bungee, sans-serif'; g.fillText(shown, 220, 130);
    });
    this.board.material.needsUpdate = true;
  }
}
