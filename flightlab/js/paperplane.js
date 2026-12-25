// Draws a folded paper plane the way it looks in the hand: seen from the
// side and a little from above, so the wings, tail fins, creases and the
// paper itself (plain, lined notebook or grid) all show.
//
// The caller moves the canvas to the middle of the plane and turns it to the
// plane's pitch. Here, u runs along the plane (nose at +0.5, tail at -0.5),
// v runs out along the wings (+1 is the tip nearest the viewer) and w is up.

export const STYLES = ['dart', 'jet', 'glider', 'shuttle', 'hybrid'];
export const PAPERS = ['plain', 'lined', 'grid'];

export const PAINT = {
  white: ['#FFFFFF', '#C3CEDF'], red: ['#F2666A', '#B5343A'], orange: ['#F9A54E', '#C26A14'],
  yellow: ['#FBDA5B', '#C49A12'], green: ['#62C98A', '#2B8552'], blue: ['#6199F2', '#2C60BD'],
  purple: ['#A980EA', '#693DB2'], pink: ['#F691C0', '#BF4D86'], black: ['#4A5568', '#1D2534'],
};

const INK = '21, 40, 74';
const TILT = 0.5;    // how much of the top of the wings we see
const SKEW = -0.16;  // the near wing sits a little behind the far one
const FAR = 0.84;    // the far wing looks slightly smaller

// Each style: half the wingspan as a share of the length, then its paper
// panels. Wing and tail panels list [u, v] points for the near side and are
// mirrored for the far side. Fins list [u, w] points and stand at v = at.
export const SHAPES = {
  dart: {
    half: 0.2,
    wings: [[[0.5, 0], [-0.5, 1], [-0.5, 0]]],
    tails: [],
    fins: [],
    keel: [[0.5, 0], [-0.5, 0], [-0.42, -0.15], [0.12, -0.09]],
    creases: [[[0.5, 0], [-0.5, 0.5]]],
    layer: [[0.5, 0], [0.05, 0.4], [0.05, 0]],
  },
  jet: {
    half: 0.37,
    wings: [
      [[0.5, 0], [0.2, 0.13], [0.1, 0.24], [0.1, 0]],                                       // nose and strakes
      [[0.14, 0], [0.14, 0.22], [-0.2, 1], [-0.33, 1], [-0.29, 0.24], [-0.29, 0]],          // swept main wing
    ],
    tails: [[[-0.3, 0], [-0.3, 0.2], [-0.45, 0.6], [-0.53, 0.6], [-0.49, 0.2], [-0.5, 0]]], // tailplane
    fins: [
      { at: 0.2, shape: [[-0.22, 0], [-0.4, 0.22], [-0.5, 0.22], [-0.46, 0]] },
      { at: -0.2, shape: [[-0.22, 0], [-0.4, 0.22], [-0.5, 0.22], [-0.46, 0]] },
    ],
    keel: [[0.5, 0], [-0.5, 0], [-0.46, -0.08], [0.22, -0.07]],
    creases: [[[0.14, 0.22], [-0.29, 0.24]], [[0.34, 0.07], [0.1, 0.07]]],
    layer: null,
  },
  glider: {
    half: 0.42,
    wings: [[[0.5, 0], [0.4, 0.42], [0.14, 1], [-0.5, 1], [-0.5, 0]]],
    tails: [],
    fins: [
      { at: 1, shape: [[0.1, 0], [-0.5, 0], [-0.5, 0.1], [-0.02, 0.1]] },
      { at: -1, shape: [[0.1, 0], [-0.5, 0], [-0.5, 0.1], [-0.02, 0.1]] },
    ],
    keel: [[0.5, 0], [-0.5, 0], [-0.44, -0.11], [0.2, -0.08]],
    creases: [[[0.4, 0.42], [-0.5, 0.42]]],
    layer: [[0.5, 0], [0.4, 0.42], [0.22, 0.42], [0.22, 0]],
  },
  hybrid: {
    half: 0.34,
    wings: [
      [[0.5, 0], [0.16, 0.2], [0.16, 0]],                                     // a dart's long pointed nose
      [[0.2, 0], [0.2, 0.2], [-0.1, 1], [-0.5, 1], [-0.5, 0]],                // a glider's broad wing behind it
    ],
    tails: [],
    fins: [
      { at: 1, shape: [[-0.12, 0], [-0.5, 0], [-0.5, 0.09], [-0.2, 0.09]] },
      { at: -1, shape: [[-0.12, 0], [-0.5, 0], [-0.5, 0.09], [-0.2, 0.09]] },
    ],
    keel: [[0.5, 0], [-0.5, 0], [-0.44, -0.12], [0.2, -0.08]],
    creases: [[[0.2, 0.2], [-0.5, 0.3]]],
    layer: null,
  },
  shuttle: {
    half: 0.34,
    wings: [[[0.5, 0], [0.42, 0.1], [0.28, 0.17], [-0.06, 0.3], [-0.4, 1], [-0.5, 1], [-0.5, 0]]],
    tails: [],
    fins: [{ at: 0, shape: [[-0.16, 0], [-0.4, 0.26], [-0.52, 0.26], [-0.5, 0]] }],
    keel: [[0.5, 0], [-0.5, 0], [-0.47, -0.1], [0.3, -0.09]],
    creases: [[[0.28, 0.17], [-0.5, 0.2]]],
    layer: null,
  },
};

const blend = (a, b, t) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (shift) => Math.round(((pa >> shift) & 255) + ((((pb >> shift) & 255) - ((pa >> shift) & 255)) * t));
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
};

/**
 * len: drawn length in pixels. design: { wingspan, length } in inches.
 * look: { style, paper, color }. crumpled: true once it has hit something.
 */
export function drawPaperPlane(ctx, { len, design, look = {}, crumpled = false }) {
  const shape = SHAPES[look.style] || SHAPES.dart;
  const [paper, shade] = PAINT[look.color] || PAINT.white;
  const kind = look.paper || 'plain';
  // Wider wings in the code make wider wings on screen.
  const wide = Math.min(2.1, Math.max(0.65, (((design.wingspan / design.length) / (4 / 11)) ** 0.7)));
  const half = shape.half * wide;
  const at = (u, v, w = 0) => {
    const reach = v * half * (v < 0 ? FAR : 1);
    return [(u + reach * SKEW) * len, (reach * TILT - w) * len];
  };
  const trace = (points) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  const edge = (alpha = 0.6) => {
    ctx.strokeStyle = `rgba(${INK}, ${alpha})`;
    ctx.lineWidth = Math.max(1, len * 0.014);
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  /** One flat piece of paper, with its lines if the paper has any. */
  const panel = (points, side, colour) => {
    const flat = points.map(([u, v]) => at(u, v * side));
    trace(flat);
    ctx.fillStyle = colour;
    ctx.fill();
    if (kind !== 'plain' && !crumpled) {
      ctx.save();
      trace(flat);
      ctx.clip();
      ctx.lineWidth = Math.max(0.7, len * 0.008);
      ctx.strokeStyle = side > 0 ? 'rgba(66, 118, 214, 0.62)' : 'rgba(66, 118, 214, 0.4)';
      ctx.beginPath();
      for (let v = 0.12; v <= 1.01; v += 0.15) {            // ruled lines, along the plane
        ctx.moveTo(...at(-0.6, v * side)); ctx.lineTo(...at(0.6, v * side));
      }
      if (kind === 'grid') {
        for (let u = -0.5; u <= 0.5; u += 0.085) { ctx.moveTo(...at(u, 0)); ctx.lineTo(...at(u, side)); }
      }
      ctx.stroke();
      if (kind === 'lined') {                               // the pink margin line of notebook paper
        ctx.strokeStyle = 'rgba(232, 96, 120, 0.6)';
        ctx.beginPath();
        ctx.moveTo(...at(-0.31, 0)); ctx.lineTo(...at(-0.31, side));
        ctx.stroke();
      }
      ctx.restore();
    }
    trace(flat);
    edge(side > 0 ? 0.62 : 0.45);
  };
  const fin = (f) => {
    trace(f.shape.map(([u, w]) => at(u, f.at, w)));
    ctx.fillStyle = blend(paper, shade, f.at < 0 ? 0.6 : 0.28);
    ctx.fill();
    edge(0.55);
  };

  const top = crumpled ? blend(paper, shade, 0.5) : paper;
  const farSide = blend(paper, shade, crumpled ? 0.8 : 0.55);

  // Far side first, then the body fold, then the near side on top.
  for (const p of shape.tails) panel(p, -1, farSide);
  for (const p of shape.wings) panel(p, -1, farSide);
  for (const f of shape.fins) if (f.at < 0) fin(f);

  trace(shape.keel.map(([u, w]) => at(u, 0, w)));
  ctx.fillStyle = shade;
  ctx.fill();
  edge(0.6);

  for (const p of shape.tails) panel(p, 1, top);
  for (const p of shape.wings) panel(p, 1, top);

  // Depth: a soft shadow where the wing meets the body, and the fold layers at the nose.
  const main = shape.wings[shape.wings.length - 1];
  ctx.save();
  trace(main.map(([u, v]) => at(u, v)));
  ctx.clip();
  trace([at(0.5, 0), at(-0.5, 0), at(-0.5, 0.2)]);
  ctx.fillStyle = `rgba(${INK}, 0.1)`;
  ctx.fill();
  ctx.restore();
  if (shape.layer) {
    trace(shape.layer.map(([u, v]) => at(u, v)));
    ctx.fillStyle = `rgba(${INK}, 0.07)`;
    ctx.fill();
    edge(0.28);
  }
  ctx.strokeStyle = `rgba(${INK}, 0.32)`;
  ctx.lineWidth = Math.max(0.8, len * 0.01);
  for (const [a, b] of shape.creases) {
    ctx.beginPath(); ctx.moveTo(...at(a[0], a[1])); ctx.lineTo(...at(b[0], b[1])); ctx.stroke();
  }
  for (const f of shape.fins) if (f.at >= 0) fin(f);

  // The centre fold, and a highlight along the leading edge.
  ctx.strokeStyle = `rgba(${INK}, 0.55)`;
  ctx.lineWidth = Math.max(1, len * 0.014);
  ctx.beginPath(); ctx.moveTo(...at(0.5, 0)); ctx.lineTo(...at(-0.5, 0)); ctx.stroke();
  if (!crumpled) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = Math.max(1, len * 0.012);
    ctx.beginPath();
    const lead = shape.wings[0];
    ctx.moveTo(...at(lead[0][0], lead[0][1])); ctx.lineTo(...at(lead[1][0], lead[1][1]));
    ctx.stroke();
  }
}
