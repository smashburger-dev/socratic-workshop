/* check.js: looks at a finished figure the way a strict reviewer would and says what is wrong, and how to mend it.
   check.py puts it into a throwaway copy of the page; it never ships. */
(function () {
'use strict';
const found = new Map(), job = JSON.parse(decodeURIComponent(location.hash.slice(1) || '%7B%7D'));
// The same fault in many states is one fault: keep where it was seen first.
const say = (text, where = '') => { const c = found.get(text); if (c) c.n++; else found.set(text, { n: 1, where }); };
addEventListener('error', e => say('ERROR ' + (e.message || 'a file did not load') + (e.lineno ? ' (line ' + e.lineno + ')' : '')), true);
addEventListener('unhandledrejection', e => say('ERROR ' + (e.reason?.message || e.reason)));
for (const k of ['error', 'warn']) { const was = console[k]; console[k] = (...a) => { say((k === 'error' ? 'ERROR ' : '') + a.join(' ').slice(0, 260)); was.apply(console, a); }; }
if (job.theme) document.documentElement.dataset.theme = job.theme; try { localStorage.removeItem('socratic-workshop-theme'); } catch {}
const wait = ms => new Promise(r => setTimeout(r, ms)), r1 = v => Math.round(v * 10) / 10, hit = (a, b, pad = 0) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > pad && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > pad;

function page() {
  const h1 = document.querySelector('.stage-header h1')?.textContent || '', intro = document.querySelector('.stage-header .intro')?.textContent || '';
  if (/The question this figure answers/.test(h1) || !h1) say('The title is still the placeholder.'); if (/One sentence that says/.test(intro)) say('The intro line is still the placeholder.'); if (intro.length > 110) say(`The intro has ${intro.length} characters: one sentence of up to 110 says what is shown, the rest belongs to captions or notes.`); if (h1.length > 80) say('The title is longer than 80 characters: shorten the question.');
  if (/^Subject/.test(document.title)) say('<title> is still the placeholder.');
  if (innerWidth > 700) { const b = document.querySelector('.td-bar'); if (b && b.scrollWidth > b.clientWidth + 2) say(`The dock is ${b.scrollWidth - b.clientWidth} px too long: shorten button labels or the readout.`); }
  for (const e of document.querySelectorAll('.fc-cell,.stage-header h1')) if (e.scrollWidth > e.clientWidth + 2 && !e.classList.contains('fc-pick')) say(`"${e.textContent.trim().slice(0, 40)}" does not fit its cell.`);
  if (document.documentElement.scrollWidth > innerWidth + 1) say('The page scrolls sideways at ' + innerWidth + ' px.');
}
function overlaps(nodes, what, tag) {
  const b = nodes.map(e => [e, e.getBoundingClientRect(), (e.textContent || '').trim()]).filter(q => q[2] && q[1].width);
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (hit(b[i][1], b[j][1], 3)) { const tilt = e => /rotate\(/.test(e.getAttribute?.('transform') || ''); if (tilt(b[i][0]) || tilt(b[j][0])) continue; say(`${what}: "${b[i][2].slice(0, 30)}" and "${b[j][2].slice(0, 30)}" overlap.`, tag); }
}

const bare = s => /^[-\u2212+]?[\d.,\s]+$/.test(s.trim());
function writing(svg, tag, name = 'the drawing') {
    const box = svg.getBoundingClientRect(), texts = [...svg.querySelectorAll('text')];
    for (const e of texts) { const r = e.getBoundingClientRect(); if (r.width && (r.left < box.left - 8 || r.right > box.right + 8 || r.top < box.top - 10 || r.bottom > box.bottom + 10)) say(`Text "${e.textContent.slice(0, 30)}" runs out of ${name}.`, tag); const s = parseFloat(getComputedStyle(e).fontSize); if (s < 10) say(`Text "${e.textContent.slice(0, 30)}" is only ${r1(s)} px.`, tag); }
    const over = [...svg.querySelectorAll('path,rect,circle')].filter(e => !/none|url/.test(e.getAttribute('fill') || 'none') && +(e.getAttribute('opacity') ?? 1) > .5); // drawn later and solid: it hides the word
    for (const e of texts) { const r = e.getBoundingClientRect(), k = over.find(q => e.compareDocumentPosition(q) & 4 && hit(q.getBoundingClientRect(), r, 3)); if (k && !e.getAttribute('transform')) { say(`A mark covers writing in ${name}: widen the range of the axis so that the marks stay inside the plot, or draw the text later.`, `"${e.textContent.slice(0, 24)}" ${tag}`); break; }; }
    overlaps(texts, 'Text', tag); if (/NaN|undefined/.test(svg.lastChild.innerHTML)) say(`NaN or undefined reaches ${name}: a value is missing.`, tag);
}
/* A plot has to say what it measures. */
function axes(pen, where) { const was = pen.plot; pen.plot = function (box, o = {}) { for (const k of ['xName', 'yName']) if (!o[k]) say(`${where()} has an axis without a name: give p.plot ${k}: 'quantity, unit'.`); return was.call(this, box, o); }; }

function flat(scene) {
  const svg = scene.svg, look = tag => {
    const box = svg.getBoundingClientRect(); writing(svg, tag); const n = svg.querySelectorAll('*').length; if (n > 3500) say('More than 3500 marks in one frame: keep still things in p.once or draw fewer.', tag);
    if (n < 6) say('Almost nothing is drawn.', tag);
    const read = document.querySelector('.td-readout')?.textContent || ''; if (read.length > 52) say('The readout is longer than 52 characters: keep the one or two numbers that matter.', `("${read.slice(0, 40)}...")`);
    if (bare(read)) say(`The readout "${read}" has no unit: add it, or say what is counted.`);
    const m = [...svg.lastChild.querySelectorAll('path,rect,circle')].map(e => e.getBoundingClientRect()).filter(r => r.width || r.height); if (m.length && innerWidth > 700) { const w = (Math.min(box.right, Math.max(...m.map(r => r.right))) - Math.max(box.left, Math.min(...m.map(r => r.left)))) / box.width, h = (Math.min(box.bottom, Math.max(...m.map(r => r.bottom))) - Math.max(box.top, Math.min(...m.map(r => r.top)))) / box.height; if (Math.max(w, h) < .6 || w * h < .3) say(`The drawing fills only ${Math.round(w * 100)} % of the width and ${Math.round(h * 100)} % of the height: scale it to p.box.`, tag); }
    if (scene.pen?.out?.length) say(`A thing leaves the drawing (${[...new Set(scene.pen.out)].join(', ')}): leave room for the whole way it moves.`, tag);
    if (innerWidth < 600 && scene.pen?.left.length) say('NOTE on a phone these names have no room and are left out: ' + [...new Set(scene.pen.left)].join(', ') + '. Fine unless one of them carries the answer.');
  };
  const defs = window.__inputs || [], T = scene.time == null ? 0 : (() => { try { return scene.duration || 0; } catch { return 0; } })(), first = { ...scene.values };
  const states = [['at the start', {}]]; for (const id in first) { const d = defs.find(q => q.id === id); if (!d) continue; if (d.options) d.options.forEach((o, i) => states.push([`with ${o}`, { [id]: i }])); else if (d.toggle) states.push([`with ${d.label} on`, { [id]: true }]); else states.push([`with ${d.label} at its minimum`, { [id]: d.min }], [`with ${d.label} at its maximum`, { [id]: d.max }]); }
  for (const [tag, o] of states) { try { scene.set({ ...first, ...o }); for (const u of T ? [0, .37, .72, 1] : [0]) { scene.seek(u * T); scene.draw(); scene.draw(); look(`(${tag}${T ? ', time ' + Math.round(u * 100) + ' %' : ''}, ${innerWidth} px wide)`); } } catch (e) { say(`ERROR in draw ${tag}: ${e.message}`); } }
  // Every control has to do something.
  const shape = () => { scene.draw(); return [...svg.lastChild.querySelectorAll('*')].map(e => e.tagName + ['d', 'x', 'y', 'cx', 'cy', 'r', 'width', 'height', 'transform', 'opacity', 'fill', 'stroke'].map(a => e.getAttribute(a)).join() + (e.children.length ? '' : e.textContent)); }, apart = (a, b) => { const c = new Set(a); return b.filter(q => !c.has(q)).length + Math.abs(a.length - b.length); };
  scene.set(first);
  if (T) { scene.seek(0); const a = shape(), said = document.querySelector('.fc-say')?.textContent; let d = 0, told = false; for (const u of [.3, .6, 1]) { scene.seek(u * T); d = Math.max(d, apart(a, shape())); told ||= document.querySelector('.fc-say')?.textContent !== said; } if (d < 3) say('Run changes nothing in the drawing: let the time drive the cause, or leave out play.'); else if (d < 8 && !told) say(`Run changes only ${d} marks and no caption: let the time drive the cause itself, so that a run tells the story.`); }
  for (const d of defs) { const lo = d.options || d.toggle ? 0 : d.min, hi = d.options ? d.options.length - 1 : d.toggle ? 1 : d.max; let most = 0; for (const u of T ? [0, .5, 1] : [0]) { scene.set({ ...first, [d.id]: d.toggle ? !!lo : lo }); scene.seek(u * T); const a = shape(); scene.set({ ...first, [d.id]: d.toggle ? !!hi : hi }); scene.seek(u * T); most = Math.max(most, apart(a, shape())); } if (!most) say(`"${d.label || d.id}" changes nothing in the drawing.`); }
  scene.set(first); scene.seek(0); pace('draw', () => scene.draw());
}

function solid(view) {
  const P = view._parts, C = view._config, bounds = g => { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const c of (g.each || [{}])) { const m = view._place(c), n = view._place(g), s = Math.max(1, Math.floor(g.g.pos.length / 3 / 160)); for (let i = 0; i < g.g.pos.length; i += 3 * s) { const f = (q, w) => [0, 1, 2].map(k => w[k] * q[0] + w[4 + k] * q[1] + w[8 + k] * q[2] + w[12 + k]), q = f(f([g.g.pos[i], g.g.pos[i + 1], g.g.pos[i + 2]], m), n); for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], q[k]); b[k] = Math.max(b[k], q[k]); } } } return [a, b]; };
  let hard = 0, bodies = 0, tris = 0; const seen = new Set();
  P.forEach((p, i) => {
    if (!p.job) say(`Part "${p.name}" has no job sentence.`); const size = Math.max(...[0, 1, 2].map(k => p.localMax[k] - p.localMin[k])), boxes = p.prims.map(bounds); if (boxes.some(b => b.flat().some(v => !Number.isFinite(v))) || [...p.localMin, ...p.localMax].some(v => !Number.isFinite(v))) say(`ERROR "${p.name}" has no valid place or size: a number in at, rot, scale or each is missing, and nothing will be drawn.`);
    p.prims.forEach((q, k) => {
      const g = q.g, n = g.pos.length / 3, id = `"${p.name}", primitive ${k}`; tris += g.idx.length / 3 * (q.each?.length || 1); if (seen.has(g)) return; seen.add(g);
      if (!n || !g.idx.length) { say(`${id} is empty.`); return; } for (let v = 0; v < g.pos.length; v++) if (!Number.isFinite(g.pos[v])) { say(`${id} contains NaN: a number in its formula is missing.`); return; }
      if (g.decal || q.decal || n > 60000) return; bodies++; if (g.edge && !g.edge.some(e => e) && g.nrm.length && flatFaces(g) > .5) hard++;
      if (!q.open) { const open = openEdges(g); if (open > 2) say(`${id} is not closed (${open} open edges): the section and its shadow leak. Close it, or set open: true if it is a bare sheet.`); }
    });
    if (p.prims.length > 1 && p.label !== false) boxes.forEach((b, k) => { if (p.prims[k].each) return; const gap = Math.min(...boxes.filter((_, j) => j !== k).map(c => Math.hypot(...[0, 1, 2].map(d => Math.max(0, c[0][d] - b[1][d], b[0][d] - c[1][d]))))); if (gap > size * .03) say(`"${p.name}", primitive ${k} floats ${r1(gap)} away from the rest of the part.`); });
    const m = view._mat(p.prims[0].material ?? p.material), q = P[i + 1] && view._mat(P[i + 1].prims[0].material ?? P[i + 1].material); if (q && !p.offset && C.explode !== false && Math.abs(m.L - q.L) < .05 && Math.abs((m.C || 0) - (q.C || 0)) < .03 && Math.abs(m.metal - q.metal) < .2 && Math.abs(m.rough - q.rough) < .12) say(`Neighbours "${p.name}" and "${P[i + 1].name}" have nearly the same material: change lightness or finish of one.`);
  });
  if (C.lens !== 'iso' && bodies > 3 && hard / bodies > .4) say(`${hard} of ${bodies} bodies have knife edges: give them a bevel (block, extrude, sleeve and revolve take one) so that edges catch light.`);
  if (tris > 7e5) say(`${Math.round(tris / 1000)}k triangles: use each for repeats, lower seg or res on what stays small.`);
  for (const p of P) for (const q of p.prims) { const m = view._mat(q.material ?? p.material); if (m.tint != null && typeof m.tint !== 'object') { say(`"${p.name}" stays colourless: tint is { L, C, h }.`); break; } }
  const hero = P.find(p => p.macro); if (!hero) say('No part has a macro view: set macro: { at, yaw, pitch, dist } on the part that carries the lesson.'); else if (!hero.prims.some(q => { const m = view._mat(q.material ?? hero.material); return m.layers?.length || (m.micro && m.micro !== 'none'); })) say(`The material of "${hero.name}" has no layers: it will look like plain grey up close.`);
  if (C.mechanism) { const was = view.cameraState().mechanism; for (const k of ['setGeometry', 'setLive', 'setShape', 'setCopies']) { const f = view[k]; if (f) view[k] = (...a) => { window.__geo = 1; return f.apply(view, a); }; } const pose = () => JSON.stringify([P.map(p => [p.pose, p.morph]), P.map(p => p.groups.map(g => g.inst ? Math.round(g.inst[3] * 100) + Math.round(g.inst[g.inst.length - 3] * 100) : 0)), window.__geo]); const seenPose = new Set(); for (let k = 0; k <= 8; k++) { try { view.setMechanism(k / 8); seenPose.add(pose()); } catch (e) { say(`ERROR in mechanism.drive(${k / 8}): ${e.message}`); break; } } if (seenPose.size === 1 && !window.__geo) say('The mechanism moves nothing between 0 and 1.'); view.setMechanism(was); }
  if (C.mechanism) { const was = view.cameraState().mechanism; pace('mechanism.drive', () => view.setMechanism(Math.random())); view.setMechanism(was); }
  if (!C.mechanism && !C.tick && C.explode === false && !C.inputs) say('Nothing can be changed in this scene: give the learner a cause to move (mechanism or inputs).');
}
/* A second view belongs in the docked panel. Whatever lies over the stage has to move with the object. */
async function stage(view) {
  const art = document.querySelector('.td-overlay')?.lastElementChild, C = view._config, box = e => e.getBoundingClientRect(), canvas = box(document.querySelector('.td-canvas'));
  const leaves = () => [...art.querySelectorAll('path,rect,circle,text,image')].map(e => [e, box(e)]), yaw = view.cameraState().yaw;
  if (art?.children.length) {
    const a = leaves(); view.setCamera({ yaw: yaw + 24, z: Math.min(1, (C.view ?? .16) + .12) }); await wait(700); view.setCamera({}); const b = leaves(), still = a.filter(([e, r], i) => b[i]?.[0] === e && (r.width || r.height) && ['left', 'top', 'width', 'height'].every(k => Math.abs(r[k] - b[i][1][k]) < .6)), words = still.filter(([e]) => e.tagName === 'text');
    if (still.length > 5 || words.length > 1) say(`The overlay draws ${still.length} marks that stay put when the object turns (${words.slice(0, 3).map(([e]) => '"' + e.textContent.slice(0, 24) + '"').join(', ') || 'no names'}): that is a second view lying loose over the stage. Move it into panel: { title, draw(p, v, q) { ... } }.`);
    view.setCamera({ yaw, z: C.view ?? .16 });
  }
  // Up close there has to be something to see.
  if (!art || innerWidth > 700) for (const [i, p] of view._parts.entries()) { if (!p.macro) continue; view.setMacro(i); view.setCamera({}); const f = view._free(); let seen = 0; for (let a = 1; a < 10; a++) for (let b = 1; b < 8; b++) if (view._pick(f.left - canvas.left + f.w * a / 10, f.top - canvas.top + f.h * b / 8) >= 0) seen++; if (seen < 6) say(`The macro view of "${p.name}" is empty: macro.at counts from the part's own at, not from the origin.`); }
  view.open(null); await wait(200); view.setCamera({}); if (C.explode !== false) view.setExplodeImmediate(C.assembled ? 0 : 1);
  const kit = '.stage-header,.td-stage,.td-bar,.fc,.fc-notes,.td-popover,.td-shelf,.td-more,.fp,.sr-only'; for (const e of document.querySelectorAll('body *')) { if (e.closest(kit) || e.querySelector('.td-stage') || !/fixed|absolute/.test(getComputedStyle(e).position)) continue; const r = box(e); if (r.width * r.height > 1500 && e.checkVisibility() && hit(r, canvas, 4)) say(`An element of your own (${e.id ? '#' + e.id : '.' + e.className || e.tagName}) lies over the stage: put its content into panel.`); }
  const said = art ? [...art.querySelectorAll('text')].map(e => e.textContent) : []; if (said.length) say(`Writing on the object (${said.slice(0, 3).map(t => '"' + t + '"').join(', ')}): the stage stays free of words. A line or an arrow is explained in panel.legend or in the caption, a part tells its name when it is pointed at.`);
  // One follows from the other: a sequence. Side by side: a choice.
  const order = /\b(again|then|next|after|before|first|second|third|last|start|begin|end|finish(ed)?|step|phase|stage|turn|(half)?way|\d+(st|nd|rd|th)?)\b|^(open|clos|press|releas|insert|slid|turn|fall|ris)ing\b/i;
  for (const d of C.inputs || []) if (d.options && d.options.length > 2 && d.options.filter(o => order.test(o)).length >= Math.max(2, d.options.length - 1)) say(`"${d.options.join(', ')}" reads like a sequence: what follows from one another belongs into mechanism.steps, which gives back and forward. A choice is for alternatives.`);
  const drives = (C.scenes || []).filter(s => s.drive != null); if (drives.length > 2 && new Set(drives.map(s => JSON.stringify({ ...s, label: 0, drive: 0 }))).size === 1) say(`The views ${drives.map(s => '"' + s.label + '"').join(', ')} differ only in where the mechanism stands: that is a sequence, put them into mechanism.steps.`);
  if (view._panel && hit(box(view._panel.el), canvas, 2)) say('The panel lies over the stage: leave the sizes of .fp and .td-stage to the kit.');
}
async function docked(view, tight) {
  const P = view._panel, C = view._config; if (!P) return; const m = C.mechanism, was = view.cameraState().mechanism, at = m ? [...new Set([0, .25, .5, .75, 1, ...(m.steps || []).map(s => s.at)])] : [0], seen = P.views.map(() => new Set()); let now = 0;
  P.still = true; P.views.forEach(k => k.fold(true)); const h2 = P.el.querySelector('h2'); if (h2.scrollWidth > h2.clientWidth + 1) say(`The panel title "${h2.textContent}" is cut off: a few words are enough.`); axes(window.Plane.pen, () => `"${P.views[now].name}"`);
  P.views.forEach((k, i) => { const draw = k.draw; k.draw = (...a) => { now = i; draw(...a); }; });
  for (const q of at) {
    if (m) view.setMechanism(q); view.setCamera({}); await wait(60); for (const c of P.el.querySelectorAll('label.fc-cell')) { const [a, , b] = c.children; if (a.getBoundingClientRect().right + 8 > b.getBoundingClientRect().left && b.textContent) say(`Name and value of the slider "${a.textContent}" collide: a shorter ${c.closest('.fp-drive') ? 'mechanism.readout' : 'label'}.`, `("${b.textContent}")`); else if (b.textContent.length > 14) say(`The slider "${a.textContent}" holds a whole sentence: mechanism.readout is its own value ("274°", "4.2 mm"), the rest goes into values.`, `("${b.textContent}")`); }
    if (m && !m.readout) say('The slider shows no value: give mechanism.readout(q), the driver as number and unit.'); const tag = `(${m ? 'at ' + r1(q * 100) + ' %, ' : ''}${innerWidth} px wide)`;
    P.views.forEach((k, i) => {
      const r = k.svg.getBoundingClientRect(); writing(k.svg, tag, `the view "${k.name}"`); const marks = [...k.svg.lastElementChild.querySelectorAll('path,rect,circle')].filter(e => !e.closest('[clip-path]')), out = marks.filter(e => { const b = e.getBoundingClientRect(); return e.getAttribute('fill')?.includes('url(') ? 0 : Math.max(r.left - b.left, b.right - r.right, r.top - b.top, b.bottom - r.bottom) > 9; });
      if (out.length) say(`${out.length} marks run out of the view "${k.name}": scale it to p.box, or clip it.`, tag); if (marks.length < 3) say(`The view "${k.name}" is almost empty.`, tag); if (!k.svg.querySelector('text')) say(`The view "${k.name}" names nothing: draw it on p.plot with named axes, or label its marks.`);
      if (k.pen.left.length) say(`No room for ${[...new Set(k.pen.left)].map(s => '"' + s + '"').join(', ')} in the view "${k.name}": name it in legend instead.`); seen[i].add(k.svg.lastElementChild.innerHTML);
    });
    for (const d of P.el.querySelectorAll('.fp-values>div')) { const [a, b] = [...d.children].map(e => e.textContent); if (bare(b)) say(`The value "${a}" has no unit: add it, or say what is counted.`, `("${b}")`); if (d.scrollWidth > d.clientWidth + 1) say(`The value "${a}" does not fit its cell: shorten it.`, `("${b}")`); else if (b.length > 16) say(`The value "${a}" is a phrase: number and unit are enough, the caption says the rest.`, `("${b}")`); }
    const said = P.el.querySelector('.fc-say')?.textContent || ''; if (said.length > 170) say(`A caption has ${said.length} characters: up to 170 can be read while it moves.`, `("${said.slice(0, 40)}...")`);
  }
  const art = document.querySelector('.td-overlay')?.lastElementChild, f = view._free(), lost = new Set(); if (art && m) for (const q of at) { view.setMechanism(q); view.setCamera({}); for (const e of art.querySelectorAll('path,rect,circle')) { const r = e.getBoundingClientRect(); if (r.width + r.height > 4 && Math.max(f.left - r.left, r.right - f.right, f.top - r.top, r.bottom - f.bottom) > 14) lost.add(r1(q * 100) + ' %'); } }
  if (lost.size) say('A mark of the overlay runs out of the stage: give both its ends as at([x, y, z]), so that it scales with the object.', `(at ${[...lost].slice(0, 3).join(', ')}, ${innerWidth} px wide)`);
  for (const s of m?.steps || []) if ((s.name || '').length > 18) say(`The step name "${s.name}" is long: one or two words, the caption says the rest.`);
  if (P.el.querySelectorAll('.fp-values>div').length > 6) say('More than 6 values in the panel: keep the ones that change and matter.');
  if (m) seen.forEach((s, i) => { if (s.size < 2) say(`The view "${P.views[i].name}" stays the same while the mechanism moves: draw the current state from q.`); });
  if (!tight && P.el.scrollHeight > P.el.clientHeight + 2) say(`The panel is ${P.el.scrollHeight - P.el.clientHeight} px too tall at ${innerWidth} x ${innerHeight}: shorten captions, or drop a view or an input.`);
  P.still = false; if (tight) P.views.forEach((k, i) => k.fold(!i)); if (m) view.setMechanism(was);
}
function flatFaces(g) { let flat = 0, n = 0; for (let t = 0; t < g.idx.length; t += 3 * Math.max(1, Math.floor(g.idx.length / 900))) { const [a, b, c] = [g.idx[t] * 3, g.idx[t + 1] * 3, g.idx[t + 2] * 3]; n++; if ([0, 1, 2].every(k => Math.abs(g.nrm[a + k] - g.nrm[b + k]) + Math.abs(g.nrm[a + k] - g.nrm[c + k]) < .01)) flat++; } return flat / Math.max(1, n); }
function openEdges(g) { const m = new Map(), s = Math.max(...Array.from(g.pos.slice(0, 3000), Math.abs)) || 1, key = i => Math.round(g.pos[i * 3] / s * 2e5) + ',' + Math.round(g.pos[i * 3 + 1] / s * 2e5) + ',' + Math.round(g.pos[i * 3 + 2] / s * 2e5); for (let t = 0; t < g.idx.length; t += 3) { const k = [key(g.idx[t]), key(g.idx[t + 1]), key(g.idx[t + 2])]; for (let e = 0; e < 3; e++) { const a = k[e], b = k[(e + 1) % 3]; if (a === b) continue; const id = a < b ? a + '|' + b : b + '|' + a; m.set(id, (m.get(id) || 0) + 1); } } let n = 0; for (const c of m.values()) if (c % 2) n++; return n; }
function pace(name, run) { const t = []; for (let i = 0; i < 7; i++) { const a = performance.now(); run(); t.push(performance.now() - a); } const ms = t.sort((a, b) => a - b)[3]; if (ms > 7) say(`${name} takes ${r1(ms)} ms per frame on this machine: compute what does not change once (p.once, or outside the function).`); }
async function framing(view) {
  const edge = async (u, name) => { view.setExplodeImmediate(u); view.setCamera({}); await wait(120); const f = view._free(), s = document.querySelector('.td-canvas').getBoundingClientRect(), x = [], y = []; view._parts.forEach(p => { if (p.label === false) return; const m = view._model(p); for (let c = 0; c < 8; c++) { const q = view._project([c & 1 ? p.localMax[0] : p.localMin[0], c & 2 ? p.localMax[1] : p.localMin[1], c & 4 ? p.localMax[2] : p.localMin[2]], m); x.push(q[0] + s.left); y.push(q[1] + s.top); } }); const over = Math.max(f.left - Math.min(...x), Math.max(...x) - f.right, f.top - Math.min(...y), Math.max(...y) - f.bottom); if (over > 6) say(`The ${name} object runs ${Math.round(over)} px out of the free space: lower fill (fill: [exploded, assembled] sets the two apart).`); };
  const P = view._parts, C = view._config, f = view._free(), x = [], y = []; P.forEach(p => { if (p.label === false) return; const m = view._model(p); for (let c = 0; c < 8; c++) { const q = view._project([c & 1 ? p.localMax[0] : p.localMin[0], c & 2 ? p.localMax[1] : p.localMin[1], c & 4 ? p.localMax[2] : p.localMin[2]], m); x.push(q[0]); y.push(q[1]); } });
  const w = (Math.max(...x) - Math.min(...x)) / f.w, h = (Math.max(...y) - Math.min(...y)) / f.h, big = Math.max(w, h); if (big < .55) say(`The object fills only ${Math.round(big * 100)} % of the free space: raise fill to about ${r1((C.fill || (C.lens === 'iso' ? 1.45 : C.explode === false ? 1.3 : 1)) * .8 / big)}, or lower gap.`); if (big > 1.04) say(`The object is ${Math.round(big * 100 - 100)} % larger than the free space at the start: lower fill.`);
  if (C.explode !== false) { view.setExplodeImmediate(1); view.setCamera({}); P.forEach((p, i) => { if (view._share(i) < .004) say(`"${p.name}" cannot be seen in the exploded view: give it more room (offset or gap) or another place in the order.`); }); await edge(0, 'assembled'); view.setExplodeImmediate(C.assembled ? 0 : 1); await wait(120); }
  for (const [k, c] of (C.scenes || []).entries()) { if (c.macro != null || c.camera) continue; view.scene(k); await wait(900); view.run(false); await edge(C.explode === false ? 0 : c.explode === false ? 0 : c.explode ? 1 : view.cameraState().explode, `"${c.label}"`); }
  if (C.scenes?.length) { view.setSection(false, true); view.setExplodeImmediate(C.explode === false || C.assembled ? 0 : 1); if (C.mechanism) view.setMechanism(C.mechanism.start || 0); await wait(120); }
}
async function start() {
  // Keep hold of the inputs as the page declares them.
  let F; Object.defineProperty(window, 'FigureControls', { configurable: true, get: () => F && ((h, o) => { window.__inputs = o.inputs || []; return F(h, o); }), set: f => { F = f; } });
}
start();
addEventListener('load', async () => {
  await document.fonts?.ready; await wait(500); const view = window.explodedView, scene = window.workbenchScene;
  try {
    if (scene) axes(scene.pen, () => 'The plot');
    if (view && job.scene != null) view.scene(job.scene), await wait(1100), view.run(false);
    if (job.at != null) { view ? view.setMechanism(job.at) : scene.seek(scene.duration * job.at); found.clear(); }
    else if (view) { view.setIdleSpin(false); if (job.first) { page(); solid(view); await framing(view); await stage(view); } if (job.first || job.narrow) await docked(view, job.narrow); if (job.assembled != null && view._config.explode !== false) view.setExplodeImmediate(job.assembled ? 0 : 1); if (job.drive != null && view._config.mechanism) view.setMechanism(job.drive); if (job.cut && view._config.section) view.setSection(0, true); if (job.macro) { const k = Math.max(0, view._parts.findIndex(p => p.macro)); view.setMacro(k); } view.setCamera({}); }
    else if (scene) { if (job.first || job.narrow) { page(); flat(scene); } if (job.end != null) { const d = (window.__inputs || []).find(q => !q.options && !q.toggle); if (job.extreme && d) scene.set({ [d.id]: d.max }); let T = 0; try { T = scene.duration; } catch {} if (T) scene.seek(T * job.end); else if (job.extreme) scene.draw(); } }
    else say('ERROR nothing was mounted: neither explodedView nor workbenchScene exists.');
  } catch (e) { say('ERROR while checking: ' + e.message); }
  await wait(900); const bar = document.querySelector('.td-bar'), read = bar?.querySelector('.td-readout'); if (view && read && bare(read.textContent)) say(`The readout "${read.textContent}" has no unit: add it, or say what is counted.`); if (view && innerWidth > 700 && read && read.getBoundingClientRect().right > bar.getBoundingClientRect().right + 2) say(`The readout is cut off at "${read.textContent.slice(0, 44)}": fewer or shorter buttons, or a shorter readout.`);
  parent.postMessage({ check: [...found].map(([t, c]) => t + (c.where ? ' ' + c.where : '') + (c.n > 1 ? `, and ${c.n - 1} more times` : '')) }, '*');
});
})();
