/* plane.js: figures in 2D, without libraries. A figure is one function draw(p, v, t) that draws everything from the
   values v and the time t with the pen p, in real pixels, so type stays crisp at every size. The operations carry the
   look: past, present and future, light, depth, label placement and motion come from them, not from the page.

   Plane.mount(host, {
     label: 'text for screen readers', inputs, notes,          controls.js; v.id glides to a new value, exact.id has it at once
     play: { duration, steps: [{ at, label }], speed, loop },  time in seconds; steps may be a function of the values
     draw(p, v, t, exact), readout(exact, t), caption(exact, t) })
   Returns { set({ id: value }), seek(t), run(on), values }.

   Colours are roles that follow the theme: ink soft quiet faint line hair ground surface, amber and coral for what is
   current, blue green violet red for kinds, earth sand rock leaf water for places. Any CSS colour works too.
   A box is [x, y, w, h]. Style options everywhere: stroke, width, fill, dash, opacity, mark: { title, body, specs }.
   Modules are marked as in form.js; inline.py keeps the used ones. */
(function () {
'use strict';
const Plane = {}, NS = 'http://www.w3.org/2000/svg', Pen = {};
Plane.pen = Pen; // Plane.pen.star = function (c, r) { this.path(...); } adds an operation

/*@core*/
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), n1 = v => Math.round(v * 100) / 100;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
Object.assign(Plane, { lerp, clamp, smooth });
const INK = { ink: '--ink-1', soft: '--ink-2', quiet: '--ink-3', faint: '--ink-4', line: '--sep-strong', hair: '--sep-soft', edge: '--edge', ground: '--work', surface: '--surface', amber: '--amber', coral: '--coral' };
const EXTRA = { blue: ['.52 .10 245', '.72 .09 240'], green: ['.52 .09 160', '.74 .09 160'], violet: ['.52 .11 300', '.73 .10 300'], red: ['.55 .17 25', '.70 .15 25'], earth: ['.55 .05 60', '.50 .045 60'], sand: ['.80 .06 85', '.70 .055 85'], rock: ['.62 .012 70', '.46 .012 70'], leaf: ['.62 .08 135', '.52 .07 135'], water: ['.66 .07 230', '.52 .075 235'] };
const ink = c => c == null ? 'none' : INK[c] ? `var(${INK[c]})` : EXTRA[c] ? `light-dark(oklch(${EXTRA[c][0]}),oklch(${EXTRA[c][1]}))` : c;
Plane.mix = (a, b, share = .5) => `color-mix(in oklab, ${ink(a)} ${(share * 100).toFixed(1)}%, ${ink(b)})`;
Plane.rand = seed => { let s = (seed * 2654435761) >>> 0 || 1; return (a = 0, b = 1) => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return a + (b - a) * (s / 4294967296); }; };
/* Divide a box: split(box, [2, 1]) side by side when wide, stacked when tall, or as dir says. */
Plane.split = ([x, y, w, h], shares, { gap = 32, dir = w > h * 1.1 ? 'x' : 'y' } = {}) => { const sum = shares.reduce((a, b) => a + b, 0), room = (dir === 'x' ? w : h) - gap * (shares.length - 1); let at = 0; return shares.map(s => { const l = room * s / sum, b = dir === 'x' ? [x + at, y, l, h] : [x, y + at, w, l]; at += l + gap; return b; }); };
Plane.inset = ([x, y, w, h], a, b = a, c = a, d = b) => [x + d, y + a, w - b - d, h - a - c];
/* Points to a path. curve runs smoothly through all points, round is the radius at the corners of a polyline. */
Plane.path = (pts, { close = false, curve = false, round = 0 } = {}) => {
  if (typeof pts === 'string') return pts; if (!pts.length) return '';
  const n = pts.length, P = i => close ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)], c = p => n1(p[0]) + ' ' + n1(p[1]);
  if (curve) { let d = 'M' + c(pts[0]); for (let i = 0; i < (close ? n : n - 1); i++) { const [a, b, e, f] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; d += `C${n1(b[0] + (e[0] - a[0]) / 6)} ${n1(b[1] + (e[1] - a[1]) / 6)} ${n1(e[0] - (f[0] - b[0]) / 6)} ${n1(e[1] - (f[1] - b[1]) / 6)} ${c(e)}`; } return d + (close ? 'Z' : ''); }
  if (round) { let d = ''; for (let i = 0; i < n; i++) { const b = pts[i]; if (!close && (i === 0 || i === n - 1)) { d += (i ? 'L' : 'M') + c(b); continue; } const cut = q => { const l = Math.hypot(q[0] - b[0], q[1] - b[1]) || 1, r = Math.min(round, l / 2); return [b[0] + (q[0] - b[0]) / l * r, b[1] + (q[1] - b[1]) / l * r]; }; d += (d ? 'L' : 'M') + c(cut(P(i - 1))) + 'Q' + c(b) + ' ' + c(cut(P(i + 1))); } return d + (close ? 'Z' : ''); }
  return 'M' + pts.map(c).join('L') + (close ? 'Z' : '');
};
/* A point at share u of a polyline with its direction, and the piece between two shares. */
const lengths = pts => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return L; };
Plane.at = (pts, u, L = lengths(pts)) => { const s = clamp(u) * L[L.length - 1]; let i = 1; while (i < pts.length - 1 && L[i] < s) i++; const a = pts[i - 1], b = pts[i], t = (s - L[i - 1]) / ((L[i] - L[i - 1]) || 1); return { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
Plane.piece = (pts, u0, u1) => { const L = lengths(pts), T = L[L.length - 1], a = Plane.at(pts, u0, L), b = Plane.at(pts, u1, L); return [[a.x, a.y], ...pts.filter((_, i) => L[i] > u0 * T && L[i] < u1 * T), [b.x, b.y]]; };

let ruler = null; const measured = new Map(), fontOf = o => `${o.weight || 500} ${o.size || 13}px ${o.mono ? 'ui-monospace,SFMono-Regular,Menlo,monospace' : '-apple-system,BlinkMacSystemFont,"Helvetica Neue",sans-serif'}`;
Plane.width = (s, o = {}) => { const f = fontOf(o), k = f + s; if (!measured.has(k)) { ruler ??= document.createElement('canvas').getContext('2d'); ruler.font = f; measured.set(k, ruler.measureText(s).width); } return measured.get(k); };

function makePen(svg, reduced, onMark) {
  const p = Object.create(Pen), defs = document.createElementNS(NS, 'defs'), art = document.createElementNS(NS, 'g'), pool = [], made = new Map(), eased = new Map(), kept = new Map(), spots = new Map(); let k = 0, parent = art, busy = false, last = 0;
  defs.innerHTML = '<filter id="pl-shadow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000" flood-opacity=".30"/></filter>'; svg.append(defs, art); p.svg = svg; p.defs = defs;
  /* One frame: size, time, what to draw. True while something still moves. */
  p.draw = (w, h, t, fn, jump = false) => { // jump: nothing glides, so the same time gives the same picture
    const now = performance.now(); p.dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60); last = now; Object.assign(p, { w, h, t, box: [0, 0, w, h], still: jump || reduced.matches, solid: [], labels: [], left: [], bodies: [], out: [], frame: (p.frame || 0) + 1 });
    if (jump) spots.clear(); k = 0; parent = art; art._n = 0; busy = false; fn(p); place(); for (let i = k; i < pool.length; i++) pool[i].remove(); pool.length = k; if (!busy) last = 0; return busy;
  };
  p.node = (tag, attrs, o = {}, text) => {
    if (p.mute) return {};
    let e = pool[k]; if (!e || e.tagName !== tag) { const f = document.createElementNS(NS, tag); if (e) e.replaceWith(f); f._a = {}; pool[k] = e = f; } if (e.parentNode !== parent || parent.children[parent._n] !== e) parent.insertBefore(e, parent.children[parent._n] || null); parent._n++; k++;
    const a = { ...attrs, fill: ink(o.fill), stroke: ink(o.stroke), 'stroke-width': o.stroke ? o.width ?? 1.25 : null, 'stroke-dasharray': o.dash ? [].concat(o.dash).join(' ') : null, 'stroke-linecap': o.stroke ? o.cap || 'round' : null, 'stroke-linejoin': o.stroke ? 'round' : null, opacity: o.opacity == null ? null : n1(o.opacity), transform: o.transform ?? attrs.transform ?? null, filter: o.shadow ? 'url(#pl-shadow)' : null, 'clip-path': o.clip || null, tabindex: o.mark ? 0 : null, role: o.mark ? 'button' : null, 'aria-label': o.mark ? o.mark.title : null, class: o.mark ? 'pl-mark' : null };
    for (const n in a) if (e._a[n] !== a[n]) { if (a[n] == null) e.removeAttribute(n); else e.setAttribute(n, a[n]); e._a[n] = a[n]; }
    if (text !== undefined && e._t !== text) { e.textContent = text; e._t = text; }
    e._m = o.mark; if (o.mark && !e._l) { e._l = 1; e.addEventListener('click', () => e._m && onMark?.(e, e._m)); e.addEventListener('keydown', q => { if (e._m && (q.key === 'Enter' || q.key === ' ')) { q.preventDefault(); q.stopPropagation(); onMark?.(e, e._m); } }); }
    return e;
  };
  p.path = (pts, o = {}) => p.node('path', { d: Plane.path(pts, o) }, o.fill || o.stroke ? o : { ...o, stroke: 'ink' });
  p.line = (a, b, o = {}) => p.path([a, b], { stroke: 'line', ...o });
  p.circle = ([x, y], r, o = {}) => p.node('circle', { cx: n1(x), cy: n1(y), r: n1(Math.max(0, r)) }, { fill: 'ink', ...o });
  p.rect = ([x, y, w, h], o = {}) => p.node('rect', { x: n1(x), y: n1(y), width: n1(Math.max(0, w)), height: n1(Math.max(0, h)), rx: o.r ?? 0 }, { fill: 'ink', ...o });
  /* Text exactly here. Prefer label() when the place may be taken. */
  p.text = (s, [x, y], o = {}) => {
    let size = o.size || 13, w = Plane.width(String(s), o), left = o.align === 'left' ? x : o.align === 'right' ? x - w : x - w / 2;
    if (!o.rotate && parent === art && !p.zoomed) { // what would run out of the drawing moves in, and shrinks if it is too long
      if (w > p.w + 8 && size > 10) { size = Math.max(10, size * (p.w + 8) / w); o = { ...o, size }; w = Plane.width(String(s), o); left = o.align === 'left' ? x : o.align === 'right' ? x - w : x - w / 2; }
      const dx = Math.max(-4 - left, Math.min(0, p.w + 4 - left - w)); x += dx; left += dx; y = Math.max(size * .3, Math.min(p.h - size * .3, y));
    }
    if (!o.rotate) p.solid.push([left - 3, y - size * .65, w + 6, size * 1.3]); return p.node('text', { x: n1(x), y: n1(y), 'text-anchor': { left: 'start', right: 'end' }[o.align] || 'middle', 'dominant-baseline': 'central', transform: o.rotate ? `rotate(${n1(o.rotate)} ${n1(x)} ${n1(y)})` : null, style: `font:${o.weight || 500} ${size}px/1.2 var(${o.mono ? '--mono' : '--font'});${o.halo ? 'paint-order:stroke;' : ''}font-variant-numeric:tabular-nums` }, { fill: o.fill || 'soft', stroke: o.halo || null, width: 3.5, opacity: o.opacity, mark: o.mark }, String(s)); };
  /* A name for something at a point. It finds a free place beside it, keeps that place, and draws a leader when it has
     to stand further off. side: the place you would like ('right' | 'left' | 'top' | 'bottom'). */
  p.label = (s, at, o = {}) => { if (!p.mute) p.labels.push({ s: String(s), at, o }); };
  function place() {
    const hit = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
    const [bx, by, bw, bh] = p.box, seen = {}, inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
    const top = (x, y) => { for (let i = p.bodies.length - 1; i >= 0; i--) if (inside(x, y, p.bodies[i])) return i; return -1; }; // which body lies on top there
    for (const { s, at, o } of p.labels) {
      const size = o.size || 13, w = Plane.width(s, o), h = size * 1.35, key = (o.key || s) + '#' + (seen[s] = (seen[s] || 0) + 1), before = spots.get(key), own = top(...at), want = { right: 0, left: 1, top: 2, bottom: 3 }[o.side] ?? 0; let best = null;
      [o.gap ?? 10, 24, 42, 66, ...(p.bodies.length ? [100, 150, 210] : [])].forEach((d, di) => [[1, 0], [-1, 0], [0, -1], [0, 1], [.75, -.75], [-.75, -.75], [.75, .75], [-.75, .75]].forEach(([dx, dy], i) => {
        const cx = at[0] + dx * (d + w / 2) * (dx && dy ? 1 : 1), cy = at[1] + dy * (d + h / 2), r = [cx - w / 2 - 3, cy - h / 2, w + 6, h];
        let c = di * 26 + (i === want ? 0 : i < 4 ? 9 : 14) + (before === di * 8 + i ? -20 : 0); for (const q of p.solid) c += hit(r, q) * .6;
        for (const X of p.bodies.length ? [cx - w / 2, cx, cx + w / 2] : []) { const b = top(X, cy); if (b >= 0 && b !== own) c += 60; } // a name on another thing names the wrong thing
        c += 9 * (Math.max(0, bx - r[0]) + Math.max(0, r[0] + r[2] - bx - bw) + Math.max(0, by - r[1]) + Math.max(0, r[1] + h - by - bh)); if (!best || c < best.c) best = { c, cx, cy, id: di * 8 + i, d: di };
      }));
      if (p.w < 600 && p.solid.reduce((q, b) => q + hit([best.cx - w / 2, best.cy - h / 2, w, h], b), 0) > w * h * .22) { p.left.push(s); continue; } // no room on a phone: rather no name than an unreadable one
      best.off = own >= 0 && top(best.cx, best.cy) !== own; spots.set(key, best.id); const x = p.to('lx' + key, best.cx, .09), y = p.to('ly' + key, best.cy, .09);
      if (best.d > 0 || best.off) { const l = Math.hypot(x - at[0], y - at[1]) || 1, e = Math.min(Math.abs((w / 2 + 4) / ((x - at[0]) / l || 1e-6)), Math.abs((h / 2 + 1) / ((y - at[1]) / l || 1e-6))); if (l - e > 8) p.path([[at[0] + (x - at[0]) / l * (best.off ? 0 : 5), at[1] + (y - at[1]) / l * (best.off ? 0 : 5)], [x - (x - at[0]) / l * e, y - (y - at[1]) / l * e]], { stroke: 'quiet', width: 1, opacity: o.opacity }); }
      p.text(s, [x, y], { ...o, align: 'center' });
    }
  }
  /* Everything drawn inside shares a transform, a clip or an opacity. */
  p.group = (o, fn) => { if (p.mute) return fn(); const g = p.node('g', {}, o), up = parent; g._n = 0; parent = g; fn(); parent = up; };
  /* Glides to a target under a name: p.to('bar', height). p.show('hint', on) is the same for 0..1. */
  p.to = (key, target, tau = .11) => { const q = eased.get(key); if (q === undefined || p.still) { eased.set(key, target); return target; } const d = target - q, v = Math.abs(d) < 1e-3 * (Math.abs(target) + 1) ? target : q + d * (1 - Math.exp(-p.dt / tau)); eased.set(key, v); if (v !== target) busy = true; return v; };
  p.show = (key, on) => { if (!eased.has(key)) eased.set(key, 0); return p.to(key, on ? 1 : 0, .14); };
  /* Compute once and keep while key stays the same: terrain, layouts, streamlines. */
  p.once = (slot, key, make) => { const c = kept.get(slot); if (c && c.key === key) return c.v; const v = make(); kept.set(slot, { key, v }); return v; };
  p.wake = () => { busy = true; };
  const def = p.def = (key, html) => { if (!made.has(key)) { const id = 'pl-' + made.size + '-' + Math.random().toString(36).slice(2, 6); defs.insertAdjacentHTML('beforeend', html(id)); made.set(key, `url(#${id})`); } return made.get(key); };
  /* Fills: fade runs through colours ([colour, opacity] or colour) along an angle, 90 is downwards. */
  p.fade = (stops, angle = 90) => def('g' + angle + stops.join('|'), id => { const a = angle * Math.PI / 180, c = Math.cos(a) / 2, s = Math.sin(a) / 2; return `<linearGradient id="${id}" x1="${n1(.5 - c)}" y1="${n1(.5 - s)}" x2="${n1(.5 + c)}" y2="${n1(.5 + s)}">${stops.map((q, i) => { const [col, op] = [].concat(q); return `<stop offset="${i / (stops.length - 1)}" style="stop-color:${ink(col)};stop-opacity:${op ?? 1}"/>`; }).join('')}</linearGradient>`; });
  p.hatch = (colour = 'faint', gap = 6, angle = 45, width = 1) => def('h' + [colour, gap, angle, width], id => `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})"><path d="M0 0V${gap}" style="stroke:${ink(colour)}" stroke-width="${width}"/></pattern>`);
  p.dots = (colour = 'faint', gap = 8, r = 1) => def('d' + [colour, gap, r], id => `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="${gap / 2}" cy="${gap / 2}" r="${r}" style="fill:${ink(colour)}"/></pattern>`);
  /* Light on the ground around a point. Small, and only for what is current. */
  p.glow = ([x, y], r, colour = 'amber', alpha = .5) => p.circle([x, y], r, { fill: def('glow' + colour, id => `<radialGradient id="${id}"><stop offset="0" style="stop-color:${ink(colour)}" stop-opacity=".9"/><stop offset=".25" style="stop-color:${ink(colour)}" stop-opacity=".34"/><stop offset="1" style="stop-color:${ink(colour)}" stop-opacity="0"/></radialGradient>`), opacity: alpha });
  p.clip = d => { const key = 'c' + k; let c = made.get(key); if (!c) { const id = 'pl-c' + made.size + Math.random().toString(36).slice(2, 6); defs.insertAdjacentHTML('beforeend', `<clipPath id="${id}"><path/></clipPath>`); made.set(key, c = { url: `url(#${id})`, el: defs.lastElementChild.firstElementChild }); } c.el.setAttribute('d', Plane.path(d, { close: true })); return c.url; };
  /* Move the eye: everything scales around a point of the drawing. p.look() goes back to the whole. */
  p.look = (c, zoom = 1) => { p.zoomed = !!c; const [x, y] = c || [p.w / 2, p.h / 2], z = p.to('look-z', c ? zoom : 1, .3), X = p.to('look-x', x, .3), Y = p.to('look-y', y, .3); art.setAttribute('transform', `translate(${n1(p.w / 2)} ${n1(p.h / 2)}) scale(${z.toFixed(4)}) translate(${n1(-X)} ${n1(-Y)})`); };
  /* The current value on a line: a dot with its precision ring. */
  p.dot = (c, o = {}) => { const col = o.fill || 'amber'; p.glow(c, 22, col, .35); p.circle(c, 9, { fill: null, stroke: col, width: .9, opacity: .5 }); return p.circle(c, 4.5, { fill: col, ...o }); };
  /* A plate that holds a thing: box, title, sub line. on 0..1 lights it. */
  p.card = (box, { title, sub, on = 0, fill, mark, opacity } = {}) => {
    const [x, y, w, h] = box; p.solid.push(box); p.rect(box, { r: 8, fill: fill || p.fade([Plane.mix('surface', 'ink', .97), 'surface']), stroke: 'edge', width: 1, shadow: true, opacity, mark });
    p.path([[x + 8, y + .75], [x + w - 8, y + .75]], { stroke: 'ink', width: 1, opacity: .16 * (opacity ?? 1) }); if (on > .01) { p.rect([x, y, w, h], { r: 8, fill: 'amber', opacity: .07 * on }); p.path([[x + 10, y + h - 1], [x + 10 + (w - 20) * on, y + h - 1]], { stroke: 'amber', width: 1.75 }); }
    const fit = (s, size) => Math.max(10, Math.min(size, size * (w - 14) / Plane.width(s, { size, weight: 600 })));
    if (title) p.text(title, [x + w / 2, y + h / 2 - (sub ? 9 : 0)], { size: fit(title, 14), weight: 600, fill: 'ink', opacity }); if (sub) p.text(sub, [x + w / 2, y + h / 2 + 10], { size: fit(sub, 12), fill: 'quiet', opacity });
  };
  return p;
}
/* The pen on an SVG of your own: Plane.on(svg).draw(width, height, time, p => ...). The 3D kit uses it for overlays. */
Plane.on = (svg, reduced = matchMedia('(prefers-reduced-motion: reduce)'), onMark) => { style(); return makePen(svg, reduced, onMark); };
function style() {
  if (document.getElementById('pl-css')) return;
  document.head.append(Object.assign(document.createElement('style'), { id: 'pl-css', textContent: `.pl-svg,.pl-paint{position:absolute;display:block}.pl-svg{overflow:visible;user-select:none;-webkit-user-select:none}.pl-paint{pointer-events:none}.pl-mark{cursor:pointer;outline:none}.pl-mark:focus-visible{stroke:var(--amber);stroke-width:2px}
@media(hover:hover){.pl-mark:hover{filter:brightness(1.12)}}.td-bar.playback>.fp-drive{flex:1 1 0;display:flex}.td-bar .fp-run{flex:0 0 88px}.td-bar .fp-drive .fc-cell{flex:2 1 0;min-width:88px}.td-bar .fg-steps{flex:1 1 300px;max-width:420px;min-height:0;box-shadow:inset 1px 0 0 var(--sep-soft)}.td-bar>.td-readout{flex:none;box-shadow:inset 1px 0 0 var(--sep-strong)}
.is-compact .pl-bar{height:auto;flex-direction:column-reverse;overflow:visible}.is-below .pl-bar>.fp-drive{display:grid;flex:none}.is-below .pl-bar>.td-readout{min-height:36px;padding:0 16px;box-shadow:inset 0 -1px 0 var(--sep-soft)}.is-short .pl-bar{height:48px;flex-direction:row}.pl-bar>.td-readout{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(max-width:700px){.td-bar>button{padding:0 14px}.td-bar .td-readout{min-width:0;padding:0 12px;overflow:hidden;text-overflow:ellipsis}}` }));
}

Plane.mount = (host, cfg) => {
  const { compact } = window.FigureChrome(); style(); const calm = matchMedia('(prefers-reduced-motion: reduce)'), play = cfg.play, svg = document.createElementNS(NS, 'svg'), cinema = /[?&]cinema=1\b/.test(location.search);
  if (cinema) document.documentElement.classList.add('td-cinema');
  svg.setAttribute('class', 'pl-svg'); svg.setAttribute('role', 'group'); svg.setAttribute('aria-label', cfg.label || document.title); host.append(svg);
  const pop = Object.assign(document.createElement('div'), { className: 'td-popover', hidden: true }); pop.style.position = 'fixed'; pop.setAttribute('role', 'dialog'); document.body.append(pop);
  let anchor = null, said = ''; const shut = () => { pop.classList.remove('is-open'); pop.hidden = true; anchor = null; said = ''; };
  const explain = () => {
    const m = anchor?._m; if (!m || !anchor.isConnected) { if (anchor) shut(); return; } const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), html = `<div class="td-pop-head"><h3>${esc(m.title)}</h3></div><p class="td-pop-job">${esc(m.body)}</p>${m.specs ? '<dl class="td-specs">' + m.specs.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('') + '</dl>' : ''}`;
    if (html !== said) pop.innerHTML = said = html; pop.hidden = false; const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight; let x = r.right + 16, y = r.top + r.height / 2 - h / 2;
    if (x + w > innerWidth - 16) x = r.left - 16 - w; if (x < 16) { x = clamp(r.left + r.width / 2 - w / 2, 16, innerWidth - 16 - w); y = r.top - 16 - h < 70 ? r.bottom + 16 : r.top - 16 - h; } pop.style.left = x + 'px'; pop.style.top = clamp(y, 76, Math.max(76, innerHeight - 68 - h)) + 'px'; requestAnimationFrame(() => pop.classList.add('is-open'));
  };
  const pen = makePen(svg, calm, el => { if (anchor === el) return shut(); anchor = el; explain(); });
  addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest?.('.pl-mark')) shut(); });
  const bar = document.createElement('div'), S = { t: 0, on: false, until: null }, steps = () => typeof play?.steps === 'function' ? play.steps(exact) : play?.steps, span = () => typeof play.duration === 'function' ? play.duration(exact) : play.duration; bar.className = 'td-bar playback pl-bar';
  const out = Object.assign(document.createElement('span'), { className: 'td-readout' }), drive = Object.assign(document.createElement('div'), { className: 'fp-drive' }); out.setAttribute('aria-live', 'polite');
  const time = play && window.FigureSlider(play.label || 'Time', { min: 0, max: 1 }), scrub = time?.input, runB = play && Object.assign(document.createElement('button'), { type: 'button', className: 'fp-run', textContent: 'Run' }), stepper = play?.steps && window.FigureStepper(goStep);
  if (play) { runB.setAttribute('aria-pressed', 'false'); runB.addEventListener('click', e => { if (S.t >= span()) S.t = 0; go(!S.on); if (e.detail > 0) runB.blur(); }); drive.append(runB, time.el, ...(stepper ? [stepper.el] : [])); bar.append(drive); } bar.append(out); host.append(bar);
  const controls = window.FigureControls(host, { inputs: cfg.inputs, notes: cfg.notes, caption: !!(play?.steps || cfg.caption), onChange: () => wake() }), exact = controls.values, v = { ...exact }, vel = {};
  let raf = 0, last = 0, marked = ''; const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function advance(dt) {
    let moving = false;
    for (const id in exact) { // critically damped, keeps its speed when the target moves
      if (typeof exact[id] !== 'number' || calm.matches || cfg.inputs?.find(d => d.id === id)?.options) { v[id] = exact[id]; continue; } const w = 24, big = Math.abs(exact[id]) + 1; vel[id] = (vel[id] || 0) + (w * w * (exact[id] - v[id]) - 2 * w * (vel[id] || 0)) * dt; v[id] += vel[id] * dt;
      if (Math.abs(exact[id] - v[id]) < 1e-4 * big && Math.abs(vel[id]) < 1e-2 * big) { v[id] = exact[id]; vel[id] = 0; } else moving = true;
    }
    if (S.on) { S.t += dt * (play.speed || 1); const end = S.until ?? span(); if (S.t >= end) { if (play.loop && S.until == null) S.t %= span(); else { S.t = end; go(false); } } moving = true; }
    return moving;
  }
  function render(jump) {
    const s = steps()?.filter(q => q.at <= S.t + 1e-6).pop(); controls.say(cfg.caption ? cfg.caption(exact, S.t) : s ? s.label : ''); layout();
    const b = svg.getBoundingClientRect(); Plane.paint?.begin(host, svg); const busy = pen.draw(b.width, b.height, S.t, p => cfg.draw(p, v, S.t, exact), jump === true); Plane.paint?.end();
    if (stepper) { const list = window.FigureSteps(steps()).map(q => ({ at: q.at / span(), name: q.name })), key = list.map(q => q.at).join(); if (key !== marked) { marked = key; time.el.querySelector('.fc-marks')?.remove(); time.marks(list.map(q => q.at)); } stepper.set(list, S.t / span(), 1, !!play.loop); }
    if (scrub) { const u = S.t / span(); if (document.activeElement !== scrub || S.on) scrub.value = u; scrub.style.setProperty('--p', u * 100 + '%'); }
    out.textContent = cfg.readout ? cfg.readout(exact, S.t) : ''; out.style.display = cfg.readout ? '' : 'none'; if (anchor) explain(); return busy;
  }
  function frame(now) { raf = 0; const dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60); last = now; const a = advance(dt), b = render(); if (a || b) wake(); else last = 0; }
  function layout() {
    const a = host.getBoundingClientRect(), head = cinema ? 0 : document.querySelector('.stage-header')?.getBoundingClientRect().bottom || 0, low = cinema ? innerHeight : (controls.el || bar).getBoundingClientRect().top, m = innerWidth < 600 ? 14 : 28, more = cfg.notes && !cinema ? (innerWidth < 600 ? 28 : 18) : 0;
    Object.assign(svg.style, { left: m + 'px', top: head - a.top + m * .7 + more + 'px', width: a.width - 2 * m + 'px', height: Math.max(80, low - head - more - m * 1.4) + 'px' });
  }
  function go(on, until = null) { S.on = on; S.until = until; if (runB) { runB.setAttribute('aria-pressed', String(on)); runB.textContent = on ? 'Pause' : 'Run'; } wake(); }
  // Forward plays to the next step, back stands at the one before.
  function goStep(s, way) { const t = s.at * span(); if (calm.matches || way < 0 || t < S.t) { S.t = t; go(false); } else go(true, t); }
  scrub?.addEventListener('input', () => { S.t = scrub.valueAsNumber * span(); go(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') shut(); if (!play || /^(INPUT|BUTTON|TEXTAREA|SELECT|SUMMARY)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey) return; if (e.key === ' ') { e.preventDefault(); runB.click(); } if (stepper && e.key === 'ArrowRight') stepper.el.lastChild.click(); if (stepper && e.key === 'ArrowLeft') stepper.el.firstChild.click(); });
  new ResizeObserver(() => { document.documentElement.style.setProperty('--dock', compact.matches ? bar.offsetHeight + 'px' : ''); wake(); }).observe(bar); new ResizeObserver(wake).observe(host); if (controls.el) new ResizeObserver(wake).observe(controls.el); new MutationObserver(wake).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', wake);
  // set, seek and draw act at once, so a capture can walk through time frame by frame.
  const api = { set: (o, jump = true) => { controls.set(o); if (jump) { Object.assign(v, exact); for (const id in vel) vel[id] = 0; } wake(); }, seek: t => { S.t = t; S.on = false; go(false); render(true); }, draw: () => render(true), run: on => go(on), get time() { return S.t; }, get duration() { return span(); }, values: exact, wake, svg, pen };
  window.workbenchScene = api; wake(); return api;
};

/*@body*/
/* Things made of something. matter: [L, C, hue, grain, gloss]. The colours are those of life and stay the same in both
   themes; grain names a texture, gloss 0..1 how hard the light sits. Plane.matter.jade = [.6, .09, 160, 'veins', .7] adds one. */
Plane.matter = {
  steel: [.74, .008, 250, 'brushed', .9], brass: [.75, .095, 85, 'brushed', .8], copper: [.63, .11, 45, 'brushed', .8], iron: [.45, .01, 260, 'fine', .45], plastic: [.84, .012, 250, 'fine', .6], black: [.31, .01, 265, 'fine', .5], rubber: [.27, .006, 60, 'fine', .1],
  wood: [.60, .075, 62, 'fibre', .2], paper: [.93, .012, 90, 'fine', 0], concrete: [.68, .008, 90, 'grain', 0], clay: [.50, .07, 42, 'layers', .1], sand: [.79, .06, 82, 'grain', 0], soil: [.39, .042, 55, 'pores', 0], rock: [.57, .014, 70, 'veins', .1], leaf: [.55, .095, 135, 'fine', .3],
  flesh: [.64, .115, 22, 'fibre', .5], skin: [.80, .05, 55, 'fine', .3], fat: [.88, .06, 92, 'pores', .4], bone: [.86, .045, 88, 'pores', .2], enamel: [.94, .014, 95, 'fine', .9], dentin: [.84, .066, 84, 'fine', .2], decay: [.34, .042, 52, 'pores', 0], blood: [.48, .16, 25, 'fine', .7],
  water: [.60, .085, 236, 'waves', .8, .72], glass: [.86, .02, 220, null, 1, .34], ice: [.90, .03, 225, 'veins', .8, .8], air: [.92, .015, 235, null, 0, .3],
};
/* Seamless noise as a small picture: how often it repeats across and down, how strong, ridged for veins and pores. */
const GRAIN = { fine: [60, 60, .06], grain: [64, 64, .20], brushed: [2, 70, .13], fibre: [3, 34, .20], layers: [2, 14, .26], pores: [26, 26, .30, 1], veins: [7, 10, .22, 1], waves: [3, 12, .16] }, tiles = {};
function tile(name) {
  if (tiles[name]) return tiles[name]; const [fx, fy, k, ridge] = GRAIN[name], N = 192, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = N; const img = g.createImageData(N, N), r = Plane.rand(fx * 97 + fy), oct = [1, 2, 4].map(m => ({ w: fx * m, h: fy * m, v: Array.from({ length: fx * m * fy * m }, () => r()) }));
  const at = (o, x, y) => { const X = x / N * o.w, Y = y / N * o.h, i = X | 0, j = Y | 0, a = X - i, b = Y - j, q = (u, w) => o.v[(w % o.h) * o.w + u % o.w], s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return lerp(lerp(q(i, j), q(i + 1, j), s), lerp(q(i, j + 1), q(i + 1, j + 1), s), t); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = at(oct[0], x, y) * .55 + at(oct[1], x, y) * .3 + at(oct[2], x, y) * .15; v = ridge ? 1 - Math.abs(v * 2 - 1) * 3.2 : v * 2 - 1; const i = (y * N + x) * 4, dark = ridge ? v > 0 : v < 0; img.data[i] = img.data[i + 1] = img.data[i + 2] = dark ? 0 : 255; img.data[i + 3] = 255 * k * (ridge ? Math.max(0, v) : Math.min(1, Math.abs(v) * 2.2)); }
  g.putImageData(img, 0, 0); return tiles[name] = c.toDataURL();
}
const matterOf = o => { const m = Plane.matter[o.matter || 'plastic'] || Plane.matter.plastic, [L, C, h] = m, t = (dl, dc = 1) => { const c = l => `oklch(${clamp(l + dl).toFixed(3)} ${(C * dc).toFixed(3)} ${h})`; return `light-dark(${c(L)},${c(L * .93)})`; }; return { t, grain: m[3], gloss: m[4], clear: m[5] ?? 1 }; };
/* A body with any outline: lit from the upper left, with the grain of its matter, a broken edge and a shadow. at, rot
   (degrees) and scale place it, and the grain moves with it. turned: 'x' | 'y' shades it as a round bar lying or
   standing. cut: true hatches it as a section. holes: more outlines inside. */
Pen.body = function (pts, o = {}) {
  const p = this, m = matterOf(o), { at = [0, 0], rot = 0, scale = 1, edge = 1.6 } = o, d = Plane.path(pts, { close: true, curve: o.curve, round: o.round }) + (o.holes || []).map(h => Plane.path(h, { close: true, curve: o.curve })).join(''), a = -rot * Math.PI / 180, lx = (Math.cos(a) + Math.sin(a) * -1) * .75, ly = (Math.sin(a) + Math.cos(a)) * .75, g = m.gloss, e = edge / scale;
  const P = typeof pts === 'string' ? [] : pts; if (P.length) { const c = Math.cos(-a), s = Math.sin(-a), X = P.map(q => at[0] + (q[0] * c - q[1] * s) * scale), Y = P.map(q => at[1] + (q[0] * s + q[1] * c) * scale), x = Math.min(...X), y = Math.min(...Y), w = Math.max(...X) - x, h = Math.max(...Y) - y; if (P.length > 2) p.bodies.push(X.map((v, i) => [v, Y[i]])); if (x < p.box[0] - 24 || y < p.box[1] - 24 || x + w > p.w + 24 || y + h > p.h + 24) p.out.push(o.matter || 'plastic'); }
  const turn = Math.round((90 - 35 - rot) / 15) * 15, fill = o.turned ? p.fade([m.t(-.16), m.t(.02), m.t(.05 + .13 * g), m.t(.01), m.t(-.10), m.t(-.24)], o.turned === 'x' ? 90 : 0) : p.fade([m.t(.05 + .03 * g), m.t(0), m.t(-.09)], turn);
  const put = (dx, dy, q) => p.node('path', { d, 'fill-rule': 'evenodd', transform: dx || dy ? `translate(${n1(dx)} ${n1(dy)})` : null }, q);
  p.group({ transform: at[0] || at[1] || rot || scale !== 1 ? `translate(${n1(at[0])} ${n1(at[1])}) rotate(${n1(rot)}) scale(${scale})` : undefined, opacity: o.opacity }, () => {
    if (o.shadow !== false && m.clear === 1) for (const q of [5, 2]) put(lx * q * .8 / scale, ly * q * .9 / scale, { fill: '#000', stroke: '#000', width: q / scale, opacity: .09 });
    put(0, 0, { fill, opacity: m.clear < 1 ? m.clear : null, mark: o.mark });
    p.group({ clip: p.clip(d) }, () => {
      if (m.grain) put(0, 0, { fill: p.grain(m.grain, o.turned === 'y' || o.along === 'y' ? 90 : 0) }); if (o.cut) put(0, 0, { fill: p.hatch(m.t(-.3), 7, 45, 1), opacity: .55 });
      put(-lx * e, -ly * e, { stroke: m.t(-.26), width: e * 2, opacity: .5 }); put(lx * e * .8, ly * e * .8, { stroke: '#fff', width: e * 1.6, opacity: .22 + .5 * g });
    });
    put(0, 0, { stroke: m.t(-.3), width: .8 / scale, opacity: .8 });
  });
};
Pen.grain = function (name, angle = 0) { const key = 'grain' + name + angle; return this.def(key, id => `<pattern id="${id}" width="192" height="192" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})"><image href="${tile(name)}" width="192" height="192"/></pattern>`); };
/* A round strand along points: wire, root, vessel, hose, hair. */
Pen.rod = function (pts, width, o = {}) {
  const m = matterOf(o), g = m.gloss, l = (k, dl, a = 1, s = 0) => this.path(pts.map(([x, y]) => [x - s, y - s]), { curve: o.curve, round: o.round, stroke: m.t(dl), width: Math.max(.6, width * k), cap: o.cap, opacity: a * (o.opacity ?? 1) * (k === 1 ? m.clear : 1) });
  l(1, -.24); l(.8, -.06, 1, width * .03); l(.5, .04, .8, width * .09); l(.18, .1 + .14 * g, .4 + .5 * g, width * .15); if (o.mark) this.path(pts, { curve: o.curve, stroke: 'transparent', width: Math.max(width, 14), mark: o.mark });
};
/* A coil spring from a to b, seen from the side; it keeps its turns when it is squeezed. */
Pen.spring = function (a, b, { r = 8, turns = 6, wire = 2.4, ...o } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], v = [-u[1], u[0]], at = (s, k) => [a[0] + u[0] * s * L + v[0] * k * r, a[1] + u[1] * s * L + v[1] * k * r], half = i => Array.from({ length: 9 }, (_, j) => { const t = (i + j / 8) / (turns * 2); return at(t, (i % 2 ? -1 : 1) * Math.cos(j / 8 * Math.PI)); });
  for (const back of [1, 0]) for (let i = back; i < turns * 2; i += 2) this.rod(half(i), wire, { matter: 'steel', ...o, opacity: back ? .45 : 1 });
};

/*@plot*/
/* scale(from data, to pixels) is a function; .ticks(n) gives round values, .inv goes back. */
Plane.scale = (d0, d1, r0, r1, log = false) => {
  const f = log ? Math.log10 : x => x, g = log ? x => 10 ** x : x => x, s = x => r0 + (f(x) - f(d0)) / (f(d1) - f(d0)) * (r1 - r0);
  s.inv = y => g(f(d0) + (y - r0) / (r1 - r0) * (f(d1) - f(d0)));
  s.ticks = (n = 5) => { if (log) { const o = []; for (let k = Math.ceil(f(d0) - 1e-9); k <= f(d1) + 1e-9; k++) o.push(10 ** k); return o; } const raw = Math.abs(d1 - d0) / n, m = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(q => q * m).find(q => q >= raw * .999), o = []; for (let x = Math.ceil(Math.min(d0, d1) / st - 1e-9) * st; x <= Math.max(d0, d1) + st * 1e-6; x += st) o.push(Math.abs(x) < st * 1e-6 ? 0 : +x.toPrecision(12)); return o; };
  s.d = [d0, d1]; s.r = [r0, r1]; return s;
};
/* A plot area in a box: p.plot(box, { x: [0, 10], y: [0, 90], xName, yName }) draws quiet axes and returns { x, y }. */
Pen.plot = function (box, { x: [a, b], y: [c, d], xName = '', yName = '', nx, ny, fx = String, fy = String, grid = true, logX, logY } = {}) {
  const wide = Math.max(...Plane.scale(c, d, 0, 1, logY).ticks(ny || 5).map(t => Plane.width(fy(t), { size: 11, mono: true }))) + 16, low = box[3] < 200 ? 8 : 0, [X, Y, W, H] = Plane.inset(box, yName ? 30 - low : 8, 14, xName ? 46 - low : 28, wide), x = Plane.scale(a, b, X, X + W, logX), y = Plane.scale(c, d, Y + H, Y, logY);
  for (const t of y.ticks(ny || Math.max(3, Math.round(H / 60)))) { if (grid) this.line([X, y(t)], [X + W, y(t)], { stroke: 'hair', width: 1 }); this.text(fy(t), [X - 10, y(t)], { size: 11, mono: true, align: 'right', fill: 'quiet' }); }
  for (const t of x.ticks(nx || Math.max(2, Math.round(W / 90)))) { this.line([x(t), Y + H], [x(t), Y + H + 5], { stroke: 'line', width: 1 }); this.text(fx(t), [x(t), Y + H + 17], { size: 11, mono: true, fill: 'quiet' }); }
  this.line([X, Y + H], [X + W, Y + H], { stroke: 'line' }); if (xName) this.text(xName, [X + W, Y + H + 37 - low * .75], { size: 12, align: 'right', fill: 'quiet' }); if (yName) this.text(yName, [X, Y - 18 + low * .75], { size: 12, align: 'left', fill: 'quiet' });
  return { x, y, box: [X, Y, W, H] };
};
/* A function or a list of data points as a curve between two scales. under fills the area below with fading light,
   to: x draws it only up to there and leaves the rest as a ghost; share: 0..1 does the same along a list of points, for
   curves that turn back on themselves. */
Pen.graph = function (fn, x, y, { n = 200, under = false, to, share, name, ...o } = {}) {
  const lo = Math.min(...y.r) - 4, hi = Math.max(...y.r) + 4, pts = []; let out = 0; const put = (q, val) => { if (!Number.isFinite(val) || x(q) < Math.min(...x.r) - 1 || x(q) > Math.max(...x.r) + 1) return; const v = y(val), o = v < lo ? -1 : v > hi ? 1 : 0; if (o && o === out) return; out = o; pts.push([x(q), clamp(v, lo, hi)]); }; // a curve ends where it leaves the plot
  if (typeof fn === 'function') for (let i = 0; i <= n; i++) { const q = x.inv(lerp(x.r[0], x.r[1], i / n)); put(q, fn(q)); } else fn.forEach(q => put(q[0], q[1]));
  const col = o.stroke || 'ink', cut = share != null ? Plane.piece(pts, 0, share) : to == null ? pts : [...pts.filter(q => q[0] <= x(to)), ...(typeof fn === 'function' ? [[x(to), clamp(y(fn(to)), lo, hi)]] : [])];
  if (to != null || share != null) this.path(pts, { stroke: 'faint', width: 1.25, dash: [2, 5] }); if (under && cut.length > 1) this.path([[cut[0][0], y.r[0]], ...cut, [cut[cut.length - 1][0], y.r[0]]], { close: true, fill: this.fade([[col, .30], [col, .02]]) });
  if (cut.length > 1) this.path(cut, { width: 2.25, ...o, stroke: col }); for (let i = 0; i < pts.length; i += 8) this.solid.push([pts[i][0] - 5, pts[i][1] - 5, 10, 10]);
  if (name && pts.length) { const e = pts[Math.floor(pts.length * .86)]; this.label(name, e, { fill: col, side: 'top', size: 12 }); } return pts;
};
/* Bars standing in a box: [{ name, value, on, fill }]. They grow to their value. limit draws a line across. */
Pen.bars = function (box, items, { max = Math.max(...items.map(q => q.value)) * 1.1, format = String, limit, limitName } = {}) {
  const [x, y, w, h0] = box, h = h0 - 24, step = w / items.length, bw = Math.min(72, step * .62), Y = v => y + h - clamp(v / max) * h;
  items.forEach((q, i) => { const cx = x + step * (i + .5), top = this.to('bar' + (q.name ?? i), Y(q.value)), col = q.fill || (q.on ? 'amber' : 'soft'), b = [cx - bw / 2, top, bw, y + h - top]; this.solid.push(b); this.rect(b, { r: 3, fill: this.fade([[col, .95], [col, q.on ? .55 : .35]]), mark: q.mark }); this.path([[b[0] + 2, top + .75], [b[0] + bw - 2, top + .75]], { stroke: 'ink', width: 1, opacity: .35 }); this.text(format(q.value), [cx, limit != null && Math.abs(top - 12 - Y(limit)) < 11 ? top + 13 : top - 12], { size: 12, mono: true, fill: q.on ? 'ink' : 'quiet' }); this.text(q.name ?? '', [cx, y + h + 16], { size: 12, fill: q.on ? 'ink' : 'quiet' }); });
  this.line([x, y + h], [x + w, y + h], { stroke: 'line' }); if (limit != null) { this.line([x, Y(limit)], [x + w, Y(limit)], { stroke: 'amber', width: 1.5, dash: [5, 5] }); if (limitName) this.text(limitName, [x + w, Y(limit) - 11], { size: 12, align: 'right', fill: 'amber' }); }
};

/*@link*/
/* Something bright that travels along a path, with a tail: u is where it is now. */
Pen.comet = function (pts, u, { fill = 'amber', r = 3.2, tail = .2 } = {}) { const e = Plane.at(pts, u); for (let i = 0; i < 7; i++) { const a = Math.max(0, u - tail * (1 - i / 7)), b = Math.max(0, u - tail * (1 - (i + 1.15) / 7)); if (b > a) this.path(Plane.piece(pts, a, Math.min(u, b)), { stroke: fill, width: lerp(.6, r * 1.1, (i + 1) / 7), opacity: ((i + 1) / 7) ** 2 * .8, cap: 'butt' }); } this.glow([e.x, e.y], r * 6, fill, .7); this.circle([e.x, e.y], r, { fill }); return e; };
/* A connection. bend curves it, gap keeps clear of both ends, label names it.
   With from and to it happens in time: a ghost before, a comet while it is under way (carry is written beside it), ink
   once it has arrived. lost: .6 lets it die at that share of the way. */
Pen.link = function (a, b, { bend = 0, gap = 0, arrow = true, label, from, to, carry, lost, mark, ...o } = {}) {
  const [ga, gb] = [].concat(gap, gap), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, c = [(a[0] + b[0]) / 2 - dy * bend, (a[1] + b[1]) / 2 + dx * bend];
  const all = Array.from({ length: bend ? 33 : 2 }, (_, i, z = bend ? 32 : 1) => { const u = i / z; return [0, 1].map(q => (1 - u) ** 2 * a[q] + 2 * u * (1 - u) * c[q] + u * u * b[q]); }), pts = Plane.piece(all, clamp(ga / l), clamp(1 - gb / l)), u = from == null ? 1 : clamp((this.t - from) / ((to - from) || 1e-9)), end = lost ? (lost === true ? .55 : lost) : 1, col = o.stroke || (from == null ? 'soft' : lost ? 'red' : 'ink'), w = o.width ?? 1.6;
  const head = (q, color, op) => { const h = 5.5 + w * 1.6; this.path([[q.x + Math.cos(q.a) * h * .2, q.y + Math.sin(q.a) * h * .2], ...[1, -1].map(s => [q.x - Math.cos(q.a + s * .42) * h, q.y - Math.sin(q.a + s * .42) * h])], { close: true, fill: color, stroke: color, width: .6, opacity: op }); };
  const taken = this.taken ??= []; if (this.takenAt !== this.frame) { taken.length = 0; this.takenAt = this.frame; }
  for (let i = 1; i < 12; i++) { const q = Plane.at(pts, i / 12); this.solid.push([q.x - 5, q.y - 5, 10, 10]); } for (let i = 1; i < 40; i++) { const q = Plane.at(pts, i / 40); taken.push([q.x, q.y]); }
  if (u < 1 && from != null) this.path(pts, { stroke: 'faint', width: 1, dash: [2, 5], opacity: .8 });
  if (u > 0) { const s = Math.min(u, end), run = u < end || (u < 1 && !lost); this.path(Plane.piece(pts, 0, s), { ...o, stroke: col, width: w, opacity: run ? .45 : o.opacity ?? (lost ? .7 : 1), mark }); if (run) { const e = this.comet(pts, s); if (carry) this.label(carry, [e.x, e.y], { fill: 'ink', weight: 600, key: 'carry' + carry + n1(a[0] + a[1]), side: 'top', gap: 14 }); } else if (lost) { const e = Plane.at(pts, end); for (const k of [1, -1]) this.path([[e.x - 5, e.y - 5 * k], [e.x + 5, e.y + 5 * k]], { stroke: 'red', width: 2 }); } else if (arrow) head(Plane.at(pts, 1), col, o.opacity); }
  const name = label ?? carry; if (name && (u >= end || from == null) || (label && u < 1)) {
    // The name sits along the line, on the side and at the height where nothing else is.
    const W = Plane.width(name, { size: 12 }), spot = [.5, .36, .64, .24, .76].flatMap((q, i) => [1, -1].map(sd => { const e = Plane.at(pts, q * end), d = Math.abs(e.a) > Math.PI / 2 ? e.a + Math.PI : e.a, c = [e.x + Math.sin(d) * 13 * sd, e.y - Math.cos(d) * 13 * sd], dots = [-.42, -.2, 0, .2, .42].map(k => [c[0] + Math.cos(d) * W * k, c[1] + Math.sin(d) * W * k]); let cost = i * 3 + (sd < 0 ? 2 : 0); for (const g of dots) for (const b of taken) if (Math.abs(g[0] - b[0]) < 9 && Math.abs(g[1] - b[1]) < 9) cost += 8; return { c, d, dots, cost }; })).sort((x, y) => x.cost - y.cost)[0];
    taken.push(...spot.dots); const up = spot.d; this.text(name, spot.c, { size: 12, rotate: Math.abs(up) > .05 ? up * 180 / Math.PI : 0, fill: u > 0 ? 'soft' : 'faint', opacity: o.opacity });
  }
  return pts;
};
/* A steady stream along a path: cars, charge, water, money. n of them, speed in lengths per second. */
Pen.flow = function (pts, { n = 8, speed = .2, phase = this.t * speed, r = 2.4, fill = 'amber', tail = .05, ...o } = {}) { for (let i = 0; i < n; i++) { const u = (((i / n + phase) % 1) + 1) % 1, a = clamp(Math.min(u, 1 - u) * 12) * (o.opacity ?? 1), q = Plane.at(pts, u); this.path(Plane.piece(pts, Math.max(0, u - tail), u), { stroke: fill, width: r * 1.3, opacity: a * .35 }); this.circle([q.x, q.y], r, { fill, ...o, opacity: a }); } };
/* A measured distance with end ticks and its value. */
Pen.span = function (a, b, label, { off = 16, ...o } = {}) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], A = [a[0] + n[0] * off, a[1] + n[1] * off], B = [b[0] + n[0] * off, b[1] + n[1] * off], st = { stroke: 'quiet', width: 1, ...o }; this.line(A, B, st); for (const q of [A, B]) this.line([q[0] - n[0] * 4, q[1] - n[1] * 4], [q[0] + n[0] * 4, q[1] + n[1] * 4], st); this.text(label, [(A[0] + B[0]) / 2 + n[0] * 13 * Math.sign(off), (A[1] + B[1]) / 2 + n[1] * 13 * Math.sign(off)], { size: 12, fill: 'soft' }); };

/*@lanes : link*/
/* Several parties over one time axis: protocols, conversations, schedules, concurrency, music. Time runs right on a
   wide drawing and down on a narrow one. l = p.lanes(box, ['Client', 'Server'], [0, 900], { unit: 'ms', clock })
   l.send(0, 1, t0, t1, 'SYN', { lost, mark })   something crosses from lane to lane
   l.state(0, t0, t1, 'waiting', { fill })       what a party is or knows meanwhile, on a track beside its lane
   l.event(0, t, 'closed')                       a moment on a lane
   clock maps the figure's time to the axis; by default both are the same. The now-line is drawn by l.now(). */
Pen.lanes = function (box, names, [t0, t1], { unit = '', clock = this.t, tracks = 1, dir = box[2] > box[3] * .95 ? 'x' : 'y' } = {}) {
  const p = this, wideName = Math.max(...names.map(s => Plane.width(s, { size: 14, weight: 600 }))) + 24, across = dir === 'x', T = across ? [box[0] + wideName, box[0] + box[2] - 12] : [box[1] + 40, box[1] + box[3] - 12], P = across ? [box[1], box[1] + box[3] - 34] : [box[0] + Plane.width(Math.round(t1) + (unit ? ' ' + unit : ''), { size: 11, mono: true }) + 14, box[0] + box[2]], n = names.length, pitch = clamp(((P[1] - P[0]) * .32 - 18) / tracks, 8, 22), tr = pitch * tracks + 10; // on a low drawing the tracks give way, the lanes stay apart
  const pos = i => n === 1 ? (P[0] + P[1]) / 2 : lerp(P[0] + tr + 8, P[1] - tr - 8, i / (n - 1)), time = Plane.scale(t0, t1, T[0], T[1]), at = (i, t) => across ? [time(clamp(t, t0, t1)), pos(i)] : [pos(i), time(clamp(t, t0, t1))], real = p.t, L = { at, time, pos };
  for (const q of time.ticks(Math.max(3, Math.round((T[1] - T[0]) / 110)))) { p.line(across ? [time(q), P[0]] : [P[0], time(q)], across ? [time(q), P[1]] : [P[1], time(q)], { stroke: 'hair', width: 1 }); p.text(q + (unit ? ' ' + unit : ''), across ? [time(q), P[1] + 20] : [P[0] - 8, time(q)], { size: 11, mono: true, fill: 'quiet', align: across ? 'center' : 'right' }); }
  names.forEach((s, i) => { p.line(at(i, t0), at(i, t1), { stroke: 'line', width: 1.5 }); if (clock > t0) p.line(at(i, t0), at(i, clock), { stroke: 'soft', width: 1.75 }); p.text(s, across ? [box[0], pos(i)] : [pos(i), box[1] + 14], { size: 14, weight: 600, fill: 'ink', align: across ? 'left' : 'center' }); });
  L.send = (i, j, a, b, text, o = {}) => { p.t = clock; const pts = p.link(at(i, a), at(j, b), { gap: 5, from: a, to: b, carry: text, ...o }); p.t = real; if (clock >= a) p.circle(at(i, a), 3, { fill: 'ink' }); if (clock >= b && !o.lost) p.circle(at(j, b), 3, { fill: 'ink' }); return pts; };
  L.state = (i, a, b, text, { fill = 'blue', track = 0, mark } = {}) => { const e = Math.min(b ?? t1, Math.max(a, clock)), side = i === 0 && n > 1 ? -1 : 1, h = pitch - 5, o = side * (6 + h / 2 + pitch * track + Math.max(0, pitch - 19)), r = q => { const [s, z] = [time(clamp(a, t0, t1)), time(clamp(q, t0, t1))]; return across ? [s, pos(i) + o - h / 2, z - s, h] : [pos(i) + o - h / 2, s, h, z - s]; }; if (clock < a) { p.rect(r(b ?? t1), { r: 3, fill: null, stroke: 'hair', width: 1 }); return; } const c = r(e); p.solid.push(r(b ?? t1)); p.rect(r(b ?? t1), { r: 3, fill, opacity: .10 }); p.rect(c, { r: 3, fill: p.fade([[fill, .75], [fill, .5]]), mark }); if (h < 14) return; if (across && Plane.width(text, { size: 11 }) + 14 < r(b ?? t1)[2]) p.text(text, [c[0] + 8, pos(i) + o + .5], { size: 11, align: 'left', fill: 'ink' }); else if (!across && Plane.width(text, { size: 11 }) + 12 < r(b ?? t1)[3]) p.text(text, [c[0] + h / 2, c[1] + Plane.width(text, { size: 11 }) / 2 + 8], { size: 11, rotate: 90, fill: 'ink' }); else if (across) p.label(text, [c[0] + c[2] / 2, pos(i) + o], { size: 11, side: side < 0 ? 'top' : 'bottom' }); };
  L.event = (i, a, text, o = {}) => { const on = clock >= a, c = at(i, a); p.circle(c, 4, { fill: on ? 'amber' : 'ground', stroke: on ? 'amber' : 'faint' }); p.label(text, c, { size: 12, fill: on ? 'ink' : 'faint', side: across ? 'bottom' : 'right', ...o }); };
  L.now = () => { if (clock <= t0 || clock >= t1) return; const q = time(clock); p.line(across ? [q, P[0]] : [P[0], q], across ? [q, P[1]] : [P[1], q], { stroke: 'amber', width: 1.25, opacity: .8 }); };
  return L;
};

/*@network : link*/
/* Things and what connects them, laid out in layers: processes, dependencies, food webs, state machines, code.
   nodes [{ id, title, sub, mark }], links [{ a, b, label, from, to, flow }]. now: an id or a list lights them up. */
Plane.arrange = (nodes, links, [x, y, w, h], dir = w > h ? 'x' : 'y') => {
  const ids = nodes.map(q => q.id), out = Object.fromEntries(ids.map(i => [i, []])), rank = {}, seen = {}; links.forEach(l => out[l.a]?.push(l.b));
  const back = new Set(), dfs = i => { seen[i] = 1; for (const j of out[i]) { if (seen[j] === 1) back.add(i + '>' + j); else if (!seen[j]) dfs(j); } seen[i] = 2; }; ids.forEach(i => { if (!seen[i]) dfs(i); });
  const fwd = links.filter(l => !back.has(l.a + '>' + l.b)); ids.forEach(i => { rank[i] = 0; }); for (let k = 0; k < ids.length; k++) fwd.forEach(l => { rank[l.b] = Math.max(rank[l.b], rank[l.a] + 1); }); nodes.forEach(q => { if (q.rank != null) rank[q.id] = q.rank; });
  const R = Math.max(...ids.map(i => rank[i])) + 1, rows = Array.from({ length: R }, (_, r) => ids.filter(i => rank[i] === r)), order = {}; rows.forEach(r => r.forEach((i, k) => { order[i] = (k + .5) / r.length; }));
  for (let s = 0; s < 8; s++) (s % 2 ? rows.slice().reverse() : rows).forEach(r => { const want = i => { const q = fwd.filter(l => s % 2 ? l.a === i : l.b === i).map(l => order[s % 2 ? l.b : l.a]); return q.length ? q.reduce((a, b) => a + b, 0) / q.length : order[i]; }, m = new Map(r.map(i => [i, want(i)])); r.sort((a, b) => m.get(a) - m.get(b)); r.forEach((i, k) => { order[i] = (k + .5) / r.length; }); });
  return Object.fromEntries(ids.map(i => { const u = (rank[i] + .5) / R, v = order[i]; return [i, dir === 'x' ? [x + u * w, y + v * h] : [x + v * w, y + u * h]]; }));
};
Pen.network = function (box, nodes, links, { dir, now = [], size = [132, 52], places } = {}) {
  const at = places || this.once('net' + nodes.length, [...box, dir, nodes.map(q => q.id), links.map(l => l.a + l.b)].join(), () => Plane.arrange(nodes, links, box, dir)), lit = [].concat(now), h = size[1]; let w = Math.min(size[0], box[2] / 2.4); for (const a of nodes) for (const b of nodes) if (a !== b && Math.abs(at[a.id][1] - at[b.id][1]) < h + 6) w = Math.min(w, Math.max(76, Math.abs(at[a.id][0] - at[b.id][0]) - 12 || 1e9));
  nodes.forEach(q => { this.solid.push([at[q.id][0] - w / 2, at[q.id][1] - h / 2, w, h]); }); const rim = (a, b) => { const dx = Math.abs(b[0] - a[0]) || 1e-6, dy = Math.abs(b[1] - a[1]) || 1e-6, l = Math.hypot(dx, dy); return Math.min((w / 2 + 6) * l / dx, (h / 2 + 6) * l / dy); };
  for (const l of links) { const a = at[l.a], b = at[l.b], two = links.some(m => m.a === l.b && m.b === l.a), pts = this.link(a, b, { bend: l.bend ?? (two ? .16 : 0), gap: [rim(a, b), rim(a, b)], ...l, stroke: l.stroke || (lit.includes(l.a) && lit.includes(l.b) ? 'amber' : undefined) }); if (l.flow) this.flow(pts, { n: 4, speed: l.flow }); }
  nodes.forEach(q => { const [cx, cy] = at[q.id]; this.card([cx - w / 2, cy - h / 2, w, h], { title: q.title ?? q.id, sub: q.sub, mark: q.mark, on: this.show('on' + q.id, lit.includes(q.id)) }); }); return at;
};

/*@paint*/
/* A quantity spread over an area, painted by the graphics card: heat, height, pressure, probability, loss, potential.
   p.field((x, y) => value, { box, x: [from, to], y: [from, to], range, colours, lines: 12, relief: .6 })
   colours run from low to high; lines is the number of contour lines; relief lights it like a landscape. */
const GLSL = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 u; out vec4 o; uniform sampler2D F; uniform vec2 R, P; uniform vec4 K; uniform vec3 C[6]; uniform float N, D;
float T(ivec2 i){ return texelFetch(F, clamp(i, ivec2(0), textureSize(F, 0) - 1), 0).r; }
vec4 W(float t){ float a = t*t, b = a*t; return vec4(1. - 3.*t + 3.*a - b, 4. - 6.*a + 3.*b, 1. + 3.*t + 3.*a - 3.*b, b) / 6.; }
float V(vec2 q){ q = q * (vec2(textureSize(F, 0)) - 1.); ivec2 i = ivec2(floor(q)); vec2 f = q - vec2(i); vec4 a = W(f.x), b = W(f.y); float s = 0.; for(int y = 0; y < 4; y++) for(int x = 0; x < 4; x++) s += a[x] * b[y] * T(i + ivec2(x - 1, y - 1)); return s; }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ float v = V(u), e = 1.5; vec2 g = vec2(V(u + vec2(e / P.x, 0.)) - V(u - vec2(e / P.x, 0.)), V(u + vec2(0., e / P.y)) - V(u - vec2(0., e / P.y))) / (2. * e);
  float z = clamp((v - R.x) / (R.y - R.x), 0., 1.) * (N - 1.); int i = int(min(z, N - 2.)); vec3 c = mix(C[i], C[i + 1], smoothstep(0., 1., z - float(i)));
  if(K.y > 0.){ vec3 n = normalize(vec3(-g * K.y * 60. / (R.y - R.x), 1.)); float l = dot(n, normalize(vec3(-.55, .65, .75))); c *= mix(1., .62 + .62 * clamp(l, 0., 1.), min(1., K.y * 1.4)); c += pow(max(l, 0.), 24.) * .10 * K.y; }
  if(K.x > 0.){ float q = (v - R.x) / (R.y - R.x) * K.x, w = length(g) * K.x / (R.y - R.x), d = abs(fract(q - .5) - .5) / max(w, 1e-5), m = mod(floor(q + .5), 5.) < .5 ? 1.5 : .8; float a = (1. - smoothstep(m - .5, m + .5, d)) * smoothstep(.0, .012, w) * (m > 1. ? .55 : .30); c = mix(c, D > .5 ? vec3(1.) : vec3(0.), a); }
  o = vec4(c + (h(gl_FragCoord.xy) - .5) / 160., 1.) * K.z; }`;
Plane.paint = (() => {
  let c = null, gl, prog, loc, host, dpr = 1, used = false; const chips = new Map(), probe = document.createElement('canvas'); probe.width = probe.height = 1; const px = probe.getContext('2d', { willReadFrequently: true });
  const rgb = role => { const key = role + getComputedStyle(document.documentElement).getPropertyValue('--work'); if (!chips.has(key)) { const e = document.createElement('i'); e.style.color = ink(role); document.body.append(e); px.fillStyle = '#000'; px.fillStyle = getComputedStyle(e).color; px.fillRect(0, 0, 1, 1); e.remove(); chips.set(key, [...px.getImageData(0, 0, 1, 1).data].slice(0, 3).map(q => q / 255)); } return chips.get(key); };
  function boot() { c = Object.assign(document.createElement('canvas'), { className: 'pl-paint' }); gl = c.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!gl) return; prog = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, '#version 300 es\nout vec2 u;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);u=p;gl_Position=vec4(p*2.-1.,0,1);}'], [gl.FRAGMENT_SHADER, GLSL]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(prog, h); } gl.linkProgram(prog); loc = n => gl.getUniformLocation(prog, n); gl.useProgram(prog); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.enable(gl.SCISSOR_TEST); }
  return {
    begin(h, svg) { host = [h, svg]; used = false; }, end() { if (c && !used) c.style.display = 'none'; },
    field(p, fn, o) {
      if (!c) boot(); if (!gl) return; const [h, svg] = host; if (!c.isConnected) h.insertBefore(c, svg); if (!used) { used = true; dpr = Math.min(2, devicePixelRatio || 1); for (const k of ['left', 'top', 'width', 'height']) c.style[k] = svg.style[k]; c.style.display = ''; const W = Math.round(p.w * dpr), H = Math.round(p.h * dpr); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } gl.scissor(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      const [x, y, w, H] = o.box, n = o.grid || 96, m = Math.max(8, Math.round(n * H / w)), a = new Float32Array(n * m), [x0, x1] = o.x || [x, x + w], [y0, y1] = o.y || [y + H, y]; let lo = Infinity, hi = -Infinity; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = fn(lerp(x0, x1, i / (n - 1)), lerp(y0, y1, j / (m - 1))); a[j * n + i] = q; if (q < lo) lo = q; if (q > hi) hi = q; }
      const R = o.range || [lo, hi === lo ? lo + 1 : hi], cs = (o.colours || ['ground', 'water', 'amber']).slice(0, 6); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, n, m, 0, gl.RED, gl.FLOAT, a); const vp = [Math.round(x * dpr), Math.round((p.h - y - H) * dpr), Math.round(w * dpr), Math.round(H * dpr)]; gl.viewport(...vp); gl.scissor(...vp); gl.uniform2f(loc('R'), ...R); gl.uniform2f(loc('P'), vp[2], vp[3]); gl.uniform4f(loc('K'), o.lines || 0, o.relief || 0, o.opacity ?? 1, 0); gl.uniform1f(loc('N'), cs.length); gl.uniform1f(loc('D'), rgb('ink')[0] > .5 ? 1 : 0); gl.uniform3fv(loc('C'), Array.from({ length: 6 }, (_, i) => rgb(cs[Math.min(i, cs.length - 1)])).flat()); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return R;
    },
  };
})();
Pen.field = function (fn, o) { return Plane.paint.field(this, fn, o); };
/* A direction at every place: wind, current, forces, gradients. (x, y) => [vx, vy] in the same units as the box. */
Pen.streams = function (dirAt, { box, x = [box[0], box[0] + box[2]], y = [box[1] + box[3], box[1]], n = 90, speed = .35, stroke = 'ink', key = 0, seed = 1 } = {}) {
  const X = Plane.scale(...x, box[0], box[0] + box[2]), Y = Plane.scale(...y, box[1] + box[3], box[1]), sx = box[2] / (x[1] - x[0]), sy = -box[3] / (y[1] - y[0]);
  const lines = this.once('streams' + seed, [...box, key, n].join(), () => { const r = Plane.rand(seed), cols = Math.ceil(Math.sqrt(n * box[2] / box[3])), rows = Math.ceil(n / cols), out = []; for (let i = 0; i < cols * rows; i++) { let q = [box[0] + (i % cols + r()) / cols * box[2], box[1] + (Math.floor(i / cols) + r()) / rows * box[3]]; const pts = [q]; for (let s = 0; s < 34; s++) { const v = dirAt(X.inv(q[0]), Y.inv(q[1])), d = [v[0] * sx, v[1] * sy], l = Math.hypot(...d); if (l < 1e-9) break; q = [q[0] + d[0] / l * 5, q[1] + d[1] / l * 5]; if (q[0] < box[0] || q[0] > box[0] + box[2] || q[1] < box[1] || q[1] > box[1] + box[3]) break; pts.push(q); } if (pts.length > 6) out.push({ pts, phase: r() }); } return out; });
  for (const l of lines) { const u = (l.phase + this.t * speed) % 1, a = Math.sin(u * Math.PI); this.path(l.pts, { stroke, width: .8, opacity: .16, curve: true }); this.path(Plane.piece(l.pts, Math.max(0, u - .3), u), { stroke, width: 1.6, opacity: a * .85, curve: true }); }
};
/* Lines of equal value of field(x, y) in pixels over a box, as point lists, when you want them as marks. */
Plane.contour = (field, [x0, y0, w, h], level, n = 72) => {
  const m = Math.max(4, Math.round(n * h / w)), X = i => x0 + w * i / n, Y = j => y0 + h * j / m, V = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => field(X(i), Y(j)) - level)), seg = new Map(), key = q => Math.round(q[0] * 50) + ',' + Math.round(q[1] * 50), put = (a, b) => { for (const [s, e] of [[a, b], [b, a]]) { const k = key(s); if (!seg.has(k)) seg.set(k, []); seg.get(k).push(e); } };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], cut = []; for (let e = 0; e < 4; e++) { const [a, b] = [c[e], c[(e + 1) % 4]], va = V[a[1]][a[0]], vb = V[b[1]][b[0]]; if ((va < 0) !== (vb < 0)) { const t = va / (va - vb); cut.push([lerp(X(a[0]), X(b[0]), t), lerp(Y(a[1]), Y(b[1]), t)]); } } for (let q = 0; q + 1 < cut.length; q += 2) put(cut[q], cut[q + 1]); }
  const lines = [], used = new Set(), walk = s => { const l = [s]; used.add(key(s)); let p = s; for (;;) { const q = (seg.get(key(p)) || []).find(e => !used.has(key(e))); if (!q) break; used.add(key(q)); l.push(q); p = q; } return l; };
  for (const pass of [1, 2]) for (const [k, e] of seg) if (!used.has(k) && (pass === 2 || e.length === 1)) { const l = walk(k.split(',').map(q => q / 50)); if (l.length > 2) { l.closed = pass === 2; lines.push(l); } }
  return lines;
};

/*@iso*/
/* Bodies in a parallel view: machines in a line, buildings, stacks, floors. x runs right, y back, z up.
   p.iso({ box, yaw, pitch }, I => { I.box([x, y, z], [w, d, h], { fill }); I.prism(outline, z0, z1, o); I.face(points, o);
   p.label('name', I.P([x, y, z])); }) scales itself to the box and draws from back to front. I.P gives the place on
   screen; use it for flows, links and labels on top. Keep bodies neutral and give one colour to what matters.
   For land, water, organic things or real materials use the 3D kit with view: 'block'. */
Pen.iso = function ({ box = this.box, at, scale = 1, yaw = 38, pitch = 30 } = {}, make) {
  const p = this, seen = [];
  let dry = !!make, on = true; at ??= [box[0] + box[2] / 2, box[1] + box[3] / 2];
  const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), list = [], raw = ([x, y, z = 0]) => [x * ca - y * sa, -((x * sa + y * ca) * sb + z * cb)];
  const I = { P: q => { const [x, y] = raw(q); if (dry) seen.push([x, y]); return [at[0] + x * scale, at[1] + y * scale]; }, depth: ([x, y, z = 0]) => (x * sa + y * ca) * cb - z * sb }, light = [-.45, -.62, .64], shade = n => { const l = Math.hypot(...n) || 1; return clamp(.5 + .5 * (n[0] * light[0] + n[1] * light[1] + n[2] * light[2]) / l); }, facing = n => n[0] * -sa * cb + n[1] * -ca * cb + n[2] * sb > 1e-6;
  I.tone = (colour, s) => `color-mix(in oklab, ${ink(colour)} ${lerp(56, 100, s).toFixed(1)}%, light-dark(oklch(.30 .02 260), oklch(.09 .01 260)))`;
  I.add = (depth, fn) => { if (!dry && on) list.push([depth, list.length, fn]); };
  I.face = (pts, o = {}) => { if (dry) pts.forEach(I.P); const u = pts[1].map((q, k) => q - pts[0][k]), w = pts[2].map((q, k) => q - pts[1][k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], c = o.flat ? o.fill : I.tone(o.fill || 'faint', shade(n)); I.add(o.depth ?? pts.reduce((s, q) => s + I.depth(q), 0) / pts.length, () => p.path(pts.map(I.P), { close: true, stroke: c, width: .6, ...o, fill: c })); };
  /* A body with an outline in x-y between two heights; edges catch light, the foot stands in its own shade. */
  I.prism = (outline, z0, z1, o = {}) => {
    let s = 0; outline.forEach((q, i) => { const r = outline[(i + 1) % outline.length]; s += q[0] * r[1] - r[0] * q[1]; }); const ring = s < 0 ? outline.slice().reverse() : outline, col = o.fill || 'faint'; if (dry) ring.forEach(q => { I.P([...q, z0]); I.P([...q, z1]); }); else { const q = ring.map(e => I.P([...e, z1])), X = q.map(e => e[0]), Y = q.map(e => e[1]), w = Math.max(...X) - Math.min(...X); if (w < box[2] * .5) p.solid.push([Math.min(...X), Math.min(...Y), w, Math.max(...Y) - Math.min(...Y)]); }
    const base = o.depth ?? ring.reduce((m, q) => m + I.depth([q[0], q[1], (z0 + z1) / 2]), 0) / ring.length;
    if (o.shadow !== false) I.add(1e6 + base, () => { for (const g of [6, 3, 0]) p.path(ring.map(q => I.P([q[0], q[1], z0])).map(([x, y]) => [x + g * .9 + 3, y + g * .5 + 2]), { close: true, fill: '#000', stroke: '#000', width: g * 1.6, opacity: .09 }); });
    I.add(base, () => { ring.forEach((q, i) => { const r = ring[(i + 1) % ring.length], n = [r[1] - q[1], q[0] - r[0], 0]; if (!facing(n)) return; const c = o.side || col; p.path([[...q, z0], [...r, z0], [...r, z1], [...q, z1]].map(I.P), { close: true, fill: p.fade([I.tone(c, shade(n)), I.tone(c, shade(n) * .72)]), opacity: o.opacity, mark: o.mark }); }); const top = ring.map(q => I.P([...q, z1])); p.path(top, { close: true, fill: p.fade([I.tone(o.top || col, .96), I.tone(o.top || col, .80)], 60), opacity: o.opacity, mark: o.mark }); p.path(top, { close: true, stroke: Plane.mix(col, 'ink', .55), width: 1, opacity: .7 * (o.opacity ?? 1) }); });
  };
  I.box = ([x, y, z], [w, d, h], o) => I.prism([[x, y], [x + w, y], [x + w, y + d], [x, y + d]], z, z + h, o);
  I.done = () => { list.sort((q, r) => r[0] - q[0] || q[1] - r[1]).forEach(q => q[2]()); list.length = 0; };
  if (make) { // once to measure, once for the bodies, once for what lies on top of them
    p.mute = true; make(I); p.mute = false; dry = false; const X = seen.map(e => e[0]), Y = seen.map(e => e[1]), [x0, x1, y0, y1] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)]; I.scale = scale = Math.min(box[2] / (x1 - x0), box[3] / (y1 - y0)) * .94; at = [box[0] + box[2] / 2 - (x0 + x1) / 2 * scale, box[1] + box[3] / 2 - (y0 + y1) / 2 * scale];
    p.mute = true; make(I); p.mute = false; I.done(); on = false; make(I);
  }
  return I;
};

/*@end*/
window.Plane = Plane;
})();
