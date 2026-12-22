/* form.js: a small grammar for making any shape, without libraries. Every operation takes plain numbers, arrays
   and functions and returns plain data, so operations nest. Units are whatever the figure uses (mm, um, km).

   Two kinds of value:
   - an outline is [[x, y], ...], a curve is [[x, y, z], ...]
   - a geometry is { pos, nrm, idx, uv, tan, edge, ao, value }: positions, normals, triangles, surface distance in
     model units, tool direction, 1 on machined edges, openness 0..1, and a free number per vertex for materials.

   Outlines are drawn counter-clockwise. extrude and revolve stand on the y axis; an outline for extrude lies in the
   x-z plane, an outline for revolve is [radius, height].

   Lines that start with an at-mark in a comment split this file into modules; inline.py keeps the used ones. */
(function () {
'use strict';
const TAU = Math.PI * 2;
const Form = {};

/*@core*/
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(a[0], a[1], a[2] || 0);
const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
Object.assign(Form, { sub, add, cross, dot, len, unit, lerp, clamp, smooth, TAU });

/* Repeatable chance: rand(7) returns a function that gives 0..1, or a..b. */
Form.rand = seed => { let s = (seed * 2654435761) >>> 0 || 1; return (a = 0, b = 1) => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return a + (b - a) * (s / 4294967296); }; };
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/* Soft noise -1..1 over [x, y, z]; fbm adds octaves, ridge folds it into crests 0..1. */
const noise = Form.noise = p => {
  const [x, y, z] = [p[0], p[1] || 0, p[2] || 0], i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const f = t => t * t * t * (t * (t * 6 - 15) + 10), u = f(x - i), v = f(y - j), w = f(z - k);
  const h = (a, b, c) => hash(i + a, j + b, k + c);
  return 2 * lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v), lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w) - 1;
};
Form.fbm = (p, octaves = 4) => { let s = 0, a = .55; for (let o = 0; o < octaves; o++, a *= .5) s += a * noise(p.map(c => c * 2 ** o + o * 7.3)); return s; };
Form.ridge = (p, octaves = 4) => { let s = 0, a = .55, prev = 1; for (let o = 0; o < octaves; o++, a *= .5) { const r = (1 - Math.abs(noise(p.map(c => c * 2 ** o + o * 5.1)))) ** 2; s += a * r * prev; prev = r; } return s; };

/* Triangles from a grid of points. rows[i][j] is a point; neighbours whose faces meet at more than `crease`
   degrees get a hard edge. closed: the row joins itself, loop: the last row joins the first. */
Form.skin = function (rows, { closed = true, loop = false, caps = false, crease = 32, edge, tangent = 'around', value, ao, flip = false } = {}) {
  const n = rows.length, m = rows[0].length, qn = loop ? n : n - 1, qm = closed ? m : m - 1;
  const at = (i, j) => rows[(i + n) % n][(j + m) % m], face = new Float32Array(qn * qm * 3), area = new Uint8Array(qn * qm);
  const s = flip ? -1 : 1;
  for (let i = 0; i < qn; i++) for (let j = 0; j < qm; j++) {
    const c = cross(sub(at(i + 1, j + 1), at(i, j)), sub(at(i + 1, j), at(i, j + 1))), l = len(c) * s, k = (i * qm + j);
    if (Math.abs(l) > 1e-14) { area[k] = 1; face[k * 3] = c[0] / l; face[k * 3 + 1] = c[1] / l; face[k * 3 + 2] = c[2] / l; }
  }
  // Distances along both directions, so textures keep their size.
  const mid = Math.floor(n / 2), U = [0]; for (let j = 1; j <= m; j++) U.push(U[j - 1] + len(sub(at(mid, j), at(mid, j - 1))));
  const V = [0]; for (let i = 1; i <= n; i++) V.push(V[i - 1] + Math.max(len(sub(at(i, 0), at(i - 1, 0))), len(sub(at(i, m >> 1), at(i - 1, m >> 1)))));
  const g = { pos: [], nrm: [], idx: [], uv: [], tan: [], edge: [], ao: ao && [], value: value && [] }, cosC = Math.cos(crease * Math.PI / 180), seen = new Map();
  const N = (i, j) => { if (loop) i = (i + n) % n; else if (i < 0 || i >= qn) return -1; if (closed) j = (j + m) % m; else if (j < 0 || j >= qm) return -1; const k = i * qm + j; return area[k] ? k : -1; };
  const corner = (qi, qj, i, j) => {
    const own = qi * qm + qj; let x = 0, y = 0, z = 0;
    for (const [a, b] of [[i, j], [i - 1, j], [i, j - 1], [i - 1, j - 1]]) {
      const k = N(a, b); if (k < 0) continue;
      if (area[own] && face[k * 3] * face[own * 3] + face[k * 3 + 1] * face[own * 3 + 1] + face[k * 3 + 2] * face[own * 3 + 2] < cosC) continue;
      x += face[k * 3]; y += face[k * 3 + 1]; z += face[k * 3 + 2];
    }
    const nn = unit([x, y, z]), e = edge ? +edge[qi % edge.length] || 0 : 0;
    const key = i * 8191 + j + ':' + Math.round(nn[0] * 50) + ',' + Math.round(nn[1] * 50) + ',' + Math.round(nn[2] * 50) + ':' + e;
    if (seen.has(key)) return seen.get(key);
    const id = g.pos.length / 3, p = at(i, j), t = tangent === 'along' ? sub(at(Math.min(i + 1, loop ? i + 1 : n - 1), j), at(Math.max(i - 1, loop ? i - 1 : 0), j)) : sub(at(i, closed ? j + 1 : Math.min(j + 1, m - 1)), at(i, closed ? j - 1 : Math.max(j - 1, 0)));
    g.pos.push(...p); g.nrm.push(...nn); g.tan.push(...unit(t)); g.uv.push(U[j], V[i]); g.edge.push(e);
    if (ao) g.ao.push(ao(i, j, p, nn)); if (value) g.value.push(value(i, j, p, nn));
    seen.set(key, id); return id;
  };
  for (let i = 0; i < qn; i++) for (let j = 0; j < qm; j++) {
    if (!area[i * qm + j]) continue;
    const a = corner(i, j, i, j), b = corner(i, j, i, j + 1), c = corner(i, j, i + 1, j + 1), d = corner(i, j, i + 1, j);
    if (flip) g.idx.push(a, c, b, a, d, c); else g.idx.push(a, b, c, a, c, d);
  }
  if (caps && !loop) for (const [i, w] of [[0, -1], [n - 1, 1]]) cap(g, rows[i], sub(centroid(rows[i]), centroid(rows[i ? n - 2 : 1])), value ? value(i, 0, rows[i][0]) : 0);
  if (!ao) delete g.ao; if (!value) delete g.value;
  g.wound = true; return g; // triangles turn counter-clockwise seen from outside
};
const centroid = ps => { const c = [0, 0, 0]; for (const p of ps) for (let k = 0; k < 3; k++) c[k] += (p[k] || 0) / ps.length; return c; };
function cap(g, ring, out, value = 0) {
  if (Math.max(...ring.map(p => len(sub(p, ring[0])))) < 1e-9) return;
  const nn = unit(out), ref = Math.abs(nn[1]) < .9 ? [0, 1, 0] : [1, 0, 0], x = unit(cross(ref, nn)), y = cross(nn, x), base = g.pos.length / 3;
  const flat = ring.map(p => [dot(p, x), dot(p, y)]);
  ring.forEach((p, i) => { g.pos.push(...p); g.nrm.push(...nn); g.tan.push(...x); g.uv.push(...flat[i]); g.edge.push(0); g.ao?.push(1); g.value?.push(value); });
  faceOut(g, triangulate(flat), base, nn);
}
function faceOut(g, tris, base, n) {
  const V = i => [g.pos[(base + i) * 3], g.pos[(base + i) * 3 + 1], g.pos[(base + i) * 3 + 2]];
  for (let t = 0; t < tris.length; t += 3) { const [a, b, c] = [tris[t], tris[t + 1], tris[t + 2]], k = dot(cross(sub(V(b), V(a)), sub(V(c), V(a))), n); g.idx.push(base + a, base + (k < 0 ? c : b), base + (k < 0 ? b : c)); }
}
/* Triangles of a flat outline with holes: ear slicing on a linked ring, after mapbox/earcut (ISC). */
function triangulate(outer, holes = []) {
  const area = (p, q, r) => (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y), same = (a, b) => a.x === b.x && a.y === b.y;
  const drop = n => { n.next.prev = n.prev; n.prev.next = n.next; };
  let base = 0; const out = [];
  const ringOf = (pts, clockwise) => {
    let s = 0, last = null; pts.forEach((p, i) => { const q = pts[(i + pts.length - 1) % pts.length]; s += (q[0] - p[0]) * (p[1] + q[1]); });
    const ids = pts.map((_, i) => i); if (clockwise !== s > 0) ids.reverse();
    for (const i of ids) { const n = { i: base + i, x: pts[i][0], y: pts[i][1] }; if (last) { n.next = last.next; n.prev = last; last.next.prev = n; last.next = n; } else n.next = n.prev = n; last = n; }
    base += pts.length; if (same(last, last.next)) { drop(last); last = last.next; } return last;
  };
  const tidy = (start, end = start) => { let p = start, again; do { again = false; if (p !== p.next && (same(p, p.next) || area(p.prev, p, p.next) === 0)) { if (!same(p, p.next)) out.push(p.prev.i, p.i, p.next.i); /* keeps the seam closed */ drop(p); p = end = p.prev; if (p === p.next) break; again = true; } else p = p.next; } while (again || p !== end); return end; };
  const inTri = (a, b, c, p) => (c.x - p.x) * (a.y - p.y) >= (a.x - p.x) * (c.y - p.y) && (a.x - p.x) * (b.y - p.y) >= (b.x - p.x) * (a.y - p.y) && (b.x - p.x) * (c.y - p.y) >= (c.x - p.x) * (b.y - p.y);
  const inside = (a, b) => area(a.prev, a, a.next) < 0 ? area(a, b, a.next) >= 0 && area(a, a.prev, b) >= 0 : area(a, b, a.prev) < 0 || area(a, a.next, b) < 0;
  const split = (a, b) => { const a2 = { i: a.i, x: a.x, y: a.y }, b2 = { i: b.i, x: b.x, y: b.y }, an = a.next, bp = b.prev; a.next = b; b.prev = a; a2.next = an; an.prev = a2; b2.next = a2; a2.prev = b2; bp.next = b2; b2.prev = bp; return b2; };
  const crosses = (p, q, r, s) => area(p, q, r) > 0 !== area(p, q, s) > 0 && area(r, s, p) > 0 !== area(r, s, q) > 0;
  let ring = ringOf(outer, true);
  const queue = holes.map(h => { const s = ringOf(h, false); let p = s, l = s; do { if (p.x < l.x || (p.x === l.x && p.y < l.y)) l = p; p = p.next; } while (p !== s); return l; }).sort((a, b) => a.x - b.x);
  for (const h of queue) { // join each hole to the ring where it sees it on its left
    let p = ring, m = null, qx = -Infinity;
    do { if (h.y <= p.y && h.y >= p.next.y && p.next.y !== p.y) { const x = p.x + (h.y - p.y) * (p.next.x - p.x) / (p.next.y - p.y); if (x <= h.x && x > qx) { qx = x; m = p.x < p.next.x ? p : p.next; } } p = p.next; } while (p !== ring);
    if (!m) continue;
    const stop = m, mx = m.x, my = m.y; let best = Infinity; p = m;
    do {
      if (h.x >= p.x && p.x >= mx && h.x !== p.x && inTri({ x: h.y < my ? h.x : qx, y: h.y }, { x: mx, y: my }, { x: h.y < my ? qx : h.x, y: h.y }, p)) { const t = Math.abs(h.y - p.y) / (h.x - p.x); if (inside(p, h) && (t < best || (t === best && p.x > m.x))) { m = p; best = t; } }
      p = p.next;
    } while (p !== stop);
    const back = split(m, h); tidy(back, back.next); ring = tidy(m, m.next);
  }
  const slice = (ear, pass) => {
    if (!ear) return; let stop = ear;
    const isEar = e => { const a = e.prev, c = e.next; if (area(a, e, c) >= 0) return false; for (let p = c.next; p !== a; p = p.next) if (inTri(a, e, c, p) && area(p.prev, p, p.next) >= 0) return false; return true; };
    while (ear.prev !== ear.next) {
      const prev = ear.prev, next = ear.next;
      if (isEar(ear)) { out.push(prev.i, ear.i, next.i); drop(ear); ear = stop = next.next; continue; }
      ear = next; if (ear !== stop) continue;
      if (!pass) slice(tidy(ear), 1);
      else { // cut the ring in two along any clean diagonal
        let a = ear; do { for (let b = a.next.next; b !== a.prev; b = b.next) if (a.i !== b.i && inside(a, b) && inside(b, a)) { let p = a, clean = true; do { if (p.i !== a.i && p.next.i !== a.i && p.i !== b.i && p.next.i !== b.i && crosses(p, p.next, a, b)) { clean = false; break; } p = p.next; } while (p !== a); if (clean) { const c = split(a, b); slice(tidy(a, a.next), 0); slice(tidy(c, c.next), 0); return; } } a = a.next; } while (a !== ear);
      }
      break;
    }
  };
  slice(tidy(ring), 0);
  return out;
}

/* Join geometries, or place them: move(g, { at, rot | dir, spin, scale }) with the kit's placement rules. */
Form.merge = list => {
  const o = { pos: [], nrm: [], idx: [], uv: [], tan: [], edge: [], ao: [], value: [] };
  for (const g of list.flat()) {
    const n = g.pos.length / 3, b = o.pos.length / 3, put = (k, d) => { if (g[k]) for (const v of g[k]) o[k].push(v); else for (let i = 0; i < n * (k === 'uv' ? 2 : k === 'tan' ? 3 : 1); i++) o[k].push(d); };
    for (const v of g.pos) o.pos.push(v); for (const v of g.nrm) o.nrm.push(v); for (const v of g.idx) o.idx.push(v + b);
    put('uv', 0); put('tan', 0); put('edge', 0); put('ao', 1); put('value', 0);
  }
  if (list.flat().every(g => g.decal)) o.decal = true; if (list.flat().every(g => g.wound)) o.wound = true;
  return o;
};
const kit = () => window.ExplodedViewKit;
Form.move = (g, where) => {
  const m = kit().placement(where), mirrored = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]) < 0, P = [], N = [], T = [];
  const d = (a, i) => unit([m[0] * a[i] + m[4] * a[i + 1] + m[8] * a[i + 2], m[1] * a[i] + m[5] * a[i + 1] + m[9] * a[i + 2], m[2] * a[i] + m[6] * a[i + 1] + m[10] * a[i + 2]]);
  for (let i = 0; i < g.pos.length; i += 3) { const [x, y, z] = [g.pos[i], g.pos[i + 1], g.pos[i + 2]]; P.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); N.push(...d(g.nrm, i)); if (g.tan) T.push(...d(g.tan, i)); }
  return { ...g, pos: P, nrm: N, tan: g.tan && T, wound: g.wound && !mirrored };
};
/* A sub-assembly modelled in its own frame, placed as one: group([prims], { at, rot }). */
Form.group = (prims, where) => { const m = kit().placement(where); return prims.flat(9).map(p => ({ ...p, m: kit().mul(m, kit().placement(p)) })); };
/* A turn about a pivot, for a copy or a pose: pivot(point, [rx, ry, rz], inner) places inner in the turned frame. */
Form.pivot = (point, rot, inner = {}) => ({ m: kit().mul(kit().placement({ at: point, rot }), kit().mul(kit().placement({ at: point.map(v => -v) }), kit().placement(inner))) });
/* Any deformation: warp(g, p => q). Bend, twist, taper, squeeze and flow are functions of a point. */
Form.warp = (g, fn) => {
  const P = [], N = [], T = [], e = 1e-3 * Math.max(1e-3, ...g.pos.slice(0, 300).map(Math.abs));
  for (let i = 0; i < g.pos.length; i += 3) {
    const p = [g.pos[i], g.pos[i + 1], g.pos[i + 2]], n = [g.nrm[i], g.nrm[i + 1], g.nrm[i + 2]], a = unit(cross(Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], n)), b = cross(n, a);
    const q = fn(p), da = sub(fn(add(p, a, e)), fn(add(p, a, -e))), db = sub(fn(add(p, b, e)), fn(add(p, b, -e)));
    P.push(...q); N.push(...unit(cross(da, db)));
    if (g.tan) { const t = [g.tan[i], g.tan[i + 1], g.tan[i + 2]]; T.push(...unit(sub(fn(add(p, t, e)), fn(add(p, t, -e))))); }
  }
  return { ...g, pos: P, nrm: N, tan: g.tan && T };
};
/* More corners to bend: each pass cuts every triangle in four. A flat face has none inside until it is refined. */
Form.refine = (g, passes = 1) => {
  for (; passes > 0; passes--) {
    const keys = { pos: 3, nrm: 3, uv: 2, tan: 3, edge: 1, ao: 1, value: 1 }, o = { idx: [] }, mid = new Map(); let n = g.pos.length / 3; for (const k in keys) if (g[k]) o[k] = Array.from(g[k]);
    const half = (a, b) => { const id = a < b ? a * 1e7 + b : b * 1e7 + a; if (!mid.has(id)) { for (const k in keys) if (o[k]) for (let q = 0; q < keys[k]; q++) o[k].push((g[k][a * keys[k] + q] + g[k][b * keys[k] + q]) / 2); mid.set(id, n++); } return mid.get(id); };
    for (let t = 0; t < g.idx.length; t += 3) { const [a, b, c] = [g.idx[t], g.idx[t + 1], g.idx[t + 2]], x = half(a, b), y = half(b, c), z = half(c, a); o.idx.push(a, x, z, x, b, y, z, y, c, x, y, z); }
    g = o;
  }
  return g;
};
/* Functions for warp. bend curves the x axis up around z with a radius; twist turns around y per unit of height. */
Form.bend = radius => p => { const a = p[0] / radius, r = radius - p[1]; return [r * Math.sin(a), radius - r * Math.cos(a), p[2]]; };
Form.twist = perUnit => p => { const a = p[1] * perUnit, c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c]; };
Form.taper = scale => p => { const s = scale(p[1]); return [p[0] * s, p[1], p[2] * s]; };

/*@outline*/
/* Outlines. rect and oval take full sizes; oval(w, h, n) runs from ellipse (2) to squircle (4) to box (20);
   polar(r => ...) draws any closed shape from a radius per angle: gears, cams, petals, coastlines. */
Form.polar = (radius, n = 96) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, r = typeof radius === 'function' ? radius(a) : radius; return [r * Math.cos(a), r * Math.sin(a)]; });
Form.oval = (w, h = w, power = 2, n = 96) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), k = 2 / power; return [Math.sign(c) * Math.abs(c) ** k * w / 2, Math.sign(s) * Math.abs(s) ** k * h / 2]; });
Form.rect = (w, h, r = 0, seg = 6) => Form.round([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r, { seg });
Form.arc = (r, a0, a1, n = 24, c = [0, 0]) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; });
/* Break the corners of an outline: r is one radius or one per corner, seg 1 is a chamfer. A point may carry its
   own radius as third number. The segments made here are remembered as edges for wear. */
Form.round = (pts, r = 0, { seg = 6, closed = true } = {}) => {
  const out = [], mark = [], n = pts.length;
  pts.forEach((p, i) => {
    const want = p[2] ?? (Array.isArray(r) ? r[i] : r) ?? 0;
    if (!want || (!closed && (i === 0 || i === n - 1))) { out.push([p[0], p[1]]); mark.push(0); return; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], ua = [a[0] - p[0], a[1] - p[1]], ub = [b[0] - p[0], b[1] - p[1]], la = Math.hypot(...ua), lb = Math.hypot(...ub);
    const cosA = clamp((ua[0] * ub[0] + ua[1] * ub[1]) / (la * lb), -1, 1), half = Math.acos(cosA) / 2;
    if (half > 1.55 || half < 1e-3) { out.push([p[0], p[1]]); mark.push(0); return; }
    const t = Math.min(want / Math.tan(half), la * .49, lb * .49), A = [p[0] + ua[0] / la * t, p[1] + ua[1] / la * t], B = [p[0] + ub[0] / lb * t, p[1] + ub[1] / lb * t];
    for (let k = 0; k <= seg; k++) { // quadratic through the corner is close to the arc and never overshoots
      const u = k / seg, w = seg === 1 ? 0 : 1 / Math.max(.2, Math.sin(half)) * .0 + Math.sin(half), d = (1 - u) ** 2 + 2 * u * (1 - u) * w + u * u;
      out.push(seg === 1 ? (k ? B : A) : [0, 1].map(q => ((1 - u) ** 2 * A[q] + 2 * u * (1 - u) * w * p[q] + u * u * B[q]) / d)); mark.push(k < seg ? 1 : 0);
    }
  });
  out.edge = mark; return out;
};
/* Move an outline outwards (or inwards with a negative distance). */
Form.offset = (pts, d) => {
  const n = pts.length; let s = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; }
  const w = s < 0 ? -1 : 1, nm = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l * w, -(b[0] - a[0]) / l * w]; };
  const o = pts.map((p, i) => { const a = nm(pts[(i + n - 1) % n], p), b = nm(p, pts[(i + 1) % n]), k = Math.max(.35, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] + (a[0] + b[0]) / k * d, p[1] + (a[1] + b[1]) / k * d]; });
  // Where the outline is tighter than the offset its edges would turn over: gather them in the corner they come from.
  const over = i => { const j = (i + 1) % n; return (o[j][0] - o[i][0]) * (pts[j][0] - pts[i][0]) + (o[j][1] - o[i][1]) * (pts[j][1] - pts[i][1]) < -1e-12; };
  for (let i = 0; i < n; i++) if (over(i) && !over((i + n - 1) % n)) {
    let e = i; while (over(e % n) && e < i + n) e++; const a = o[(i + n - 1) % n], b = o[i], c = o[e % n], q = o[(e + 1) % n], u = [b[0] - a[0], b[1] - a[1]], v = [q[0] - c[0], q[1] - c[1]], det = u[0] * v[1] - u[1] * v[0];
    const t = Math.abs(det) > 1e-9 ? ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / det : .5, m = [a[0] + u[0] * t, a[1] + u[1] * t]; for (let j = i; j <= e; j++) o[j % n] = m.slice();
  }
  o.edge = pts.edge; return o;
};

/*@curve*/
/* A smooth curve through points (2D or 3D), evenly spaced. */
Form.curve = (pts, { n = 64, closed = false } = {}) => {
  const m = pts.length, at = i => closed ? pts[(i + m) % m] : pts[clamp(i, 0, m - 1)], fine = [], spans = closed ? m : m - 1, per = 24;
  for (let s = 0; s < spans; s++) for (let k = 0; k < per; k++) {
    const [a, b, c, d] = [at(s - 1), at(s), at(s + 1), at(s + 2)], t = k / per;
    fine.push(b.map((_, q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)));
  }
  fine.push(closed ? fine[0] : at(m - 1).slice());
  return Form.resample(fine, closed ? n + 1 : n).slice(0, n);
};
Form.resample = (pts, n) => {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
  const total = L[L.length - 1], out = []; let i = 1;
  for (let k = 0; k < n; k++) { const s = total * k / (n - 1); while (i < pts.length - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / ((L[i] - L[i - 1]) || 1); out.push(pts[i].map((v, q) => lerp(pts[i - 1][q], v, clamp(t)))); }
  return out;
};
/* A screw line around y: springs, threads, stairs, helices of any kind. radius and pitch may be functions of 0..1. */
Form.helix = (radius, height, turns, n = Math.ceil(turns * 48)) => Array.from({ length: n + 1 }, (_, i) => {
  const u = i / n, a = u * turns * TAU, r = typeof radius === 'function' ? radius(u) : radius; return [r * Math.cos(a), typeof height === 'function' ? height(u) : height * (u - .5), r * Math.sin(a)];
});

/*@revolve : outline*/
/* Spin an outline [radius, height] around y. bevel breaks all corners, a third number in a point breaks that one;
   corner is the number of facets (1 a chamfer, 6 a fillet). Drawn upwards with closed: false it is a bare shell. */
Form.revolve = (outline, { seg = 96, angle = TAU, bevel = 0, corner = 1, closed = true, crease = 28 } = {}) => {
  const pts = bevel || outline.some(p => p[2]) ? Form.round(outline, bevel, { seg: corner, closed }) : outline, prof = closed ? [...pts, pts[0]] : pts, full = Math.abs(angle - TAU) < 1e-6;
  const ys = prof.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), n = full ? seg : seg + 1;
  const rows = prof.map(([r, y]) => Array.from({ length: n }, (_, j) => { const a = j / seg * angle; return [r * Math.cos(a), y, r * Math.sin(a)]; }));
  // Inside a bore, light comes in from the ends only.
  const ao = (i, j, p, nn) => { const r = Math.hypot(p[0], p[2]), inward = r > 1e-6 ? Math.max(0, -(nn[0] * p[0] + nn[2] * p[2]) / r) : 0; return 1 - inward ** 2 * .7 * (1 - Math.exp(-Math.min(p[1] - y0, y1 - p[1]) / (r * 1.1 + 1e-6))); };
  let s = 0; for (let i = 0; i < prof.length - 1; i++) s += prof[i][0] * prof[i + 1][1] - prof[i + 1][0] * prof[i][1];
  const g = Form.skin(rows, { closed: full, crease, edge: pts.edge, ao, flip: closed ? s > 0 : true });
  if (!full && closed) for (const j of [0, n - 1]) cap(g, pts.map((p, i) => rows[i][j]), [Math.sin(j / seg * angle) * (j ? -1 : 1), 0, j ? Math.cos(j / seg * angle) : -1]);
  return g;
};
/* The commonest turned part: a sleeve, or a rod when bore is 0. */
Form.sleeve = (r, bore, h, bevel = 0, seg = 96) => Form.revolve([[bore || 0, -h / 2], [r, -h / 2], [r, h / 2], [bore || 0, h / 2]].map((p, i) => [...p, !bore && (i === 0 || i === 3) ? 0 : bevel]), { seg, bevel: bevel || 0, crease: 20 });

/*@extrude : outline*/
/* Push an outline (x, z) up along y, centred on 0. bevel breaks both rims with seg facets, holes are outlines, a third
   number in a point rounds that corner, twist in radians, scale is the size of the upper end. */
Form.extrude = (outline, h, { bevel = 0, seg = 1, holes = [], twist = 0, scale = 1, steps = twist || scale !== 1 ? 24 : 1, crease = 30 } = {}) => {
  if (outline.some(p => p[2])) outline = Form.round(outline, 0, { seg: 5 });
  const lay = [], b = Math.min(bevel, h / 2 * .98);
  for (let i = 0; i <= seg && b > 0; i++) { const a = i / seg * Math.PI / 2; lay.push([-h / 2 + b - b * Math.cos(a), -b + b * Math.sin(a), i < seg ? 1 : 0]); }
  if (!lay.length) lay.push([-h / 2, 0, 0]);
  for (let i = 1; i < steps; i++) lay.push([lerp(-h / 2 + b, h / 2 - b, i / steps), 0, 0]);
  if (b > 0) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI / 2; lay.push([h / 2 - b + b * Math.sin(a), -b + b * Math.cos(a), i < seg ? 1 : 0]); } else lay.push([h / 2, 0, 0]);
  const place = (p, y) => { const u = y / h + .5, k = lerp(1, scale, u), a = twist * u, c = Math.cos(a), s = Math.sin(a); return [(p[0] * c - p[1] * s) * k, y, (p[0] * s + p[1] * c) * k]; };
  const ccw = pts => { let s = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; s += p[0] * q[1] - q[0] * p[1]; }); return s < 0 ? pts.slice().reverse() : pts; };
  const wall = (pts, hole) => Form.skin(lay.map(([y, d]) => (d ? Form.offset(pts, hole ? -d : d) : pts).map(p => place(p, y))), { edge: lay.map(l => l[2]), crease, flip: !hole });
  if (typeof console !== 'undefined') checkHoles(outline, holes, b);
  const o = ccw(outline), hs = holes.map(ccw), g = Form.merge([wall(o), ...hs.map(p => wall(p, true))]);
  const rim = lay[0][1], face = [rim ? Form.offset(o, rim) : o, ...hs.map(p => rim ? Form.offset(p, -rim) : p)], tris = triangulate(face[0], face.slice(1)), all = face.flat();
  for (const [y, s] of [[-h / 2, -1], [h / 2, 1]]) {
    const base = g.pos.length / 3;
    for (const p of all) { g.pos.push(...place(p, y)); g.nrm.push(0, s, 0); g.uv.push(p[0], p[1]); g.tan.push(1, 0, 0); g.edge.push(0); g.ao.push(1); g.value.push(0); }
    faceOut(g, tris, base, [0, s, 0]);
  }
  return g;
};
function checkHoles(outline, holes, bevel) {
  const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  holes.forEach((h, i) => {
    const wide = bevel ? Form.offset(h, bevel) : h; if (wide.some(p => !inside(p, outline))) console.warn(`Form.extrude: hole ${i} with its bevel leaves the outline. Make it smaller or lower the bevel.`);
    holes.slice(i + 1).forEach((g, j) => { if (g.some(p => inside(p, wide)) || h.some(p => inside(p, g))) console.warn(`Form.extrude: holes ${i} and ${i + 1 + j} overlap. Join them into one outline.`); });
  });
}
/* A box with broken edges: full sizes, corner radius in plan, bevel of the rims. */
Form.block = (w, h, d, r = 0, bevel = 0, seg = 2) => Form.extrude(Form.rect(w, d, Math.max(r, bevel), r ? 6 : seg), h, { bevel, seg });

/*@sweep : outline curve*/
/* Carry an outline along a curve. The outline may change on the way: section(u) or scale(u); twist in radians. */
Form.sweep = (section, path, { scale, twist = 0, closed = false, caps = true, crease = 32, up, tangent = 'along', value } = {}) => {
  const n = path.length, dir = i => unit(sub(path[closed ? (i + 1) % n : Math.min(i + 1, n - 1)], path[closed ? (i + n - 1) % n : Math.max(i - 1, 0)]));
  let N = null; const frames = path.map((p, i) => {
    const T = dir(i); N = N && !up ? unit(add(N, T, -dot(N, T))) : unit(cross(cross(T, up || (Math.abs(T[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), T)); return { p, T, N, B: cross(T, N) };
  });
  let slip = 0; if (closed) { const a = frames[0], z = frames[n - 1], M = unit(add(z.N, a.T, -dot(z.N, a.T))); slip = Math.atan2(dot(M, a.B), dot(M, a.N)); }
  const rows = frames.map(({ p, N, B }, i) => {
    const u = i / (closed ? n : n - 1), s = scale ? scale(u) : 1, [sx, sy] = Array.isArray(s) ? s : [s, s], a = twist * u - slip * u, c = Math.cos(a), q = Math.sin(a);
    return (typeof section === 'function' ? section(u) : section).map(([x, y]) => { const X = (x * c - y * q) * sx, Y = (x * q + y * c) * sy; return add(add(p, B, X), N, Y); });
  });
  return Form.skin(rows, { loop: closed, caps: caps && !closed, crease, tangent, edge: null, value: value && (i => value(i / (n - 1))), flip: true });
};
/* Round bar along a curve. radius may be a function of 0..1. */
Form.tube = (path, radius = 1, { sides = 14, ...o } = {}) => Form.sweep(Form.polar(1, sides), path, { scale: typeof radius === 'function' ? radius : () => radius, crease: 60, ...o });

/* An arrow from a to b: shaft and head as one body, for forces and directions. Its length can carry the size. */
Form.arrow = (a, b, r = .5, { head = 3, sides = 28 } = {}) => {
  const d = sub(b, a), l = Math.max(len(d), 1e-4), hl = Math.min(l * .6, r * head * 1.7), pts = [[0, 0], [r, 0], [r, l - hl], [r * head * .55, l - hl], [0, l]];
  const rows = pts.map(([q, y]) => Array.from({ length: sides }, (_, i) => { const t = i / sides * TAU; return [q * Math.cos(t), y, q * Math.sin(t)]; })); return Form.move(Form.skin(rows, { crease: 30, flip: true }), { at: a, dir: d });
};

/*@surface*/
/* Any surface as a function (u, v) => [x, y, z] over 0..1. thick gives it body, with closed rims; it may be a function
   of (u, v). round lets a membrane run out softly at its free edges instead of ending square. */
Form.surface = (fn, { nu = 64, nv = 64, thick = 0, round = false, closeU = false, closeV = false, crease = 45, value, ao, flip = false } = {}) => {
  if (round && thick) { // rows gather at the edges and the body thins out there like half a circle
    const was = thick, T = typeof was === 'function' ? was : () => was, f0 = fn, ease = (t, on) => on ? t : t < .5 ? .5 * (2 * t) ** 1.8 : 1 - .5 * (2 - 2 * t) ** 1.8, half = t => Math.sqrt(Math.max(.0004, 1 - (1 - Math.min(1, t / .03)) ** 2)), v0 = value, a0 = ao;
    fn = (u, v) => f0(ease(u, closeU), ease(v, closeV)); if (value) value = (u, v, p) => v0(ease(u, closeU), ease(v, closeV), p); if (ao) ao = (u, v, p) => a0(ease(u, closeU), ease(v, closeV), p);
    thick = (a, b) => { const u = ease(a, closeU), v = ease(b, closeV); return T(u, v) * (closeU ? 1 : half(Math.min(u, 1 - u))) * (closeV ? 1 : half(Math.min(v, 1 - v))); };
  }
  const mu = closeU ? nu : nu + 1, mv = closeV ? nv : nv + 1, grid = (d = 0) => Array.from({ length: mv }, (_, i) => Array.from({ length: mu }, (_, j) => {
    const u = j / nu, v = i / nv, p = fn(u, v); if (!d) return p;
    const e = 1e-3, a = sub(fn(closeU ? u + e : Math.min(1, u + e), v), fn(closeU ? u - e : Math.max(0, u - e), v)), b = sub(fn(u, closeV ? v + e : Math.min(1, v + e)), fn(u, closeV ? v - e : Math.max(0, v - e)));
    return add(p, unit(cross(a, b)), (typeof d === 'function' ? d(u, v) : d) * (flip ? 1 : -1));
  }));
  const opt = { closed: closeU, loop: closeV, crease, flip, value: value && ((i, j, p) => value(j / nu, i / nv, p)), ao: ao && ((i, j, p) => ao(j / nu, i / nv, p)) }, top = grid();
  if (!thick) return Form.skin(top, opt);
  const back = grid(thick), parts = [Form.skin(top, opt), Form.skin(back, { ...opt, flip: !opt.flip })], rim = (a, b, closed, f) => parts.push(Form.skin([a, b], { closed, crease, flip: f, value: value && (() => 0) }));
  if (!closeV) { rim(top[0], back[0], closeU, !flip); rim(top[mv - 1], back[mv - 1], closeU, flip); }
  if (!closeU) { rim(top.map(r => r[0]), back.map(r => r[0]), closeV, flip); rim(top.map(r => r[mu - 1]), back.map(r => r[mu - 1]), closeV, !flip); }
  return Form.merge(parts);
};
/* A slab between two heights over a rectangle [x0, x1, z0, z1]: ground, strata, water, a wave. value(x, z, y) for colour. */
Form.slab = (top, bottom, [x0, x1, z0, z1], { n = 96, value } = {}) => {
  const f = h => typeof h === 'function' ? h : () => h, t = f(top), b = f(bottom), nz = Math.max(2, Math.round(n * (z1 - z0) / (x1 - x0))), e = (x1 - x0) / n;
  const X = i => lerp(x0, x1, i / n), Z = j => lerp(z0, z1, j / nz), H = (x, z) => Math.max(t(x, z), b(x, z));
  const row = (j, h) => Array.from({ length: n + 1 }, (_, i) => [X(i), h(X(i), Z(j)), Z(j)]), val = value && ((i, j, p) => value(p[0], p[2], p[1]));
  // Valleys see less sky than ridges.
  const ao = (i, j, [x, y, z]) => { let s = 0; for (const r of [2, 5]) for (let k = 0; k < 6; k++) s += clamp((H(clamp(x + r * e * Math.cos(k), x0, x1), clamp(z + r * e * Math.sin(k), z0, z1)) - y) / (r * e)); return 1 - .7 * s / 12; };
  const rows = Array.from({ length: nz + 1 }, (_, j) => row(j, H)), low = Array.from({ length: nz + 1 }, (_, j) => row(j, b));
  const o = { closed: false, crease: 60, value: val }, side = (a, c, flip) => { const steps = 6; return Form.skin(Array.from({ length: steps + 1 }, (_, k) => a.map((p, i) => [p[0], lerp(c[i][1], p[1], k / steps), p[2]])), { ...o, flip }); };
  return Form.merge([Form.skin(rows, { ...o, ao, flip: true }), Form.skin(low, o), side(rows[0], low[0], true), side(rows[nz], low[nz], false), side(rows.map(r => r[0]), low.map(r => r[0]), false), side(rows.map(r => r[n]), low.map(r => r[n]), true)]);
};

/*@organic*/
/* Bodies as distance functions: join with a soft radius, subtract, hollow, roughen, then organic() makes the mesh.
   A function of your own must return about the true distance (never more), or parts go missing. A clean sawn end is
   both(body, half(normal, at)). */
Form.sdf = {
  ball: (c, r) => p => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r,
  egg: (c, r) => p => { const q = [(p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]], k = len(q), g = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]); return k < 1e-6 ? -Math.min(...r) : k * (k - 1) / g; },
  bone: (a, b, r0, r1 = r0) => { const d = sub(b, a), l = dot(d, d); return p => { const q = sub(p, a), t = clamp(dot(q, d) / l); return Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - lerp(r0, r1, t); }; },
  path: (pts, r) => { const s = pts.slice(1).map((b, i) => Form.sdf.bone(pts[i], b, typeof r === 'function' ? r(i / (pts.length - 1)) : r, typeof r === 'function' ? r((i + 1) / (pts.length - 1)) : r)); return p => { let d = 1e9; for (const f of s) d = Math.min(d, f(p)); return d; }; },
  box: (c, h, r = 0) => p => { const q = [0, 1, 2].map(k => Math.abs(p[k] - c[k]) - h[k] + r); return Math.hypot(...q.map(v => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - r; },
  half: (n, at) => { const u = unit(n); return p => dot(p, u) - at; },
  join: (k, ...s) => p => { let d = s[0](p); for (let i = 1; i < s.length; i++) { const e = s[i](p), h = k > 0 ? Math.max(k - Math.abs(d - e), 0) / k : 0; d = Math.min(d, e) - h * h * k / 4; } return d; },
  minus: (k, a, ...s) => p => { let d = a(p); for (const f of s) { const e = -f(p), h = k > 0 ? Math.max(k - Math.abs(d - e), 0) / k : 0; d = Math.max(d, e) + h * h * k / 4; } return d; },
  both: (a, b, k = 0) => p => { const d = a(p), e = b(p), h = k > 0 ? Math.max(k - Math.abs(d - e), 0) / k : 0; return Math.max(d, e) + h * h * k / 4; },
  shell: (s, t) => p => Math.abs(s(p) + t / 2) - t / 2,
  rough: (s, fn) => p => s(p) + fn(p),
};
/* Mesh of a distance function inside a box, res cells along the longest side. value(p) paints it. */
Form.organic = (sdf, min, max, { res = 64, value, ao = true } = {}) => {
  const size = sub(max, min), h = Math.max(...size) / res, n = size.map(s => Math.ceil(s / h) + 1), D = new Float32Array(n[0] * n[1] * n[2]);
  const id = (i, j, k) => i + n[0] * (j + n[1] * k), P = (i, j, k) => [min[0] + i * h, min[1] + j * h, min[2] + k * h];
  // Blocks far from the surface get one sample; only those near it are looked at closely.
  const B = 5, far = h * B * .5 * Math.sqrt(3) * 1.25;
  for (let k = 0; k < n[2]; k += B) for (let j = 0; j < n[1]; j += B) for (let i = 0; i < n[0]; i += B) {
    const c = (B - 1) / 2, d = sdf(P(i + c, j + c, k + c)), skip = Math.abs(d) > far;
    for (let z = k; z < Math.min(k + B, n[2]); z++) for (let y = j; y < Math.min(j + B, n[1]); y++) for (let x = i; x < Math.min(i + B, n[0]); x++) D[id(x, y, z)] = skip ? d : sdf(P(x, y, z));
  }
  const grad = p => { const e = h * .3; return unit([0, 1, 2].map(k => { const a = p.slice(), b = p.slice(); a[k] += e; b[k] -= e; return sdf(a) - sdf(b); })); };
  const g = { pos: [], nrm: [], idx: [], uv: [], tan: [], edge: [], ao: [], value: value && [] }, cell = new Int32Array(D.length).fill(-1);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = [0, 0, 0], m = 0;
    for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) {
      const o = [0, 0, 0]; o[(a + 1) % 3] = b & 1; o[(a + 2) % 3] = b >> 1; const q = o.slice(); q[a] = 1;
      const d0 = D[id(i + o[0], j + o[1], k + o[2])], d1 = D[id(i + q[0], j + q[1], k + q[2])]; if ((d0 < 0) === (d1 < 0)) continue;
      const t = d0 / (d0 - d1); for (let x = 0; x < 3; x++) c[x] += lerp(o[x], q[x], t); m++;
    }
    if (!m) continue;
    let p = add([min[0] + i * h, min[1] + j * h, min[2] + k * h], c, h / m), nn = grad(p);
    for (let r = 0; r < 2; r++) p = add(p, nn, -clamp(sdf(p), -h * .5, h * .5)); nn = grad(p);
    cell[id(i, j, k)] = g.pos.length / 3; g.pos.push(...p); g.nrm.push(...nn); g.tan.push(...unit(cross(Math.abs(nn[1]) < .9 ? [0, 1, 0] : [1, 0, 0], nn))); g.uv.push(p[0], p[1]); g.edge.push(0);
    if (ao) { let s = 0; for (let q = 1; q <= 4; q++) { const r = h * q * q * .9; s += clamp((r - sdf(add(p, nn, r))) / r) / q; } g.ao.push(clamp(1 - s * .5, .15, 1)); } else g.ao.push(1);
    if (value) g.value.push(value(p, nn));
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) for (let a = 0; a < 3; a++) {
    const q = [i, j, k]; q[a]++; const d0 = D[id(i, j, k)], d1 = D[id(...q)]; if ((d0 < 0) === (d1 < 0)) continue;
    const b = (a + 1) % 3, c = (a + 2) % 3, v = (x, y) => { const o = [i, j, k]; o[b] -= x; o[c] -= y; return cell[id(...o)]; }, [A, B, C, E] = [v(0, 0), v(1, 0), v(1, 1), v(0, 1)];
    if (d0 < 0) g.idx.push(A, B, C, A, C, E); else g.idx.push(A, C, B, A, E, C);
  }
  g.wound = true; if (!value) delete g.value; return g;
};

/*@branch : curve*/
/* A branching network: roots, vessels, rivers, trees, lightning. Returns curves { path, r0, r1, level }. */
Form.branch = ({ from = [0, 0, 0], dir = [0, 1, 0], length = 10, radius = 1, levels = 4, split = 2, spread = .6, shrink = .78, thin = .7, wander = .25, pull = null, seed = 1 } = {}) => {
  const r = Form.rand(seed), out = [];
  const grow = (p, d, L, R, level) => {
    const pts = [p]; let q = p, v = unit(d); const steps = 7;
    for (let i = 0; i < steps; i++) { v = unit(add(v, [r(-1, 1), r(-1, 1), r(-1, 1)], wander)); if (pull) v = unit(add(v, typeof pull === 'function' ? pull(q) : pull, .15)); q = add(q, v, L / steps); pts.push(q); }
    const last = level >= levels - 1, r1 = last ? R * .25 : R * thin; out.push({ path: Form.curve(pts, { n: 18 }), r0: R, r1, level });
    if (last) return;
    const x = unit(cross(Math.abs(v[1]) < .9 ? [0, 1, 0] : [1, 0, 0], v)), y = cross(v, x), a0 = r(0, TAU);
    for (let k = 0; k < split; k++) { const a = a0 + k / split * TAU + r(-.4, .4), s = spread * r(.65, 1.25); grow(q, add(add(v, x, Math.cos(a) * s), y, Math.sin(a) * s), L * shrink * r(.8, 1.15), r1, level + 1); }
  };
  grow(from, dir, length, radius, 0); return out;
};

/*@flow*/
/* A line that follows a direction field p => [x, y, z]: field lines, currents, wind, trajectories. */
Form.flow = (field, start, { step = .1, n = 200, stop, both = false } = {}) => {
  const run = s => { const out = []; let p = start.slice(); for (let i = 0; i < n; i++) { const a = field(p); if (len(a) < 1e-9) break; const m = add(p, unit(a), s * step / 2), b = field(m); if (len(b) < 1e-9) break; p = add(p, unit(b), s * step); if (stop?.(p)) break; out.push(p); } return out; };
  return both ? [...run(-1).reverse(), start, ...run(1)] : [start, ...run(1)];
};

/*@pattern*/
/* Copies: arrays of { at, rot | dir, spin, scale, value } for a primitive's `each`. Every maker takes a last argument
   vary(i, random) => fields to override, seeded. */
const vary = (list, fn, seed = 1) => { if (!fn) return list; const r = Form.rand(seed); return list.map((e, i) => ({ ...e, ...fn(i, r, e) })); };
Form.row = (n, step, fn) => vary(Array.from({ length: n }, (_, i) => ({ at: (Array.isArray(step) ? step : [0, step, 0]).map(s => s * (i - (n - 1) / 2)) })), fn);
/* Around y. face: local +y points outwards, else copies are only turned. */
Form.ring = (n, r, { y = 0, from = 0, to = TAU, face = false } = {}, fn) => vary(Array.from({ length: n }, (_, i) => {
  const a = from + (to - from) * i / (Math.abs(to - from - TAU) < 1e-6 ? n : Math.max(1, n - 1)), at = [r * Math.cos(a), y, r * Math.sin(a)]; return face ? { at, dir: [Math.cos(a), 0, Math.sin(a)] } : { at, rot: [0, -a, 0] };
}), fn);
Form.grid = ([nx = 1, ny = 1, nz = 1], [sx = 0, sy = 0, sz = 0], fn, { stagger = 0 } = {}) => { const o = []; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) o.push({ at: [(i - (nx - 1) / 2 + (k % 2 ? stagger : 0)) * sx, (j - (ny - 1) / 2) * sy, (k - (nz - 1) / 2) * sz] }); return vary(o, fn); };
/* Wrapped on a cylinder around y, local +y outwards: knurls, scales, perforations, rivets. */
Form.wrap = (around, rows, r, step, { stagger = .5, y = 0 } = {}, fn) => { const o = []; for (let j = 0; j < rows; j++) for (let i = 0; i < around; i++) { const a = (i + (j % 2 ? stagger : 0)) / around * TAU, d = [Math.cos(a), 0, Math.sin(a)]; o.push({ at: [r * d[0], y + (j - (rows - 1) / 2) * step, r * d[2]], dir: d }); } return vary(o, fn); };
Form.along = (path, n, fn) => vary(Array.from({ length: n }, (_, i) => { const u = n > 1 ? i / (n - 1) : 0, k = u * (path.length - 1), a = Math.min(path.length - 2, Math.floor(k)); return { at: path[a].map((v, q) => lerp(v, path[a + 1][q], k - a)), dir: unit(sub(path[a + 1], path[a])), u }; }), fn);
/* Scattered over a geometry, local +y along the normal; gap keeps them apart. */
Form.scatter = (g, n, { seed = 1, gap = 0, keep } = {}, fn) => {
  const r = Form.rand(seed), A = []; let s = 0; const V = i => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]];
  for (let t = 0; t < g.idx.length; t += 3) { const [a, b, c] = [V(g.idx[t]), V(g.idx[t + 1]), V(g.idx[t + 2])]; s += len(cross(sub(b, a), sub(c, a))); A.push(s); }
  const o = []; for (let tries = 0; o.length < n && tries < n * 30; tries++) {
    const q = r() * s; let lo = 0, hi = A.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (A[m] < q) lo = m + 1; else hi = m; }
    let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const ids = [0, 1, 2].map(k => g.idx[lo * 3 + k]), mix3 = a => [0, 1, 2].map(k => a[ids[0] * 3 + k] * (1 - u - v) + a[ids[1] * 3 + k] * u + a[ids[2] * 3 + k] * v);
    const at = mix3(g.pos), dir = unit(mix3(g.nrm)); if (keep && !keep(at, dir)) continue; if (gap && o.some(e => len(sub(e.at, at)) < gap)) continue; o.push({ at, dir, spin: r(0, TAU) });
  }
  return vary(o, fn, seed);
};

/*@text*/
/* Writing as a body: raised, engraved or flush. Lies in x-z, reads along +x with its top towards -z; map(x, z)
   returns where the point goes ([x, y, z], or { at, up }), so marks follow a dish, a barrel or a bend. */
Form.text = (str, { size = 5, depth = .2, font = '600 100px Geist, "Helvetica Neue", Arial, sans-serif', align = 'center', spacing = 0, map, res = 56 } = {}) => {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), px = Math.round(res * 1.4), f = font.replace(/\d+px/, px + 'px'), chars = [...str];
  x.font = f; const adv = chars.map((ch, i) => x.measureText(chars.slice(0, i).join('')).width + i * spacing * px), W = Math.ceil(x.measureText(str).width + chars.length * spacing * px) + 8, H = Math.ceil(px * 1.4);
  c.width = W; c.height = H; x.font = f; x.textBaseline = 'alphabetic'; chars.forEach((ch, i) => x.fillText(ch, 4 + adv[i], px * 1.05));
  const d = x.getImageData(0, 0, W, H).data, A = (i, j) => i < 0 || j < 0 || i >= W || j >= H ? 0 : d[(j * W + i) * 4 + 3] / 255 - .5;
  const cap = x.measureText('H').actualBoundingBoxAscent || px * .72, k = size / cap, ox = align === 'center' ? W / 2 : align === 'right' ? W - 4 : 4, oy = px * 1.05 - cap / 2;
  const g = { pos: [], nrm: [], idx: [], uv: [], tan: [], edge: [], ao: [], value: [] };
  const put = (i, j, h, n) => { // canvas point to body
    const X = (i - ox) * k, Z = (j - oy) * k, m = map ? map(X, Z) : [X, 0, Z], flat = Array.isArray(m), at = flat ? m : m.at, up = flat ? [0, 1, 0] : m.up; g.pos.push(...add(at, up, h)); g.nrm.push(...(n || up)); g.uv.push(X, Z); g.tan.push(1, 0, 0); g.edge.push(n ? 1 : 0); g.ao.push(1); g.value.push(0); return g.pos.length / 3 - 1;
  };
  const poly = p => { const a = p.map(q => put(q[0], q[1], depth)); for (let i = 1; i < a.length - 1; i++) g.idx.push(a[0], a[i], a[i + 1]); };
  for (let j = 0; j < H - 1; j++) {
    let run = -1; const flush = i => { if (run >= 0) for (let s = run; s < i; s += 6) { const e = Math.min(i, s + 6); poly([[s, j], [e, j], [e, j + 1], [s, j + 1]]); } run = -1; };
    for (let i = 0; i < W - 1; i++) {
      const v = [A(i, j), A(i + 1, j), A(i + 1, j + 1), A(i, j + 1)], q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], on = v.filter(t => t > 0).length;
      if (on === 4) { if (run < 0) run = i; continue; } flush(i); if (!on) continue;
      const shape = [], cuts = [];
      for (let e = 0; e < 4; e++) { const f2 = (e + 1) % 4; if (v[e] > 0) shape.push(q[e]); if ((v[e] > 0) !== (v[f2] > 0)) { const t = v[e] / (v[e] - v[f2]), m = [lerp(q[e][0], q[f2][0], t), lerp(q[e][1], q[f2][1], t)]; shape.push(m); cuts.push([m, v[e] > 0]); } }
      poly(shape);
      if (depth > 0) for (let s = 0; s + 1 < cuts.length; s += 2) {
        let a = cuts[s], b = cuts[s + 1]; if (!a[1]) [a, b] = [b, a];
        const n = unit([(b[0][1] - a[0][1]), 0, -(b[0][0] - a[0][0])]), w = [put(...a[0], depth, n), put(...b[0], depth, n), put(...b[0], 0, n), put(...a[0], 0, n)]; g.idx.push(w[0], w[1], w[2], w[0], w[2], w[3]);
      }
    }
    flush(W - 1);
  }
  g.decal = true; // lies on something: drawn in front of it even where depth runs out of digits
  return g;
};
/* map functions for text and other flat work: onto a barrel around y, reading around it. */
Form.around = (r, { y = 0, angle = 0 } = {}) => (x, z) => { const a = angle - x / r; return { at: [r * Math.cos(a), y - z, r * Math.sin(a)], up: [Math.cos(a), 0, Math.sin(a)] }; };

/*@end*/
window.Form = Form;
})();
