/* exploded-view-kit.js: a WebGL2 studio for one object or scene, without libraries, inlineable in one HTML file.
   mount(host, { parts, ... }) draws parts made of primitives, takes them apart, cuts them open, moves them, and
   explains each one. Geometry comes from form.js or from geom below; materials are a base plus masked layers.
   Studio light with prefiltered reflections, multisampling, contact occlusion, clear bodies, depth of field.

   Space: y is up, x runs right, z comes towards the viewer. Turning by a positive angle about an axis is
   counter-clockwise when the axis points at you. Everything below is optional except parts.

   Scene     axis 'vertical' | 'horizontal' (how it comes apart), assembled true (starts closed), explode false (one
             scene, nothing to take apart), gap 1 (scales the distances), room .8 (space around the open part, 0 off),
             axial true (nested cells), view 'block' (2.5D: near-parallel view, no turning table, shadow on the ground)
   Camera    yaw, tilt (degrees), view 0..1 (start of the L-curve), fill (larger comes closer), lens 'iso',
             spin false, turn 35 (limits turning to that many degrees either side), plinth false | 'shadow'
   Behaviour mechanism { label, drive(q, view), readout(q, values), grip, slider, cycle, start, steps, travel, handle,
             stop(values): how far it can go, 0..1, when something blocks it, loop false: a run ends at the end }
             tick(t, dt, view) while running, run true (starts by itself)
             section { label, normal, at } or a list of them, recall true | 'start'
             scenes [{ label, explode, section, macro, open, drive, run, camera }] (one button each)
   Words     inputs and notes (controls.js), onInput(values, view), caption(values, q or t),
             readout(values, q or t)
             panel { title, state, draw or views, legend, values } docks a second view beside the stage (controls.js) and
             takes in caption, mechanism, inputs and notes; steps [{ at, name, label }] become one stepper, back and forward
             overlay(p, at, values, t) marks the object itself; at([x, y, z], part) gives the point on screen
   Part      name, job, specs, at, prims, material, offset [x, y, z] (instead of the computed place), label false, cut false (stays whole in a section), show(camera) => false (steps aside for some views), bounds [min, max] (fixed while it changes),
             macro { at, yaw, pitch, dist, include: [other parts that stay visible], together true (closed up for this view) }
   Primitive g, at, rot | dir, spin, scale, material, each (copies), to (second shape for morph), open (a bare sheet),
             detail and coarse (feature size: drawn above or below one pixel), decal, noCrease
   mount returns the view: open, setMacro, setExploded, setSection, setSpread, setMechanism, run, set(values), setCamera,
   cameraState, setPose, setShape, setGeometry, setCopies, setLive, exportPNG, exportSVG. */
(function () {
'use strict';

/* ---------------- math ---------------- */

function v3(x, y, z) { return [x, y, z]; }
function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function scale3(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function norm3(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function mix(a, b, t) { return a + (b - a) * t; }
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function expoOut(t) { return (1 - Math.pow(2, -9 * t)) / (1 - 1 / 512); }

function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
}
function ortho(l, r, b, t, n, f) {
  return [
    2 / (r - l), 0, 0, 0,
    0, 2 / (t - b), 0, 0,
    0, 0, -2 / (f - n), 0,
    -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1,
  ];
}
function lookAt(eye, target, up) {
  const z = norm3(sub3(eye, target));
  const x = norm3(cross3(up, z));
  const y = cross3(z, x);
  return [
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot3(x, eye), -dot3(y, eye), -dot3(z, eye), 1,
  ];
}
function mul4(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
function xformPoint(m, p) {
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return [
    (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w,
    (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w,
    (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w,
  ];
}
function trs(at, rot, scale) {
  const s = typeof scale === 'number' ? [scale, scale, scale] : scale || [1, 1, 1];
  const r = rot || [0, 0, 0];
  const cx = Math.cos(r[0]), sx = Math.sin(r[0]);
  const cy = Math.cos(r[1]), sy = Math.sin(r[1]);
  const cz = Math.cos(r[2]), sz = Math.sin(r[2]);
  const m = [
    cy * cz, sx * sy * cz + cx * sz, -cx * sy * cz + sx * sz, 0,
    -cy * sz, -sx * sy * sz + cx * cz, cx * sy * sz + sx * cz, 0,
    sy, -sx * cy, cx * cy, 0,
    at[0], at[1], at[2], 1,
  ];
  const sc = [s[0], 0, 0, 0, 0, s[1], 0, 0, 0, 0, s[2], 0, 0, 0, 0, 1];
  return mul4(m, sc);
}

/* ---------------- placement ---------------- */

const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
// Where something stands: a matrix m, or at + rot | dir (local +y looks along dir, turned by spin) + scale.
function placement(q) {
  if (q.m) return q.m;
  if (!q.dir) return trs(q.at || [0, 0, 0], q.rot, q.scale);
  const y = norm3(q.dir), x0 = norm3(cross3(Math.abs(y[1]) < .95 ? [0, 1, 0] : [1, 0, 0], y)), z0 = cross3(x0, y);
  const cs = Math.cos(q.spin || 0), sn = Math.sin(q.spin || 0), at = q.at || [0, 0, 0];
  const x = add3(scale3(x0, cs), scale3(z0, sn)), z = cross3(x, y);
  const m = [...x, 0, ...y, 0, ...z, 0, ...at, 1];
  return q.scale == null ? m : mul4(m, trs([0, 0, 0], null, q.scale));
}
function det3(m) { return dot3([m[0], m[1], m[2]], cross3([m[4], m[5], m[6]], [m[8], m[9], m[10]])); }
function cofactor(m) {
  const a = [m[0], m[1], m[2]], b = [m[4], m[5], m[6]], c = [m[8], m[9], m[10]];
  return [...cross3(b, c), 0, ...cross3(c, a), 0, ...cross3(a, b), 0];
}
// Unit direction i of a flat array, turned by m. Returns one reused array.
const DIR = [0, 0, 0];
function dirBy(m, a, i, sign) {
  const x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2];
  const p = m[0] * x + m[4] * y + m[8] * z, q = m[1] * x + m[5] * y + m[9] * z, r = m[2] * x + m[6] * y + m[10] * z, l = sign / (Math.hypot(p, q, r) || 1);
  DIR[0] = p * l; DIR[1] = q * l; DIR[2] = r * l; return DIR;
}

/* ---------------- colour ---------------- */

function oklchToLinear(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m = Math.pow(L - 0.1055613458 * a - 0.0638541729 * b, 3);
  const s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
  return [
    Math.max(0, 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    Math.max(0, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    Math.max(0, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
  ];
}
function oklabNeutralLinear(L) { return oklchToLinear(L, 0, 0); }
function parseOklch(text) {
  const m = text.match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
  return m ? oklchToLinear(+m[1], +m[2], +m[3]) : [1, 1, 1];
}
function parseRgb(text) {
  const m = text.match(/rgba?\(\s*([\d.]+)/);
  return m ? +m[1] / 255 : 1;
}
function srgbToLinear(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }

/* ---------------- primitives ---------------- */

function pushQuad(pos, nrm, idx, a, b, c, d, n) {
  const base = pos.length / 3;
  pos.push(...a, ...b, ...c, ...d);
  for (let i = 0; i < 4; i++) nrm.push(...n);
  idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
function pushSmoothQuad(pos, nrm, idx, a, na, b, nb, c, nc, d, nd) {
  const base = pos.length / 3;
  pos.push(...a, ...b, ...c, ...d);
  nrm.push(...na, ...nb, ...nc, ...nd);
  idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function box(w, h, d) {
  const x = w / 2, y = h / 2, z = d / 2;
  const pos = [], nrm = [], idx = [];
  pushQuad(pos, nrm, idx, [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z], [0, 0, 1]);
  pushQuad(pos, nrm, idx, [x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z], [0, 0, -1]);
  pushQuad(pos, nrm, idx, [x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z], [1, 0, 0]);
  pushQuad(pos, nrm, idx, [-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z], [-1, 0, 0]);
  pushQuad(pos, nrm, idx, [-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], [0, 1, 0]);
  pushQuad(pos, nrm, idx, [-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], [0, -1, 0]);
  return { pos, nrm, idx };
}

/* Rounded rectangle outline in XZ plane with corner normals. */
function roundedOutline(w, d, r, seg = 8) {
  const cr = Math.max(0.01, Math.min(r, w / 2 - 0.01, d / 2 - 0.01));
  const hx = w / 2 - cr, hz = d / 2 - cr;
  const outline = [];
  const corners = [
    [hx, hz, 0], [-hx, hz, Math.PI / 2], [-hx, -hz, Math.PI], [hx, -hz, Math.PI * 1.5],
  ];
  for (const [cx, cz, a0] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * Math.PI / 2;
      outline.push({ p: [cx + cr * Math.cos(a), cz + cr * Math.sin(a)], n: [Math.cos(a), 0, Math.sin(a)] });
    }
  }
  return outline;
}

function roundedBox(w, h, d, r, seg = 8) {
  const outline = roundedOutline(w, d, r, seg);
  const n = outline.length;
  const pos = [], nrm = [], idx = [];
  const y0 = -h / 2, y1 = h / 2;
  for (let i = 0; i < n; i++) {
    const A = outline[i], B = outline[(i + 1) % n];
    pushSmoothQuad(pos, nrm, idx, [A.p[0], y0, A.p[1]], A.n, [B.p[0], y0, B.p[1]], B.n, [B.p[0], y1, B.p[1]], B.n, [A.p[0], y1, A.p[1]], A.n);
  }
  const topBase = pos.length / 3;
  outline.forEach(o => { pos.push(o.p[0], y1, o.p[1]); nrm.push(0, 1, 0); });
  const botBase = pos.length / 3;
  outline.forEach(o => { pos.push(o.p[0], y0, o.p[1]); nrm.push(0, -1, 0); });
  for (let i = 1; i < n - 1; i++) {
    idx.push(topBase, topBase + i, topBase + i + 1);
    idx.push(botBase, botBase + i + 1, botBase + i);
  }
  return { pos, nrm, idx };
}

/* Precision chamfered rounded box — catches elongated Apple studio softbox rim glints. */
function bevelRoundedBox(w, h, d, r = 4, bevel = 0.6, seg = 8) {
  const b = Math.max(0.05, Math.min(bevel, h * 0.42, w * 0.25, d * 0.25));
  const outer = roundedOutline(w, d, r, seg);
  const inner = roundedOutline(w - 2 * b, d - 2 * b, Math.max(0.1, r - b), seg);
  const n = outer.length;
  const pos = [], nrm = [], idx = [], edge = [];
  const y0 = -h / 2, y1 = h / 2, yb = y0 + b, yt = y1 - b;
  const s = Math.SQRT1_2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const Oa = outer[i], Ob = outer[j], Ia = inner[i], Ib = inner[j];
    // Vertical wall
    pushSmoothQuad(pos, nrm, idx, [Oa.p[0], yb, Oa.p[1]], Oa.n, [Ob.p[0], yb, Ob.p[1]], Ob.n, [Ob.p[0], yt, Ob.p[1]], Ob.n, [Oa.p[0], yt, Oa.p[1]], Oa.n);
    // Top bevel chamfer strip
    const nta = [Oa.n[0] * s, s, Oa.n[2] * s], ntb = [Ob.n[0] * s, s, Ob.n[2] * s];
    pushSmoothQuad(pos, nrm, idx, [Oa.p[0], yt, Oa.p[1]], nta, [Ob.p[0], yt, Ob.p[1]], ntb, [Ib.p[0], y1, Ib.p[1]], ntb, [Ia.p[0], y1, Ia.p[1]], nta);
    // Bottom bevel chamfer strip
    const nba = [Oa.n[0] * s, -s, Oa.n[2] * s], nbb = [Ob.n[0] * s, -s, Ob.n[2] * s];
    pushSmoothQuad(pos, nrm, idx, [Ia.p[0], y0, Ia.p[1]], nba, [Ib.p[0], y0, Ib.p[1]], nbb, [Ob.p[0], yb, Ob.p[1]], nbb, [Oa.p[0], yb, Oa.p[1]], nba);
    edge.push(0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1);
  }
  const topBase = pos.length / 3;
  inner.forEach(o => { pos.push(o.p[0], y1, o.p[1]); nrm.push(0, 1, 0); });
  const botBase = pos.length / 3;
  inner.forEach(o => { pos.push(o.p[0], y0, o.p[1]); nrm.push(0, -1, 0); });
  for (let i = 1; i < n - 1; i++) {
    idx.push(topBase, topBase + i, topBase + i + 1);
    idx.push(botBase, botBase + i + 1, botBase + i);
  }
  while (edge.length < pos.length / 3) edge.push(0);
  return { pos, nrm, idx, edge };
}

function bevelBox(w, h, d, bevel = 0.5) {
  return bevelRoundedBox(w, h, d, Math.max(bevel * 1.4, 0.3), bevel, 2);
}

/* Hollow beveled rectangular bezel/frame (closed solid, zero coplanar seams). */
function frame(w, h, d, border, bevel = 0.4) {
  const b = Math.min(border, Math.min(w, d) * 0.4);
  const hw = w / 2, hd = d / 2, iw = hw - b, id = hd - b;
  const parts = [
    { g: bevelBox(w, h, b, bevel), at: [0, 0, hd - b / 2] },
    { g: bevelBox(w, h, b, bevel), at: [0, 0, -hd + b / 2] },
    { g: bevelBox(b, h, d - 2 * b, bevel), at: [hw - b / 2, 0, 0] },
    { g: bevelBox(b, h, d - 2 * b, bevel), at: [-hw + b / 2, 0, 0] },
  ];
  const pos = [], nrm = [], idx = [], edge = [];
  for (const p of parts) {
    edge.push(...p.g.edge);
    const base = pos.length / 3;
    for (let i = 0; i < p.g.pos.length; i += 3) {
      pos.push(p.g.pos[i] + p.at[0], p.g.pos[i + 1] + p.at[1], p.g.pos[i + 2] + p.at[2]);
      nrm.push(p.g.nrm[i], p.g.nrm[i + 1], p.g.nrm[i + 2]);
    }
    for (let i = 0; i < p.g.idx.length; i++) idx.push(p.g.idx[i] + base);
  }
  return { pos, nrm, idx, edge };
}

function shell(r1, r2, h, seg, wall) {
  const f = frustum(r1, r2, h, seg);
  const base = f.pos.length / 3;
  const s2 = frustum(Math.max(0.1, r1 - wall), Math.max(0.1, r2 - wall), h, seg);
  f.pos.push(...s2.pos); f.nrm.push(...s2.nrm.map(v => -v));
  const keep = s2.idx.slice(0, seg * 6).map(i => i + base);
  for (let i = 0; i < keep.length; i += 3) f.idx.push(keep[i], keep[i + 2], keep[i + 1]);
  return f;
}

function frustum(r1, r2, h, seg = 32) {
  const pos = [], nrm = [], idx = [];
  const slope = (r1 - r2) / h;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    const n = norm3([c, slope, s]);
    pos.push(r1 * c, -h / 2, r1 * s, r2 * c, h / 2, r2 * s);
    nrm.push(...n, ...n);
  }
  for (let i = 0; i < seg; i++) {
    const b = i * 2;
    idx.push(b, b + 2, b + 3, b, b + 3, b + 1);
  }
  for (const [y, r, ny] of [[-h / 2, r1, -1], [h / 2, r2, 1]]) {
    const centre = pos.length / 3;
    pos.push(0, y, 0); nrm.push(0, ny, 0);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(r * Math.cos(a), y, r * Math.sin(a));
      nrm.push(0, ny, 0);
    }
    for (let i = 0; i < seg; i++) {
      if (ny > 0) idx.push(centre, centre + 1 + i, centre + 1 + i + 1);
      else idx.push(centre, centre + 1 + i + 1, centre + 1 + i);
    }
  }
  return { pos, nrm, idx };
}
function cylinder(r, h, seg = 32) { return frustum(r, r, h, seg); }

/* Smooth revolved solid from profile [[r, y], ...] (y-axis revolution). */
function lathe(profile, seg = 36) {
  const pos = [], nrm = [], idx = [];
  const m = profile.length;
  // Compute smooth radial profile normals.
  const pn = profile.map((_, i) => {
    const p0 = profile[Math.max(0, i - 1)], p1 = profile[Math.min(m - 1, i + 1)];
    const dr = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.hypot(dr, dy) || 1;
    return [dy / len, -dr / len];
  });
  for (let i = 0; i < m - 1; i++) {
    const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
    const n0 = pn[i], n1 = pn[i + 1];
    const base = pos.length / 3;
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos.push(r0 * ca, y0, r0 * sa);
      nrm.push(n0[0] * ca, n0[1], n0[0] * sa);
      pos.push(r1 * ca, y1, r1 * sa);
      nrm.push(n1[0] * ca, n1[1], n1[0] * sa);
    }
    for (let j = 0; j < seg; j++) {
      const b = base + j * 2;
      idx.push(b, b + 2, b + 3, b, b + 3, b + 1);
    }
  }
  return { pos, nrm, idx };
}

function chamferCylinder(r, h, bevel = 0.4, seg = 32) {
  const b = Math.max(0.05, Math.min(bevel, r * 0.35, h * 0.4));
  const hy = h / 2;
  return lathe([
    [0.001, -hy],
    [r - b, -hy],
    [r, -hy + b],
    [r, hy - b],
    [r - b, hy],
    [0.001, hy],
  ], seg);
}

/* Smooth swept 3D tube (or flat ribbon when width > 0) along polyline points. */
function tube(points, r = 1.5, seg = 12, ribbonW = 0) {
  const n = points.length;
  if (n < 2) return box(0.1, 0.1, 0.1);
  const pos = [], nrm = [], idx = [];
  const frames = [];
  let prevN = null;
  for (let i = 0; i < n; i++) {
    const pPrev = points[Math.max(0, i - 1)], pNext = points[Math.min(n - 1, i + 1)];
    const T = norm3(sub3(pNext, pPrev));
    let N;
    if (!prevN) {
      const ref = Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      N = norm3(cross3(T, ref));
    } else {
      N = norm3(sub3(prevN, scale3(T, dot3(prevN, T))));
    }
    const B = cross3(T, N);
    prevN = N;
    frames.push({ p: points[i], T, N, B });
  }
  if (ribbonW > 0) {
    // Rectangular flex cable (FPC).
    const hw = ribbonW / 2, hh = r / 2;
    const prof = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    for (let i = 0; i < n - 1; i++) {
      const A = frames[i], B = frames[i + 1];
      for (let e = 0; e < 4; e++) {
        const [u0, v0] = prof[e], [u1, v1] = prof[(e + 1) % 4];
        const a0 = add3(A.p, add3(scale3(A.N, u0), scale3(A.B, v0)));
        const a1 = add3(A.p, add3(scale3(A.N, u1), scale3(A.B, v1)));
        const b1 = add3(B.p, add3(scale3(B.N, u1), scale3(B.B, v1)));
        const b0 = add3(B.p, add3(scale3(B.N, u0), scale3(B.B, v0)));
        const fn = norm3(cross3(sub3(a1, a0), sub3(b0, a0)));
        pushQuad(pos, nrm, idx, a0, a1, b1, b0, fn);
      }
    }
    return { pos, nrm, idx };
  }
  for (let i = 0; i < n; i++) {
    const F = frames[i];
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const dir = add3(scale3(F.N, ca), scale3(F.B, sa));
      pos.push(F.p[0] + dir[0] * r, F.p[1] + dir[1] * r, F.p[2] + dir[2] * r);
      nrm.push(dir[0], dir[1], dir[2]);
    }
  }
  const stride = seg + 1;
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const b = i * stride + j;
      idx.push(b, b + stride, b + stride + 1, b, b + stride + 1, b + 1);
    }
  }
  // End caps
  for (const endIdx of [0, n - 1]) {
    const F = frames[endIdx];
    const sign = endIdx === 0 ? -1 : 1;
    const cn = scale3(F.T, sign);
    const cBase = pos.length / 3;
    pos.push(F.p[0], F.p[1], F.p[2]); nrm.push(...cn);
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const dir = add3(scale3(F.N, Math.cos(a)), scale3(F.B, Math.sin(a)));
      pos.push(F.p[0] + dir[0] * r, F.p[1] + dir[1] * r, F.p[2] + dir[2] * r);
      nrm.push(...cn);
    }
    for (let j = 0; j < seg; j++) {
      if (sign > 0) idx.push(cBase, cBase + 1 + j, cBase + 2 + j);
      else idx.push(cBase, cBase + 2 + j, cBase + 1 + j);
    }
  }
  return { pos, nrm, idx };
}

function ring(rOut, rIn, h, seg) {
  const pos = [], nrm = [], idx = [];
  const y0 = -h / 2, y1 = h / 2;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    pos.push(rOut * c, y0, rOut * s, rOut * c, y1, rOut * s); nrm.push(c, 0, s, c, 0, s);
    pos.push(rIn * c, y0, rIn * s, rIn * c, y1, rIn * s); nrm.push(-c, 0, -s, -c, 0, -s);
    pos.push(rOut * c, y1, rOut * s, rIn * c, y1, rIn * s); nrm.push(0, 1, 0, 0, 1, 0);
    pos.push(rOut * c, y0, rOut * s, rIn * c, y0, rIn * s); nrm.push(0, -1, 0, 0, -1, 0);
  }
  for (let i = 0; i < seg; i++) {
    const b = i * 8, n = (i + 1) * 8;
    idx.push(b, n, n + 1, b, n + 1, b + 1);
    idx.push(b + 2, b + 3, n + 3, b + 2, n + 3, n + 2);
    idx.push(b + 4, n + 5, n + 4, b + 4, b + 5, n + 5);
    idx.push(b + 6, n + 7, b + 7, b + 6, n + 6, n + 7);
  }
  return { pos, nrm, idx };
}

function helix(radius, wire, turns, height, segPerTurn = 48, sides = 16) {
  const steps = Math.max(2, Math.round(turns * segPerTurn));
  const pos = [], nrm = [], idx = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2;
    const p = [radius * Math.cos(a), height * (t - 0.5), radius * Math.sin(a)];
    const tau = norm3([-radius * Math.sin(a), height / (turns * Math.PI * 2), radius * Math.cos(a)]);
    const b = norm3(cross3(tau, [0, 1, 0]));
    const n = cross3(b, tau);
    for (let j = 0; j <= sides; j++) {
      const phi = (j / sides) * Math.PI * 2;
      const dir = [n[0] * Math.cos(phi) + b[0] * Math.sin(phi), n[1] * Math.cos(phi) + b[1] * Math.sin(phi), n[2] * Math.cos(phi) + b[2] * Math.sin(phi)];
      pos.push(p[0] + dir[0] * wire, p[1] + dir[1] * wire, p[2] + dir[2] * wire);
      nrm.push(...dir);
    }
  }
  const stride = sides + 1;
  for (let i = 0; i < steps; i++) for (let j = 0; j < sides; j++) {
    const b = i * stride + j;
    idx.push(b, b + stride, b + stride + 1, b, b + stride + 1, b + 1);
  }
  for (const i of [0, steps]) {
    const a = i / steps * turns * Math.PI * 2;
    const tangent = norm3([-radius * Math.sin(a), height / (turns * Math.PI * 2), radius * Math.cos(a)]);
    const base = pos.length / 3;
    const normal = scale3(tangent, i ? 1 : -1);
    for (let j = 0; j < sides; j++) {
      const offset = 3 * (i * stride + j);
      pos.push(pos[offset], pos[offset + 1], pos[offset + 2]);
      nrm.push(...normal);
    }
    for (let j = 1; j < sides - 1; j++) {
      if (i) idx.push(base, base + j + 1, base + j);
      else idx.push(base, base + j, base + j + 1);
    }
  }
  return { pos, nrm, idx };
}

function earclip(P) {
  const ids = [...P.keys()];
  let s = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; }
  if (s < 0) ids.reverse();
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const tri = [];
  let guard = P.length * P.length * 4;
  while (ids.length > 3 && guard-- > 0) {
    let found = false;
    for (let i = 0; i < ids.length; i++) {
      const i0 = ids[(i - 1 + ids.length) % ids.length], i1 = ids[i], i2 = ids[(i + 1) % ids.length];
      const a = P[i0], b = P[i1], c = P[i2];
      if (cross(a, b, c) <= 1e-9) continue;
      let inside = false;
      for (const j of ids) {
        if (j === i0 || j === i1 || j === i2) continue;
        const p = P[j];
        if (cross(a, b, p) >= -1e-9 && cross(b, c, p) >= -1e-9 && cross(c, a, p) >= -1e-9) { inside = true; break; }
      }
      if (inside) continue;
      tri.push(i0, i1, i2); ids.splice(i, 1); found = true; break;
    }
    if (!found) break;
  }
  if (ids.length === 3) tri.push(ids[0], ids[1], ids[2]);
  return tri;
}

function extrudePolygon(points, h) {
  const pos = [], nrm = [], idx = [];
  const x0 = -h / 2, x1 = h / 2;
  const n = points.length;
  const cz = points.reduce((s, p) => s + p[0], 0) / n;
  const cy = points.reduce((s, p) => s + p[1], 0) / n;
  const pushTri = (a, b, c, want) => {
    const base = pos.length / 3;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (nx * want[0] + ny * want[1] + nz * want[2] < 0) pos.push(...a, ...c, ...b);
    else pos.push(...a, ...b, ...c);
    for (let k = 0; k < 3; k++) nrm.push(nx, ny, nz);
    idx.push(base, base + 1, base + 2);
  };
  for (let i = 0; i < n; i++) {
    const [z1, y1] = points[i], [z2, y2] = points[(i + 1) % n];
    const base = pos.length / 3;
    const my = (y1 + y2) / 2 - cy, mz = (z1 + z2) / 2 - cz;
    const u = [0, y2 - y1, z2 - z1], v = [x1 - x0, 0, 0];
    let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const flip = ny * my + nz * mz < 0;
    if (flip) pos.push(x0, y1, z1, x0, y2, z2, x1, y2, z2, x1, y1, z1), nrm.push(-nx, -ny, -nz, -nx, -ny, -nz, -nx, -ny, -nz, -nx, -ny, -nz);
    else pos.push(x1, y1, z1, x1, y2, z2, x0, y2, z2, x0, y1, z1), nrm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const tris = earclip(points);
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [points[tris[t]], points[tris[t + 1]], points[tris[t + 2]]];
    pushTri([x1, a[1], a[0]], [x1, b[1], b[0]], [x1, c[1], c[0]], [1, 0, 0]);
    pushTri([x0, a[1], a[0]], [x0, b[1], b[0]], [x0, c[1], c[0]], [-1, 0, 0]);
  }
  return { pos, nrm, idx };
}

function extrudeConvex(points, h) {
  const n = points.length;
  const pos = [], nrm = [], idx = [];
  const y0 = -h / 2, y1 = h / 2;
  for (let i = 0; i < n; i++) {
    const [x1, z1] = points[i], [x2, z2] = points[(i + 1) % n];
    const e = norm3([x2 - x1, 0, z2 - z1]);
    pushQuad(pos, nrm, idx, [x1, y0, z1], [x2, y0, z2], [x2, y1, z2], [x1, y1, z1], [e[2], 0, -e[0]]);
  }
  const tb = pos.length / 3;
  points.forEach(([x, z]) => { pos.push(x, y1, z); nrm.push(0, 1, 0); });
  const bb = pos.length / 3;
  points.forEach(([x, z]) => { pos.push(x, y0, z); nrm.push(0, -1, 0); });
  for (let i = 1; i < n - 1; i++) {
    idx.push(tb, tb + i, tb + i + 1);
    idx.push(bb, bb + i + 1, bb + i);
  }
  return { pos, nrm, idx };
}
function custom(pos, nrm, idx) { return { pos, nrm, idx }; }

function creaseEdges(g) {
  const P = g.pos, N = g.nrm, I = g.idx, out = [];
  const key = i => `${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`;
  const canon = new Map(), cid = new Array(P.length / 3);
  for (let i = 0; i < cid.length; i++) { const k = key(i); if (!canon.has(k)) canon.set(k, i); cid[i] = canon.get(k); }
  const edges = new Map();
  for (let t = 0; t < I.length; t += 3) {
    const tri = [I[t], I[t + 1], I[t + 2]];
    const n = [N[tri[0] * 3], N[tri[0] * 3 + 1], N[tri[0] * 3 + 2]];
    for (let e = 0; e < 3; e++) {
      const u = cid[tri[e]], v = cid[tri[(e + 1) % 3]];
      const k = u < v ? u + '_' + v : v + '_' + u;
      let E = edges.get(k);
      if (!E) { E = { a: [P[u * 3], P[u * 3 + 1], P[u * 3 + 2]], b: [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], ns: [] }; edges.set(k, E); }
      E.ns.push(n);
    }
  }
  const COS = Math.cos(34 * Math.PI / 180);
  for (const E of edges.values()) {
    if (E.ns.length !== 2) continue;
    if (dot3(E.ns[0], E.ns[1]) < COS) out.push(E.a[0], E.a[1], E.a[2], E.b[0], E.b[1], E.b[2]);
  }
  return out;
}

const GEOM = {
  box, roundedBox, bevelBox, bevelRoundedBox, frame,
  cylinder, chamferCylinder, frustum, shell, ring, helix,
  lathe, tube, extrudeConvex, extrudePolygon, custom,
};

/* ---------------- materials ---------------- */

const MATERIALS = {
  // Legacy neutral aliases (upgraded with subtle studio PBR response).
  board:          { L: 0.24, C: 0.008, h: 155, metal: 0.14, rough: 0.46, clearcoat: 0.28, clearcoatRough: 0.22, micro: 'pcb', microScale: 1.0 },
  darkPlastic:    { L: 0.26, metal: 0.04, rough: 0.54, clearcoat: 0.10, clearcoatRough: 0.35, micro: 'anodized', microScale: 1.6 },
  lightPlastic:   { L: 0.80, metal: 0.02, rough: 0.42, clearcoat: 0.22, clearcoatRough: 0.28 },
  metal:          { L: 0.62, metal: 0.84, rough: 0.47, clearcoat: 0.0, clearcoatRough: 0.50, micro: 'anodized', microScale: 1.35 },
  clear:          { L: 0.86, metal: 0.06, rough: 0.12, clearcoat: 0.95, clearcoatRough: 0.04 },

  // Precision industrial product presets (Apple Studio matte bead-blasted aluminum).
  anodizedDark:   { L: 0.24, C: 0.004, h: 250, metal: 0.80, rough: 0.52, clearcoat: 0.0, clearcoatRough: 0.50, micro: 'anodized', microScale: 1.45 },
  anodizedSpace:  { L: 0.44, C: 0.004, h: 250, metal: 0.82, rough: 0.49, clearcoat: 0.0, clearcoatRough: 0.50, micro: 'anodized', microScale: 1.40 },
  anodizedSilver: { L: 0.76, C: 0.003, h: 240, metal: 0.86, rough: 0.46, clearcoat: 0.0, clearcoatRough: 0.50, micro: 'anodized', microScale: 1.40 },
  arGlass:        { L: 0.14, C: 0.006, h: 240, metal: 0.08, rough: 0.05, clearcoat: 1.00, clearcoatRough: 0.025 },
  opticalCoating: { L: 0.23, C: 0.009, h: 225, metal: 0.12, rough: 0.105, clearcoat: 0.86, clearcoatRough: 0.055, film: 620 },
  nanoGlass:      { L: 0.22, C: 0.004, h: 240, metal: 0.05, rough: 0.42, clearcoat: 0.28, clearcoatRough: 0.38, micro: 'nanoGlass', microScale: 1.0 },
  tandemOled:     { L: 0.17, C: 0.010, h: 250, metal: 0.22, rough: 0.14, clearcoat: 0.88, clearcoatRough: 0.05, micro: 'oled', microScale: 1.0 },
  touchSensor:    { L: 0.23, C: 0.018, h: 235, metal: 0.58, rough: 0.16, clearcoat: 0.92, clearcoatRough: 0.04, micro: 'touchGrid', microScale: 1.0 },
  opticalFilm:    { L: 0.88, C: 0.003, h: 210, metal: 0.06, rough: 0.30, clearcoat: 0.38, clearcoatRough: 0.22 },
  miniledArray:   { L: 0.30, C: 0.012, h: 240, metal: 0.52, rough: 0.28, clearcoat: 0.30, clearcoatRough: 0.18, micro: 'miniled', microScale: 1.0 },
  pcbMatte:       { L: 0.21, C: 0.010, h: 155, metal: 0.14, rough: 0.46, clearcoat: 0.28, clearcoatRough: 0.20, micro: 'pcb', microScale: 1.0 },
  siliconDie:     { L: 0.34, C: 0.035, h: 250, metal: 0.94, rough: 0.11, clearcoat: 0.92, clearcoatRough: 0.04, micro: 'silicon', microScale: 1.0, film: 310 },
  copperHeatpipe: { brush: 0.16, L: 0.62, C: 0.115, h: 52,  metal: 0.96, rough: 0.26, clearcoat: 0.16, clearcoatRough: 0.18, micro: 'brushed', microScale: 1.0 },
  brushedSteel:   { brush: 0.20, L: 0.72, C: 0.004, h: 240, metal: 0.95, rough: 0.24, clearcoat: 0.12, clearcoatRough: 0.16, micro: 'brushed', microScale: 1.2 },
  matteElastomer: { L: 0.19, C: 0.003, h: 240, metal: 0.00, rough: 0.84, clearcoat: 0.00, clearcoatRough: 0.50 },
  batteryFoil:    { L: 0.23, C: 0.005, h: 240, metal: 0.20, rough: 0.50, clearcoat: 0.20, clearcoatRough: 0.30, micro: 'batteryFoil', microScale: 1.0 },
  speakerMesh:    { L: 0.22, C: 0.004, h: 240, metal: 0.58, rough: 0.44, clearcoat: 0.08, clearcoatRough: 0.30, micro: 'speakerMesh', microScale: 1.0 },
  glowLogo:       { L: 0.96, C: 0.008, h: 65,  metal: 0.05, rough: 0.18, clearcoat: 0.90, clearcoatRough: 0.06, emissive: 0.75 },
};

/* Micro structures of particular surfaces. Only those a page names are compiled. */
const MICRO = {
  anodized: `// Multi-scale IRL bead-blasted matte anodized aluminum grain (no plastic glint)
      float visMid = 1.0 - smoothstep(0.55, 1.85, fw);
      float visFine = 1.0 - smoothstep(0.14, 0.48, fw);
      float g1 = vnoise(uv * 2.2);
      float g2 = vnoise(uv * 6.8);
      float g3 = vnoise(uv * 16.5);
      float grain = (g1 * 0.45 + g2 * 0.35 - 0.40) * visMid + (g3 - 0.5) * 0.30 * visFine;
      albedo *= 1.0 + grain * 0.09;
      rough = clamp(rough + grain * 0.085, 0.34, 0.92);
      n = normalize(n + vec3(grain, (g2 - 0.5) * visMid, -grain) * 0.042);`,
  brushed: `// Crisp directional brushed metal with anisotropic streak response
      float line = vnoise(vec2(uv.x * 0.18, uv.y * 12.0));
      float fine = vnoise(vec2(uv.x * 0.5, uv.y * 28.0));
      float b = line * 0.65 + fine * 0.35 - 0.5;
      albedo *= 1.0 + b * 0.18 * vis;
      rough = clamp(rough + b * 0.16 * vis, 0.06, 0.88);
      n = normalize(n + vec3(0., b * 0.075 * vis, b * 0.015 * vis));`,
  pcb: `// High-density matte PCB with gold/copper traces & micro-vias
      vec2 grid = uv * 0.28;
      float pvis = 1.0 - smoothstep(0.10, 0.28, max(length(fwidth(grid)), 0.0001));
      vec2 cell = fract(grid);
      float traceH = smoothstep(0.075, 0.018, abs(cell.y - 0.25)) * step(0.1, hash12(floor(grid)));
      float traceV = smoothstep(0.065, 0.018, abs(cell.x - 0.72)) * step(0.45, hash12(floor(grid) + 9.1));
      float trace = max(traceH, traceV);
      vec2 vp = cell - vec2(0.72, 0.25);
      float via = smoothstep(0.09, 0.05, length(vp)) * smoothstep(0.02, 0.04, length(vp));
      float bus = max(trace, via);
      albedo = mix(albedo, vec3(0.42, 0.31, 0.16), bus * 0.82 * pvis);
      metal = mix(metal, 0.92, bus * 0.88 * pvis);
      rough = mix(rough, 0.22, bus * 0.82 * pvis);
      albedo *= 1.0 + (vnoise(uv * 2.2) - 0.5) * 0.09 * vis;`,
  oled: `// Parallax multi-layer Tandem-OLED optical stack + ITO mesh
      vec2 po = triParallax(V, n, 1.52);
      // Layer 1 (depth -0.22): fine diamond ITO touch electrode casting soft micro-shadow
      vec2 p1 = (uv + po * 0.22) * 0.42;
      float fw1 = max(length(fwidth(p1)), 0.0001);
      float pvis1 = 1.0 - smoothstep(0.045, 0.14, fw1);
      vec2 r1 = vec2(p1.x + p1.y, p1.x - p1.y) * 0.7071;
      vec2 c1 = abs(fract(r1) - 0.5);
      float itoTrace = smoothstep(0.026 + fw1 * 1.1, 0.006, abs((c1.x + c1.y) - 0.44)) * pvis1;
      // Layer 2 (depth -0.58): deep Tandem-OLED RGB subpixel wells with HDR micro-emitters
      vec2 p2 = (uv + po * 0.58) * 0.92;
      float pvis2 = 1.0 - smoothstep(0.075, 0.20, max(length(fwidth(p2)), 0.0001));
      vec2 cell = fract(p2);
      float well = smoothstep(0.05, 0.14, cell.x) * smoothstep(0.05, 0.14, 1.-cell.x)
                 * smoothstep(0.05, 0.14, cell.y) * smoothstep(0.05, 0.14, 1.-cell.y);
      vec3 sub = vec3(
        smoothstep(0.10, 0.20, cell.x) * (1.-smoothstep(0.32, 0.40, cell.x)),
        smoothstep(0.38, 0.46, cell.x) * (1.-smoothstep(0.60, 0.68, cell.x)),
        smoothstep(0.66, 0.74, cell.x) * (1.-smoothstep(0.86, 0.93, cell.x))
      );
      float cellBand = 0.55 + 0.45 * sin(floor(p2.x) * 0.31 + floor(p2.y) * 0.19);
      float microShadow = 1.0 - itoTrace * 0.58;
      vec3 emisCol = sub * mix(vec3(1.0, 0.52, 0.20), vec3(0.26, 0.64, 1.0), smoothstep(0.2, 0.8, hash12(floor(p2) * 0.25)));
      vec3 subWell = (emisCol * (0.45 + cellBand * 0.75) * microShadow) * well;
      float ndv = clamp(dot(n, V), 0., 1.);
      vec3 irid = mix(vec3(0.08, 0.18, 0.34), vec3(0.32, 0.16, 0.10), ndv);
      vec3 smoothGlass = vec3(0.025, 0.032, 0.044);
      albedo = mix(smoothGlass, mix(vec3(0.015), subWell * 0.65 + irid * 0.28, well), pvis2 * 0.95);
      albedo = mix(albedo, vec3(0.68, 0.74, 0.82), itoTrace * 0.38);
      extraEmis += subWell * 1.45 * pvis2;
      rough = mix(0.095, mix(0.24, 0.055, well), pvis2);
      metal = mix(0.26, mix(0.10, 0.72, max(well * 0.5, itoTrace)), pvis2);`,
  touchGrid: `// Two-layer parallax capacitive ITO diamond touch mesh
      vec2 po = triParallax(V, n, 1.50);
      vec2 pTop = uv * 0.34;
      vec2 pBot = (uv + po * 0.36) * 0.34 + vec2(0.5);
      float fw5 = max(length(fwidth(pTop)), 0.0001);
      float pvis = 1.0 - smoothstep(0.045, 0.145, fw5);
      vec2 rT = vec2(pTop.x + pTop.y, pTop.x - pTop.y) * 0.7071;
      vec2 rB = vec2(pBot.x + pBot.y, pBot.x - pBot.y) * 0.7071;
      vec2 cT = abs(fract(rT) - 0.5);
      vec2 cB = abs(fract(rB) - 0.5);
      float edgeT = smoothstep(0.025 + fw5 * 0.9, 0.006, abs((cT.x + cT.y) - 0.44));
      float edgeB = smoothstep(0.032 + fw5 * 0.9, 0.008, abs((cB.x + cB.y) - 0.44));
      float wire = max(smoothstep(0.016 + fw5 * 0.9, 0.004, abs(fract(pTop.x) - 0.5)), smoothstep(0.016 + fw5 * 0.9, 0.004, abs(fract(pTop.y) - 0.5)));
      vec3 glassCol = vec3(0.025, 0.04, 0.065);
      vec3 smoothOpt = vec3(0.03, 0.042, 0.06);
      vec3 txCol = vec3(0.38, 0.50, 0.66) * 0.75;
      vec3 rxCol = mix(vec3(0.84, 0.87, 0.92), vec3(0.96, 0.70, 0.38), 0.42);
      vec3 col = mix(glassCol, txCol, edgeB * 0.72);
      float mTop = max(edgeT, wire * 0.65);
      col = mix(col, rxCol, mTop);
      albedo = mix(smoothOpt, col, pvis);
      extraEmis += rxCol * edgeT * 0.16 * pvis;
      metal = mix(0.28, mix(0.24, 0.98, max(mTop, edgeB * 0.7)), pvis);
      rough = mix(0.09, mix(0.08, 0.05, mTop), pvis);
      n = normalize(n + vec3(edgeT - edgeB, 0., mTop) * 0.065 * pvis);`,
  miniled: `// Mini-LED sheet: 9.3 mm dimming zones with four LEDs each. uLive = level, radius of the lit area in mm, its centre
      vec2 z = uv * 0.1075, p = z * 2.0, cell = fract(p) - 0.5;
      float px = max(length(fwidth(p)), 0.0001), pvis = 1.0 - smoothstep(0.12, 0.34, px), r = length(cell);
      vec3 an = abs(n), U = an.x > an.y && an.x > an.z ? vec3(0., 0., 1.) : vec3(1., 0., 0.), Vv = an.y > an.x && an.y > an.z ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
      float dome = 1.0 - smoothstep(0.27 - px, 0.27 + px, r), foot = smoothstep(0.27, 0.285, r) * (1.0 - smoothstep(0.30, 0.32 + px, r));
      vec2 q = abs(cell); float die = 1.0 - smoothstep(0.062 - px, 0.062 + px, max(q.x, q.y));
      float pad = (1.0 - smoothstep(0.018, 0.024 + px, length(vec2(q.x - 0.115, cell.y)))) * pvis;
      vec2 e = abs(fract(z) - 0.5); float seam = smoothstep(0.490 - px * 0.5, 0.497, max(e.x, e.y)) * pvis;
      // Every zone has one level: full inside the lit area, off outside, steps in between.
      float level = uLive.x * (0.5 + 3.5 * uLive.x * uLive.x), sheet = 0.0, own = 0.0;
      for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
        vec2 id = floor(p) + vec2(i, j), at = (floor(id * 0.5) + 0.5) / 0.1075;
        float on = level * (1.0 - smoothstep(uLive.y - 10.0, uLive.y + 14.0, length(at - uLive.zw)));
        float d = length(cell - vec2(i, j)); sheet += on / pow(1.0 + d * d * 46.0, 1.6); if(i == 0 && j == 0) own = on;
      }
      vec3 light = mix(vec3(1.0, 0.95, 0.88), vec3(0.88, 0.94, 1.0), smoothstep(0.0, 1.0, own));
      vec3 c = vec3(0.030, 0.031, 0.035) * (1.0 - 0.5 * seam) * (1.0 + 0.10 * (vnoise(uv * 6.0) - 0.5) * pvis);
      c = mix(c, vec3(0.30), foot * pvis); c = mix(c, vec3(0.05), dome * pvis); c = mix(c, vec3(0.95, 0.72, 0.30), pad); c = mix(c, vec3(0.75), die * pvis);
      albedo = c;
      n = normalize(n + (U * cell.x + Vv * cell.y) * (dome * 3.3) * pvis);
      float inside = exp(-r * r * 46.0) * 2.4 + 0.42 + 0.9 * smoothstep(0.17, 0.27, r); // hot core, filled dome, bright rim where the light leaves
      vec3 lit = light * (die * own * 30.0 + dome * (1.0 - die) * own * inside * 1.25 + (1.0 - dome) * sheet * 0.95 * (1.0 - 0.6 * seam) + foot * own * 0.7);
      extraEmis += mix(light * (own * 0.95 + sheet * 0.12), lit, pvis);
      metal = pad * 0.9; shade = mix(0.22, mix(0.22, 0.75, dome), pvis);
      rough = mix(0.6, mix(0.72, 0.06, dome), pvis);`,
  nanoGlass: `// Nano-texture etched anti-glare micro-surface
      float n1 = vnoise(uv * 9.5);
      float n2 = vnoise(uv * 22.0);
      rough = clamp(rough + (n1 * 0.6 + n2 * 0.4 - 0.5) * 0.10 * vis, 0.28, 0.68);
      n = normalize(n + vec3(n1 - 0.5, n2 - 0.5, 0.) * 0.075 * vis);`,
  speakerMesh: `// Micro-perforated acoustic speaker mesh
      vec2 p = uv * 0.42;
      float pvis = 1.0 - smoothstep(0.12, 0.28, max(length(fwidth(p)), 0.0001));
      vec2 c = fract(p) - 0.5;
      float hole = smoothstep(0.28, 0.18, length(c));
      albedo = mix(albedo, vec3(0.015), hole * 0.95 * pvis);
      rough = mix(rough, 0.92, hole * pvis);
      metal = mix(metal, 0.05, hole * pvis);`,
  silicon: `// Silicon die: blocks of memory arrays, logic and buses under wiring that splits light like a grating
      vec2 p = uv * 0.34, g = floor(p), f = fract(p); float id = hash12(g + 1.3), px = max(length(fwidth(p)), 0.0001);
      float cutX = 0.3 + 0.4 * hash12(g + 5.1), cutY = 0.3 + 0.4 * hash12(g + 8.4);
      if(id > 0.35){ float s = step(cutX, f.x); f.x = (f.x - s * cutX) / mix(cutX, 1.0 - cutX, s); id = fract(id * 7.13 + s * 0.37); }
      if(id > 0.45){ float s = step(cutY, f.y); f.y = (f.y - s * cutY) / mix(cutY, 1.0 - cutY, s); id = fract(id * 5.71 + s * 0.29); }
      vec2 e = min(f, 1.0 - f); float street = smoothstep(0.012, 0.030 + px, min(e.x, e.y));
      vec2 w = id < 0.5 ? uv * vec2(9.0, 3.0) : uv * vec2(4.0, 13.0); float wf = max(length(fwidth(w)), 0.0001), fine = 1.0 - smoothstep(0.25, 0.7, wf);
      float array = 0.5 + 0.5 * smoothstep(0.08, 0.16, abs(fract(w.x) - 0.5)) * smoothstep(0.08, 0.16, abs(fract(w.y) - 0.5));
      float logic = 0.55 + 0.6 * step(0.45, hash12(floor(uv * 26.0))) * (1.0 - smoothstep(0.3, 0.8, length(fwidth(uv * 26.0))));
      float detail = mix(0.8, id < 0.62 ? array : logic, fine);
      vec3 an = abs(n), U = an.x > an.y && an.x > an.z ? vec3(0., 0., 1.) : vec3(1., 0., 0.), Vv = an.y > an.x && an.y > an.z ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
      float order = dot(V, id < 0.5 ? U : Vv) * (1.1 + id * 1.3) + dot(V, Vv) * 0.5 + id * 0.35 + dot(uv, vec2(0.010, 0.013));
      vec3 spectrum = 0.5 + 0.5 * cos(6.28318 * (order + vec3(0.0, 0.33, 0.67)));
      vec3 sheen = mix(vec3(dot(spectrum, vec3(0.2126, 0.7152, 0.0722))), spectrum, 0.62);
      albedo = mix(vec3(0.10, 0.10, 0.12), (vec3(0.10, 0.10, 0.13) + sheen * 0.52) * detail, street);
      extraEmis += sheen * street * detail * 0.035;
      rough = mix(0.30, id < 0.62 ? 0.10 : 0.16, street); metal = 0.96;`,
  batteryFoil: `// Matte black pouch battery foil with subtle seams
      float w = vnoise(vec2(uv.x * 0.12, uv.y * 0.35));
      albedo *= 1.0 + (w - 0.5) * 0.14 * vis;
      rough = clamp(rough + (w - 0.5) * 0.16 * vis, 0.32, 0.70);
      n = normalize(n + vec3(w - 0.5, 0., w - 0.5) * 0.035 * vis);`,
};

/* A material is a base plus up to six layers. A layer is a mask, a threshold and what changes where the mask
   is on: colour (L C h), metal, rough, bump in mm, glow. Masks: all | edge | cavity | height | slope | noise |
   cells | waves | rings | dots | value | facing | cellid | live. drift [x, y, z] lets a pattern travel, in units
   per second of the figure's time. */
const MASK = { all: 1, edge: 2, cavity: 3, height: 4, slope: 5, noise: 6, cells: 7, waves: 8, rings: 9, dots: 10, value: 11, facing: 12, cellid: 13, live: 14 };
const resolved = new Map();
function resolveMat(raw) {
  if (resolved.has(raw)) return resolved.get(raw);
  let m;
  if (raw && typeof raw === 'object') {
    const base = raw.base ? resolveMat(raw.base) : null, spec = raw.spec ?? 0;
    m = { L: 0.45, C: 0, h: 240, metal: spec > 0.45 ? 0.82 : spec * 0.6, rough: Math.max(0.08, Math.min(0.85, 0.72 - spec * 0.62)),
      clearcoat: spec > 0.55 ? 0.75 : spec * 0.3, clearcoatRough: 0.12, ...base, ...raw };
  } else {
    if (typeof raw === 'string' && !MATERIALS[raw]) console.warn('Unknown material: ' + raw);
    m = MATERIALS[raw] || MATERIALS.darkPlastic;
  }
  resolved.set(raw, m);
  return m;
}

/* ---------------- boot ---------------- */

// 2.5D: land, buildings, sections, layouts. Same studio, seen from a fixed direction like a drawing.
const BLOCK = { explode: false, lens: 'iso', spin: false, turn: 40, plinth: 'shadow', yaw: -28, tilt: -8, fill: 1.45, swing: false };

function mount(root, config) {
  if (config.view === 'block') config = { ...BLOCK, ...config, view: .3 };
  const parts = config.parts, sections = [].concat(config.section === true ? {} : config.section || []);
  const axis = config.axis || 'vertical';
  const recallOffered = !!config.recall;
  const recall = { on: config.recall === 'start', revealed: new Set() };
  const masked = i => recall.on && !recall.revealed.has(i);
  // Names and texts of a figure are data: everything that enters markup goes through here.
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const partLabel = i => masked(i) ? `Part ${i + 1}` : parts[i].name;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const isCinema = !!config.cinema || /[?&]cinema=1\b/.test(location.search);
  if (isCinema) document.documentElement.classList.add('td-cinema');
  root.classList.add('td-root');
  root.innerHTML = '';
  const stage = document.createElement('div');
  stage.className = 'td-stage';
  const canvas = document.createElement('canvas');
  canvas.className = 'td-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Exploded 3D view, ${parts.length} parts. The part list follows.`);
  const leader = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  leader.setAttribute('class', 'td-leader');
  const leaderLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  leaderLine.setAttribute('visibility', 'hidden'); leaderLine.setAttribute('stroke', 'var(--line)');
  leader.append(leaderLine);
  const pop = document.createElement('div');
  pop.className = 'td-popover';
  pop.hidden = true;
  stage.append(canvas, leader, pop);
  root.prepend(stage);

  const bar = document.createElement('div');
  bar.className = 'td-bar playback';
  bar.innerHTML =
    `<div class="td-seg" role="radiogroup" aria-label="Assembly state"${config.explode === false ? ' hidden' : ''}>` +
    '<button type="button" role="radio" aria-checked="false" data-e="0">Assembled</button>' +
    '<button type="button" role="radio" aria-checked="true" data-e="1">Exploded</button></div>' +
    '<button type="button" data-view="above">Above</button>' +
    '<button type="button" data-view="eye">Eye level</button>' +
    '<button type="button" data-view="macro" aria-pressed="false">Macro</button>' +
    (recallOffered ? `<button type="button" data-view="recall" aria-pressed="${recall.on}">Recall</button>` : '') +
    sections.map((c, i) => `<button type="button" data-view="section" data-cut="${i}" aria-pressed="false">${esc(c.label || 'Section')}</button>`).join('') +
    (config.scenes || []).map((c, i) => `<button type="button" class="td-first" data-scene="${i}">${esc(c.label)}</button>`).join('') +
    '<button type="button" class="td-icon" data-view="reset" aria-label="Reset view" data-tip="Reset view">' +
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/></svg>' +
    '<span class="td-tip" role="tooltip">Reset view</span></button>' +
    '<span class="td-sep" aria-hidden="true"></span>' +
    '<button type="button" class="td-readout" data-view="parts" title="Go through the parts"><b></b><i></i></button>';
  const apart = window.FigureSlider('Apart', { min: 0, max: 100, step: 1, value: 100 }), spread = apart.input; apart.el.classList.add('td-apart'); apart.el.hidden = config.explode === false || !!config.panel; spread.setAttribute('aria-label', 'Assembly separation'); bar.querySelector('[data-view=reset]').before(apart.el);
  spread.addEventListener('input', () => {
    api.setExplodeImmediate(spread.valueAsNumber / 100);
    bumpInput();
  });
  const hint = document.createElement('p');
  hint.className = 'td-hint';
  hint.innerHTML = innerWidth < 420
    ? '<span>Drag to orbit</span><span>pinch to zoom</span><span>click a part</span>'
    : '<span>Drag to orbit</span><span>scroll to descend &amp; macro zoom</span><span>M macro</span><span>click a part</span>' + (config.mechanism && !config.mechanism.cycle && !config.mechanism.slider ? `<span>hold the ${esc(config.mechanism.handle || 'part')} or Space to move it</span>` : '');
  const list = document.createElement('ol');
  list.className = 'sr-only';
  parts.forEach((p, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.part = i;
    b.addEventListener('click', () => api.open(i));
    li.append(b); list.append(li);
  });
  const live = document.createElement('div');
  live.className = 'sr-only';
  live.setAttribute('aria-live', 'polite');
  (document.querySelector('.stage-header') || root).appendChild(hint);
  root.append(bar, list, live);
  function spoken(i) { return `Part ${i + 1} of ${parts.length}` + (masked(i) ? '' : `, ${parts[i].name}`); }
  function syncList() { list.querySelectorAll('button').forEach(b => { b.textContent = spoken(+b.dataset.part); }); }
  syncList();
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  const BASE_FOV = config.lens === 'iso' ? 9 : 30;

  /* ---- geometry bake: one interleaved buffer per part, draw ranges per material ---- */

  // pos 3f | surface u, v, value 3f | normal + occlusion 4x16 | tool direction + edge 4x8 | second shape pos 3f + normal 3f
  const STRIDE = 36, STRIDE2 = 60;
  function packVertices(chunks) {
    let n = 0; const two = chunks.some(c => c.g2);
    for (const c of chunks) n += c.g.pos.length / 3;
    const stride = two ? STRIDE2 : STRIDE, buf = new ArrayBuffer(n * stride);
    const F = new Float32Array(buf), S = new Int16Array(buf), B = new Int8Array(buf);
    const bMin = [Infinity, Infinity, Infinity], bMax = [-Infinity, -Infinity, -Infinity];
    const fs = stride / 4, ss = stride / 2;
    let v = 0;
    for (const c of chunks) {
      const { g, m, g2 } = c; c.base = v;
      const count = g.pos.length / 3, P = g.pos, T = g.tan, flip = det3(m) < 0 ? -1 : 1, cof = cofactor(m);
      for (let i = 0; i < count; i++, v++) {
        const o = v * fs, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        for (let k = 0; k < 3; k++) {
          const q = m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k];
          F[o + k] = q; if (q < bMin[k]) bMin[k] = q; if (q > bMax[k]) bMax[k] = q;
        }
        F[o + 3] = g.uv ? g.uv[i * 2] : 0; F[o + 4] = g.uv ? g.uv[i * 2 + 1] : 0; F[o + 5] = g.value ? g.value[i] : 0;
        const nn = dirBy(cof, g.nrm, i, flip), so = v * ss + 12, bo = v * stride + 32;
        for (let k = 0; k < 3; k++) S[so + k] = nn[k] * 32767;
        S[so + 3] = (g.ao ? g.ao[i] : 1) * 32767;
        if (T) { const t = dirBy(m, T, i, 1); for (let k = 0; k < 3; k++) B[bo + k] = t[k] * 127; }
        B[bo + 3] = (g.edge ? g.edge[i] : 0) * 127;
        if (two) {
          const h = g2 || g, n2 = dirBy(cof, h.nrm, i, flip);
          for (let k = 0; k < 3; k++) {
            F[o + 9 + k] = m[k] * h.pos[i * 3] + m[4 + k] * h.pos[i * 3 + 1] + m[8 + k] * h.pos[i * 3 + 2] + m[12 + k];
            F[o + 12 + k] = n2[k];
          }
        }
      }
    }
    return { buf, stride, count: n, bMin, bMax };
  }
  // Counter-clockwise from outside everywhere, so a section can tell the inside of a body.
  function orient(g, m) {
    const I = g.idx, P = g.pos, N = g.nrm, out = new Uint32Array(I.length), mirrored = det3(m) < 0;
    if (g.wound) { for (let t = 0; t < I.length; t += 3) { out[t] = I[t]; out[t + 1] = I[mirrored ? t + 2 : t + 1]; out[t + 2] = I[mirrored ? t + 1 : t + 2]; } return out; }
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const d = (uy * vz - uz * vy) * (N[a] + N[b] + N[c]) + (uz * vx - ux * vz) * (N[a + 1] + N[b + 1] + N[c + 1]) + (ux * vy - uy * vx) * (N[a + 2] + N[b + 2] + N[c + 2]);
      const swap = (d < 0) !== mirrored;
      out[t] = I[t]; out[t + 1] = swap ? I[t + 2] : I[t + 1]; out[t + 2] = swap ? I[t + 1] : I[t + 2];
    }
    return out;
  }

  function bakePart(part) {
    const flat = [], inst = [], geoOf = new Map();
    for (const prim of part.prims) {
      const m = placement(prim);
      if (!prim.each) { flat.push({ prim, m, g: prim.g, g2: prim.to }); continue; }
      let s = geoOf.get(prim.g);
      if (!s) geoOf.set(prim.g, s = { g: prim.g, idx: orient(prim.g, IDENT) });
      inst.push({ prim, m, share: s });
    }
    const pack = packVertices(flat), keyed = new Map(), { bMin, bMax } = pack;
    for (const c of flat) {
      const p = c.prim, k = JSON.stringify([p.material ?? null, p.detail || 0, p.coarse || 0, !!p.open, !!(p.decal || c.g.decal)]);
      if (!keyed.has(k)) keyed.set(k, { mat: p.material, detail: p.detail || 0, coarse: p.coarse || 0, open: !!p.open, decal: !!(p.decal || c.g.decal), lists: [] });
      const ix = orient(c.g, c.m); for (let i = 0; i < ix.length; i++) ix[i] += c.base;
      keyed.get(k).lists.push(ix);
    }
    const groups = [...keyed.values()];
    const idx = new Uint32Array(groups.reduce((s, g) => s + g.lists.reduce((a, l) => a + l.length, 0), 0)); let at = 0;
    for (const g of groups) { g.start = at; for (const l of g.lists) { idx.set(l, at); at += l.length; } g.count = at - g.start; delete g.lists; }
    for (const { prim: p, m, share } of inst) {
      const rows = new Float32Array(p.each.length * 13), P = p.g.pos;
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; }
      p.each.forEach((e, i) => {
        const q = mul4(m, placement(e));
        for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) rows[i * 13 + r * 4 + k] = q[k * 4 + r];
        rows[i * 13 + 12] = e.value || 0;
        for (let c = 0; c < 8; c++) {
          const w = xformPoint(q, [c & 1 ? hi[0] : lo[0], c & 2 ? hi[1] : lo[1], c & 4 ? hi[2] : lo[2]]);
          for (let k = 0; k < 3; k++) { if (w[k] < bMin[k]) bMin[k] = w[k]; if (w[k] > bMax[k]) bMax[k] = w[k]; }
        }
      });
      groups.push({ prim: p, mat: p.material, detail: p.detail || 0, coarse: p.coarse || 0, open: !!p.open, inst: rows, n: p.each.length, share, count: share.idx.length, start: 0 });
    }
    if (!pack.count && !inst.length) { bMin.fill(0); bMax.fill(0.001); }
    // Fixed bounds keep the layout still while the shape changes.
    if (part.bounds) for (let k = 0; k < 3; k++) { bMin[k] = part.bounds[0][k]; bMax[k] = part.bounds[1][k]; }
    part.localCentre = [0, 1, 2].map(k => (bMin[k] + bMax[k]) / 2);
    part.localMin = bMin; part.localMax = bMax;
    part.y0 = bMin[1]; part.y1 = Math.max(bMax[1], bMin[1] + 0.001);
    part.radius = Math.hypot(...[0, 1, 2].map(k => (bMax[k] - bMin[k]) / 2));
    Object.assign(part, { mesh: null, pack, idx, groups, chunks: flat });
    part.material = part.material || 'darkPlastic';
    part.spread ??= [0, 0, 0]; part.spreadTo ??= [0, 0, 0]; part.pose ??= null; part.morph ??= 0;
  }
  // Plain triangles for the export. Detail below print size stays out, instances are written out.
  function exportMesh(part) {
    if (part.mesh) return part.mesh;
    const pos = [], groups = [], lines = [];
    for (const prim of part.prims) {
      if (prim.detail) continue;
      for (const e of (prim.each ? prim.each.slice(0, 1200) : [null])) {
        const m = e ? mul4(placement(prim), placement(e)) : placement(prim), base = pos.length / 3, g = prim.g;
        for (let i = 0; i < g.pos.length; i += 3) pos.push(...xformPoint(m, [g.pos[i], g.pos[i + 1], g.pos[i + 2]]));
        const k = JSON.stringify(prim.material ?? null);
        let gr = groups.find(q => q.k === k); if (!gr) groups.push(gr = { k, mat: prim.material ?? part.material, idx: [] });
        for (const i of g.idx) gr.idx.push(i + base);
        if (!prim.noCrease && !e) { const eg = creaseEdges(g); for (let i = 0; i < eg.length; i += 3) lines.push(...xformPoint(m, [eg[i], eg[i + 1], eg[i + 2]])); }
      }
    }
    return part.mesh = { pos, groups, lines: new Float32Array(lines) };
  }
  parts.forEach(bakePart);
  [...parts].sort((a, b) => b.radius - a.radius).forEach((p, i) => { p.rank = i; });
  const posOf = (p, e = separation()) => p.at.map((v, k) => v + e * (p.explodeOffset[k] + p.spread[k]));
  function modelOf(p) {
    const base = trs(posOf(p)), q = p.pose;
    if (!q) return base;
    if (!q.about) return mul4(base, placement(q));
    return mul4(mul4(base, trs(add3(q.about, q.at || [0, 0, 0]))), mul4(placement({ ...q, at: null }), trs(scale3(q.about, -1))));
  }

  /* ---- explode offsets ---- */

  const aMin = [Infinity, Infinity, Infinity], aMax = [-Infinity, -Infinity, -Infinity];
  parts.forEach(p => {
    for (let k = 0; k < 3; k++) {
      aMin[k] = Math.min(aMin[k], p.at[k] + p.localMin[k]);
      aMax[k] = Math.max(aMax[k], p.at[k] + p.localMax[k]);
    }
  });
  const aC = [(aMin[0] + aMax[0]) / 2, (aMin[1] + aMax[1]) / 2, (aMin[2] + aMax[2]) / 2];
  const aSize = [aMax[0] - aMin[0], aMax[1] - aMin[1], aMax[2] - aMin[2]];
  const A = axis === 'vertical' ? 1 : 0;
  const Pq1 = A === 1 ? 0 : 1, Pq2 = 2;
  const foot = p => Math.max(p.localMax[Pq1] - p.localMin[Pq1], p.localMax[Pq2] - p.localMin[Pq2]);
  const face = p => Math.min(p.localMax[Pq1] - p.localMin[Pq1], p.localMax[Pq2] - p.localMin[Pq2]);
  const isPlate = p => (p.localMax[A] - p.localMin[A]) < 0.25 * face(p);
  const plateMajority = !config.axial && parts.filter(isPlate).length > parts.length / 2;
  const gapOf = (p, q) => {
    const pl = [p, q].filter(isPlate);
    return (config.gap ?? 1) * (plateMajority && pl.length ? 0.2 * Math.min(...pl.map(face)) : 0.6 * Math.max(foot(p), foot(q)));
  };
  {
    let cursor = parts[0].at[A];
    parts[0].explodeOffset = [0, 0, 0];
    for (let i = 1; i < parts.length; i++) {
      const prev = parts[i - 1], cur = parts[i];
      const gap = gapOf(prev, cur);
      const posCur = cursor + (prev.localMax[A] - cur.localMin[A]) + gap;
      const off = [0, 0, 0]; off[A] = posCur - cur.at[A];
      cur.explodeOffset = off;
      cursor = posCur;
    }
    parts.forEach(p => {
      if (config.explode === false) p.explodeOffset = [0, 0, 0];
      else if (p.offset) p.explodeOffset = p.offset;
      else if (p.offsetK) {
        const dir = Math.sign(p.offsetK[A] || 1);
        if (dir < 0) {
          const first = parts[0];
          const gap = 0.6 * Math.max(foot(first), foot(p));
          const pos = first.at[A] + first.localMin[A] - gap - p.localMax[A];
          const off = [0, 0, 0]; off[A] = pos - p.at[A]; p.explodeOffset = off;
        } else {
          const last = parts[parts.length - 2];
          const gap = 0.6 * Math.max(foot(last), foot(p));
          const pos = last.at[A] + last.explodeOffset[A] + last.localMax[A] + gap - p.localMin[A];
          const off = [0, 0, 0]; off[A] = pos - p.at[A]; p.explodeOffset = off;
        }
      }
    });
  }
  const eMin = [Infinity, Infinity, Infinity], eMax = [-Infinity, -Infinity, -Infinity];
  parts.forEach(p => {
    for (let k = 0; k < 3; k++) {
      eMin[k] = Math.min(eMin[k], p.at[k] + p.explodeOffset[k] + p.localMin[k]);
      eMax[k] = Math.max(eMax[k], p.at[k] + p.explodeOffset[k] + p.localMax[k]);
    }
  });
  const c = [(eMin[0] + eMax[0]) / 2, (eMin[1] + eMax[1]) / 2, (eMin[2] + eMax[2]) / 2];
  const dims = [eMax[0] - eMin[0], eMax[1] - eMin[1], eMax[2] - eMin[2]].sort((a, b) => a - b);
  const plateAxis = axis === 'horizontal' ? 0 : 1;
  const plateCount = parts.filter(p => {
    const e = [p.localMax[0] - p.localMin[0], p.localMax[1] - p.localMin[1], p.localMax[2] - p.localMin[2]];
    return e[plateAxis] < 0.25 * Math.min(...[0, 1, 2].filter(k => k !== plateAxis).map(k => e[k]));
  }).length;
  const plateStack = !config.axial && plateCount > parts.length / 2;
  const longRow = axis === 'horizontal' && !plateStack && dims[2] > 2 * Math.max(dims[0], dims[1]);
  const DEFAULT_YAW = (config.yaw ?? (plateStack ? 42 : longRow ? -15 : -35)) * Math.PI / 180;
  const homeYaw = e => config.axial && config.yawOpen !== null ? mix(DEFAULT_YAW, -24 * Math.PI / 180, e) : DEFAULT_YAW;
  const homeView = config.view ?? 0.16;
  const TAnim = c.slice();
  let focusT0 = 0, focusDur = 460, focusFrom = [c[0], c[1], c[2], 0, 0.14];
  /* ---- state ---- */

  const state = {
    yaw: DEFAULT_YAW, yawVel: 0, yawTarget: DEFAULT_YAW,
    tilt: config.tilt || 0, tiltVel: 0, tiltTarget: config.tilt || 0,
    z: homeView, zTarget: homeView,
    e: config.assembled || config.explode === false ? 0 : 1, eAnim: null,
    openPart: -1, hoverPart: -1,
    macroPart: -1, macroDist: null,
    focusDist: null, aperture: null, bloom: null,
    idleEnabled: true,
    dragging: false, lastInput: performance.now(), spinRamp: 0, spinTimer: 0,
    pickPending: null,
    cam: {}, live: [0, 0, 0, 0], cut: null, cutAt: 0, running: false, time: 0, quality: 1,
    drive: { q: 0, to: 0, v: 0, on: false, pace: Infinity }, shift: 0,
  };

  const separation = () => state.macroPart >= 0 && !isCinema && config.axial ? 0 : state.e;
  const held = () => state.cam.pitch != null || !!state.cam.target;

  /* ---- behaviour: room around the open part, a moving mechanism, a section, time ---- */

  // The neighbours of the open part step aside along the assembly, and close up again behind it.
  function makeRoom(i, amount = config.room ?? 0.8) {
    state.handSpread = false;
    parts.forEach(p => { p.spreadTo = [0, 0, 0]; });
    if (i >= 0 && amount && parts.length > 1) {
      const k = parts[i], near = [parts[i - 1], parts[i + 1]].filter(Boolean);
      const s = amount * Math.max(...near.map(q => gapOf(k, q)));
      parts.forEach((p, j) => {
        if (j === i) return;
        const way = sub3(add3(p.at, p.explodeOffset), add3(k.at, k.explodeOffset)), along = [0, 0, 0];
        along[A] = Math.sign(j - i);
        const free = p.offset || k.offset, dir = free && Math.hypot(...way) > 1e-3 ? norm3(way) : along;
        p.spreadTo = scale3(dir, s);
      });
      const drop = Math.min(...parts.map(p => p.spreadTo[1])); // the lowest part keeps its floor
      if (drop < 0) parts.forEach(p => { p.spreadTo = add3(p.spreadTo, [0, -drop, 0]); });
    }
    if (reducedMotion.matches) parts.forEach(p => { p.spread = p.spreadTo.slice(); });
  }

  // One parameter 0..1 moves the parts: drive(q) returns { part index or name: { at, rot, scale, about, morph } }.
  function applyDrive(q) {
    state.drive.q = q;
    const poses = config.mechanism.drive(q, api) || {};
    if (driveInput) { driveInput.value = q * 100; driveInput.style.setProperty('--p', q * 100 + '%'); }
    parts.forEach((p, i) => { const v = poses[i] ?? poses[p.name] ?? null; p.pose = v; p.morph = v?.morph || 0; });
  }
  // Go to a step. Round the end of a sequence that ends where it began, the way leads on in the same direction.
  const loop = !!config.mechanism?.cycle && config.mechanism.loop !== false;
  function goStep(step, dir) {
    bumpInput(); if (state.running) api.run(false); const d = state.drive, q = d.q, round = loop && (dir > 0 ? step.at < q - 1e-4 : step.at > q + 1e-4);
    if (round) { d.then = step.at; driveTo(dir > 0 ? 1 : 0, 1.1); d.wrap = dir > 0 ? 0 : 1; } else driveTo(step.at, 1.1);
  }
  const reach = () => config.mechanism?.stop?.(api.values) ?? 1; // what blocks the thing blocks its handle too
  function driveTo(q, pace = Infinity) { if (!config.mechanism) return; q = Math.min(q, reach()); state.drive.wrap = null; state.drive.to = q; state.drive.pace = pace; state.drive.on = true; if (reducedMotion.matches) { state.drive.on = false; state.drive.v = 0; applyDrive(q); } requestRender(); }
  let gripTimer = 0;
  function grip(e) {
    const m = config.mechanism; if (!m || m.cycle || m.slider || !m.grip) return;
    const i = pick(e.offsetX, e.offsetY); if (!m.grip.some(g => g === i || g === parts[i]?.name)) return;
    clearTimeout(gripTimer);
    gripTimer = setTimeout(() => { if (state.dragging && dragMoved <= 4) { state.drive.held = true; driveTo(1); } }, 170);
  }
  function letGo() { clearTimeout(gripTimer); if (!state.drive.held) return false; state.drive.held = false; driveTo(0); return true; }
  function driveKey(e, down) {
    const m = config.mechanism; if (!m || m.slider || e.metaKey || e.ctrlKey || e.altKey) return false;
    const hit = e.key.toLowerCase() === 'p' || (e.key === ' ' && !(e.target.matches('button,input,select,textarea,summary,a') && e.target.matches(':focus-visible'))); if (!hit) return false;
    e.preventDefault(); bumpInput();
    if (m.cycle) { if (down && !e.repeat) api.run(!state.running); } else if (!e.repeat) driveTo(down ? 1 : 0);
    return true;
  }

  function behave(dt) {
    let moving = false; const rm = reducedMotion.matches;
    for (const p of parts) {
      const gap = sub3(p.spreadTo, p.spread); if (!gap.some(v => v)) continue;
      if (rm || Math.hypot(...gap) < 0.02) p.spread = p.spreadTo.slice();
      else { p.spread = add3(p.spread, scale3(gap, 1 - Math.exp(-dt / 0.13))); moving = true; }
    }
    const d = state.drive, m = config.mechanism;
    if (m?.cycle && state.running) { const end = reach(), q = d.q >= end ? 0 : d.q + dt / m.cycle; if (q >= end && (end < 1 || !loop)) { applyDrive(end); api.run(false); } else applyDrive(q % 1); d.to = d.q; moving = true; }
    else if (d.on) {
      // Critically damped: quick, without a bounce past the end stop.
      const w = 26; for (let i = 0; i < 4; i++) { const h = dt / 4, a = w * w * (d.to - d.q) - 2 * w * d.v; d.v = Math.max(-d.pace, Math.min(d.pace, d.v + a * h)); d.q += d.v * h; }
      if (Math.abs(d.to - d.q) < 1e-3 && Math.abs(d.v) < 1e-2) { d.q = d.to; d.v = 0; d.on = false; if (d.wrap != null) { d.q = d.wrap; d.wrap = null; if (Math.abs(d.then - d.q) > 1e-3) { d.to = d.then; d.on = true; } } }
      applyDrive(Math.max(0, Math.min(1, d.q))); moving = true;
    }
    if (state.sweep) {
      const s = state.sweep, u = rm ? 1 : Math.min(1, (performance.now() - s.t0) / 620), t = 1 - Math.pow(1 - u, 3);
      state.cut = [...s.n, mix(s.from, s.to, t)];
      if (u >= 1) { if (!s.keep) state.cut = null; state.sweep = null; } else moving = true;
    }
    if (config.tick && state.running) { state.time += dt; if (config.tick(state.time, dt, api) !== false) moving = true; }
    return moving;
  }
  /* ---- theme colours ---- */

  const theme = {};
  function readTheme() {
    const cs = getComputedStyle(document.documentElement);
    theme.amber = parseOklch(cs.getPropertyValue('--amber'));
    theme.coral = parseOklch(cs.getPropertyValue('--coral'));
    const cm = cs.getPropertyValue('--coral').match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
    theme.coralLch = cm ? [+cm[1], +cm[2], +cm[3]] : [0.7, 0.15, 35];
    const rgbText = cs.getPropertyValue('--text-rgb').trim();
    const t = parseRgb(`rgba(${rgbText})`);
    theme.dark = t > 0.5;
    const gw = cs.getPropertyValue('--work').trim();
    const om = gw.match(/oklch\(\s*([\d.]+)/);
    if (om) theme.groundL = +om[1];
    else {
      const hm = gw.match(/#?([0-9a-fA-F]{6})\b/) || gw.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/);
      if (hm) {
        let r, g, b;
        if (hm[1].length === 6) { const v = parseInt(hm[1], 16); r = v >> 16 & 255; g = v >> 8 & 255; b = v & 255; }
        else { r = +hm[1]; g = +hm[2]; b = +hm[3]; }
        const f = q => { q /= 255; return q <= 0.04045 ? q / 12.92 : Math.pow((q + 0.055) / 1.055, 2.4); };
        theme.groundL = Math.cbrt(0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b));
      } else theme.groundL = theme.dark ? 0.155 : 0.968;
    }
    theme.rim = [srgbToLinear(t), srgbToLinear(t), srgbToLinear(t)];
    theme.shadow = theme.dark ? 0.48 : 0.18;
    theme.bgEdge = oklabNeutralLinear(theme.groundL);
    const surf = cs.getPropertyValue('--surface').trim();
    const sm = surf.match(/oklch\(\s*([\d.]+)/);
    const surfL = sm ? +sm[1] : (theme.dark ? theme.groundL + 0.04 : Math.min(1, theme.groundL + 0.025));
    theme.bgCenter = oklabNeutralLinear(theme.dark ? theme.groundL + (surfL - theme.groundL) * 0.58 : surfL);
    bakeEnvCubemap(); paintedMats.clear();
    leader.style.setProperty('--line', `rgba(${rgbText},0.34)`);
    requestRender();
  }

  /* ---- shaders ---- */

  const usedMicro = [...new Set(parts.flatMap(p => p.groups.map(g => resolveMat(g.mat === undefined ? p.material : g.mat).micro)))].filter(m => MICRO[m]);
  const microIndex = Object.fromEntries(usedMicro.map((m, i) => [m, i + 1]));
  const microCode = usedMicro.map((m, i) => `if(uMicro == ${i + 1}){ ${MICRO[m]} }`).join('\n    else ');

  const FS_QUAD_V = `#version 300 es
  out vec2 vUv;
  void main(){
    vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    vUv = p;
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  }`;

  const STUDIO_LIGHT_GLSL = `
  float softbox(vec3 dir, vec3 center, vec3 upHint, vec2 halfSize, float edge){
    vec3 F = normalize(center);
    vec3 R = normalize(cross(upHint, F));
    vec3 U = cross(F, R);
    float z = dot(dir, F);
    if(z <= 0.0) return 0.0;
    vec2 uv = vec2(dot(dir, R), dot(dir, U)) / max(z, 0.20);
    vec2 d = abs(uv) - halfSize;
    float s = (1. - smoothstep(-edge, edge, d.x)) * (1. - smoothstep(-edge, edge, d.y));
    return s * pow(clamp(z, 0., 1.), 0.55);
  }
  vec3 evalStudioEnv(vec3 R, float rough, float dark){
    float up = R.y * 0.5 + 0.5;
    float e = 0.04 + rough * 0.62;
    // Deep negative-fill studio cyclorama in dark mode; calm sculptural gallery in light mode.
    vec3 env = dark > 0.5
      ? mix(vec3(0.005, 0.006, 0.008), vec3(0.036, 0.040, 0.048), smoothstep(0.18, 0.92, up))
      : mix(vec3(0.22, 0.215, 0.208), vec3(0.58, 0.572, 0.560), smoothstep(0.14, 0.86, up));

    // Negative-fill black flags carve crisp contrast on anodized bevels & cover glass.
    float flagL = softbox(R, vec3(-0.92, 0.04, 0.34), vec3(0.,1.,0.), vec2(0.45, 0.78), 0.14 + rough * 0.4);
    float flagR = softbox(R, vec3(0.88, -0.05, 0.44), vec3(0.,1.,0.), vec2(0.32, 0.66), 0.14 + rough * 0.4);
    env *= mix(1.0, dark > 0.5 ? 0.18 : 0.08, clamp(flagL + flagR * 0.85, 0.0, 1.0));

    // 1. Curved overhead Apple lightbox panel (intense HDR core + soft skirt).
    float keyCore = softbox(R, vec3(-0.34, 0.86, 0.36), vec3(0.,0.,1.), vec2(0.78, 0.24), e * 0.85);
    float keySkirt = softbox(R, vec3(-0.34, 0.86, 0.36), vec3(0.,0.,1.), vec2(1.10, 0.52), 0.28 + rough * 0.6);
    env += keyCore * (dark > 0.5 ? vec3(8.9, 8.7, 8.4) : vec3(7.7, 7.6, 7.4));
    env += keySkirt * (dark > 0.5 ? vec3(1.12, 1.09, 1.05) : vec3(1.15, 1.13, 1.10));

    // 2. Tall architectural back-right cool rim strip (sharp silhouette edge separation).
    float rim = softbox(R, vec3(0.78, 0.34, -0.52), vec3(0.,1.,0.), vec2(0.14, 0.96), e * 0.65);
    env += rim * (dark > 0.5 ? vec3(9.1, 9.5, 10.2) : vec3(5.0, 5.2, 5.5));

    // 3. Secondary back-left silver kicker strip (dual-edge Apple unibody framing).
    float kick = softbox(R, vec3(-0.76, 0.42, -0.50), vec3(0.,1.,0.), vec2(0.16, 0.80), e * 0.8);
    env += kick * (dark > 0.5 ? vec3(5.1, 5.4, 5.8) : vec3(2.7, 2.8, 3.0));

    // 4. Warm soft front-lower bounce card (keeps black glass & keycaps readable).
    float front = softbox(R, vec3(0.24, 0.22, 0.94), vec3(0.,1.,0.), vec2(0.54, 0.34), 0.16 + rough * 0.55);
    env += front * (dark > 0.5 ? vec3(1.12, 1.10, 1.08) : vec3(0.75, 0.74, 0.72));

    // 5. Crisp studio horizon cove specular band.
    float band = exp(-pow(abs(R.y - 0.06) / (0.067 + rough * 0.32), 2.0));
    env += band * (dark > 0.5 ? vec3(0.42, 0.40, 0.38) : vec3(0.32, 0.32, 0.32));

    // 6. Subtle plinth bounce from below.
    float floorBounce = smoothstep(0.05, -0.65, R.y);
    env += floorBounce * (dark > 0.5 ? vec3(0.04, 0.042, 0.048) : vec3(0.26, 0.255, 0.25));
    return env;
  }`;

  const ENV_BAKE_F = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform int uFace;
  uniform float uRough, uDark;
  out vec4 o;
  ${STUDIO_LIGHT_GLSL}
  vec3 cubeDir(int face, vec2 uv){
    vec2 p = uv * 2.0 - 1.0;
    if(face == 0) return normalize(vec3( 1.0, -p.y, -p.x));
    if(face == 1) return normalize(vec3(-1.0, -p.y,  p.x));
    if(face == 2) return normalize(vec3( p.x,  1.0,  p.y));
    if(face == 3) return normalize(vec3( p.x, -1.0, -p.y));
    if(face == 4) return normalize(vec3( p.x, -p.y,  1.0));
    return normalize(vec3(-p.x, -p.y, -1.0));
  }
  void main(){
    vec3 N = cubeDir(uFace, vUv);
    if(uRough < 0.02){
      o = vec4(evalStudioEnv(N, 0.0, uDark), 1.0);
      return;
    }
    vec3 up = abs(N.y) < 0.999 ? vec3(0.,1.,0.) : vec3(1.,0.,0.);
    vec3 T = normalize(cross(up, N));
    vec3 B = cross(N, T);
    vec3 acc = vec3(0.0);
    float wSum = 0.0;
    float spread = uRough * uRough * 1.45;
    // 24-sample Fibonacci disc GGX-weighted studio prefilter.
    for(int i = 0; i < 24; i++){
      float fi = float(i) + 0.5;
      float phi = fi * 2.3999632;
      float r = sqrt(fi / 24.0);
      vec2 disc = vec2(cos(phi), sin(phi)) * r * spread;
      vec3 L = normalize(N + T * disc.x + B * disc.y);
      float w = max(dot(N, L), 0.0) * exp(-r * r * 1.8);
      acc += evalStudioEnv(L, uRough * 0.45, uDark) * w;
      wSum += w;
    }
    o = vec4(acc / max(wSum, 0.0001), 1.0);
  }`;
  const VERT = `
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec4 aNrm;   // normal, occlusion
  layout(location=2) in vec4 aTan;   // tool direction, edge mask
  layout(location=3) in vec3 aSurf;  // u, v in mm, value
  layout(location=4) in vec4 aI0;    // instance matrix rows
  layout(location=5) in vec4 aI1;
  layout(location=6) in vec4 aI2;
  layout(location=7) in float aIv;   // instance value
  layout(location=8) in vec3 aPos2;  // second shape
  layout(location=9) in vec3 aNrm2;
  uniform mat4 uVP, uModel;
  uniform float uMorph;
  vec3 local(){
    vec4 p = vec4(uMorph > 0. ? mix(aPos, aPos2, uMorph) : aPos, 1.);
    return vec3(dot(aI0, p), dot(aI1, p), dot(aI2, p));
  }`;
  const CUT_F = `
  uniform vec4 uCut;
  #ifdef CUT
  #define SECTION(P0) if(dot(P0, uCut.xyz) > uCut.w) discard;
  #else
  #define SECTION(P0)
  #endif`;

  const SHADOW_V = `#version 300 es
  ${VERT}
  out vec3 vW;
  void main(){ vW = (uModel * vec4(local(), 1.)).xyz; gl_Position = uVP * vec4(vW, 1.); }`;
  const SHADOW_F = `#version 300 es
  precision highp float;
  in vec3 vW;
  ${CUT_F}
  void main(){ SECTION(vW) }`;

  const SHADER_V = `#version 300 es
  ${VERT}
  uniform mat4 uLightVP;
  out vec3 vN, vT, vW, vL, vSurf; out vec2 vMask; out vec4 vLS;
  #ifdef CAP
  uniform mat4 uUnmodel; uniform vec3 uCapAt, uCapU, uCapV; uniform vec4 uCut; uniform float uRank;
  #endif
  void main(){
    #ifdef CAP
    // The cut face of one body: a patch of the section plane, kept where the stencil says inside.
    vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
    vec4 w = vec4(uCapAt + uCapU * c.x + uCapV * c.y, 1.);
    vL = (uUnmodel * w).xyz; vN = uCut.xyz; vT = vec3(0.); vMask = vec2(1., 0.); vSurf = vec3(0.);
    vW = w.xyz; vLS = uLightVP * w; gl_Position = uVP * w; gl_Position.z -= uRank * 4e-6 * gl_Position.w;
    #else
    vL = local();
    mat3 I = transpose(mat3(aI0.xyz, aI1.xyz, aI2.xyz));
    mat3 C = mat3(cross(I[1], I[2]), cross(I[2], I[0]), cross(I[0], I[1])); // normals survive uneven scale
    vec3 n = uMorph > 0. ? mix(aNrm.xyz, aNrm2, uMorph) : aNrm.xyz;
    vN = mat3(uModel) * (C * n);
    vT = mat3(uModel) * (I * aTan.xyz);
    vMask = vec2(aNrm.w, aTan.w);
    vSurf = aSurf + vec3(0., 0., aIv);
    vec4 w = uModel * vec4(vL, 1.);
    vW = w.xyz;
    vLS = uLightVP * w;
    gl_Position = uVP * w;
    #endif
  }`;

  const SHADER_F = `#version 300 es
  precision highp float;
  in vec3 vN, vT, vW, vL, vSurf; in vec2 vMask; in vec4 vLS;
  uniform mat4 uVP, uModel;
  uniform vec3 uAlbedo, uAmber, uCoral, uRim, uCam;
  uniform float uMetal, uRough, uClearcoat, uClearcoatRough, uMicroScale, uEmissive, uFilm;
  uniform float uY0, uY1, uDark, uHasShadow, uSelMix, uHasCube, uLinearOut;
  uniform vec4 uLive;       // values a page drives, for surfaces that show them
  uniform float uBrush;     // stretch of the highlight across the tool marks
  uniform vec4 uSoft;       // light that scatters inside: rgb, amount
  uniform int uMode, uMicro, uLayers;
  uniform vec4 uLay[30];
  uniform float uTime;
  uniform sampler2D uShadowMap;
  uniform samplerCube uEnvCube;
  #ifdef GLASS
  uniform sampler2D uScene;
  uniform vec4 uGlass;      // amount, refractive index, thickness mm, levels
  uniform vec3 uTint;
  #endif
  ${CUT_F}
  out vec4 o;

  const float PI = 3.14159265359;
  ${STUDIO_LIGHT_GLSL}

  vec3 srgb(vec3 c){ return mix(12.92*c, 1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-0.055, step(0.0031308,c)); }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
  float max3(vec3 c){ return max(c.x, max(c.y, c.z)); }

  float hash12(vec2 p){
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vnoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x),
               mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y);
  }
  float hash13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  vec3 hash33(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float noise3(vec3 p){
    vec3 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
    vec2 e = vec2(0,1);
    return mix(mix(mix(hash13(i), hash13(i+e.yxx), f.x), mix(hash13(i+e.xyx), hash13(i+e.yyx), f.x), f.y),
               mix(mix(hash13(i+e.xxy), hash13(i+e.yxy), f.x), mix(hash13(i+e.xyy), hash13(i+e.yyy), f.x), f.y), f.z);
  }
  float fbm3(vec3 p){ return noise3(p)*.55 + noise3(p*2.07+7.1)*.29 + noise3(p*4.31+3.7)*.16; }
  // Distance to the nearest wall between cells, and an id per cell.
  vec2 cells(vec3 p){
    vec3 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.;
    for(int z=-1; z<=1; z++) for(int y=-1; y<=1; y++) for(int x=-1; x<=1; x++){
      vec3 g = vec3(x,y,z), h = hash33(i+g); float d = length(g + h - f);
      if(d < a){ b = a; a = d; id = h.x; } else if(d < b) b = d;
    }
    return vec2(b - a, id);
  }
  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

  vec2 triUV(vec3 p, vec3 n){
    vec3 an = abs(n);
    if(an.x > an.y && an.x > an.z) return p.zy;
    if(an.y > an.z) return p.xz;
    return p.xy;
  }
  // Refracted tangent offset for multi-layer glass/OLED parallax stacks.
  vec2 triParallax(vec3 V, vec3 n, float ior){
    vec3 T = refract(-V, n, 1.0 / ior);
    vec3 an = abs(n);
    if(an.x > an.y && an.x > an.z) return T.zy / max(abs(T.x), 0.28);
    if(an.y > an.z) return T.xz / max(abs(T.y), 0.28);
    return T.xy / max(abs(T.z), 0.28);
  }

  vec3 sampleEnv(vec3 R, float rough){
    if(uHasCube > 0.5) return textureLod(uEnvCube, R, clamp(rough, 0.0, 1.0) * 4.0).rgb;
    return evalStudioEnv(R, rough, uDark) * (uDark > 0.5 ? 0.42 : 0.65);
  }

  float ggxNDF(float ndh, float r){
    float a = max(0.02, r * r);
    float a2 = a * a;
    float d = ndh * ndh * (a2 - 1.) + 1.;
    return a2 / max(PI * d * d, 0.0001);
  }
  vec3 fresnelSchlick(float cosT, vec3 F0){
    return F0 + (1. - F0) * pow(clamp(1. - cosT, 0., 1.), 5.);
  }
  // Split-sum environment response without a lookup table (Karis).
  vec3 envBRDF(vec3 F0, float r, float ndv){
    vec4 c = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
    float a = min(c.x * c.x, exp2(-9.28 * ndv)) * c.x + c.y;
    return F0 * (-1.04 * a + c.z) + (1.04 * a + c.w);
  }

  float sampleShadow(float ndl, vec4 ls){
    if(uHasShadow < 0.5) return 1.0;
    vec3 p = ls.xyz / max(ls.w, 0.0001) * 0.5 + 0.5;
    if(p.x < 0.01 || p.x > 0.99 || p.y < 0.01 || p.y > 0.99 || p.z > 0.999) return 1.0;
    float bias = max(0.0014, 0.0048 * (1. - ndl));
    vec2 ts = vec2(1.0 / 2048.0);
    float sum = 0.0, rot = ign(gl_FragCoord.xy) * 2.4;
    for(int i = 0; i < 16; i++){
      float ang = rot + float(i) * 2.3999632;
      float rad = sqrt((float(i) + 0.5) / 16.0) * 3.1;
      float d = texture(uShadowMap, p.xy + vec2(cos(ang), sin(ang)) * rad * ts).r;
      sum += (p.z - bias <= d) ? 1.0 : 0.0;
    }
    return sum / 16.0;
  }

  // One mask per layer: 0..1 before the threshold. q is the pattern coordinate in cycles.
  float layerMask(float kind, vec4 a, vec3 P, vec3 N, float ndv, float warp){
    vec3 q = P * a.yzw;
    if(warp > 0.) q += warp * (vec3(noise3(P * .35 + 1.7), noise3(P * .35 + 9.2), noise3(P * .35 + 4.4)) - .5) * a.yzw * 6.;
    if(kind < 1.5) return 1.;
    if(kind < 2.5) return vMask.y;
    if(kind < 3.5) return 1. - vMask.x;
    if(kind < 4.5) return dot(P, a.yzw);
    if(kind < 5.5) return dot(N, normalize(a.yzw)) * .5 + .5;
    if(kind < 6.5){ float w = max3(fwidth(q)); return mix(fbm3(q), .5, smoothstep(.45, 1.3, w)); }
    if(kind < 7.5){ float w = max3(fwidth(q)); return mix(cells(q).x, .35, smoothstep(.35, 1., w)); }
    if(kind < 8.5){ float s = q.x + q.y + q.z, w = fwidth(s); return mix(.5 + .5 * cos(6.2831853 * s), .5, smoothstep(.3, .8, w)); }
    if(kind < 9.5){ float s = length(P.xz) * a.y + P.y * a.z, w = fwidth(s); return mix(.5 + .5 * cos(6.2831853 * s), .5, smoothstep(.3, .8, w)); }
    if(kind < 10.5){ vec2 c = triUV(q, N); float w = max3(vec3(fwidth(c), 0.)); return mix(1. - 2. * length(fract(c) - .5), .35, smoothstep(.3, .8, w)); }
    if(kind < 11.5) return vSurf.z;
    if(kind < 12.5) return 1. - ndv;
    if(kind > 13.5) return uLive.x;
    { float w = max3(fwidth(q)); return mix(cells(q).y, .5, smoothstep(.35, 1., w)); }
  }
  void applyLayers(inout vec3 albedo, inout float rough, inout float metal, inout float glow, inout vec3 N, vec3 L, vec3 W, vec3 V){
    float H = 0.; bool bumped = false; float ndv = abs(dot(N, V)); vec3 Nl = transpose(mat3(uModel)) * N;
    for(int k = 0; k < uLayers; k++){
      vec4 a = uLay[k*5], b = uLay[k*5+1], c = uLay[k*5+2], d = uLay[k*5+3];
      vec3 P = (d.z > .5 ? vec3(vSurf.xy, 0.) : L) - uLay[k*5+4].xyz * uTime;
      float v = layerMask(a.x, a, P, Nl, ndv, b.z), aa = a.x > 1.5 ? .7 * fwidth(v) : 0.;
      float m = b.x < b.y ? smoothstep(b.x - aa, b.y + aa, v) : 1. - smoothstep(b.y - aa, b.x + aa, v);
      if(d.w > 0.) m *= smoothstep(d.w - .22, d.w + .22, fbm3(L * .9 + 3.));
      if(b.w != 0.){ H += m * b.w; bumped = true; }
      m *= abs(c.w);
      if(c.x >= 0.) albedo = mix(albedo, c.rgb, m);
      if(c.w < 0.) glow += m;
      if(d.x >= 0.) metal = mix(metal, d.x, m);
      if(d.y >= 0.) rough = mix(rough, d.y, m);
    }
    if(bumped){
      vec3 dx = dFdx(W), dy = dFdy(W), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1);
      vec3 g = sign(det) * (dFdx(H) * r1 + dFdy(H) * r2);
      N = normalize(abs(det) * N - g);
    }
  }

  float shade = 1.; // a surface can keep the studio off itself
  void applyMicro(inout vec3 albedo, inout float rough, inout float metal, inout vec3 n, inout vec3 extraEmis, vec3 V){
    if(uMicro == 0) return;
    vec2 uv = triUV(vL, n) * uMicroScale;
    float fw = max(length(fwidth(uv)), 0.0001);
    float vis = 1.0 - smoothstep(0.10, 0.36, fw);
    ${microCode}
  }

  void main(){
    vec3 W = vW, L = vL, toCam = uCam - vW;
    vec3 N = normalize(vN);
    vec4 ls = vLS; bool cap = false; float occ = vMask.x;
    #ifdef CAP
    cap = true;
    #else
    SECTION(vW)
    #endif
    vec3 V = normalize(toCam);
    if(dot(N, V) < 0.) N = -N;

    vec3 albedo = uAlbedo;
    float metal = uMetal;
    float rough = clamp(uRough, 0.035, 0.96);
    vec3 extraEmis = vec3(0.0); float glow = 0.;
    if(!cap) applyMicro(albedo, rough, metal, N, extraEmis, V);
    if(uLayers > 0) applyLayers(albedo, rough, metal, glow, N, L, W, V);
    occ *= shade;
    // Integrate the normal variance over a pixel in squared GGX slope space.
    vec3 nx = dFdx(N), ny = dFdy(N);
    float variance = min(0.085, 0.18 * (dot(nx, nx) + dot(ny, ny)));
    rough = sqrt(sqrt(min(1.0, rough * rough * rough * rough + variance)));

    if(uMode == 2){
      vec3 ember = mix(uCoral, uAmber, clamp((L.y - uY0) / max(uY1 - uY0, 0.001), 0., 1.));
      albedo = mix(albedo, ember, 0.62 * uSelMix);
      metal = mix(metal, 0.35, 0.35 * uSelMix);
    } else if(uMode == 1){
      albedo *= mix(1.0, 0.60, uSelMix);
    }

    float ndv = max(dot(N, V), 0.001);
    vec3 R = reflect(-V, N);
    vec3 F0 = mix(vec3(0.04), albedo, metal);

    vec3 Ld = normalize(vec3(-0.34, 0.86, 0.36));
    vec3 H = normalize(Ld + V);
    float ndl = max(dot(N, Ld), 0.0);
    float ndh = max(dot(N, H), 0.0);
    float vdh = max(dot(V, H), 0.0);
    float lit = cap ? 1. : sampleShadow(ndl, ls);
    float shadow = mix(0.24, 1.0, lit);

    float D = ggxNDF(ndh, rough);
    vec3 F = fresnelSchlick(vdh, F0);
    float kG = (rough + 1.) * (rough + 1.) / 8.;
    float G = (ndl / (ndl * (1. - kG) + kG)) * (ndv / (ndv * (1. - kG) + kG));
    vec3 specKey = (D * G * F) / max(4. * ndl * ndv, 0.001) * ndl * (uDark > 0.5 ? 2.1 : 1.35) * shadow;
    vec3 wrapL = vec3(ndl);
    if(uSoft.w > 0.){
      // Scattering carries light past the terminator, its own colour the furthest.
      float raw = dot(N, Ld); vec3 w = uSoft.w * (.25 + .75 * uSoft.rgb);
      wrapL = max((raw + w) / (1. + w), 0.) * mix(vec3(1.), .6 + uSoft.rgb, uSoft.w * .6);
      shadow = mix(shadow, 1., .35 * uSoft.w);
    }
    vec3 diffKey = albedo * (1. - metal) * (1. - F) * wrapL * (uDark > 0.5 ? 0.95 : 0.85) * shadow;

    // Tool marks spread the reflection across their own direction.
    vec3 refl = vec3(0.);
    if(uBrush > 0. && dot(vT, vT) > .01 && !cap){
      vec3 T = normalize(vT - N * dot(vT, N)), B = cross(N, T); float wS = 0.;
      float jitter = ign(gl_FragCoord.xy) - .5;
      for(int i = -3; i <= 3; i++){
        float s = (float(i) + jitter) / 3.; float w = exp(-2.2 * s * s);
        refl += w * sampleEnv(reflect(-V, normalize(N + B * s * uBrush)), rough); wS += w;
      }
      refl /= wS;
    } else refl = sampleEnv(R, rough);
    // A cavity hides part of the studio from reflections as well as from diffuse light.
    float so = clamp(pow(ndv + occ, exp2(-16. * rough - 1.)) - 1. + occ, 0., 1.);
    vec3 envSpec = refl * envBRDF(F0, rough, ndv) * so;
    vec3 envDiff = sampleEnv(N, 0.98) * albedo * (1. - metal) * (uDark > 0.5 ? 0.72 : 0.60) * occ;
    if(uSoft.w > 0.) envDiff += sampleEnv(-V, .98) * uSoft.rgb * albedo * uSoft.w * .35 * pow(1. - ndv, 1.5);

    vec3 coat = vec3(0.);
    if(uClearcoat > 0.01){
      float cf = 0.04 + 0.96 * pow(clamp(1. - ndv, 0., 1.), 5.);
      float ca = uClearcoatRough * uClearcoatRough;
      float coatRough = sqrt(sqrt(ca * ca + variance));
      coat = sampleEnv(R, coatRough) * cf * uClearcoat * (uDark > 0.5 ? 0.85 : 0.42) * so;
    }
    if(uFilm > 0.){
      // Two-way optical path in a low-index film of uFilm nm, sampled at three wavelengths.
      float cosFilm = sqrt(1.0 - (1.0 - ndv * ndv) / (1.38 * 1.38));
      vec3 bands = cos((2.0 * PI * 2.0 * 1.38 * uFilm * cosFilm) / vec3(630., 535., 455.));
      float grazing = smoothstep(0.16, 0.91, 1.0 - ndv);
      vec3 film = 1.0 + (bands - dot(bands, vec3(.2126, .7152, .0722))) * mix(.10, .24, grazing);
      coat *= film; envSpec *= film;
    }

    vec3 rimGlow = pow(max(0., 1. - ndv), 4.0) * uRim * (uDark > 0.5 ? 0.17 : 0.05) * so;
    vec3 emis = albedo * (uEmissive + glow) * (uMode == 1 ? 0.25 : 2.6) + extraEmis * (uMode == 1 ? 0.35 : 1.0);

    vec3 body = diffKey + envDiff;
    #ifdef GLASS
    if(!cap){
      vec3 T = refract(-V, N, 1. / uGlass.y);
      vec4 q = uVP * vec4(W + T * uGlass.z, 1.); vec2 uv = q.xy / q.w * .5 + .5;
      vec3 back = textureLod(uScene, clamp(uv, vec2(.002), vec2(.998)), rough * uGlass.w).rgb;
      back = back / max(1. - max3(back), .004);
      float path = uGlass.z / max(ndv, .25);
      body = mix(body, back * pow(uTint, vec3(path / max(uGlass.z, .001))) * (1. - envBRDF(vec3(.04), rough, ndv)), uGlass.x);
    }
    #endif
    vec3 col = body + specKey + envSpec * (uDark > 0.5 ? 0.92 : 0.62) + coat + rimGlow + emis;
    if(uMode == 2) col += mix(uCoral, uAmber, 0.5) * 0.12 * uSelMix;

    if(uLinearOut > 0.5){
      col = max(col, vec3(0.));
      o = vec4(col / (1. + max3(col)), 1.0); // resolve the samples in display-like space
    } else {
      col = srgb(aces(col * (uDark > 0.5 ? 0.92 : 0.90)));
      o = vec4(clamp(col + (ign(gl_FragCoord.xy) - 0.5) / 255.0, 0., 1.), 1.);
    }
  }`;

  const ID_V = `#version 300 es
  ${VERT}
  out vec3 vW;
  void main(){ vW = (uModel * vec4(local(), 1.)).xyz; gl_Position = uVP * vec4(vW, 1.); }`;
  const ID_F = `#version 300 es
  precision highp float;
  in vec3 vW;
  uniform vec4 uId;
  ${CUT_F}
  out vec4 o;
  void main(){ SECTION(vW) o = uId; }`;

  const FLOOR_V = `#version 300 es
  layout(location=0) in vec4 aPos;
  uniform mat4 uVP, uLightVP, uReflVP, uModel;
  out float vA; out vec4 vLS; out vec4 vReflP; out vec3 vW; out vec2 vLocalXZ;
  void main(){
    vA = aPos.w;
    vLocalXZ = aPos.xz;
    vec4 w = uModel * vec4(aPos.xyz, 1.);
    vW = w.xyz;
    vLS = uLightVP * w;
    vReflP = uReflVP * w;
    gl_Position = uVP * w;
  }`;
  const FLOOR_F = `#version 300 es
  precision highp float;
  in float vA; in vec4 vLS; in vec4 vReflP; in vec3 vW; in vec2 vLocalXZ;
  uniform vec3 uC, uCam; uniform float uHasRefl, uFloorR, uDark, uIsTop;
  uniform sampler2D uShadowMap, uReflTex;
  out vec4 o;
  float fHash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float fNoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fHash(i), fHash(i + vec2(1., 0.)), f.x), mix(fHash(i + vec2(0., 1.)), fHash(i + vec2(1., 1.)), f.x), f.y);
  }
  void main(){
    float sh = 1.0;
    {
      vec3 p = vLS.xyz / max(vLS.w, 0.0001) * 0.5 + 0.5;
      if(p.x > 0.01 && p.x < 0.99 && p.y > 0.01 && p.y < 0.99){
        float s = 0.; vec2 ts = vec2(1.0 / 2048.0);
        for(int i = 0; i < 16; i++){
          float ang = float(i) * 2.3999632;
          float rad = sqrt(-log(1.0 - (float(i) + 0.5) / 16.0)) * 7.5;
          float d = texture(uShadowMap, p.xy + vec2(cos(ang), sin(ang)) * rad * ts).r;
          s += (p.z - 0.0018 <= d) ? 1.0 : 0.0;
        }
        sh = mix(uDark > 0.5 ? 0.49 : 0.61, 1.0, s / 16.0);
      }
    }
    if(uIsTop > 1.5){ float k = (1. - sh) * (1. - smoothstep(.55, 1., length(vLocalXZ) / uFloorR)); o = vec4(vec3(0.), k * (uDark > .5 ? 1.1 : .42)); return; }
    vec3 col = uC * sh;
    float edgeFade = 1.0;
    if(uIsTop > 0.5){
      // Matte architectural studio surface with subtle stone/slate micro-grain.
      float rn = clamp(length(vLocalXZ) / max(uFloorR, 1.0), 0.0, 1.0);
      float gLo = fNoise(vLocalXZ * 0.38);
      float gHi = fNoise(vLocalXZ * 1.15);
      col *= 1.0 + ((gLo * 0.6 + gHi * 0.4) - 0.5) * 0.05;
      col *= mix(uDark > 0.5 ? 1.12 : 1.02, uDark > 0.5 ? 0.72 : 0.92, smoothstep(0.32, 0.98, rn));
      edgeFade = 1.0 - smoothstep(0.94, 1.0, rn) * 0.28;
      // Ultra-soft diffuse contact bounce directly beneath the product (no mirror turntable).
      if(uHasRefl > 0.5 && vReflP.w > 0.001){
        vec2 ruv = vReflP.xy / vReflP.w * 0.5 + 0.5;
        if(ruv.x > 0.01 && ruv.x < 0.99 && ruv.y > 0.01 && ruv.y < 0.99){
          vec2 texel = 1.0 / vec2(textureSize(uReflTex, 0));
          vec3 refl = vec3(0.0);
          for(int i = 0; i < 13; i++){
            float ang = float(i) * 2.3999632;
            float rad = sqrt((float(i) + 0.5) / 13.0) * 15.0;
            vec2 off = vec2(cos(ang), sin(ang)) * rad * texel * .5;
            vec3 s = texture(uReflTex, clamp(ruv + off, vec2(0.002), vec2(0.998))).rgb;
            refl += s / max(1. - max(s.r, max(s.g, s.b)), .01);
          }
          refl /= 13.0;
          vec3 V = normalize(uCam - vW);
          float fres = 0.55 + 0.45 * pow(1.0 - max(V.y, 0.0), 2.2);
          float fade = 1.0 - smoothstep(0.05, 0.48, rn);
          float weight = (uDark > 0.5 ? 0.028 : 0.012) * fres * fade * mix(0.65, 1.0, sh);
          col = col + refl * weight;
        }
      }
    }
    o = vec4(col * edgeFade / (1. + max(col.r, max(col.g, col.b)) * edgeFade), 1.);
  }`;

  const SH_V = `#version 300 es
  layout(location=0) in vec2 aP;
  uniform mat4 uMVP; out vec2 vUv;
  void main(){ vUv = aP; gl_Position = uMVP * vec4(aP.x,0.,aP.y,1.); }`;
  const SH_F = `#version 300 es
  precision mediump float; in vec2 vUv; uniform float uA; out vec4 o;
  void main(){
    float r2 = dot(vUv, vUv);
    float penumbra = exp(-4.4 * r2) * (1. - smoothstep(.72, 1., r2));
    o = vec4(0., 0., 0., uA * penumbra);
  }`;

  const LINE_V = `#version 300 es
  layout(location=0) in vec3 aPos;
  uniform mat4 uVP;
  void main(){ gl_Position = uVP * vec4(aPos, 1.); }`;
  const LINE_F = `#version 300 es
  precision mediump float; uniform vec4 uC; out vec4 o;
  void main(){ o = uC; }`;

  const BG_F = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform vec3 uBgCenter, uBgEdge; uniform float uDark;
  out vec4 o;
  void main(){
    vec2 p = (vUv - vec2(0.5, 0.50)) * vec2(1.25, 1.45);
    float d = smoothstep(0.0, 1.0, clamp(length(p), 0.0, 1.0));
    vec3 c = mix(uDark > 0.5 ? uBgCenter * 1.72 : vec3(8.9, 8.82, 8.72), uDark > 0.5 ? uBgEdge * 1.18 : vec3(5.8, 5.76, 5.71), d);
    o = vec4(c / (1. + max(c.r, max(c.g, c.b))), 1.);
  }`;

  // The scene is stored as c / (1 + max c); this gives the light back.
  const DECODE = `vec3 decode(vec3 c){ return c / max(1. - max(c.r, max(c.g, c.b)), .004); }`;

  const SSAO_F = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uDepth;
  uniform float uNear, uFar, uMm, uSize;
  out vec4 o;
  float linDepth(float d){
    float z = d * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / max(uFar + uNear - z * (uFar - uNear), 0.0001);
  }
  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main(){
    float d0 = texture(uDepth, vUv).r;
    if(d0 >= 0.9999){ o = vec4(1.0); return; }
    float z0 = linDepth(d0);
    vec2 ts = 1.0 / vec2(textureSize(uDepth, 0));
    float rot = ign(gl_FragCoord.xy) * 6.283185;
    float occ = 0.0;
    // Slope of the surface itself, taken from the nearer neighbour, so a flat floor never shades itself.
    float l = linDepth(texture(uDepth, vUv - vec2(ts.x, 0.) * 2.).r), r1 = linDepth(texture(uDepth, vUv + vec2(ts.x, 0.) * 2.).r);
    float b = linDepth(texture(uDepth, vUv - vec2(0., ts.y) * 2.).r), t = linDepth(texture(uDepth, vUv + vec2(0., ts.y) * 2.).r);
    vec2 slope = vec2(abs(r1 - z0) < abs(z0 - l) ? r1 - z0 : z0 - l, abs(t - z0) < abs(z0 - b) ? t - z0 : z0 - b) * .5;
    float range = min(uSize * .10, z0 * .05);
    float radPx = clamp(range * uMm / z0, 4.0, 26.0);
    for(int i = 0; i < 12; i++){
      float ang = rot + float(i) * 2.3999632;
      float r = sqrt((float(i) + 0.5) / 12.0) * radPx;
      vec2 off = vec2(cos(ang), sin(ang)) * r;
      float ds = texture(uDepth, vUv + off * ts).r;
      if(ds < 0.9999){
        float zs = linDepth(ds);
        float dz = z0 + dot(slope, off) - zs;
        occ += smoothstep(range * .06, range * .2, dz) * smoothstep(range, range * .35, dz);
      }
    }
    float ao = 1.0 - clamp((occ / 12.0) * 1.15, 0.0, 0.65);
    o = vec4(ao, d0, 0.0, 1.0);
  }`;

  const SSAO_BLUR_F = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uAo;
  out vec4 o;
  void main(){
    vec2 c = texture(uAo, vUv).rg;
    vec2 ts = 1.0 / vec2(textureSize(uAo, 0));
    float sum = c.r * 2.0, wSum = 2.0;
    const vec2 offs[4] = vec2[4](vec2(1.5, 0.5), vec2(-1.5, -0.5), vec2(-0.5, 1.5), vec2(0.5, -1.5));
    for(int i = 0; i < 4; i++){
      vec2 s = texture(uAo, vUv + offs[i] * ts).rg;
      float w = exp(-abs(s.g - c.g) * 180.0);
      sum += s.r * w; wSum += w;
    }
    o = vec4(vec3(sum / wSum), 1.0);
  }`;

  const BLOOM_EXTRACT_F = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uScene;
  uniform float uThresh;
  ${DECODE}
  out vec4 o;
  void main(){
    vec3 c = min(decode(texture(uScene, vUv).rgb), vec3(60.));
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float knee = 0.45;
    float soft = clamp(lum - uThresh + knee, 0.0, 2.0 * knee);
    soft = (soft * soft) / max(4.0 * knee, 0.0001);
    float contrib = max(soft, lum - uThresh) / max(lum, 0.0001);
    o = vec4(c * max(contrib, 0.0), 1.0);
  }`;

  const BLOOM_BLUR_F = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uTex;
  uniform vec2 uDir;
  out vec4 o;
  void main(){
    vec2 ts = uDir / vec2(textureSize(uTex, 0));
    vec3 acc = texture(uTex, vUv).rgb * 0.227027;
    acc += (texture(uTex, vUv + ts * 1.3846).rgb + texture(uTex, vUv - ts * 1.3846).rgb) * 0.316216;
    acc += (texture(uTex, vUv + ts * 3.2308).rgb + texture(uTex, vUv - ts * 3.2308).rgb) * 0.070270;
    o = vec4(acc, 1.0);
  }`;

  const COMPOSITE_F = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uScene, uDepth, uBloom, uAo;
  uniform float uNear, uFar, uFocusDist, uAperture, uBloomAmt, uDark;
  out vec4 o;

  float linDepth(float d){
    float z = d * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / max(uFar + uNear - z * (uFar - uNear), 0.0001);
  }
  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  vec3 srgb(vec3 c){ return mix(12.92*c, 1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-0.055, step(0.0031308,c)); }

  vec3 agxDefaultContrast(vec3 x){
    vec3 x2 = x * x;
    vec3 x4 = x2 * x2;
    return + 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4
           - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  }
  vec3 agxPunchy(vec3 val){
    val = max(val, vec3(0.0));
    const mat3 agxIn = mat3(
      0.842479062253094, 0.0423282422610123, 0.0423756549057051,
      0.0784335999999992, 0.878468636469772, 0.0784336,
      0.0792237451477643, 0.0791661274605434, 0.879142973793104
    );
    const mat3 agxOut = mat3(
      1.19687900512017, -0.0528968517574562, -0.0529716355144438,
      -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
      -0.0990297440797205, -0.0989611768448433, 1.15107367264116
    );
    val = agxIn * val;
    val = clamp(log2(max(val, vec3(1e-10))), -12.47393, 4.026069);
    val = (val + 12.47393) / 16.5;
    val = agxDefaultContrast(val);
    val = agxOut * val;
    val = pow(max(vec3(0.0), val), vec3(2.2));
    // Gentle Punchy look keeps copper, gold & LEDs crisp.
    float lum = dot(val, vec3(0.2126, 0.7152, 0.0722));
    val = mix(vec3(lum), val, 1.12);
    return clamp(val, 0.0, 1.0);
  }

  ${DECODE}
  vec3 sampleComp(vec2 uv){ return decode(texture(uScene, uv).rgb); }

  void main(){
    float d0 = texture(uDepth, vUv).r;
    float z0 = d0 >= 0.9999 ? uFar : linDepth(d0);
    float px = max(fwidth(z0), z0 / float(textureSize(uDepth, 0).y));
    float coc = 0.0;
    if(uAperture > 0.001){
      float rawCoc = abs(z0 - uFocusDist) / max(uFocusDist * 0.62, 1.0);
      coc = clamp(rawCoc, 0.0, 1.0) * uAperture * 18.0;
    }

    vec3 col;
    if(coc > 0.55){
      vec2 ts = 1.0 / vec2(textureSize(uScene, 0));
      float rot = ign(gl_FragCoord.xy) * 6.283185;
      vec3 acc = vec3(0.0);
      float wSum = 0.0;
      // 20-tap Golden-Angle disc 3D bokeh with HDR highlight emphasis for crisp bokeh balls.
      for(int i = 0; i < 20; i++){
        float ang = rot + float(i) * 2.3999632;
        float rad = sqrt((float(i) + 0.5) / 20.0) * coc;
        vec2 suv = clamp(vUv + vec2(cos(ang), sin(ang)) * rad * ts, vec2(0.001), vec2(0.999));
        vec3 sc = sampleComp(suv);
        float lum = dot(sc, vec3(0.2126, 0.7152, 0.0722));
        float w = 1.0 + max(lum - 0.75, 0.0) * 1.6;
        acc += sc * w;
        wSum += w;
      }
      col = acc / max(wSum, 0.0001);
    } else {
      col = sampleComp(vUv);
    }

    if(d0 < .9999){
      float ao = texture(uAo, vUv).r;
      col *= mix(1.0, ao, uDark > 0.5 ? 0.58 : 0.42);
    }

    // A plane has constant depth slope. Only the near side of a slope break gets ink.
    if (d0 < .9999 && coc < .55) {
      float left = linDepth(textureOffset(uDepth, vUv, ivec2(-1, 0)).r);
      float right = linDepth(textureOffset(uDepth, vUv, ivec2(1, 0)).r);
      float down = linDepth(textureOffset(uDepth, vUv, ivec2(0, -1)).r);
      float up = linDepth(textureOffset(uDepth, vUv, ivec2(0, 1)).r);
      float crease = max(left + right, up + down) - 2.0 * z0;
      float ink = smoothstep(.62, 3.2, crease / max(px, .0001));
      col *= 1.0 - ink * (uDark > .5 ? .105 : .18);
    }

    // Add silky HDR bloom glow.
    col += texture(uBloom, vUv).rgb * uBloomAmt;

    // AgX Punchy filmic tonemapping + subtle dark studio vignette + anti-banding dither.
    col = agxPunchy(col * (uDark > 0.5 ? 1.24 : 1.06));
    if(uDark > 0.5){
      float vig = 1.0 - smoothstep(0.62, 1.42, length((vUv - 0.5) * 1.38)) * 0.16;
      col *= vig;
    }
    col = srgb(col);
    col += (ign(gl_FragCoord.xy) - 0.5) * (1.35 / 255.0);
    o = vec4(clamp(col, 0.0, 1.0), 1.0);
  }`;

  /* ---- programs ---- */

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  // A program with its uniforms by name; an unknown name is undefined, which WebGL ignores.
  function program(vs, fs, flags = []) {
    const p = gl.createProgram(), head = '#version 300 es\n' + flags.map(f => `#define ${f}\n`).join('');
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs.replace('#version 300 es\n', head)));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs.replace('#version 300 es\n', head)));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
    return { p, u };
  }
  const variants = {};
  function variant(name, flags = []) {
    const k = name + flags.join('');
    if (!variants[k]) { const [v, f] = { pbr: [SHADER_V, SHADER_F], shadow: [SHADOW_V, SHADOW_F], id: [ID_V, ID_F] }[name]; variants[k] = program(v, f, flags); }
    return variants[k];
  }

  let floorProg, contactProg, lineProg, envBakeProg, bgProg, ssaoProg, ssaoBlurProg, bloomExtractProg, bloomBlurProg, compositeProg;
  let pickFbo = null, pickTex = null, pickDepth = null, shadowFbo = null, shadowTex = null;
  let envCube = null, envFbo = null, cubeReady = false;
  let post = null, postW = 0, postH = 0, emptyVao = null, halfFloat = false;

  function allocTex2D(w, h, format, filter, levels = 1) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, levels, format, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function target(tex, depthTex) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (tex) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (depthTex) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
    return f;
  }
  function depthBuffer(w, h, samples = 0, format = gl.DEPTH_COMPONENT24) {
    const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
    return r;
  }

  function ensurePostBuffers(w, h) {
    if (!gl || (post && w === postW && h === postH)) return;
    if (post) { post.tex.forEach(t => gl.deleteTexture(t)); post.fbo.forEach(f => gl.deleteFramebuffer(f)); post.rb.forEach(r => gl.deleteRenderbuffer(r)); }
    postW = w; postH = h;
    const p = post = { tex: [], fbo: [], rb: [] }, colour = halfFloat ? gl.RGBA16F : gl.RGBA8;
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
    const add = (name, tw, th, format, filter, levels, depth) => {
      p[name] = allocTex2D(tw, th, format, filter, levels); p[name + 'F'] = target(p[name], depth); p.tex.push(p[name]); p.fbo.push(p[name + 'F']);
    };
    p.depth = allocTex2D(w, h, gl.DEPTH24_STENCIL8, gl.NEAREST); p.tex.push(p.depth);
    add('colour', w, h, colour, gl.LINEAR, 1, p.depth);
    add('ao', hw, hh, gl.RGBA8, gl.NEAREST); add('aoSoft', hw, hh, gl.RGBA8, gl.LINEAR);
    add('bloomA', qw, qh, colour, gl.LINEAR); add('bloomB', qw, qh, colour, gl.LINEAR);
    add('mirror', qw, qh, colour, gl.LINEAR);
    const md = depthBuffer(qw, qh); p.rb.push(md);
    gl.bindFramebuffer(gl.FRAMEBUFFER, p.mirrorF); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, md);
    if (hasGlass) { p.levels = Math.max(1, Math.floor(Math.log2(Math.max(hw, hh))) - 2); add('behind', hw, hh, colour, gl.LINEAR, p.levels); }
    // Multisampled target: four samples, two once the screen itself is dense.
    gl.getError();
    p.ms = p.colourF;
    const samples = Math.min(gl.getParameter(gl.MAX_SAMPLES), w * h > 3.4e6 ? 2 : 4);
    if (samples > 1) {
      const c = depthBuffer(w, h, samples, colour), d = depthBuffer(w, h, samples, gl.DEPTH24_STENCIL8), f = target();
      p.rb.push(c, d); p.fbo.push(f);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, d);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { p.ms = f; resolve(); if (gl.getError() !== gl.NO_ERROR) p.ms = p.colourF; }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, p.colourF);
    p.ready = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function resolve() {
    if (post.ms === post.colourF) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, post.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, post.colourF);
    gl.blitFramebuffer(0, 0, postW, postH, 0, 0, postW, postH, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  }

  function bakeEnvCubemap() {
    if (!gl || !envBakeProg) return;
    if (!envCube) {
      envCube = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, envCube);
      gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 5, halfFloat ? gl.RGBA16F : gl.RGBA8, 256, 256);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      envFbo = gl.createFramebuffer();
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, envFbo);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(envBakeProg.p);
    gl.bindVertexArray(emptyVao);
    gl.uniform1f(envBakeProg.u.uDark, theme.dark ? 1.0 : 0.0);
    cubeReady = halfFloat;
    for (let mip = 0; mip < 5 && cubeReady; mip++) {
      gl.viewport(0, 0, 256 >> mip, 256 >> mip);
      gl.uniform1f(envBakeProg.u.uRough, mip / 4.0);
      for (let f = 0; f < 6 && cubeReady; f++) {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, envCube, mip);
        if (mip + f === 0) cubeReady = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.uniform1i(envBakeProg.u.uFace, f);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST);
  }

  const buffer = (kind, data, use) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, use || gl.STATIC_DRAW); return b; };
  function uploadPart(p) {
    if (p.gl) { p.gl.buffers.forEach(b => gl.deleteBuffer(b)); p.gl.vaos.forEach(v => gl.deleteVertexArray(v)); }
    const res = p.gl = { buffers: [], vaos: [] }, shared = new Map();
    const store = (kind, data, use) => { gl.bindVertexArray(null); const b = buffer(kind, data, use); res.buffers.push(b); return b; };
    const layout = (stride, vbo, ibo) => {
      const v = gl.createVertexArray(); res.vaos.push(v); gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      const at = (loc, n, type, norm, off) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, type, norm, stride, off); };
      at(0, 3, gl.FLOAT, false, 0); at(3, 3, gl.FLOAT, false, 12); at(1, 4, gl.SHORT, true, 24); at(2, 4, gl.BYTE, true, 32);
      if (stride === STRIDE2) { at(8, 3, gl.FLOAT, false, 36); at(9, 3, gl.FLOAT, false, 48); }
      return v;
    };
    res.vbo = store(gl.ARRAY_BUFFER, p.pack.buf);
    const vao = layout(p.pack.stride, res.vbo, store(gl.ELEMENT_ARRAY_BUFFER, p.idx));
    for (const g of p.groups) {
      if (!g.inst) { g.vao = vao; continue; }
      let s = shared.get(g.share);
      if (!s) { const k = packVertices([{ g: g.share.g, m: IDENT }]); shared.set(g.share, s = { stride: k.stride, vbo: store(gl.ARRAY_BUFFER, k.buf), ibo: store(gl.ELEMENT_ARRAY_BUFFER, g.share.idx) }); }
      const rows = g.rows = store(gl.ARRAY_BUFFER, g.inst, gl.DYNAMIC_DRAW);
      g.vao = layout(s.stride, s.vbo, s.ibo); g.vbo = s.vbo; g.ibo = s.ibo;
      gl.bindBuffer(gl.ARRAY_BUFFER, rows);
      for (let r = 0; r < 4; r++) { gl.enableVertexAttribArray(4 + r); gl.vertexAttribPointer(4 + r, r < 3 ? 4 : 1, gl.FLOAT, false, 52, r * 16); gl.vertexAttribDivisor(4 + r, 1); }
    }
    gl.bindVertexArray(null);
    p.pack.buf = null; // the GPU owns it now
  }

  const groupMat = (p, g) => resolveMat(g.mat === undefined ? p.material : g.mat);
  const hasGlass = parts.some(p => p.groups.some(g => groupMat(p, g).clear > 0));
  if (gl) {
    halfFloat = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    emptyVao = gl.createVertexArray();
    floorProg = program(FLOOR_V, FLOOR_F);
    contactProg = program(SH_V, SH_F);
    lineProg = program(LINE_V, LINE_F);
    envBakeProg = program(FS_QUAD_V, ENV_BAKE_F);
    bgProg = program(FS_QUAD_V, BG_F);
    ssaoProg = program(FS_QUAD_V, SSAO_F);
    ssaoBlurProg = program(FS_QUAD_V, SSAO_BLUR_F);
    bloomExtractProg = program(FS_QUAD_V, BLOOM_EXTRACT_F);
    bloomBlurProg = program(FS_QUAD_V, BLOOM_BLUR_F);
    compositeProg = program(FS_QUAD_V, COMPOSITE_F);
    variant('pbr'); if (hasGlass) variant('pbr', ['GLASS']);

    shadowTex = allocTex2D(2048, 2048, gl.DEPTH_COMPONENT24, gl.NEAREST);
    shadowFbo = target();
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // Whatever is not instanced draws with the identity.
    gl.vertexAttrib4f(4, 1, 0, 0, 0); gl.vertexAttrib4f(5, 0, 1, 0, 0); gl.vertexAttrib4f(6, 0, 0, 1, 0); gl.vertexAttrib4f(7, 0, 0, 0, 0);
    parts.forEach(uploadPart);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
  }

  const shadowGeom = { x: aC[0], z: aC[2], r: Math.max(aSize[0], aSize[2]) * 0.72 };
  const shadowBuf = gl ? buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1])) : null;

  let pickW = 0, pickH = 0;
  function ensurePickBuffer(w, h) {
    if (!gl || (w === pickW && h === pickH && pickFbo)) return;
    pickW = w; pickH = h;
    if (pickTex) { gl.deleteTexture(pickTex); gl.deleteRenderbuffer(pickDepth); gl.deleteFramebuffer(pickFbo); }
    pickTex = allocTex2D(w, h, gl.RGBA8, gl.NEAREST);
    pickFbo = target(pickTex); pickDepth = depthBuffer(w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pickDepth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /* ---- drawing ---- */

  const themeL = L => theme.dark ? 0.30 + (L - 0.25) * 0.90 : 0.22 + (L - 0.25) * 0.94;
  const paint = (m, lift = 0) => oklchToLinear(Math.max(0.11, Math.min(.98, themeL(m.L ?? .5) + lift)), m.C || 0, m.h ?? 240);
  const paintedMats = new Map();
  function applyMaterial(u, m, hover) {
    // Colours and layers are resolved once per material and theme.
    const key = (theme.dark ? 'd' : 'l') + (hover ? 'h' : ''); let c = paintedMats.get(m);
    if (!c || !c[key]) {
      const lift = hover ? 0.065 : 0, s = m.soft, f = new Float32Array(120), lay = (m.layers || []).slice(0, 6);
      lay.forEach((l, i) => {
        const sc = l.dir || (Array.isArray(l.scale) ? l.scale : [l.scale ?? 1, l.scale ?? 1, l.scale ?? 1]), [lo, hi] = l.at || [.35, .65];
        const col = l.L != null ? paint({ C: m.C, h: m.h, ...l }, lift) : [-1, 0, 0];
        f.set([MASK[l.mask] || 1, ...sc, lo, hi, l.warp || 0, l.bump || 0, ...col, (l.amount ?? 1) * (l.glow ? -1 : 1), l.metal ?? -1, l.rough ?? -1, l.space === 'uv' ? 1 : 0, l.broken || 0, ...(l.drift || [0, 0, 0]), 0], i * 20);
      });
      c = { ...c, [key]: { base: paint(m, lift), n: lay.length, f,
        soft: s ? [...oklchToLinear(s.L ?? .62, s.C ?? .16, s.h ?? 28).map(v => Math.min(1, v)), s.amount ?? .6] : [0, 0, 0, 0],
        tint: m.tint ? oklchToLinear(m.tint.L ?? .9, m.tint.C || 0, m.tint.h ?? 0).map(v => Math.min(1, v)) : [1, 1, 1] } };
      paintedMats.set(m, c);
    }
    c = c[key];
    gl.uniform3fv(u.uAlbedo, c.base); gl.uniform4fv(u.uSoft, c.soft);
    gl.uniform1f(u.uMetal, m.metal); gl.uniform1f(u.uRough, m.rough);
    gl.uniform1f(u.uClearcoat, m.clearcoat || 0); gl.uniform1f(u.uClearcoatRough, m.clearcoatRough ?? .12);
    gl.uniform1i(u.uMicro, microIndex[m.micro] || 0); gl.uniform1f(u.uMicroScale, m.microScale || 1);
    gl.uniform1f(u.uEmissive, m.emissive || 0); gl.uniform1f(u.uFilm, m.film || 0); gl.uniform1f(u.uBrush, m.brush || 0);
    gl.uniform4fv(u.uLive, state.live); gl.uniform1f(u.uTime, config.tick ? state.time : state.drive.q * (config.mechanism?.cycle || 1)); gl.uniform1i(u.uLayers, c.n); if (c.n) gl.uniform4fv(u.uLay, c.f);
    if (u.uGlass) { gl.uniform4f(u.uGlass, m.clear, m.ior || 1.5, m.thick ?? 1.5, post.levels - 1); gl.uniform3fv(u.uTint, c.tint); }
  }
  // What a cut face shows: the material's core, which may bring its own layers (fibres, grain, zones).
  const insides = new Map();
  function insideOf(m) { if (!insides.has(m)) insides.set(m, { ...m, layers: [], rough: m.metal < .5 ? Math.max(m.rough, .42) : m.rough, clearcoat: (m.clearcoat || 0) * .3, emissive: 0, ...m.core, core: null }); return insides.get(m); }
  // A part may step out of the way of the view: show: ({ yaw, pitch, dist }) => true or false.
  const seen = p => p.hidden !== true && (!p.show || !lastCam || p.show(lastCam));
  const shown = i => seen(parts[i]) && (state.macroPart < 0 || isCinema || i === state.macroPart || !!parts[state.macroPart].macro?.include?.some(q => partIndex(q) === i));
  const partIndex = q => typeof q === 'string' ? parts.findIndex(p => p.name === q) : q;
  const cutPlane = p => state.cut && p.cut !== false ? state.cut : null;

  // mode: 'pbr' | 'glass' | 'id' | 'shadow'. mm: pixels per millimetre (at distance 1 when an eye is given); it picks the level of detail.
  function drawParts(vp, mode, mm, eye, setup) {
    let active = null;
    const glassPass = mode === 'glass', name = glassPass ? 'pbr' : mode;
    parts.forEach((p, i) => {
      if (!shown(i)) return;
      const cut = cutPlane(p), model = modelOf(p), centre = xformPoint(model, p.localCentre);
      const px = eye ? mm / Math.max(Math.hypot(...sub3(centre, eye)) - p.radius, p.radius * .05, 1) : mm;
      const prog = variant(name, [...(glassPass ? ['GLASS'] : []), ...(cut ? ['CUT'] : [])]), u = prog.u;
      let ready = false;
      for (const g of p.groups) {
        if (!g.count || (g.detail && g.detail * px < 1.1) || (g.coarse && g.coarse * px >= 1.1)) continue;
        const mat = groupMat(p, g), glass = mat.clear > 0;
        if (mode === 'shadow' ? glass && mat.clear > .4 : mode !== 'id' && (glass && !exportMode) !== glassPass) continue;
        if (active !== prog) { active = prog; gl.useProgram(prog.p); gl.uniformMatrix4fv(u.uVP, false, vp); setup?.(u); }
        if (!ready) {
          ready = true;
          gl.uniformMatrix4fv(u.uModel, false, model); gl.uniform1f(u.uMorph, p.morph);
          if (cut) gl.uniform4fv(u.uCut, cut);
          if (mode === 'id') gl.uniform4f(u.uId, ((i + 1) & 255) / 255, ((i + 1) >> 8) / 255, 0, 1);
          else if (name === 'pbr') { gl.uniform1f(u.uY0, p.y0); gl.uniform1f(u.uY1, p.y1); gl.uniform1i(u.uMode, state.openPart < 0 ? 0 : (i === state.openPart ? 2 : 1)); }
        }
        if (name === 'pbr') applyMaterial(u, mat, i === state.hoverPart);
        if (g.decal) gl.polygonOffset(-2, -6);
        gl.bindVertexArray(g.vao);
        if (g.inst) gl.drawElementsInstanced(gl.TRIANGLES, g.count, gl.UNSIGNED_INT, 0, g.n);
        else gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_INT, g.start * 4);
        if (g.decal) gl.polygonOffset(1, 1);
      }
    });
    gl.bindVertexArray(null);
  }

  // Cut faces. Per body, the stencil counts surfaces behind the plane: where more is left than entered, the plane runs
  // through material and gets that material's inside.
  function drawCaps(vp, mm, eye, setup) {
    const cut = state.cut, n = cut.slice(0, 3), u0 = norm3(cross3(Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], n)), v0 = cross3(n, u0);
    gl.enable(gl.STENCIL_TEST);
    parts.forEach((p, i) => {
      if (!shown(i) || !cutPlane(p)) return;
      const model = modelOf(p), centre = xformPoint(model, p.localCentre), off = cut[3] - dot3(centre, n), R = p.radius * 1.05;
      if (Math.abs(off) > R) return;
      const px = mm / Math.max(Math.hypot(...sub3(centre, eye)) - p.radius, p.radius * .05, 1);
      for (const g of p.groups) {
        const mat = groupMat(p, g);
        if (!g.count || g.open || g.decal || g.detail || mat.clear > .5 || (g.coarse && g.coarse * px >= 1.1)) continue;
        const count = variant('shadow', ['CUT']);
        gl.useProgram(count.p); gl.uniformMatrix4fv(count.u.uVP, false, vp); gl.uniformMatrix4fv(count.u.uModel, false, model); gl.uniform1f(count.u.uMorph, p.morph); gl.uniform4fv(count.u.uCut, cut);
        gl.colorMask(false, false, false, false); gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
        gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.DECR_WRAP); gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.INCR_WRAP);
        gl.bindVertexArray(g.vao);
        if (g.inst) gl.drawElementsInstanced(gl.TRIANGLES, g.count, gl.UNSIGNED_INT, 0, g.n); else gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_INT, g.start * 4);
        gl.colorMask(true, true, true, true); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
        gl.stencilFunc(gl.NOTEQUAL, 0, 255); gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO);
        const cap = variant('pbr', ['CAP']), u = cap.u;
        gl.useProgram(cap.p); gl.uniformMatrix4fv(u.uVP, false, vp); setup(u);
        gl.uniformMatrix4fv(u.uModel, false, model); gl.uniformMatrix4fv(u.uUnmodel, false, unmodel(model)); gl.uniform4fv(u.uCut, cut); gl.uniform1f(u.uRank, p.rank);
        gl.uniform3fv(u.uCapAt, add3(centre, scale3(n, off))); gl.uniform3fv(u.uCapU, scale3(u0, R)); gl.uniform3fv(u.uCapV, scale3(v0, R));
        gl.uniform1f(u.uY0, p.y0); gl.uniform1f(u.uY1, p.y1); gl.uniform1i(u.uMode, state.openPart < 0 ? 0 : (i === state.openPart ? 2 : 1));
        applyMaterial(u, insideOf(mat), i === state.hoverPart);
        gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    });
    gl.disable(gl.STENCIL_TEST); gl.bindVertexArray(null);
  }
  function unmodel(m) { // inverse of a rotation, scale and move
    const a = cofactor(m), d = 1 / det3(m), t = [m[12], m[13], m[14]], o = [a[0] * d, a[4] * d, a[8] * d, 0, a[1] * d, a[5] * d, a[9] * d, 0, a[2] * d, a[6] * d, a[10] * d, 0, 0, 0, 0, 1];
    for (let k = 0; k < 3; k++) o[12 + k] = -(o[k] * t[0] + o[4 + k] * t[1] + o[8 + k] * t[2]);
    return o;
  }

  /* ---- studio plinth ---- */

  let floorR = 1, plinth = null, plinthH = 4;
  function buildFloor() {
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], maxHD = 0;
    parts.forEach(p => {
      const o = p.at.map((v, k) => v + p.explodeOffset[k]);
      for (const lx of [p.localMin[0], p.localMax[0]]) for (const ly of [p.localMin[1], p.localMax[1]]) for (const lz of [p.localMin[2], p.localMax[2]]) {
        const q = [o[0] + lx, o[1] + ly, o[2] + lz];
        for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], q[k]); mx[k] = Math.max(mx[k], q[k]); }
        maxHD = Math.max(maxHD, Math.hypot(q[0] - c[0], q[2] - c[2]));
      }
    });
    const longest = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
    floorR = longRow ? Math.max(8, 0.35 * longest) : Math.max(0.4 * longest, 1.1 * maxHD, 8);
    plinthH = Math.max(4, 0.02 * floorR);
    const top = [], side = [], ring = [], hy = plinthH / 2;
    for (let i = 0; i < 128; i++) {
      const [c0, s0, c1, s1] = [i, i + 1].flatMap(k => [Math.cos(k / 64 * Math.PI) * floorR, Math.sin(k / 64 * Math.PI) * floorR]);
      top.push(0, hy, 0, 1, c1, hy, s1, 1, c0, hy, s0, 1);
      side.push(c0, hy, s0, 1, c1, hy, s1, 1, c1, -hy, s1, 1, c0, hy, s0, 1, c1, -hy, s1, 1, c0, -hy, s0, 1);
      ring.push(c0, hy, s0, c1, hy, s1);
    }
    const buf = a => ({ b: buffer(gl.ARRAY_BUFFER, new Float32Array(a)), n: a.length });
    plinth = { top: buf(top), side: buf(side), ring: buf(ring) };
  }

  // Only the shadow of the scene on an otherwise empty ground.
  function drawGroundShadow(vp, lightVP, topY, cen) {
    const k = Math.max(aSize[0], aSize[2]) * 1.5 / floorR, model = [k, 0, 0, 0, 0, 1, 0, 0, 0, 0, k, 0, cen[0], topY - plinthH / 2 - .002 * floorR, cen[2], 1], u = floorProg.u;
    gl.useProgram(floorProg.p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uModel, false, model); gl.uniformMatrix4fv(u.uLightVP, false, lightVP);
    gl.uniform1f(u.uFloorR, floorR); gl.uniform1f(u.uDark, theme.dark ? 1 : 0); gl.uniform1f(u.uHasRefl, 0); gl.uniform1f(u.uIsTop, 2);
    bindTex(0, gl.TEXTURE_2D, shadowTex, u.uShadowMap); bindTex(1, gl.TEXTURE_2D, post.mirror, u.uReflTex);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.bindBuffer(gl.ARRAY_BUFFER, plinth.top.b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, plinth.top.n / 4);
    gl.disableVertexAttribArray(0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  function drawPlinth(vp, lightVP, mirrorVP, topY, cen, eye) {
    const fittedR = Math.max(aSize[0], aSize[2]) * 0.76;
    const maxScale = longRow && !config.axial ? 0.89 : 1;
    const scale = mix(Math.min(maxScale, fittedR / floorR), maxScale, state.e);
    const model = [scale, 0, 0, 0, 0, 1, 0, 0, 0, 0, scale, 0, cen[0], topY - plinthH / 2, cen[2], 1], u = floorProg.u;
    gl.useProgram(floorProg.p);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uModel, false, model);
    gl.uniformMatrix4fv(u.uLightVP, false, lightVP);
    gl.uniform1f(u.uHasRefl, mirrorVP ? 1 : 0); if (mirrorVP) gl.uniformMatrix4fv(u.uReflVP, false, mirrorVP);
    gl.uniform3fv(u.uCam, eye); gl.uniform1f(u.uFloorR, floorR); gl.uniform1f(u.uDark, theme.dark ? 1 : 0);
    bindTex(0, gl.TEXTURE_2D, shadowTex, u.uShadowMap); bindTex(1, gl.TEXTURE_2D, post.mirror, u.uReflTex);
    for (const [s, dL, isTop] of [[plinth.side, 0.065, 0], [plinth.top, 0.115, 1]]) {
      const gc = theme.dark ? oklchToLinear(theme.groundL + dL, 0, 0) : (isTop ? [2.35, 2.31, 2.25] : [1.65, 1.62, 1.58]);
      gl.uniform3fv(u.uC, gc); gl.uniform1f(u.uIsTop, isTop);
      gl.bindBuffer(gl.ARRAY_BUFFER, s.b);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, s.n / 4);
    }
    drawLines(vp, model, plinth.ring.b, plinth.ring.n / 3, [...oklabNeutralLinear(theme.groundL + (theme.dark ? 0.14 : -0.18)), theme.dark ? 0.24 : 0.11]);
    gl.disableVertexAttribArray(0);
  }
  function drawLines(vp, model, buf, n, colour) {
    gl.useProgram(lineProg.p);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(lineProg.u.uVP, false, mul4(vp, model)); gl.uniform4fv(lineProg.u.uC, colour);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.LINES, 0, n);
    gl.disableVertexAttribArray(0);
    gl.disable(gl.BLEND);
  }
  function bindTex(unit, kind, tex, loc) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, tex); gl.uniform1i(loc, unit); }

  /* ---- render ---- */

  let lastVP = null, lastEye = null, lastFree = null, lastCam = null, shadowKey = '', geometryVersion = 0;

  function render() {
    const w = canvas.width, h = canvas.height;
    const bMin = [1e9, 1e9, 1e9], bMax = [-1e9, -1e9, -1e9], corners = [];
    let lowest = 1e9;
    for (const p of parts) {
      const o = p.at.map((v, k) => v + state.e * p.explodeOffset[k]);
      lowest = Math.min(lowest, posOf(p, state.e)[1] + p.localMin[1]);
      for (let k = 0; k < 3; k++) { bMin[k] = Math.min(bMin[k], o[k] + p.localMin[k]); bMax[k] = Math.max(bMax[k], o[k] + p.localMax[k]); }
      for (const lx of [p.localMin[0], p.localMax[0]]) for (const ly of [p.localMin[1], p.localMax[1]]) for (const lz of [p.localMin[2], p.localMax[2]])
        corners.push([o[0] + lx, o[1] + ly, o[2] + lz]);
    }
    const cDyn = [0, 1, 2].map(k => (bMin[k] + bMax[k]) / 2);
    let Renv = 0;
    for (const q of corners) Renv = Math.max(Renv, Math.hypot(...sub3(q, cDyn)));
    if (config.plinth !== false) Renv = Math.max(Renv, 10);

    // Focus target: the open part, its macro anchor, or the whole.
    const activeIdx = state.macroPart >= 0 ? state.macroPart : state.openPart;
    const open = activeIdx >= 0 ? parts[activeIdx] : null;
    const goal = open ? add3(posOf(open), state.macroPart >= 0 && open.macro?.at ? open.macro.at : open.localCentre) : cDyn, lean = !open || state.macroPart >= 0 || isCinema ? 1 : compact.matches ? .3 : stage.clientWidth < 1100 ? .5 : 1; // in a small stage the eye only leans towards the part, so that the rest stays in sight
    const oC = [0, 1, 2].map(k => mix(cDyn[k], goal[k], lean));

    const nowT = performance.now();
    const fu = focusT0 ? Math.min(1, (nowT - focusT0) / focusDur) : 1;
    const fe = expoOut(fu);
    for (let k = 0; k < 3; k++) TAnim[k] = fu < 1 ? focusFrom[k] + (oC[k] - focusFrom[k]) * fe : oC[k];
    if (fu < 1) {
      state.tilt = focusFrom[3] + (state.tiltTarget - focusFrom[3]) * fe;
      state.z = focusFrom[4] + (state.zTarget - focusFrom[4]) * fe;
      requestRender();
    }
    // A camera set from outside wins over the page's own path, value by value.
    const cam = state.cam, T = cam.target || TAnim;
    const low = config.plinth === false ? -85 : config.plinth === 'shadow' ? 6 : 2;
    const phi = (cam.pitch ?? Math.min(85, Math.max(low, phiOf(state.z) + state.tilt))) * Math.PI / 180;
    const k = kOf(state.z);
    const fov = (cam.fov ?? BASE_FOV) * Math.PI / 180;
    const fr = glide || freeRect(), cr = stage.getBoundingClientRect(), H = panel && below.matches && !isCinema ? innerHeight * .42 : cr.height; // under the stage of a phone rows fold: the lens is measured against a fixed height, or a close-up would jump
    const lens = 2 * Math.atan(Math.tan(fov / 2) * cr.height / H);

    const ckey = Math.round(phi * 180 / Math.PI * 4) + '_' + Math.round(state.e * 100) + '_' + Math.round(cr.width) + 'x' + Math.round(cr.height) + '_' + geometryVersion;
    let env = fitCache.get(ckey);
    if (!env) {
      const pj = perspective(BASE_FOV * Math.PI / 180, Math.max(0.2, cr.width / Math.max(1, cr.height)), 1, 4000);
      const u = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
      let D_REF = 1000;
      for (const q of corners) D_REF = Math.max(D_REF, 20 * Math.hypot(...sub3(q, cDyn)));
      const yaws = longRow || config.swing === false ? [homeYaw(state.e)] : Array.from({ length: 12 }, (_, t) => t / 12 * Math.PI * 2);
      for (const th of yaws) {
        const dir = [Math.cos(phi) * Math.sin(th), Math.sin(phi), Math.cos(phi) * Math.cos(th)];
        const vpm = mul4(pj, lookAt(add3(cDyn, scale3(dir, D_REF)), cDyn, [0, 1, 0]));
        for (const q of corners) {
          const n = xformPoint(vpm, q);
          u.x0 = Math.min(u.x0, n[0]); u.y0 = Math.min(u.y0, n[1]);
          u.x1 = Math.max(u.x1, n[0]); u.y1 = Math.max(u.y1, n[1]);
        }
      }
      env = { w: (u.x1 - u.x0) * D_REF / 1000, h: (u.y1 - u.y0) * D_REF / 1000 };
      fitCache.set(ckey, env);
    }
    const both = Array.isArray(config.fill), fill = both ? mix(config.fill[1], config.fill[0], Math.max(0, Math.min(1, separation()))) : config.fill ?? (config.explode === false ? 1.3 : 1); // a single body may come closer than a row that turns
    const wFrac = (axis === 'horizontal' ? 0.80 : 0.72) * fill;
    const hFrac = (config.axial ? 1.51 : 1.22) * fill;
    const dFit = Math.max(env.h * 1000 * cr.height / (hFrac * Math.max(1, fr.h)), env.w * 1000 * cr.width / (2 * wFrac * Math.max(1, fr.w))) * H / cr.height;
    const targetD = state.macroDist != null ? state.macroDist : dFit * k;
    const d = fu < 1 && focusFrom[5] ? Math.exp(mix(Math.log(focusFrom[5]), Math.log(targetD), fe)) : targetD;
    const yaw = state.yaw, held = cam.pitch != null || cam.target;
    const eye = add3(T, scale3([Math.cos(phi) * Math.sin(yaw), Math.sin(phi), Math.cos(phi) * Math.cos(yaw)], d));
    if (!held && config.plinth !== false && config.plinth !== 'shadow') eye[1] = Math.max(eye[1], lowest + 0.02 * d);

    // The near plane follows the distance up close, or a close-up is cut open.
    const reach = Math.hypot(...sub3(T, cDyn)), far = d + 3.2 * Renv + reach;
    const near = held || state.macroPart >= 0 || k < 0.25 ? Math.max(Math.min(0.25, d * .06), d * 0.06) : Math.max(Math.max(0.5, d - 3 * Renv - reach), far / 900);
    const proj = perspective(lens, w / Math.max(1, h), near, far);
    const ndcFx = 2 * (fr.cx - state.shift - cr.left) / Math.max(1, cr.width) - 1;
    const ndcFy = 1 - 2 * (fr.cy - cr.top) / Math.max(1, cr.height);
    const roll = (cam.roll || 0) * Math.PI / 180, right = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const up = add3(scale3([-Math.sin(phi) * Math.sin(yaw), Math.cos(phi), -Math.sin(phi) * Math.cos(yaw)], Math.cos(roll)), scale3(right, Math.sin(roll)));
    const view = lookAt(eye, T, up);
    proj[8] = -ndcFx; proj[9] = -ndcFy;
    const vp = mul4(proj, view);
    lastVP = vp; lastEye = eye; lastFree = fr;
    lastCam = { d, dFit, mag: Math.max(1, dFit / Math.max(1, d)), env, near, far, cDyn: cDyn.slice(), T: T.slice(), floorR, longRow, plateStack, pitch: phi * 180 / Math.PI, yaw: yaw * 180 / Math.PI, roll: cam.roll || 0, fov: fov * 180 / Math.PI, lens };
    const mm = h / (2 * Math.tan(lens / 2)); // pixels per millimetre at distance 1

    // 1. Key light depth, only when something moved.
    const spreadR = Math.max(0, ...parts.map(p => Math.hypot(...p.spread))) * state.e, sExt = (Renv + spreadR) * 1.15;
    const lightDir = norm3([-0.34, 0.86, 0.36]);
    const lightView = lookAt(add3(cDyn, scale3(lightDir, sExt * 1.9)), cDyn, [0, 1, 0]);
    const lightVP = mul4(ortho(-sExt, sExt, -sExt, sExt, sExt * 0.15, sExt * 4), lightView);
    const floorY = lowest, usePost = !exportMode;
    if (usePost) {
      ensurePostBuffers(w, h);
      const key = [separation(), parts.map(p => +seen(p)), state.macroPart, state.cut, geometryVersion, parts.map(p => [p.spread, p.pose, p.morph])].map(v => JSON.stringify(v)).join('|');
      if (key !== shadowKey) {
        shadowKey = key;
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
        gl.viewport(0, 0, 2048, 2048);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.BLEND);
        drawParts(lightVP, 'shadow', 1024 / sExt, null);
      }
    }
    const active = usePost && post.ready;

    const studio = camEye => u => {
      gl.uniformMatrix4fv(u.uLightVP, false, lightVP);
      gl.uniform3fv(u.uAmber, theme.amber); gl.uniform3fv(u.uCoral, theme.coral); gl.uniform3fv(u.uRim, theme.rim);
      gl.uniform3fv(u.uCam, camEye);
      gl.uniform1f(u.uDark, theme.dark ? 1 : 0); gl.uniform1f(u.uHasShadow, exportMode ? 0 : 1);
      gl.uniform1f(u.uHasCube, cubeReady ? 1 : 0); gl.uniform1f(u.uLinearOut, active ? 1 : 0);
      gl.uniform1f(u.uSelMix, state.macroPart >= 0 ? 0 : Math.max(0, Math.min(1, (4.5 - lastCam.mag) / 2.5)));
      bindTex(0, gl.TEXTURE_2D, shadowTex, u.uShadowMap);
      bindTex(1, gl.TEXTURE_CUBE_MAP, envCube, u.uEnvCube);
      if (u.uScene) bindTex(2, gl.TEXTURE_2D, post.behind, u.uScene);
    };

    // 1b. Faint bounce of the product on the plinth: the scene mirrored at the floor, at quarter size.
    const onFloor = !exportMode && config.plinth !== false && config.plinth !== 'shadow' && state.macroPart < 0;
    let mirrorVP = null;
    if (active && onFloor && eye[1] > floorY + 1) {
      const mEye = [eye[0], 2 * floorY - eye[1], eye[2]], mT = [T[0], 2 * floorY - T[1], T[2]];
      const mProj = perspective(fov, w / Math.max(1, h), near, far);
      mProj[8] = -ndcFx; mProj[9] = ndcFy;
      mirrorVP = mul4(mProj, lookAt(mEye, mT, [-up[0], up[1], -up[2]]));
      gl.bindFramebuffer(gl.FRAMEBUFFER, post.mirrorF);
      gl.viewport(0, 0, Math.max(1, w >> 2), Math.max(1, h >> 2));
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawParts(mirrorVP, 'pbr', mm / 8, mEye, studio(mEye));
    }

    // 2. Main pass, multisampled. Export goes straight to the canvas.
    gl.bindFramebuffer(gl.FRAMEBUFFER, active ? post.ms : null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(1, 1, 1, 1); gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    if (active) {
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(bgProg.p); gl.bindVertexArray(emptyVao);
      gl.uniform3fv(bgProg.u.uBgCenter, theme.bgCenter); gl.uniform3fv(bgProg.u.uBgEdge, theme.bgEdge); gl.uniform1f(bgProg.u.uDark, theme.dark ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    }
    gl.enable(gl.DEPTH_TEST);
    if (active && onFloor) drawPlinth(vp, lightVP, mirrorVP, floorY, cDyn, eye);
    else if (active && config.plinth === 'shadow' && state.macroPart < 0) drawGroundShadow(vp, lightVP, floorY, cDyn);

    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    drawParts(vp, 'pbr', mm, eye, studio(eye));
    gl.disable(gl.POLYGON_OFFSET_FILL);
    if (active && state.cut) drawCaps(vp, mm, eye, studio(eye));
    if (exportMode) parts.forEach((p, i) => {
      const lines = exportMesh(p).lines; if (!lines.length || !shown(i)) return;
      const b = buffer(gl.ARRAY_BUFFER, lines);
      drawLines(vp, modelOf(p), b, lines.length / 3, [...oklabNeutralLinear(Math.max(.08, themeL(resolveMat(p.material).L) - .22)), .3]);
      gl.deleteBuffer(b);
    });

    if (active && onFloor) {
      gl.useProgram(contactProg.p);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      const g = shadowGeom, sm = [g.r, 0, 0, 0, 0, g.r, 0, 0, 0, 0, 1, 0, g.x, floorY + 0.15, g.z, 1];
      gl.uniformMatrix4fv(contactProg.u.uMVP, false, mul4(vp, sm));
      gl.uniform1f(contactProg.u.uA, theme.shadow * (1 - state.e));
      gl.bindBuffer(gl.ARRAY_BUFFER, shadowBuf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
      gl.disableVertexAttribArray(0);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }

    // 2b. Clear bodies look at what stands behind them.
    if (active && hasGlass) {
      resolve();
      const bw = Math.max(1, w >> 1), bh = Math.max(1, h >> 1);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, post.colourF); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, post.behindF);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, bw, bh, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, post.behind); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, post.ms); gl.viewport(0, 0, w, h);
      drawParts(vp, 'glass', mm, eye, studio(eye));
    }

    // 3. Post: contact occlusion, bloom, depth of field, tone.
    if (active) {
      resolve();
      const pass = (prog, fbo, pw, ph, set) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, pw, ph); gl.useProgram(prog.p); set(prog.u); gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      const T2 = gl.TEXTURE_2D, hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(emptyVao);
      pass(ssaoProg, post.aoF, hw, hh, u => { bindTex(0, T2, post.depth, u.uDepth); gl.uniform1f(u.uNear, near); gl.uniform1f(u.uFar, far); gl.uniform1f(u.uMm, mm / 2); gl.uniform1f(u.uSize, Renv); });
      pass(ssaoBlurProg, post.aoSoftF, hw, hh, u => bindTex(0, T2, post.ao, u.uAo));
      const bloom = state.bloom ?? (isCinema ? (theme.dark ? .28 : .08) : 0);
      if (bloom > 0) {
        pass(bloomExtractProg, post.bloomAF, qw, qh, u => { bindTex(0, T2, post.colour, u.uScene); gl.uniform1f(u.uThresh, theme.dark ? 1.12 : 1.85); });
        for (let i = 0; i < 2; i++) {
          pass(bloomBlurProg, post.bloomBF, qw, qh, u => { bindTex(0, T2, post.bloomA, u.uTex); gl.uniform2f(u.uDir, 1, 0); });
          pass(bloomBlurProg, post.bloomAF, qw, qh, u => { bindTex(0, T2, post.bloomB, u.uTex); gl.uniform2f(u.uDir, 0, 1); });
        }
      }
      pass(compositeProg, null, w, h, u => {
        bindTex(0, T2, post.colour, u.uScene); bindTex(1, T2, post.depth, u.uDepth); bindTex(2, T2, post.bloomA, u.uBloom); bindTex(3, T2, post.aoSoft, u.uAo);
        gl.uniform1f(u.uNear, near); gl.uniform1f(u.uFar, far); gl.uniform1f(u.uFocusDist, state.focusDist ?? d);
        gl.uniform1f(u.uAperture, state.aperture ?? (state.macroPart >= 0 ? 0.16 : 0));
        gl.uniform1f(u.uBloomAmt, bloom); gl.uniform1f(u.uDark, theme.dark ? 1 : 0);
      });
      gl.bindVertexArray(null);
      gl.enable(gl.DEPTH_TEST);
    }
    readout();
  }

  function pick(cx, cy) {
    if (!gl || !lastVP) return -1;
    const w = canvas.width, h = canvas.height;
    ensurePickBuffer(w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pickFbo);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawParts(lastVP, 'id', h / (2 * Math.tan(lastCam.lens / 2)), lastEye);
    const px = new Uint8Array(4);
    gl.readPixels(Math.round(cx * (w / canvas.clientWidth)), h - 1 - Math.round(cy * (h / canvas.clientHeight)), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return px[0] + px[1] * 256 - 1;
  }

  /* ---- camera L-curve (extends to 11x deep macro zoom!) ---- */

  function monotoneCubic(knots) {
    const n = knots.length, xs = knots.map(k => k[0]), ys = knots.map(k => k[1]);
    const h = [], d = [];
    for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i]); d.push((ys[i + 1] - ys[i]) / h[i]); }
    const m = [d[0]];
    for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
    m.push(d[n - 2]);
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; }
      else {
        const a = m[i] / d[i], b = m[i + 1] / d[i], q = a * a + b * b;
        if (q > 9) { const t = 3 / Math.sqrt(q); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
      }
    }
    return z => {
      let i = 0; while (i < n - 2 && z > xs[i + 1]) i++;
      const t = (z - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
      return ys[i] * (2 * t3 - 3 * t2 + 1) + h[i] * m[i] * (t3 - 2 * t2 + t) + ys[i + 1] * (-2 * t3 + 3 * t2) + h[i] * m[i + 1] * (t3 - t2);
    };
  }
  const phiOf = monotoneCubic([[0, 68], [0.42, 20], [0.58, 7], [0.82, 8], [1, 10]]);
  const kOf = monotoneCubic([[0, 1.0], [0.42, 1.0], [0.58, 0.86], [0.82, 0.28], [1, 0.09]]);

  // What the camera may use: the stage less the header, the dock and what stands on it.
  function freeRect() {
    const cr = stage.getBoundingClientRect();
    if (document.documentElement.classList.contains('td-cinema')) {
      return { top: cr.top, bottom: cr.bottom, left: cr.left, right: cr.right, w: cr.width, h: cr.height, cx: cr.left + cr.width / 2, cy: cr.top + cr.height / 2 };
    }
    const hdr = { bottom: window.FigureHead() }, dock = bar.getBoundingClientRect().top, floor = compact.matches ? mover && (!panel || below.matches) ? dock - mover.room() : dock : (root.querySelector(':scope>.fc') || bar).getBoundingClientRect().top;
    const { left } = cr, aside = pop.classList.contains('is-side') && !pop.hidden && !pop.classList.contains('is-folded'), right = aside ? pop.getBoundingClientRect().left : cr.right, top = Math.max(cr.top, hdr.bottom + (config.notes && !panel ? 20 : 0));
    const bottom = Math.max(top, floor);
    return { top, bottom, left, right, w: right - left, h: bottom - top, cx: (left + right) / 2, cy: (top + bottom) / 2 };
  }

  /* ---- controls a figure brings itself: mechanism, time, linked inputs, labels ---- */

  const { below, compact } = window.FigureChrome(), header = document.querySelector('.stage-header'), partBar = document.createElement('div');
  let mover = null, stepNow = null, controls = null, driveInput = null, driveOut = null, runButton = null, pen = null, panel = null;
  function mountControls() {
    const css = document.createElement('style');
    css.textContent = `
.td-seg{display:contents}.td-bar>button,.td-seg button{flex:1 1 0;min-width:max-content;padding:0 12px}.td-bar>button:first-of-type{box-shadow:none}.td-seg+button{box-shadow:inset 1px 0 0 var(--sep-strong)}.td-seg[hidden]+button{box-shadow:none}
.td-bar>[data-view=reset]{flex:none;min-width:0;padding:0}.td-bar .td-sep{margin-left:0}.td-bar>.td-readout{flex:none;box-shadow:none;cursor:pointer}.td-readout b,.td-readout i{font:inherit}.td-readout i{white-space:pre}
.is-compact .td-bar :is([data-view=above],[data-view=eye],.td-sep,.td-readout i,[data-e="0"],.td-apart),.is-compact .part-on .td-bar :is([data-view=macro],[data-view=parts]){display:none}.is-compact .td-bar>.td-readout{order:-1;font:500 13px/16px var(--font);color:var(--ink-3)}.is-compact .td-bar>.td-readout.is-macro{background:none}.is-compact .td-bar>button,.is-compact .td-seg button{flex:1 0 auto;min-width:52px;padding:0 13px}.is-compact .td-bar>[data-view=reset]{flex:1 0 52px}
.td-more{position:fixed;bottom:0;z-index:11;width:44px;height:calc(var(--dock) - 1px);pointer-events:none;display:grid;place-items:center end;color:var(--ink-2);background:linear-gradient(to right,transparent,var(--surface) 72%);transition:opacity 140ms var(--ease-out)}.td-more svg{width:16px;height:16px;margin-right:4px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}.td-more.is-left{transform:scaleX(-1);left:0}.td-more.is-off{opacity:0}
.td-name{position:absolute;z-index:4;pointer-events:none;padding:5px 9px;border-radius:var(--r-control);background:var(--glass-dense);-webkit-backdrop-filter:var(--frost);backdrop-filter:var(--frost);box-shadow:inset 0 0 0 1px var(--edge);font:500 12px/16px var(--font);color:var(--ink-1);white-space:nowrap;opacity:0;transition:opacity 120ms var(--ease-out)}.td-name.is-on{opacity:1}
.td-popover.is-growing{overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end}
.td-popover.is-growing .td-pop-actions{order:9;margin-top:auto;flex:none}.td-popover.is-growing .td-pop-head{order:-1;flex:none}
.td-popover.is-growing .td-pop-body{flex:0 1 auto;min-height:0;overflow:hidden;margin-bottom:auto}
.td-cinema .td-name,.td-cinema .td-overlay{display:none!important}
.td-overlay{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}.td-overlay .pl-mark{pointer-events:auto}
.td-bar.is-few>.td-readout{order:-1;flex:1 1 0;justify-content:flex-start;padding-left:28px}.td-bar.is-few :is(.td-seg button,button:not([data-view=reset],.td-readout)){flex:0 0 160px}.is-compact .td-bar.is-few :is(.td-seg button,button:not([data-view=reset],.td-readout)){flex:1 0 auto}.is-compact .td-bar.is-few>.td-readout{flex:1 0 auto;justify-content:center;padding-left:13px}
.td-bar.is-tight>:is([data-view=above],[data-view=eye]),.has-panel .td-bar>:is([data-view=above],[data-view=eye]),.td-bar.is-tighter>.td-apart{display:none}`;
    document.head.append(css);
    // What concerns the page as a whole stands in the header; the dock keeps to the views.
    const tools = Object.assign(document.createElement('div'), { className: 'stage-tools' }), save = Object.assign(document.createElement('button'), { type: 'button', className: 'theme-toggle td-save', title: 'Save as picture', innerHTML: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7 10.5 5 5 5-5"/><path d="M5 20h14"/></svg>' }), toggle = document.querySelector('.stage-header .theme-toggle');
    save.setAttribute('aria-label', 'Save as picture'); save.addEventListener('click', () => toggleExportMenu(save)); (document.querySelector('.stage-header') || root).append(tools); tools.append(...[save, toggle].filter(Boolean));
    // The selected part has its controls in the header, once: beside the tools, or on a phone in their place with its name.
    const icon = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
    partBar.className = 'stage-part'; partBar.setAttribute('role', 'group'); partBar.setAttribute('aria-label', 'Selected part');
    const name = Object.assign(document.createElement('button'), { type: 'button', className: 'part-name', innerHTML: '<b></b><i></i>' + icon('m4 6.2 4 4 4-4') }); name.addEventListener('click', () => foldCard()); partBar.append(name);
    for (const [act, name, d, run] of [['macro', 'Zoom to the part', 'M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9M10.4 10.4 14 14M7 5v4M5 7h4', () => setMacro(state.macroPart >= 0 ? -1 : state.openPart)], ['prev', 'Previous part', 'm10 3-5 5 5 5', () => api.open(state.openPart - 1)], ['next', 'Next part', 'm6 3 5 5-5 5', () => api.open(state.openPart + 1)], ['close', 'Close the part', 'm4 4 8 8M12 4l-8 8', () => api.open(null)]]) {
      const b = Object.assign(document.createElement('button'), { type: 'button', innerHTML: icon(d), title: name }); b.dataset.act = act; b.setAttribute('aria-label', name); b.addEventListener('click', () => { bumpInput(); run(); }); partBar.append(b);
    }
    const m = config.mechanism, before = apart.el;
    if (config.panel) panel = api._panel = window.FigurePanel(root, config.panel, { steps: m?.steps, notes: config.notes, wake: requestRender, reach, loop, go: goStep });
    let cell = null, cellMarks = null; const wantsRun = m?.cycle || config.tick;
    if (panel) { if (m || config.tick) ({ input: driveInput, out: driveOut, run: runButton } = panel.driver(m?.travel || m?.label || '', !!wantsRun, !!m)); }
    else {
      if (m) ({ el: cell, input: driveInput, out: driveOut, marks: cellMarks } = window.FigureSlider(m.travel || m.label || 'Move', { min: 0, max: 100 }));
      if (wantsRun) runButton = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Run' });
    }
    if (driveInput) {
      driveInput.classList.add('td-drive'); driveInput.style.setProperty('--p', '0%');
      driveInput.addEventListener('input', () => { bumpInput(); if (state.running && m.cycle) api.run(false); state.drive.on = false; state.drive.v = 0; let q = Math.min(driveInput.valueAsNumber / 100, reach()); q = window.FigureSteps(m.steps).find(k => Math.abs(k.at - q) < .012 && k.at <= reach())?.at ?? q; state.drive.wrap = null; state.drive.to = m.slider ? q : 0; applyDrive(q); requestRender(); });
    }
    if (runButton) { runButton.setAttribute('aria-pressed', 'false'); runButton.addEventListener('click', () => { bumpInput(); api.run(!state.running); }); if (config.run && !reducedMotion.matches) api.run(true); }
    const steps = m?.steps, onChange = () => { bumpInput(); config.onInput?.(api.values, api); if (m) { if (state.drive.q > reach()) driveTo(reach(), 1.6); applyDrive(state.drive.q); } requestRender(); };
    if (config.inputs || config.notes || config.caption || steps) {
      controls = window.FigureControls(root, { inputs: config.inputs, notes: panel ? null : config.notes, caption: !!(config.caption || steps), onChange, into: panel?.el });
      Object.assign(api, { values: controls.values }); config.onInput?.(controls.values, api);
    }
    panel?.fill(controls?.el);
    // On a phone everything about the mechanism and the part stands above the dock, and the dock holds the views alone.
    const shelf = Object.assign(document.createElement('div'), { className: 'td-shelf' }), row = Object.assign(document.createElement('div'), { className: 'fp-drive' + (wantsRun ? '' : ' no-run') }), strip = panel ? null : controls?.el, seq = !panel && cell && window.FigureSteps(steps);
    if (seq?.length > 1) { const step = window.FigureStepper(goStep), marks = cellMarks(seq.map(k => k.at)); row.append(step.el); stepNow = q => { const end = reach(); step.set(seq, q, end, loop); [...marks].forEach((k, i) => k.classList.toggle('is-off', seq[i].at > end + 1e-4)); }; }
    if (runButton && !panel) runButton.classList.add('fp-run'); mover = panel || window.FigureMove(shelf);
    const seat = () => {
      const small = compact.matches; pop.classList.toggle('is-row', small); pop.classList.toggle('is-side', small && !below.matches && !panel); if (small) pop.style.left = pop.style.top = '';
      (small ? panel ? panel.el : below.matches ? shelf : root : stage).append(pop);
      if (!panel) {
        const inRow = small || stepNow, own = [runButton, cell].filter(Boolean); if (inRow) row.prepend(...own); else before.before(...own);
        if (small) { shelf.append(...[strip, row.children.length && row].filter(Boolean)); root.append(shelf); } else { shelf.remove(); if (strip) { if (stepNow) strip.append(row); root.append(strip); } }
      }
      if (header) (small ? header : tools).prepend(partBar); if (small) header?.append(partBar);
      if (state.openPart >= 0) popHtml(state.openPart); partState(); if (!small) panel?.part(false); glide = null; fitBar(); requestRender();
    };
    seat(); compact.addEventListener('change', seat); below.addEventListener('change', seat);
    for (const side of ['is-left', 'is-right']) { const e = Object.assign(document.createElement('span'), { className: 'td-more is-off ' + side, innerHTML: icon('m6 3 5 5-5 5') }); e.setAttribute('aria-hidden', 'true'); root.append(e); }
    bar.addEventListener('scroll', more); bar.addEventListener('click', e => e.target.closest('button')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' }));
    if (config.overlay && window.Plane) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'td-overlay'); canvas.after(svg);
      pen = window.Plane.on(svg, reducedMotion);
      for (const op of ['plot', 'graph', 'bars', 'lanes', 'network', 'field', 'streams', 'iso']) pen[op] = () => { throw new Error(`p.${op} is a second view and would lie over the object: draw it in panel: { draw(p, v, q) { ... } }`); };
    }
  }
  function updateWords() {
    const q = config.mechanism ? state.drive.q : state.time, steps = config.mechanism?.steps;
    controls?.say(config.caption ? config.caption(controls.values, q) : steps ? (steps.filter(k => k.at <= q + 1e-6).pop() || steps[0]).label : '');
    stepNow?.(q); if (panel?.update(api.values, q, state.time)) requestRender();
    if (!pen || !lastVP || isCinema) return;
    const clear = state.macroPart < 0; pen.svg.style.opacity = clear ? 1 : 0; pen.svg.style.transition = 'opacity 200ms'; if (!clear) return; // up close the object needs the room
    const W = stage.clientWidth, H = stage.clientHeight, fr = lastFree, sr = stage.getBoundingClientRect();
    const at = (p, part) => { const m = part == null ? null : modelOf(parts[part] || parts.find(k => k.name === part)), v = xformPoint(lastVP, m ? xformPoint(m, p) : p); return [(v[0] * .5 + .5) * W, (.5 - v[1] * .5) * H]; };
    at.free = { x: fr.left - sr.left, y: fr.top - sr.top, w: fr.w, h: fr.h };
    if (pen.draw(W, H, state.time, p => config.overlay(p, at, api.values, q))) requestRender();
  }

  // The stage stays free of writing. Pointing at a part tells its name, nothing else does.
  const nameTag = Object.assign(document.createElement('div'), { className: 'td-name' }), canPoint = matchMedia('(hover:hover) and (pointer:fine)'); nameTag.setAttribute('aria-hidden', 'true'); stage.append(nameTag);
  function tellName(i, x = 0, y = 0) {
    const on = i >= 0 && i !== state.openPart && !state.dragging && canPoint.matches && !isCinema && parts[i].label !== false; nameTag.classList.toggle('is-on', on); if (!on) return;
    nameTag.textContent = partLabel(i); nameTag.style.left = Math.min(x + 14, stage.clientWidth - nameTag.offsetWidth - 12) + 'px'; nameTag.style.top = Math.max(y - 34, (lastFree?.top || 0) - stage.getBoundingClientRect().top + 8) + 'px';
  }

  /* ---- frame loop ---- */

  const fitCache = new Map();
  let rafId = 0, lastT = 0, frameTotal = 0, popHideT = 0;
  const perfBuf = [];
  function requestRender() { if (!gl || rafId) return; rafId = requestAnimationFrame(frame); }
  function frame(t) {
    rafId = 0;
    const prevT = lastT, dt = Math.min(0.05, lastT ? (t - lastT) / 1000 : 0.016);
    lastT = t;
    const moving = step(dt);
    if (state.pickPending) { doPick(state.pickPending); state.pickPending = null; }
    if (moving && t - prevT < 100) govern(t - prevT);
    const t0 = performance.now();
    render();
    frameTotal++;
    perfBuf.push(performance.now() - t0);
    if (perfBuf.length > 240) perfBuf.shift();
    updatePopover(); updateWords();
    if (moving) requestRender();
    else if (state.idleEnabled && config.spin !== false && !held() && !state.running && !state.cut && !state.spinTimer && state.openPart < 0 && state.macroPart < 0 && !reducedMotion.matches) {
      const wait = 3050 - (performance.now() - state.lastInput);
      if (wait > 0) state.spinTimer = setTimeout(() => { state.spinTimer = 0; requestRender(); }, wait);
    }
  }
  // A slow GPU gets fewer pixels, not fewer frames.
  const pace = [];
  function govern(ms) {
    pace.push(ms); if (pace.length < 24) return;
    const mid = pace.sort((a, b) => a - b)[12]; pace.length = 0;
    if (mid > 24 && state.quality > .5) { state.quality = Math.max(.5, state.quality * .8); resize(); }
  }
  // The camera goes to the free room in the time and on the curve of the bar and the panel, so that nothing jumps.
  let glide = null, way = null; const EDGES = ['top', 'bottom', 'left', 'right'];
  function follow() {
    if (isCinema) return false; const r = freeRect(), now = performance.now(); if (!glide || reducedMotion.matches) { glide = r; way = null; return false; }
    if (EDGES.some(k => Math.abs((way ? way.to : glide)[k] - r[k]) > .5)) way = { from: { ...glide }, to: r, t0: now }; if (!way) return false;
    const u = Math.min(1, (now - way.t0) / 200), e = 1 - (1 - u) ** 5; for (const k of EDGES) glide[k] = mix(way.from[k], way.to[k], e);
    Object.assign(glide, { w: glide.right - glide.left, h: glide.bottom - glide.top, cx: (glide.left + glide.right) / 2, cy: (glide.top + glide.bottom) / 2 }); if (u >= 1) way = null; return true;
  }
  addEventListener('resize', () => { glide = null; });
  function step(dt) {
    let moving = behave(dt);
    const rm = reducedMotion.matches;
    if (follow()) moving = true;
    if (rm) { state.z = state.zTarget; state.yaw = state.yawTarget; state.tilt = state.tiltTarget; }
    const dz = state.zTarget - state.z;
    if (Math.abs(dz) > 0.0005 && performance.now() - focusT0 > focusDur) { state.z += dz * (1 - Math.exp(-dt / 0.12)); moving = true; }
    else if (performance.now() - focusT0 > focusDur) state.z = state.zTarget;
    const aside = state.macroPart >= 0 && !compact.matches && !isCinema && !pop.hidden ? (popPos.side?.[0] === 'l' ? -1 : 1) * roomFor() : 0, ds = aside - state.shift;
    if (Math.abs(ds) > .5 && !rm) { state.shift += ds * (1 - Math.exp(-dt / .12)); moving = true; } else state.shift = aside;
    const dy = state.yawTarget - state.yaw;
    if (Math.abs(dy) > 0.0005 && !state.dragging) { state.yaw += dy * (1 - Math.exp(-dt / 0.15)); moving = true; }
    else if (!state.dragging) state.yaw = state.yawTarget;
    if (!rm && Math.abs(state.yawVel) > 0.01) {
      state.yaw = limitYaw(state.yaw + state.yawVel * dt); state.yawTarget = state.yaw;
      state.yawVel *= Math.exp(-dt / 0.35); moving = true;
    }
    const dtil = state.tiltTarget - state.tilt;
    if (Math.abs(dtil) > 0.001 && !state.dragging && performance.now() - focusT0 > focusDur) { state.tilt += dtil * (1 - Math.exp(-dt / 0.15)); moving = true; }
    else if (!state.dragging && performance.now() - focusT0 > focusDur) state.tilt = state.tiltTarget;
    if (!rm && Math.abs(state.tiltVel) > 0.5) {
      state.tilt = Math.max(-60, Math.min(60, state.tilt + state.tiltVel * dt));
      state.tiltTarget = state.tilt; state.tiltVel *= Math.exp(-dt / 0.35); moving = true;
    }
    if (state.eAnim) {
      const an = state.eAnim;
      const p = Math.min(1, (performance.now() - an.t0) / an.dur);
      state.e = mix(an.from, an.to, rm ? 1 : expoOut(p));
      if (config.axial && state.macroPart < 0 && !state.dragging && !held()) state.yaw = state.yawTarget = homeYaw(state.e);
      if (p < 1 && !rm) moving = true; else state.eAnim = null;
    }
    const idle = state.idleEnabled && config.spin !== false && !held() && !state.drive.to && !state.running && !state.cut && performance.now() - state.lastInput > 3000;
    if (idle && state.openPart < 0 && state.macroPart < 0 && !state.dragging && !rm) {
      state.spinRamp = Math.min(1, state.spinRamp + dt);
      state.yaw += (8 * Math.PI / 180) * state.spinRamp * dt;
      state.yawTarget = state.yaw;
      moving = true;
    } else state.spinRamp = 0;
    return moving;
  }

  const limitYaw = y => config.turn == null ? y : Math.max(DEFAULT_YAW - config.turn * Math.PI / 180, Math.min(DEFAULT_YAW + config.turn * Math.PI / 180, y));
  function bumpInput() { state.lastInput = performance.now(); state.spinRamp = 0; clearTimeout(state.spinTimer); state.spinTimer = 0; }

  /* ---- picking + popover ---- */

  function doPick(pt) {
    const i = pick(pt.x, pt.y);
    tellName(i, pt.x, pt.y); if (i !== state.hoverPart) { state.hoverPart = i; canvas.style.cursor = i >= 0 ? 'pointer' : 'grab'; requestRender(); }
  }

  function partScreenBBox(i) {
    if (!lastVP) return null;
    const p = parts[i];
    const m = modelOf(p);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let d = 0; d < 2; d++) {
      const q = xformPoint(lastVP, xformPoint(m, [a ? p.localMin[0] : p.localMax[0], b ? p.localMin[1] : p.localMax[1], d ? p.localMin[2] : p.localMax[2]]));
      const sx = (q[0] * 0.5 + 0.5) * canvas.clientWidth;
      const sy = (1 - (q[1] * 0.5 + 0.5)) * canvas.clientHeight;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy);
      x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
    }
    const r = stage.getBoundingClientRect();
    return { x0: x0 + r.left, y0: y0 + r.top, x1: x1 + r.left, y1: y1 + r.top };
  }

  let folded = false; // the text of a part, kept from part to part
  const foldCard = () => { bumpInput(); const change = () => { folded = !folded; partState(); }; if (compact.matches) mover.move(change); else { const was = pop.offsetHeight; change(); growPopover(was); } updatePopover(); requestRender(); };
  function popHtml(i) {
    const p = parts[i], hide = masked(i), small = compact.matches, had = pop.contains(document.activeElement);
    pop.innerHTML =
      (small ? '' : `<div class="td-pop-head"><h3>${esc(partLabel(i))}</h3><span class="td-pop-pos">${i + 1} / ${parts.length}</span><button type="button" class="td-fold" aria-label="About ${esc(partLabel(i))}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6.2 4 4 4-4"/></svg></button></div>`) +
      (hide
        ? '<p class="td-pop-job">What is this part for? Say it, then reveal.</p>'
        : `<div class="td-pop-body"><p class="td-pop-job">${esc(p.job)}</p>` +
          (p.specs?.length ? `<dl class="td-specs">${p.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(specOf(v))}</dd></div>`).join('')}</dl>` : '') + '</div>') +
      (hide ? '<div class="td-pop-actions"><button type="button" class="td-reveal" data-reveal>Reveal</button></div>' : '');
    if (hide) pop.querySelector('[data-reveal]').addEventListener('click', () => api.reveal(i));
    pop.querySelector('.td-pop-head')?.addEventListener('click', foldCard); if (had) pop.querySelector('button')?.focus({ preventScroll: true });
  }
  // What a selected part changes around it: the bar, the fold of its text, the views of the panel.
  function partState() {
    const i = state.openPart, on = i >= 0; header?.classList.toggle('is-part', on); root.classList.toggle('part-on', on); pop.classList.toggle('is-folded', folded); if (compact.matches) panel?.part(on);
    for (const b of [pop.querySelector('.td-fold'), partBar.querySelector('.part-name')]) b?.setAttribute('aria-expanded', String(!folded)); if (!partBar.children.length) return;
    const b = k => partBar.querySelector(`[data-act=${k}]`), [name, pos] = partBar.querySelector('.part-name').children; if (on) { name.textContent = partLabel(i); pos.textContent = `${i + 1} / ${parts.length}`; }
    b('macro').setAttribute('aria-pressed', String(state.macroPart >= 0)); window.FigureEnds(b('prev'), b('next'), i <= 0, i >= parts.length - 1); more();
  }
  // The card grows from the question to the answer; the button row travels with its lower edge.
  function growPopover(from) {
    const to = pop.offsetHeight;
    if (reducedMotion.matches || !from || from === to) return;
    const ease = 'cubic-bezier(0.23,1,0.32,1)', opt = { duration: 260, easing: ease };
    const box = pop.animate([{ height: from + 'px' }, { height: to + 'px' }], opt);
    pop.style.height = 'auto'; pop.classList.add('is-growing');
    if (!folded) pop.querySelector('.td-pop-body')?.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { ...opt, delay: 40, fill: 'backwards' });
    const follow = () => { updatePopover(); if (box.playState === 'running' || box.playState === 'paused') requestAnimationFrame(follow); };
    follow();
    box.finished.catch(() => {}).then(() => { pop.style.height = ''; pop.classList.remove('is-growing'); updatePopover(); });
  }


  function refreshOpen(grow = false) {
    const before = compact.matches ? 0 : pop.offsetHeight;
    syncList();
    const i = state.openPart;
    if (i < 0) return;
    popHtml(i); if (grow) growPopover(before); updatePopover(); announce(i);
    requestRender();
  }
  function setRecall(on) {
    recall.on = !!on; recall.revealed.clear();
    const b = bar.querySelector('[data-view="recall"]');
    if (b) b.setAttribute('aria-pressed', String(recall.on));
    refreshOpen();
  }

  const popPos = { x: 0, y: 0, side: null };
  let cardScale = 1;
  const popSize = () => { const r = pop.style.height ? parseFloat(getComputedStyle(pop).height) : pop.offsetHeight; return [(pop.offsetWidth || 268) * cardScale, (r || 160) * cardScale]; };
  function updatePopover() {
    if (state.openPart < 0 || pop.hidden || compact.matches) return;
    const bb = partScreenBBox(state.openPart);
    if (!bb) return;
    const [pw, ph] = popSize();
    const fr = lastFree || { top: 8, bottom: innerHeight - 8, left: 8, right: innerWidth - 8 };
    const pc = [(bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2];
    const all = places(state.openPart), tgt = { ...(all[popPos.side] || all.rb || all.right) };
    if (popPos.glide > .01 && !reducedMotion.matches) { popPos.glide *= .8; tgt.x = mix(tgt.x, popPos.x, .8); tgt.y = mix(tgt.y, popPos.y, .8); if (popPos.glide > .01) requestRender(); }
    popPos.x = tgt.x; popPos.y = tgt.y;
    const sr = stage.getBoundingClientRect();
    pop.style.left = (popPos.x - sr.left) / cardScale + 'px';
    pop.style.top = (popPos.y - sr.top) / cardScale + 'px';
    const rx1 = popPos.x + pw, ry1 = popPos.y + ph;
    const aax = state.macroPart >= 0 ? fr.cx : Math.max(bb.x0, Math.min(pc[0], bb.x1));
    const aay = state.macroPart >= 0 ? fr.cy : Math.max(bb.y0, Math.min(pc[1], bb.y1));
    const bbx = Math.max(popPos.x, Math.min(aax, rx1)), bby = Math.max(popPos.y, Math.min(aay, ry1));
    leaderLine.setAttribute('x1', aax - sr.left); leaderLine.setAttribute('y1', aay - sr.top);
    leaderLine.setAttribute('x2', bbx - sr.left); leaderLine.setAttribute('y2', bby - sr.top);
    leaderLine.setAttribute('visibility', state.macroPart >= 0 ? 'hidden' : 'visible');
  }

  // Places for the card: beside the open part, or a corner of the stage. Up close only the corners.
  function places(i) {
    const fr = lastFree || { top: 8, bottom: innerHeight - 8, left: 8, right: innerWidth - 8 }, [pw, ph] = popSize(), in16 = (x, y) => ({ x: Math.max(fr.left + 16, Math.min(x, fr.right - 16 - pw)), y: Math.max(fr.top + 16, Math.min(y, fr.bottom - 16 - ph)) });
    const corner = { rb: { x: fr.right - 24 - pw, y: fr.bottom - 24 - ph }, lb: { x: fr.left + 24, y: fr.bottom - 24 - ph }, rt: { x: fr.right - 24 - pw, y: fr.top + 24 }, lt: { x: fr.left + 24, y: fr.top + 24 } }; if (state.macroPart >= 0) return corner;
    const bb = partScreenBBox(i), cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2, side = { right: in16(bb.x1 + 28, cy - ph / 2), left: in16(bb.x0 - 28 - pw, cy - ph / 2), above: in16(cx - pw / 2, bb.y0 - 28 - ph), below: in16(cx - pw / 2, bb.y1 + 28) };
    return axis === 'horizontal' ? { above: side.above, below: side.below, right: side.right, left: side.left, ...corner } : { ...side, ...corner };
  }
  // The place where the card hides the least; the open part counts most. The view is drawn once as it will be, and read back.
  function quietPlace(i) {
    if (!gl || isCinema || compact.matches) return state.macroPart >= 0 ? 'rb' : 'right';
    const s = { z: state.z, tilt: state.tilt, yaw: state.yaw, e: state.e, cut: state.cut, shift: state.shift }, spreads = parts.map(p => p.spread), t = focusT0, at = TAnim.slice(), w = state.sweep;
    Object.assign(state, { z: state.zTarget, tilt: state.tiltTarget, yaw: state.yawTarget, e: state.eAnim ? state.eAnim.to : s.e, cut: w ? w.keep ? [...w.n, w.to] : null : s.cut, shift: 0 }); parts.forEach(p => { p.spread = p.spreadTo; }); focusT0 = 0;
    render(); pick(0, 0); const W = canvas.width, H = canvas.height, k = W / canvas.clientWidth, px = new Uint8Array(W * H * 4), sr = stage.getBoundingClientRect(), [pw, ph] = popSize(), all = places(i), macro = state.macroPart >= 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, pickFbo); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    Object.assign(state, s); parts.forEach((p, j) => { p.spread = spreads[j]; }); focusT0 = t; for (let q = 0; q < 3; q++) TAnim[q] = at[q];
    const hides = (c, n) => { const x0 = all[c].x - sr.left + (macro ? (c[0] === 'l' ? -1 : 1) * roomFor() : 0), y0 = all[c].y - sr.top;
      for (let x = 4; x < pw; x += 8) for (let y = 4; y < ph; y += 8) { const X = Math.round((x0 + x) * k), Y = H - 1 - Math.round((y0 + y) * k), o = (Y * W + X) * 4; if (X < 0 || X >= W || Y < 0 || Y >= H) continue; const id = px[o] + px[o + 1] * 256; if (id) n += id - 1 === i && !macro ? 10 : 1; } return n; };
    return Object.keys(all).map((c, j) => [c, hides(c, macro ? 0 : j > 3 ? 14 : j * 2)]).reduce((a, b) => b[1] < a[1] - (macro ? 12 : 0) ? b : a)[0];
  }
  const roomFor = () => stage.clientWidth < 1100 ? 150 : 0; // in a narrow stage the detail moves away from the card by this much

  function announce(i) { live.textContent = i < 0 ? 'All parts' : spoken(i); }

  // A prepared view held the camera: hand it back to the page, and travel from there.
  function letCameraGo() {
    const c = state.cam; if (!Object.keys(c).length) return;
    if (c.target) c.target.forEach((v, k) => { TAnim[k] = v; }); if (c.pitch != null) state.tilt = c.pitch - phiOf(state.z);
    state.cam = {}; state.macroDist = null; state.tiltTarget = config.tilt || 0; state.zTarget = homeView;
    focusFrom = [...TAnim, state.tilt, state.z, lastCam?.d]; focusDur = 520; focusT0 = reducedMotion.matches ? 0 : performance.now();
  }
  function setMacro(i) { if (compact.matches && mover && !isCinema) mover.move(() => zoomPart(i)); else zoomPart(i); }
  // Macro without a chosen part opens on the one that explains the object: config.hero, else the first with a macro view.
  const heroPart = () => Math.max(0, config.hero ? partIndex(config.hero) : parts.findIndex(p => p.macro));
  // macro.together: some parts explain each other only in place. The figure closes for that view and opens again afterwards.
  let gathered = false;
  function gather(on) { if (on && !gathered && state.e > .5) { gathered = true; api.setExploded(false); } else if (!on && gathered) { gathered = false; api.setExploded(true); } }
  function zoomPart(i) {
    letCameraGo();
    const macroBtn = bar.querySelector('[data-view="macro"]');
    if (i == null || i < 0 || i >= parts.length) {
      state.macroPart = -1; gather(false);
      state.macroDist = null;
      if (config.axial) state.yawTarget = homeYaw(state.e);
      state.zTarget = homeView;
      state.tiltTarget = config.tilt || 0;
      focusFrom = [...TAnim, state.tilt, state.z, lastCam?.d];
      focusDur = 520; focusT0 = reducedMotion.matches ? 0 : performance.now();
      if (macroBtn) macroBtn.setAttribute('aria-pressed', 'false');
      partState(); requestRender(); return;
    }
    state.macroPart = i;
    state.openPart = i; makeRoom(i);
    const p = parts[i];
    // Long parts are studied at their girth, not from as far away as their length asks.
    const ext = [0, 1, 2].map(k => p.localMax[k] - p.localMin[k]).sort((a, b) => a - b), sz = Math.min(ext[2], Math.max(ext[1] * 2.1, ext[2] * .3));
    const m = p.macro || {}; gather(!!m.together);
    state.yawVel = state.tiltVel = 0;
    state.macroDist = m.dist != null ? m.dist : sz * 2.7 * (config.macroScale || 1);
    if (m.include && compact.matches && !isCinema) { const f = freeRect(); state.macroDist *= Math.min(1.7, Math.max(1, 1.2 * f.h / f.w)); } // a narrow stage steps back until the neighbours are in the picture
    if (m.yaw != null) {
      const delta = m.yaw * Math.PI / 180 - state.yaw;
      state.yawTarget = state.yaw + Math.atan2(Math.sin(delta), Math.cos(delta));
    }
    if (m.pitch != null) state.tiltTarget = m.pitch - phiOf(0.88);
    state.zTarget = 0.88;
    focusFrom = [...TAnim, state.tilt, state.z, lastCam?.d];
    focusDur = 620; focusT0 = reducedMotion.matches ? 0 : performance.now();
    popHtml(i); pop.hidden = false; partState(); popPos.side = quietPlace(i); updatePopover(); announce(i);
    requestAnimationFrame(() => pop.classList.add('is-open'));
    if (macroBtn) macroBtn.setAttribute('aria-pressed', 'true');
    requestRender();
  }

  // How much of a part the eye reaches, by counting its pixels in the picking picture.
  function visibleShare(i) {
    if (!gl || !lastVP) return 1; pick(0, 0); const w = canvas.width, h = canvas.height, px = new Uint8Array(w * h * 4); let n = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, pickFbo); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (let k = 0; k < px.length; k += 16) if (px[k] === ((i + 1) & 255) && px[k + 1] === (i + 1) >> 8) n += 4;
    const b = partScreenBBox(i), q = canvas.width / canvas.clientWidth; return n / Math.max(1, (b.x1 - b.x0) * (b.y1 - b.y0) * q * q);
  }
  function setOpen(i) { if (compact.matches && mover && !isCinema) mover.move(() => openPart(i)); else openPart(i); }
  function openPart(i) {
    // A part that sits inside the closed object is no use to look at: cut it open, or take it apart.
    if (i >= 0 && !state.cut && separation() < .05 && visibleShare(i) < .03) { if (sections.length) api.setSection(0); else if (config.explode !== false) api.setExploded(true); }
    state.openPart = i; makeRoom(i);
    if (i < 0) {
      if (state.macroPart >= 0) {
        state.zTarget = homeView; state.tiltTarget = config.tilt || 0;
        if (config.axial) state.yawTarget = homeYaw(state.e);
      }
      state.macroPart = -1; state.macroDist = null; gather(false);
      const mb = bar.querySelector('[data-view="macro"]'); if (mb) mb.setAttribute('aria-pressed', 'false');
      focusFrom = [...TAnim, state.tilt, state.z, lastCam?.d];
      focusDur = 440; focusT0 = reducedMotion.matches ? 0 : performance.now();
      pop.classList.remove('is-open');
      clearTimeout(popHideT);
      const away = () => { pop.hidden = true; leaderLine.setAttribute('visibility', 'hidden'); }; if (compact.matches) away(); else popHideT = setTimeout(away, 130);
      announce(-1);
    } else {
      clearTimeout(popHideT);
      if (state.macroPart >= 0 && state.macroPart !== i) { setMacro(i); return; }
      focusFrom = [...TAnim, state.tilt, state.z, lastCam?.d];
      focusDur = 440; focusT0 = reducedMotion.matches ? 0 : performance.now();
      popHtml(i); pop.hidden = false; partState(); popPos.side = quietPlace(i); popPos.glide = pop.classList.contains('is-open') ? 1 : 0; updatePopover(); announce(i);
      requestAnimationFrame(() => pop.classList.add('is-open'));
    }
    partState(); readout();
    requestRender();
  }

  // A value on the card may be a function of what is set: specs: [['Opening', (values, q) => '8 mm']].
  const specOf = v => typeof v === 'function' ? v(api.values, state.drive.q) : v;
  function readout() {
    const specs = parts[state.openPart]?.specs; if (specs?.some(k => typeof k[1] === 'function')) pop.querySelectorAll('.td-specs dd').forEach((dd, k) => { const t = specOf(specs[k][1]); if (dd.textContent !== t) dd.textContent = t; });
    const mag = lastCam ? lastCam.mag : 1;
    const percent = Math.round(state.e * 100);
    if (spread.valueAsNumber !== percent) spread.valueAsNumber = percent;
    if (spread.style.getPropertyValue('--p') !== `${percent}%`) { spread.style.setProperty('--p', `${percent}%`); apart.out.textContent = `${percent} %`; }
    bar.querySelector('.td-readout').classList.toggle('is-macro', state.macroPart >= 0);
    const partTxt = `${parts.length} parts`;
    if (driveOut) driveOut.textContent = config.mechanism?.readout?.(state.drive.q, api.values) || '';
    const mech = !panel && config.readout ? config.readout(api.values, config.mechanism ? state.drive.q : state.time) : '';
    const text = mech || partTxt, more = mech ? '' : ` · ${mag.toFixed(1)}×`, out = bar.querySelector('.td-readout');
    if (out.textContent !== text + more) { out.children[0].textContent = text; out.children[1].textContent = more; if (text.length > widest) { widest = text.length; fitBar(); } }
  }

  /* ---- input ---- */

  const pointers = new Map();
  let dragMoved = 0, lastPinch = 0, velSamples = [];
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    state.cam = {};
    if (pointers.size === 1) { grip(e); state.dragging = true; dragMoved = 0; velSamples = []; canvas.classList.add('dragging'); }
    bumpInput();
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) { state.pickPending = { x: e.offsetX, y: e.offsetY }; requestRender(); return; }
    const prev = pointers.get(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    bumpInput();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (lastPinch) state.zTarget = Math.max(0, Math.min(1, state.zTarget + (d - lastPinch) * 0.0015));
      lastPinch = d; return;
    }
    if (state.drive.held) return;
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
    dragMoved += Math.abs(dx) + Math.abs(dy);
    const dyaw = -dx * 0.35 * Math.PI / 180;
    state.yaw = limitYaw(state.yaw + dyaw); state.yawTarget = state.yaw;
    const dtilt = Math.max(-60, Math.min(60, state.tilt + dy * 0.3)) - state.tilt;
    state.tilt += dtilt; state.tiltTarget = state.tilt;
    velSamples.push([performance.now(), dyaw, dtilt]);
    if (velSamples.length > 6) velSamples.shift();
    requestRender();
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinch = 0;
    if (pointers.size === 0 && state.dragging) {
      state.dragging = false; canvas.classList.remove('dragging');
      const now = performance.now(), recent = velSamples.filter(([t]) => now - t < 90);
      if (!reducedMotion.matches && dragMoved > 4 && recent.length > 1) {
        const span = (now - recent[0][0]) / 1000;
        if (span > 0) { state.yawVel = recent.reduce((s, [, d]) => s + d, 0) / span; state.tiltVel = recent.reduce((s, [, , d]) => s + d, 0) / span; }
      }
      if (letGo()) { /* the hold was the action */ }
      else if (dragMoved <= 4) { const i = pick(e.offsetX, e.offsetY); api.open(i >= 0 ? i : null); }
      requestRender();
    }
    bumpInput();
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); letGo(); state.dragging = false; canvas.classList.remove('dragging'); });
  canvas.addEventListener('dblclick', e => { const i = pick(e.offsetX, e.offsetY); if (i >= 0) setMacro(state.macroPart === i ? -1 : i); });
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); bumpInput();
    state.macroDist = null; state.cam = {};
    const mode = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    state.zTarget = Math.max(0, Math.min(1, state.zTarget + e.deltaY * mode * 0.0014));
    requestRender();
  }, { passive: false });

  document.addEventListener('keydown', e => {
    const tag = e.target.tagName;
    if (tag === 'TEXTAREA' || (tag === 'INPUT' && !(e.target.type === 'range' && /^[?rmzecp]$/i.test(e.key))) || e.target.isContentEditable) return;
    const key = e.key;
    if (driveKey(e, true)) return;
    if ((key === 'c' || key === 'C') && sections.length && !e.metaKey && !e.ctrlKey) { api.setSection(!state.cut); bumpInput(); e.preventDefault(); return; }
    if (key === 'ArrowLeft' || key === 'ArrowRight') { state.yawTarget = limitYaw(state.yawTarget + (key === 'ArrowLeft' ? 1 : -1) * 15 * Math.PI / 180); bumpInput(); requestRender(); e.preventDefault(); }
    else if (key === '+' || key === '=' || key === 'PageDown') { state.macroDist = null; state.zTarget = Math.min(1, state.zTarget + 0.08); bumpInput(); requestRender(); e.preventDefault(); }
    else if (key === '-' || key === '_' || key === 'PageUp') { state.macroDist = null; state.zTarget = Math.max(0, state.zTarget - 0.08); bumpInput(); requestRender(); e.preventDefault(); }
    else if (key === 'Home') { state.cam = {}; state.macroDist = null; state.zTarget = 0.16; bumpInput(); requestRender(); e.preventDefault(); }
    else if (key === 'End') { state.macroDist = null; state.zTarget = 1; bumpInput(); requestRender(); e.preventDefault(); }
    else if ((key === 'ArrowUp' || key === 'ArrowDown') && state.openPart < 0) { state.tiltTarget = Math.max(-60, Math.min(60, state.tiltTarget + (key === 'ArrowUp' ? 5 : -5))); bumpInput(); requestRender(); e.preventDefault(); }
    else if (key === 'ArrowUp' || key === 'ArrowDown') { api.open(Math.max(0, Math.min(parts.length - 1, state.openPart + (key === 'ArrowUp' ? 1 : -1)))); bumpInput(); e.preventDefault(); }
    else if (key === 'Enter' && state.hoverPart >= 0) { api.open(state.hoverPart); e.preventDefault(); }
    else if (key === 'Escape' && (state.openPart >= 0 || state.macroPart >= 0)) { api.open(null); e.preventDefault(); }
    else if (key === 'e' || key === 'E') { letCameraGo(); if (config.explode !== false) api.setExploded(state.eAnim ? state.eAnim.to < 0.5 : state.e < 0.5); e.preventDefault(); }
    else if (key === 'm' || key === 'M' || key === 'z' || key === 'Z') {
      if (state.macroPart >= 0) setMacro(-1);
      else { const idx = state.openPart >= 0 ? state.openPart : heroPart(); setMacro(idx); }
      bumpInput(); e.preventDefault();
    } else if (recallOffered && (key === '?' || key === 'r' || key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey) { setRecall(!recall.on); bumpInput(); e.preventDefault(); }
  });
  document.addEventListener('keyup', e => driveKey(e, false));
  new MutationObserver(readTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readTheme);

  const seg = bar.querySelector('.td-seg');
  if (config.assembled) {
    seg.dataset.active = '0';
    seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.e === '0')));
  }
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    bumpInput(); letCameraGo();
    if (b.dataset.view === 'parts') api.open(state.openPart < 0 ? 0 : null);
    else if (b.dataset.e != null) api.setExploded(b.dataset.e === '1' && !(compact.matches && state.e > .5)); // on a phone one button goes both ways
    else if (b.dataset.view === 'above' || b.dataset.view === 'eye') {
      if (state.macroPart >= 0) setMacro(-1);
      state.macroDist = null; state.zTarget = b.dataset.view === 'above' ? 0.16 : 0.68; state.tiltTarget = config.tilt || 0;
    }
    else if (b.dataset.view === 'macro') {
      if (state.macroPart >= 0) setMacro(-1);
      else setMacro(state.openPart >= 0 ? state.openPart : heroPart());
    } else if (b.dataset.view === 'recall') setRecall(!recall.on);
    else if (b.dataset.view === 'section') api.setSection(b.getAttribute('aria-pressed') === 'true' ? false : +b.dataset.cut);
    else if (b.dataset.scene != null) api.scene(+b.dataset.scene);
    else if (b.dataset.view === 'reset') {
      state.cam = {}; api.setSpread(null, true); if (state.cut) api.setSection(false); driveTo(config.mechanism?.start || 0);
      state.z = state.zTarget = homeView; state.yaw = state.yawTarget = homeYaw(state.e);
      state.yawVel = 0; state.tilt = state.tiltTarget = config.tilt || 0; state.macroPart = -1; state.macroDist = null; gather(false);
      const mb = bar.querySelector('[data-view="macro"]'); if (mb) mb.setAttribute('aria-pressed', 'false');
      focusFrom = [...TAnim, state.tilt, state.z, lastCam?.d]; focusT0 = reducedMotion.matches ? 0 : performance.now();
      api.open(null);
    }
    requestRender();
  });

  // A button used with the mouse hands the keyboard back to the scene.
  document.addEventListener('click', e => { if (e.detail > 0) e.target.closest?.('.td-bar button,.fp button,.stage-header button')?.blur(); });

  // A dock that runs out of room drops what has a gesture or a key anyway, then it scrolls and shows that it does.
  // One or two views would look lost over the whole width: they keep theirs, the readout takes the rest.
  function fitBar() { bar.classList.remove('is-tight', 'is-tighter', 'is-few'); bar.classList.toggle('is-few', [...bar.querySelectorAll('button:not([data-view=reset],.td-readout)')].filter(b => b.offsetWidth).length < 3 && ![...bar.querySelectorAll('.fc-cell')].some(c => c.offsetWidth)); for (const c of ['is-tight', 'is-tighter']) if (bar.scrollWidth > bar.clientWidth + 1) bar.classList.add(c); more(); }
  function more() { const x = bar.scrollLeft, end = bar.scrollWidth - bar.clientWidth, r = bar.getBoundingClientRect(); root.querySelectorAll('.td-more').forEach(e => { const left = e.classList.contains('is-left'); e.classList.toggle('is-off', left ? x < 4 : x > end - 4); if (!left) e.style.left = r.right - 44 + 'px'; }); }
  addEventListener('resize', fitBar); document.fonts?.ready.then(fitBar);

  let tipTimer = 0, widest = 0;
  bar.addEventListener('pointerover', e => { const b = e.target.closest('[data-tip]'); clearTimeout(tipTimer); if (b) tipTimer = setTimeout(() => b.classList.add('is-tip'), 500); });
  bar.addEventListener('pointerout', e => { const b = e.target.closest('[data-tip]'); clearTimeout(tipTimer); if (b) b.classList.remove('is-tip'); });

  function resize() {
    if (!gl) return;
    const dpr = Math.min(2, devicePixelRatio || 1) * state.quality;
    const w = Math.max(1, Math.round(stage.clientWidth * dpr));
    const h = Math.max(1, Math.round(stage.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; if (lastVP) render(); } // a cleared picture must not be shown
    requestRender();
  }
  new ResizeObserver(resize).observe(stage);

  seg.dataset.active = config.assembled ? '0' : '1';
  if (gl) buildFloor();

  /* ---- export: print-ready PNG / true-vector BSP SVG ---- */

  const measC = document.createElement('canvas').getContext('2d');
  function textW(t, px) { measC.font = `${px}px Geist, -apple-system, system-ui`; return measC.measureText(t).width; }
  function wrapIntro(text, maxW) {
    measC.font = '15px Geist, -apple-system, system-ui';
    const lines = []; let cur = '';
    for (const w of text.split(/\s+/)) {
      const t = cur ? cur + ' ' + w : w;
      if (measC.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function partMats(p) { return exportMesh(p).groups.map(g => ({ mat: resolveMat(g.mat), idx: g.idx })); }
  function expProjects() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    return parts.map(p => {
      const m = modelOf(p), pos = exportMesh(p).pos;
      const wv = [], sv = [], dv = [];
      for (let i = 0; i < pos.length; i += 3) {
        const q = xformPoint(m, [pos[i], pos[i + 1], pos[i + 2]]);
        wv.push(q);
        const n = xformPoint(lastVP, q);
        sv.push([(n[0] * 0.5 + 0.5) * cw, (0.5 - n[1] * 0.5) * ch]);
        dv.push(n[2]);
      }
      return { p, wv, sv, dv, model: m };
    });
  }
  function exportLabels(projParts) {
    if (state.e <= 0.5) return null;
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    let x0 = 1e9, x1 = -1e9;
    projParts.forEach(t => t.sv.forEach(v => { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); }));
    const pts = projParts.map((t, i) => {
      const o = xformPoint(modelOf(t.p), t.p.localCentre);
      const n = xformPoint(lastVP, o);
      return { i, x: (n[0] * 0.5 + 0.5) * cw, y: (0.5 - n[1] * 0.5) * ch };
    });
    const cx = (x0 + x1) / 2, out = [];
    [0, 1].forEach(si => {
      const lane = pts.filter(t => (t.x < cx) === (si === 0)).sort((a, b) => a.y - b.y);
      const lx = si === 0 ? x0 - 32 : x1 + 32;
      let y = 28;
      lane.forEach(t => {
        const name = partLabel(t.i), tw = textW(name, 13);
        const ly = Math.max(t.y, y);
        out.push({ i: t.i, tx: lx, ly, ax: t.x, ay: t.y, right: si === 1, name, tw });
        y = ly + 22;
      });
    });
    return { labels: out, objX0: x0, objX1: x1 };
  }
  function exportCrop(projParts, lab) {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    projParts.forEach(t => t.sv.forEach(v => { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }));
    if (lab) lab.labels.forEach(l => {
      x0 = Math.min(x0, l.right ? l.tx : l.tx - l.tw - 6);
      x1 = Math.max(x1, l.right ? l.tx + l.tw + 6 : l.tx);
      y0 = Math.min(y0, l.ly - 14); y1 = Math.max(y1, l.ly + 4);
    });
    const M = 48; // around the object, its labels and the title
    const bx = x0 - M, by = y0 - M;
    const intro = (document.querySelector('.stage-header .intro') || {}).textContent || '';
    const introW = Math.min(64 * 8.5, x1 + M - bx - 32);
    const lines = intro ? wrapIntro(intro, introW) : [];
    const titleH = 20 + (lines.length ? 4 + 20 * lines.length : 0);
    const ty = by - 24 - titleH;
    return { x: bx, y: ty, w: x1 + M - bx, h: y1 + M - ty, titleY: by - 24 - 20 * lines.length - 4, lines };
  }
  function expShade(nW, mat) {
    const ld = norm3([-0.38, 0.84, 0.38]), fd = norm3([0.7, 0.3, -0.65]);
    const n = norm3(nW);
    const alb = oklabNeutralLinear(0.22 + (mat.L - 0.25) * 0.94)[0];
    const dif = Math.max(n[0] * ld[0] + n[1] * ld[1] + n[2] * ld[2], 0);
    const fil = Math.max(n[0] * fd[0] + n[1] * fd[1] + n[2] * fd[2], 0) * 0.25;
    const cVal = Math.min(1, alb * (dif + fil + 0.18 + 0.27 * (n[1] * 0.5 + 0.5)) + (1 - mat.rough) * 0.12);
    const v = Math.round(255 * (cVal <= 0.0031308 ? 12.92 * cVal : 1.055 * Math.pow(cVal, 1 / 2.4) - 0.055));
    return `rgb(${v},${v},${v})`;
  }
  function slug() { return (document.querySelector('.stage-header h1') || document.title).textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

  let exportMode = false, exportIdProg = null;
  function exportFrame() {
    const ow = canvas.width, oh = canvas.height;
    const saved = { dark: theme.dark, groundL: theme.groundL, shadow: theme.shadow, rim: theme.rim.slice() };
    theme.dark = false; theme.groundL = 0.968; theme.shadow = 0; theme.rim = [0.9, 0.9, 0.9];
    exportMode = true;
    const s = Math.max(1, Math.min(4, 8192 / Math.max(canvas.clientWidth, canvas.clientHeight)));
    canvas.width = Math.round(canvas.clientWidth * s); canvas.height = Math.round(canvas.clientHeight * s);
    render();
    const projParts = expProjects(), lab = exportLabels(projParts), crop = exportCrop(projParts, lab);
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(crop.w * s)); off.height = Math.max(1, Math.round(crop.h * s));
    const cx = off.getContext('2d');
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, off.width, off.height);
    cx.drawImage(canvas, crop.x * s, crop.y * s, crop.w * s, crop.h * s, 0, 0, off.width, off.height);
    canvas.width = ow; canvas.height = oh;
    Object.assign(theme, saved); exportMode = false; requestRender();
    return { off, crop, lab, s };
  }

  async function exportSVG() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    const projParts = expProjects(), lab = exportLabels(projParts), crop = exportCrop(projParts, lab);
    const all = [];
    projParts.forEach(t => partMats(t.p).forEach(({ mat, idx }) => {
      for (let i = 0; i < idx.length; i += 3) all.push({ p: t.p, mat, w: [t.wv[idx[i]], t.wv[idx[i + 1]], t.wv[idx[i + 2]]], s: [t.sv[idx[i]], t.sv[idx[i + 1]], t.sv[idx[i + 2]]], d: [t.dv[idx[i]], t.dv[idx[i + 1]], t.dv[idx[i + 2]]] });
    }));
    const vw = Math.round(cw * 2), vh = Math.round(ch * 2);
    const idArr = new Float32Array(all.length * 12);
    all.forEach((t, i) => { t.id = i; for (let k = 0; k < 3; k++) { const o = i * 12 + k * 4; idArr[o] = t.w[k][0]; idArr[o + 1] = t.w[k][1]; idArr[o + 2] = t.w[k][2]; idArr[o + 3] = i + 1; } });
    if (!exportIdProg) exportIdProg = program(
      `#version 300 es\nlayout(location=0) in vec3 aP; layout(location=1) in float aI; uniform mat4 uMVP; flat out vec3 vI;\nvoid main(){ float i=aI; vI=vec3(mod(i,256.)/255., mod(floor(i/256.),256.)/255., floor(i/65536.)/255.); gl_Position=uMVP*vec4(aP,1.); }`,
      `#version 300 es\nprecision highp float; flat in vec3 vI; out vec4 o;\nvoid main(){ o=vec4(vI,1.); }`
    );
    ensurePickBuffer(vw, vh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pickFbo);
    gl.viewport(0, 0, vw, vh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.useProgram(exportIdProg.p); gl.bindVertexArray(null); gl.vertexAttribDivisor(1, 0);
    gl.uniformMatrix4fv(exportIdProg.u.uMVP, false, lastVP);
    const idBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, idBuf); gl.bufferData(gl.ARRAY_BUFFER, idArr, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);
    gl.drawArrays(gl.TRIANGLES, 0, all.length * 3); gl.disableVertexAttribArray(0); gl.disableVertexAttribArray(1);
    const px = new Uint8Array(vw * vh * 4);
    gl.readPixels(0, 0, vw, vh, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteBuffer(idBuf);
    const visible = new Set();
    for (let o = 0; o < px.length; o += 4) { const id = px[o] + px[o + 1] * 256 + px[o + 2] * 65536; if (id) visible.add(id - 1); }
    const keep = all.filter(t => visible.has(t.id) && Math.abs((t.s[1][0] - t.s[0][0]) * (t.s[2][1] - t.s[0][1]) - (t.s[2][0] - t.s[0][0]) * (t.s[1][1] - t.s[0][1])) / 2 >= 0.08);
    keep.forEach(t => {
      const [a, b, c2] = t.w;
      const u = sub3(b, a), v = sub3(c2, a);
      let n = norm3(cross3(u, v));
      const mid = sub3([(a[0] + b[0] + c2[0]) / 3, (a[1] + b[1] + c2[1]) / 3, (a[2] + b[2] + c2[2]) / 3], lastEye);
      if (dot3(n, mid) > 0) n = scale3(n, -1);
      t.n = n; t.fill = expShade(n, t.mat); t.depth = (t.d[0] + t.d[1] + t.d[2]) / 3;
    });
    // Back-to-front ordering (fast, safe even on high-poly beveled assemblies).
    keep.sort((a, b) => b.depth - a.depth);
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${crop.x.toFixed(1)} ${crop.y.toFixed(1)} ${crop.w.toFixed(1)} ${crop.h.toFixed(1)}" font-family="Geist, -apple-system, Helvetica Neue, system-ui">`;
    svg += `<rect x="${crop.x.toFixed(1)}" y="${crop.y.toFixed(1)}" width="${crop.w.toFixed(1)}" height="${crop.h.toFixed(1)}" fill="#fff"/>`;
    const hex = f => { const m = f.match(/\d+/g); return m ? '#' + m.slice(0, 3).map(v => (+v).toString(16).padStart(2, '0')).join('') : f; };
    svg += '<g stroke-width="0.35" stroke-linejoin="round">';
    let cur = '', curFill = '', dStr = '';
    const flush = () => { if (dStr) svg += `<path d="${dStr}" fill="${curFill}" stroke="${curFill}"/>`; dStr = ''; };
    const r1 = v => Math.round(v * 10) / 10;
    keep.forEach(t => {
      const f = hex(t.fill);
      if (t.p.name !== cur) { flush(); if (cur) svg += '</g>'; svg += `<g><title>${esc(partLabel(parts.indexOf(t.p)))}</title>`; cur = t.p.name; }
      if (f !== curFill) { flush(); curFill = f; }
      const [a, b, c2] = t.s;
      dStr += `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}L${r1(c2[0])} ${r1(c2[1])}Z`;
    });
    flush(); if (cur) svg += '</g>';
    svg += '</g>';
    if (lab) {
      svg += '<g stroke="#555" stroke-width="0.9" fill="#555">';
      lab.labels.forEach(l => {
        const lx = l.right ? l.tx - 6 : l.tx + 6;
        svg += `<line x1="${lx.toFixed(1)}" y1="${l.ly.toFixed(1)}" x2="${l.ax.toFixed(1)}" y2="${l.ay.toFixed(1)}"/>`;
        svg += `<circle cx="${l.ax.toFixed(1)}" cy="${l.ay.toFixed(1)}" r="1.2"/>`;
      });
      svg += '</g><g fill="#333" font-size="13">';
      lab.labels.forEach(l => svg += `<text x="${l.tx.toFixed(1)}" y="${(l.ly + 4).toFixed(1)}" text-anchor="${l.right ? 'start' : 'end'}">${esc(l.name)}</text>`);
      svg += '</g>';
    }
    const title = (document.querySelector('.stage-header h1') || {}).textContent || '';
    svg += `<text x="${(crop.x + 16).toFixed(1)}" y="${(crop.titleY + 20).toFixed(1)}" font-size="20" font-weight="600" fill="#181817">${esc(title)}</text>`;
    crop.lines.forEach((ln, i) => svg += `<text x="${(crop.x + 16).toFixed(1)}" y="${(crop.titleY + 24 + 20 * (i + 1)).toFixed(1)}" font-size="14" fill="#666">${esc(ln)}</text>`);
    return svg + '</svg>';
  }

  function exportPNGBlob() {
    const { off, crop, lab, s } = exportFrame();
    const cx = off.getContext('2d');
    cx.translate(-crop.x * s, -crop.y * s);
    if (lab) {
      cx.strokeStyle = '#555'; cx.lineWidth = s; cx.fillStyle = '#333';
      cx.font = `${13 * s}px Geist, -apple-system, system-ui`;
      lab.labels.forEach(l => {
        const lx = l.right ? l.tx - 6 : l.tx + 6;
        cx.beginPath(); cx.moveTo(lx * s, l.ly * s); cx.lineTo(l.ax * s, l.ay * s); cx.stroke();
        cx.beginPath(); cx.arc(l.ax * s, l.ay * s, 1.2 * s, 0, 7); cx.fill();
        cx.textAlign = l.right ? 'left' : 'right';
        cx.fillText(l.name, l.tx * s, (l.ly + 4) * s);
      });
    }
    cx.textAlign = 'left'; cx.fillStyle = '#181817'; cx.font = `600 ${20 * s}px Geist, -apple-system, system-ui`;
    cx.fillText((document.querySelector('.stage-header h1') || {}).textContent || '', (crop.x + 16) * s, (crop.titleY + 20) * s);
    cx.fillStyle = '#666'; cx.font = `${14 * s}px Geist, -apple-system, system-ui`;
    crop.lines.forEach((ln, i) => cx.fillText(ln, (crop.x + 16) * s, (crop.titleY + 24 + 20 * (i + 1)) * s));
    return new Promise(res => off.toBlob(res, 'image/png'));
  }

  const exportMenu = document.createElement('div');
  exportMenu.className = 'td-popover td-export';
  exportMenu.hidden = true;
  exportMenu.innerHTML = '<button type="button">PNG 4×</button><button type="button">SVG</button>';
  document.body.appendChild(exportMenu);
  exportMenu.querySelectorAll('button').forEach(b => b.addEventListener('click', async () => {
    exportMenu.hidden = true;
    const isPng = b.textContent.startsWith('PNG');
    const name = slug() + (isPng ? '.png' : '.svg');
    const blob = isPng ? await exportPNGBlob() : new Blob([await exportSVG()], { type: 'image/svg+xml' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }));
  function toggleExportMenu(btn) {
    if (!exportMenu.hidden) { exportMenu.hidden = true; return; }
    exportMenu.hidden = false;
    const r = btn.getBoundingClientRect();
    exportMenu.style.position = 'fixed';
    exportMenu.style.left = Math.min(innerWidth - 8 - exportMenu.offsetWidth, r.left) + 'px'; exportMenu.style.top = r.bottom + 8 + 'px'; exportMenu.classList.add('is-open');
  }
  document.addEventListener('pointerdown', e => { if (!exportMenu.hidden && !exportMenu.contains(e.target) && !e.target.closest?.('.td-save')) exportMenu.hidden = true; });

  /* ---- public api (incl. deterministic showcase camera hooks) ---- */

  const api = {
    setView(z) { state.macroDist = null; state.z = state.zTarget = Math.max(0, Math.min(1, z)); bumpInput(); requestRender(); },
    open(index) { setOpen(index == null ? -1 : index); },
    setMacro(index) { setMacro(index == null ? -1 : index); },
    setExploded(on) {
      const to = on ? 1 : 0;
      if (state.e === to && !state.eAnim) return;
      state.eAnim = { from: state.e, to, t0: performance.now(), dur: 540 };
      seg.dataset.active = on ? '1' : '0';
      seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String((b.dataset.e === '1') === on)));
      requestRender();
    },
    setExplodeImmediate(e) {
      state.eAnim = null; state.e = Math.max(0, Math.min(1, e));
      if (config.axial && state.macroPart < 0 && !held()) state.yaw = state.yawTarget = homeYaw(state.e);
      seg.dataset.active = state.e >= 0.5 ? '1' : '0';
      seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String((b.dataset.e === '1') === (state.e >= 0.5))));
      requestRender();
    },
    setRecall(on) { setRecall(on); },
    reveal(index) { recall.revealed.add(index); refreshOpen(state.openPart === index); },
    setYaw(deg) { state.yaw = state.yawTarget = deg * Math.PI / 180; state.yawVel = 0; bumpInput(); requestRender(); },
    setTilt(deg) { state.tilt = state.tiltTarget = Math.max(-60, Math.min(60, deg)); state.tiltVel = 0; bumpInput(); requestRender(); },
    setIdleSpin(on) { state.idleEnabled = !!on; if (!on) { clearTimeout(state.spinTimer); state.spinTimer = 0; } },
    /* Camera from outside. target in model units, yaw and pitch in degrees (pitch free from -89 to 89), dist in model
       units, roll in degrees (positive turns the camera counter-clockwise), fov vertical in degrees. A value stays
       until it is set again; null gives it back to the page. Renders at once. */
    setCamera({ target, yaw, pitch, dist, roll, fov, tilt, z, openPart, macroPart, focusDist, aperture, bloom } = {}) {
      focusT0 = 0; glide = null;
      const set = (k, v) => { if (v !== undefined) state.cam[k] = v; };
      set('target', target); set('roll', roll); set('fov', fov); set('pitch', pitch == null ? pitch : Math.max(-89, Math.min(89, pitch)));
      if (yaw != null) { state.yaw = state.yawTarget = yaw * Math.PI / 180; state.yawVel = 0; }
      if (tilt != null) state.tilt = state.tiltTarget = tilt;
      if (z != null) state.z = state.zTarget = Math.max(0, Math.min(1, z));
      if (dist !== undefined) state.macroDist = dist;
      if (focusDist !== undefined) state.focusDist = focusDist;
      if (aperture !== undefined) state.aperture = aperture;
      if (bloom !== undefined) state.bloom = bloom;
      if (openPart !== undefined) {
        state.openPart = openPart == null ? -1 : openPart;
        if (state.openPart >= 0) { popHtml(state.openPart); pop.hidden = false; pop.classList.add('is-open'); }
        else { pop.hidden = true; pop.classList.remove('is-open'); leaderLine.setAttribute('visibility', 'hidden'); }
      }
      if (macroPart !== undefined) {
        state.macroPart = macroPart == null ? -1 : macroPart;
        bar.querySelector('[data-view="macro"]').setAttribute('aria-pressed', String(state.macroPart >= 0));
      }
      render(); updatePopover(); updateWords();
    },
    cameraState: () => ({ target: lastCam.T.slice(), yaw: lastCam.yaw, pitch: lastCam.pitch, dist: lastCam.d, roll: lastCam.roll, fov: lastCam.fov, explode: state.e,
      spread: Object.fromEntries(parts.map((p, i) => [i, p.spread[A]]).filter(([, v]) => v)), mechanism: state.drive.q }),
    /* Extra distance per part along the assembly axis: { index: mm } or { index: [x, y, z] }; null closes the row. */
    setSpread(spec, animate = false) {
      parts.forEach((p, i) => { const v = spec?.[i] ?? 0; p.spreadTo = Array.isArray(v) ? v.slice() : [0, 1, 2].map(k => k === A ? v : 0); if (!animate) p.spread = p.spreadTo.slice(); });
      requestRender();
    },
    /* The mechanism's one parameter, 0..1. */
    setMechanism(q) { if (!config.mechanism) return; state.drive.on = false; state.drive.v = 0; state.drive.to = config.mechanism.slider ? q : 0; applyDrive(Math.max(0, Math.min(1, q))); requestRender(); },
    run(on) {
      state.running = !!on; const b = runButton;
      if (b) { b.setAttribute('aria-pressed', String(state.running)); b.textContent = state.running ? 'Pause' : 'Run'; }
      requestRender();
    },
    /* Cut the scene open: an index into config.section, true for the first, { normal, at } or false. Keeps the side the
       normal points away from. */
    setSection(on, immediate = false) {
      if (on === true) on = 0;
      const k = typeof on === 'number' ? on : -1, s = { normal: [0, 0, 1], ...(k >= 0 ? sections[k] : typeof on === 'object' ? on : {}) }, off = on === false || on == null;
      if (off && !state.cut) return;
      const n = off ? state.cut.slice(0, 3) : norm3(s.normal), same = state.cut && dot3(n, state.cut) > .999;
      const reach = Math.max(...parts.map(p => Math.abs(dot3(add3(posOf(p, state.e), p.localCentre), n)) + p.radius)) * 1.05;
      const to = off ? reach : (s.at ?? dot3(n, s.through || aC)) + Math.hypot(...aSize) * 2.3e-4; // off the symmetry plane, where edges would lie in the cut
      if (immediate) { state.sweep = null; state.cut = off ? null : [...n, to]; }
      else { state.sweep = { n, from: same ? state.cut[3] : reach, to, keep: !off, t0: performance.now() }; if (!same) state.cut = [...n, reach]; }
      bar.querySelectorAll('[data-view="section"]').forEach(b => b.setAttribute('aria-pressed', String(!off && +b.dataset.cut === k)));
      requestRender();
    },
    /* Go to a prepared view: several settings at once, moved together. */
    scene(k) {
      const c = config.scenes[k]; bumpInput(); state.cam = {}; state.macroDist = null;
      if (c.explode != null) api.setExploded(!!c.explode);
      if (c.section !== undefined) api.setSection(c.section);
      if (c.macro != null) setMacro(partIndex(c.macro)); else if (c.open !== undefined || state.macroPart >= 0) setOpen(partIndex(c.open) ?? -1);
      if (c.drive != null) driveTo(c.drive); if (c.camera) api.setCamera(c.camera);
      if (c.run != null) api.run(c.run);
      requestRender();
    },
    setCardScale(k) { cardScale = k; pop.style.zoom = k; updatePopover(); },
    /* Give a part new primitives. With part.bounds = [min, max] the layout stays still. */
    setShape(i, prims) { parts[i].prims = prims; bakePart(parts[i]); if (gl) uploadPart(parts[i]); geometryVersion++; requestRender(); },
    /* Move the copies of a part's k-th instanced primitive without rebuilding it. */
    setCopies(i, k, each) {
      const p = parts[i], g = p.groups.filter(q => q.inst)[k], prim = p.prims.filter(q => q.each)[k], m = placement(prim);
      g.n = Math.min(each.length, g.inst.length / 13);
      for (let j = 0; j < g.n; j++) { const q = mul4(m, placement(each[j])); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) g.inst[j * 13 + r * 4 + c] = q[c * 4 + r]; g.inst[j * 13 + 12] = each[j].value || 0; }
      gl.bindBuffer(gl.ARRAY_BUFFER, g.rows); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.inst);
      geometryVersion++; requestRender();
    },
    /* Give the k-th primitive of a part a new shape, as often as every frame: waves, membranes, muscles, leaves. */
    setGeometry(i, k, g) {
      const p = parts[i], prim = p.prims[k], c = p.chunks.find(q => q.prim === prim), group = p.groups.find(q => q.prim === prim), same = c && c.g.pos.length === g.pos.length && c.g.idx.length === g.idx.length;
      prim.g = g; p.mesh = null; geometryVersion++; requestRender();
      if (!gl) return;
      if (c && !same) { bakePart(p); uploadPart(p); return; }
      gl.bindVertexArray(null);
      if (c) { c.g = g; gl.bindBuffer(gl.ARRAY_BUFFER, p.gl.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, c.base * p.pack.stride, packVertices([{ g, m: c.m, g2: p.pack.stride === STRIDE2 ? prim.to || g : null }]).buf); return; }
      const idx = orient(g, IDENT); group.count = idx.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, group.vbo); gl.bufferData(gl.ARRAY_BUFFER, packVertices([{ g, m: IDENT }]).buf, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, group.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.DYNAMIC_DRAW);
    },
    /* Four numbers that surfaces can read while they are drawn (mask 'live' reads the first). */
    setLive(...v) { state.live = [0, 1, 2, 3].map(k => v[k] ?? state.live[k]); requestRender(); },
    /* Take a part out of the picture and back. */
    setVisible(i, on) { parts[i].hidden = !on; requestRender(); },
    setPose(i, pose) { parts[i].pose = pose; parts[i].morph = pose?.morph || 0; requestRender(); },
    values: {},
    /* Change inputs from outside: { id: value }. */
    set(o) { controls?.set(o); },
    invalidate: requestRender,
    _parts: parts, _config: config, _free: () => freeRect(), _project: (p, m) => { const v = xformPoint(lastVP, m ? xformPoint(m, p) : p); return [(v[0] * .5 + .5) * stage.clientWidth, (.5 - v[1] * .5) * stage.clientHeight]; }, _model: modelOf, _place: placement, _mat: resolveMat, _share: visibleShare, _pick: pick,
    frameCount: () => frameTotal,
    _cam: () => lastCam,
    _stats: () => ({ cubeReady, halfFloat, multisampled: !!post && post.ms !== post.colourF, w: postW, h: postH, quality: state.quality, triangles: parts.reduce((s, p) => s + p.groups.reduce((a, g) => a + g.count / 3 * (g.n || 1), 0), 0) }),
    partBox: i => partScreenBBox(i),
    popRect: () => pop.hidden ? null : { x: popPos.x, y: popPos.y, w: pop.offsetWidth, h: pop.offsetHeight, side: popPos.side },
    exportPNG: () => exportPNGBlob(),
    exportSVG: () => exportSVG(),
    frameTimes: () => perfBuf.slice(),
  };
  window.explodedView = api;

  if (!gl) {
    stage.removeChild(canvas);
    const note = document.createElement('div');
    note.className = 'notice td-fallback';
    note.innerHTML = `<p>Interactive 3D needs WebGL2, which this browser does not provide.</p><ol>${parts.map((p, i) => `<li><strong>${i + 1}. ${esc(p.name)}</strong>: ${esc(p.job)}</li>`).join('')}</ol>`;
    stage.append(note);
    readout();
    return api;
  }

  mountControls(); fitBar();
  if (config.mechanism) applyDrive(state.drive.to = config.mechanism.start || 0);
  if (config.setup) config.setup(api);
  readTheme();
  readout();
  requestRender();
  return api;
}

window.ExplodedViewKit = { mount, geom: GEOM, materials: MATERIALS, micro: MICRO, placement, mul: mul4 };
})();

