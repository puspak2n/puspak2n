// Flight Lab physics: a small, honest 2D flight model for paper planes.
//
// The plane is a rigid body in the vertical plane with three degrees of
// freedom (x, y, pitch). Lift, drag and the pitching moment come from the
// angle of attack, so stalls, dives, zoom climbs and the slow up-and-down
// "phugoid" wobble all emerge from the equations instead of being scripted.
//
// Internally everything is SI. The public API speaks the units the pilots
// use: inches for the plane, feet for the room, feet per second and degrees
// for the throw.

export const IN = 0.0254;          // metres per inch
export const FT = 0.3048;          // metres per foot
const RHO = 1.225;                 // air density, kg/m^3
const G = 9.81;                    // gravity, m/s^2
const DEG = Math.PI / 180;

export const SHEET = { widthIn: 8.5, lengthIn: 11, massG: 4.5 };
export const CLIP_MASS_G = 1;

export const LIMITS = {
  wingspan: [2, 8.5],
  length: [6, 11],
  speed: [1, 30],
  angle: [-45, 80],
  noseClips: [0, 5],
  elevator: [-10, 20],
  motor: [0, 5],
  battery: [1, 6],
};

// The motor: a tiny electric fan on the nose.
export const MOTOR = {
  thrustN: 0.016,     // push for each step of power, in newtons (the bare paper plane weighs 0.044 N)
  massG: 1,           // the motor itself
  cellG: 0.5,         // each battery cell
  cellSeconds: 4,     // one cell runs power 1 for this long
};
/** How long the battery lasts: more cells run longer, more power drains them faster. */
export const burnSeconds = (motor, battery) => (motor > 0 ? (battery * MOTOR.cellSeconds) / motor : 0);

export const DEFAULT_DESIGN = { wingspan: 4, length: 11, noseClips: 0, elevator: 5, style: 'dart', motor: 0, battery: 1 };

// How each fold changes the flying, compared with the plain dart:
//   area  - how much of the paper ends up as wing
//   span  - how much the shape acts like a longer or shorter wing
//   drag  - how cleanly it cuts the air
//   back  - how far back the lift acts (further back = steadier, nose-heavier)
export const STYLE_FLIGHT = {
  dart: { area: 1, span: 1, drag: 0.05, back: 0.5 },
  jet: { area: 0.85, span: 1.15, drag: 0.04, back: 0.54 },      // sleek and fast: needs a hard throw
  glider: { area: 1.3, span: 1.7, drag: 0.052, back: 0.5 },     // lots of wing: floats on a soft throw
  shuttle: { area: 1.1, span: 0.75, drag: 0.062, back: 0.56 },  // stubby and steady: sinks fast
  hybrid: { area: 1.12, span: 1.4, drag: 0.044, back: 0.52 },   // a dart's nose on a glider's wing: good at most speeds, best at none
};

/** Wing area of the folded delta wing, in square inches. */
export function wingAreaIn2(design) {
  return (design.wingspan * design.length) / 2;
}

/** Turn a design (inches, clips, degrees) into the numbers the simulator needs. */
export function buildPlane(designIn = {}) {
  const d = { ...DEFAULT_DESIGN, ...designIn };
  const b = d.wingspan * IN;
  const L = d.length * IN;
  const fold = STYLE_FLIGHT[d.style] || STYLE_FLIGHT.dart;
  const S = 0.5 * b * L * fold.area;
  const AR = ((b * b) / (0.5 * b * L)) * fold.span;
  const paper = SHEET.massG / 1000;
  // The motor and its battery ride up front with the clips.
  const power = d.motor > 0 ? (MOTOR.massG + d.battery * MOTOR.cellG) / 1000 : 0;
  const clips = (d.noseClips * CLIP_MASS_G) / 1000 + power * 0.5;
  const mass = paper + clips + power * 0.5;

  // Balance point (centre of gravity) as a fraction of the length from the
  // nose. Folding puts most of the paper up front; clips pull it further.
  const xcg = (paper * 0.40 + clips * 0.06 + power * 0.5 * 0.40) / mass;
  const xac = fold.back; // where the wing's lift acts

  const CLa = (2 * Math.PI * AR) / (2 + Math.sqrt(4 + AR * AR)); // Helmbold
  const alphaStall = Math.min(32, 12 + 14 / AR) * DEG;
  const kInd = 1 / (Math.PI * 0.8 * AR);
  const radius = 0.25 * L;
  const noseArm = (xcg - 0.06) * L;
  const Iyy = paper * radius * radius + clips * noseArm * noseArm;

  return {
    design: d, b, L, S, AR, mass, xcg, xac, CLa, alphaStall, kInd, Iyy,
    CD0: fold.drag,
    cm0: 0.005 * d.elevator,       // nose-up push from the bent-up back edge
    cq: 0.035 + 0.03 * CLa,        // pitch damping
    layers: (SHEET.widthIn * SHEET.lengthIn) / wingAreaIn2(d),
    thrust: d.motor * MOTOR.thrustN,
    burn: burnSeconds(d.motor, d.battery),
  };
}

/** Lift and drag coefficients at any angle of attack (radians). */
export function aero(plane, alpha) {
  const a = Math.atan2(Math.sin(alpha), Math.cos(alpha));
  const s = 1 / (1 + Math.exp(-(Math.abs(a) - plane.alphaStall) / (3 * DEG)));
  const clLin = plane.CLa * a;
  const cdLin = plane.CD0 + plane.kInd * clLin * clLin;
  const clPlate = 0.65 * Math.sin(2 * a);
  const cdPlate = plane.CD0 + 1.3 * Math.sin(a) * Math.sin(a);
  return {
    CL: (1 - s) * clLin + s * clPlate,
    CD: (1 - s) * cdLin + s * cdPlate,
    stall: s,
    alpha: a,
  };
}

/** The speed (ft/s) and glide ratio this plane settles into in still air. */
export function trimOf(plane) {
  const margin = plane.xac - plane.xcg;
  if (margin <= 0 || plane.cm0 <= 0) return { speedFps: null, glideRatio: 0, CL: 0 };
  const CL = Math.min(plane.cm0 / margin, plane.CLa * plane.alphaStall);
  const CD = plane.CD0 + plane.kInd * CL * CL;
  const v = Math.sqrt((2 * plane.mass * G) / (RHO * plane.S * CL));
  return { speedFps: v / FT, glideRatio: CL / CD, CL };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand) {
  const u = Math.max(rand(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

/**
 * Fly one throw.
 *   design: { wingspan, length, noseClips, elevator }
 *   launch: { speed (ft/s), angle (deg), height (ft) }
 *   arena:  { length, ceiling, wind, obstacles: [{x, y, w, h}] } in feet
 *   opts:   { wobble (0..1), seed, precision }
 */
export function simulate(design, launch, arena = {}, opts = {}) {
  const plane = buildPlane(design);
  const room = {
    length: arena.length ?? 1000,
    ceiling: arena.ceiling ?? Infinity,
    wind: arena.wind ?? 0,
    obstacles: arena.obstacles ?? [],
  };
  let speed = launch.speed ?? 10;
  let angle = launch.angle ?? 0;
  if (opts.wobble) {
    const rand = mulberry32(opts.seed ?? 1);
    speed *= 1 + 0.04 * opts.wobble * gaussian(rand);
    angle += 2 * opts.wobble * gaussian(rand);
  }
  const height = launch.height ?? 4;

  let x = 0, y = height * FT;
  let th = angle * DEG;
  let vx = speed * FT * Math.cos(th), vy = speed * FT * Math.sin(th);
  let q = 0;
  let t = 0;
  let crumpled = false;
  let stallTime = 0, maxTheta = th, minTheta = th, maxY = y;
  const events = [];
  const path = [];
  const dt = 1 / 600;
  const sampleEvery = 10; // 60 samples a second
  const wind = room.wind * FT;
  let end = null;

  const record = () => path.push({
    t: +t.toFixed(4), x: x / FT, y: Math.max(0, y / FT), th: th / DEG,
    v: Math.hypot(vx, vy) / FT,
  });
  record();

  for (let i = 1; i < 600 * 90 && !end; i++) {
    const ax = vx - wind;
    const V = Math.max(Math.hypot(ax, vy), 1e-6);
    const gamma = Math.atan2(vy, ax);
    const qd = 0.5 * RHO * V * V;
    let fx, fy, M;
    if (crumpled) {
      const D = qd * plane.S * 1.4;
      fx = -D * ax / V;
      fy = -D * vy / V;
      M = (-1.2 - th) * plane.Iyy * 60 - q * plane.Iyy * 12;
    } else {
      const c = aero(plane, th - gamma);
      const Lf = qd * plane.S * c.CL;
      const Df = qd * plane.S * c.CD;
      fx = -Df * Math.cos(gamma) - Lf * Math.sin(gamma);
      fy = -Df * Math.sin(gamma) + Lf * Math.cos(gamma);
      const N = Lf * Math.cos(c.alpha) + Df * Math.sin(c.alpha);
      const arm = (plane.xac + 0.08 * c.stall - plane.xcg) * plane.L;
      M = -N * arm
        + qd * plane.S * plane.L * plane.cm0 * (1 - 0.5 * c.stall)
        - plane.cq * RHO * V * plane.S * plane.L * plane.L * q;
      if (c.stall > 0.5 && t > 0.08) stallTime += dt;
      if (t < plane.burn) { fx += plane.thrust * Math.cos(th); fy += plane.thrust * Math.sin(th); }  // the fan pushes along the nose
    }
    vx += (fx / plane.mass) * dt;
    vy += (fy / plane.mass - G) * dt;
    q += (M / plane.Iyy) * dt;
    x += vx * dt;
    y += vy * dt;
    th += q * dt;
    t += dt;
    if (th > maxTheta) maxTheta = th;
    if (th < minTheta) minTheta = th;
    if (y > maxY) maxY = y;

    const xf = x / FT, yf = y / FT;
    if (!crumpled) {
      let hit = null;
      if (yf >= room.ceiling) { hit = 'ceiling'; y = room.ceiling * FT - 0.01; }
      else if (xf >= room.length) { hit = 'wall'; x = room.length * FT - 0.01; }
      else if (xf < -1) { hit = 'backwall'; x = -1 * FT; }
      else {
        for (const o of room.obstacles) {
          if (xf >= o.x && xf <= o.x + o.w && yf >= o.y && yf <= o.y + o.h) {
            hit = o.name || 'obstacle';
            // Push back out of the side it most likely came in through.
            if (vx > 0 && xf - o.x < 0.6) x = o.x * FT - 0.01;
            else if (vy > 0) y = o.y * FT - 0.01;
            else y = (o.y + o.h) * FT + 0.01;
            break;
          }
        }
      }
      if (hit) {
        events.push({ type: 'hit', what: hit, x: +xf.toFixed(2), y: +yf.toFixed(2), t: +t.toFixed(3) });
        crumpled = true;
        vx *= hit === 'ceiling' ? 0.35 : -0.08;
        vy = Math.min(vy, 0) * 0.3;
        q = -3;
      }
    } else {
      // A crumpled plane slides down whatever it hit.
      if (x / FT >= room.length) { x = room.length * FT - 0.01; vx = 0; }
      for (const o of room.obstacles) {
        const xf2 = x / FT, yf2 = y / FT;
        if (xf2 >= o.x && xf2 <= o.x + o.w && yf2 >= o.y && yf2 <= o.y + o.h) {
          if (yf2 > o.y + o.h - 0.5 && vy <= 0) { y = (o.y + o.h) * FT; end = 'on:' + (o.name || 'obstacle'); }
          else { x = (vx >= 0 ? o.x : o.x + o.w) * FT; vx = 0; }
        }
      }
    }
    if (y <= 0) { y = 0; end = end || 'ground'; }
    if (i % sampleEvery === 0 || end) record();
  }

  const precision = opts.precision ?? 0;
  const rawDistance = Math.max(0, x / FT);
  const pow = 10 ** precision;
  const firstHit = events.find((e) => e.type === 'hit');
  const looped = maxTheta - angle * DEG > 150 * DEG;
  const last = path[path.length - 1];
  let outcome = 'glide';
  if (firstHit) outcome = 'hit:' + firstHit.what;
  else if (looped) outcome = 'loop';
  else if (stallTime > 0.12) outcome = 'stall';
  else if (last.th < -35) outcome = 'dive';

  return {
    distance: Math.round(rawDistance * pow) / pow,
    rawDistance,
    time: Math.round(t * 10) / 10,
    maxHeight: Math.round((maxY / FT) * 10) / 10,
    landedOn: end && end.startsWith('on:') ? end.slice(3) : null,
    outcome,
    events,
    path,
    launch: { speed: launch.speed ?? 10, angle: launch.angle ?? 0, height },
    thrown: { speed, angle },
    design: plane.design,
    area: wingAreaIn2(plane.design),
    burn: Math.round(plane.burn * 10) / 10,
  };
}

/**
 * Does this flight pass through a ring? A ring stands upright at distance
 * ring.x, centred at height ring.y, with radius ring.r (all in feet).
 * Returns the moment it passes (seconds), or null if it misses.
 */
export function ringPass(flight, ring) {
  const hit = flight.events.find((e) => e.type === 'hit');
  const path = flight.path;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    if (hit && b.t > hit.t) return null;
    if (a.x <= ring.x && b.x >= ring.x && b.x > a.x) {
      const k = (ring.x - a.x) / (b.x - a.x);
      const y = a.y + (b.y - a.y) * k;
      return Math.abs(y - ring.y) <= ring.r ? a.t + (b.t - a.t) * k : null;
    }
  }
  return null;
}

