# Card: 3D and 2.5D

Space: y up, x right, z towards the viewer, any unit. A positive turn is counter-clockwise when the axis points at you. `const F = Form`.

```js
// title: The learner's question?
// intro: One sentence that says what is shown.
ExplodedViewKit.mount(document.querySelector('.figure-area'), { parts, axis: 'horizontal', section: { label: 'Cut' }, mechanism: { ... } });
```

## Parts

`{ name, job, specs: [['Width', '8 mm'], ['Opening', (values, q) => '…']], at: [x, y, z], prims: [...] }`, listed in assembly order. Optional: `material` (default for its prims), `offset` (exploded place by hand), `macro: { at, yaw, pitch, dist, include: [other parts that stay], together: true }` (`together` closes the figure for this view) (`at` counted from the part's own `at`), `label: false` (tells no name), `cut: false` (stays whole in a section), `bounds: [min, max]` (when its shape changes).

A primitive is `{ g, at, rot | dir, spin, scale, material }`. `each: [{ at, rot, ... }]` draws copies cheaply. `to: g2` is a second shape for `morph`. `open: true` marks a bare sheet. `detail: size` hides it once that size is below a pixel, `coarse: size` shows a stand-in from then on.

## Mount options

- **Kind of scene:** `axis: 'vertical' | 'horizontal'` for assemblies, `axial: true` for cells nested on one axis, `assembled: true` starts closed. `explode: false` for a single scene. `view: 'block'` for land, sections and buildings (fixed drawing-like view, shadow on the ground).
- **Framing:** `yaw`, `tilt`, `fill` (above 1 comes closer; `[exploded, assembled]` sets them apart), `gap` (space between parts), `room` (space around the open part), `spin: false`, `plinth: false | 'shadow'`.
- **Cause and effect:** `mechanism: { label, drive(q, view), readout(q, values), start }`, q runs from 0 to 1. Without more it is a handle that springs back; `grip: ['Part']` lets the learner hold the part itself. `slider: true` stays where it is put, `cycle: seconds` adds Run and goes round (`loop: false` ends at the end), `stop: v => .7` ends the way there when something blocks it. `drive` returns poses by part name or index: `{ Cap: { at: [0, -4 * q, 0] }, Arm: { rot, about: pivot }, Skin: { morph: q } }`.
- **A sequence or a choice:** what follows from one another (the strokes of an engine; key out, sliding in, key in, turned) goes into `mechanism.steps: [{ at, name, label }]` and becomes one control, back and forward through "Power 3 / 4", with `label` as the caption from `at` on. Its row is always the lowest, under every other slider and choice. What stands side by side (right key, wrong key, blank; on, off) is an input with `options` or `toggle` and stays a row of buttons.
- **Words:** `inputs`, `notes: ['what is simplified']`, `setup(view)` (once at the start; `view.setSection(0)` opens in the first cut), `onInput(values, view)`, `caption(values, q)`, `readout(values, q)`.
- **Macro** opens on the first part with a `macro`, or on `hero: 'Part'`: the one that explains the object.
- **Sections and scenes:** `section: { label, normal, at }` or a list; `scenes: [{ label, explode, section: 0, macro: 2, run: true }]` go to a prepared view with one button.
- **Beside the scene:** `panel`, below. **On the object:** `overlay(p, at, values, q)` puts lines and arrows at `at([x, y, z])`; what they mean stands in `legend` or the caption. The stage itself carries no words: a part tells its name when it is pointed at.
- **Learning:** `recall: true | 'start'` masks names and jobs until revealed.

`inputs`: `{ id, label, min, max, step, value, unit | format }` slider, `{ id, options: [...] }` choice, `{ id, label, toggle: true }` switch.

Inside `drive`: `view.setGeometry(part, k, g)` gives the k-th primitive a new shape every frame, `view.setCopies(part, k, copies)` moves the k-th set of copies, `view.setLive(a)` feeds the mask `live`.

## The panel

A second view of the same moment, docked beside the stage and on a phone below it. Camera, spacing, order and folding are the kit's; caption, driver, steps, inputs and notes move in by themselves. All of it shares one phone screen with the object, so it holds what the learner needs to act and to compare: one view (a second one only for another question, it starts folded on a phone), in `values` the two or three numbers that follow from the driver, names of one or two words. The driver's own value (`mechanism.readout`, "274°", "4.2 mm") stands inside its slider.

```js
panel: { title: 'Lugs and ribs, unrolled', legend: { amber: 'rotor lug', quiet: 'ribs of the barrel' },   // colour: what it marks
  draw(p, v, q) { const { x, y } = p.plot(p.box, { x: [0, 360], y: [0, 14], xName: 'round the barrel, °', yName: 'depth, mm' });
    p.path(ribs.map(([a, d]) => [x(a), y(d)]), { close: true, fill: 'quiet' }); p.rect([x(turn(q)), y(depth(q)), 14, 20], { fill: 'amber' }); },   // or views: [{ title, draw }, { title, draw }]
  values: (v, q) => [['Tip', tip(q).toFixed(1) + ' mm'], ['Turn', turn(q).toFixed(0) + '°']],   // with units
  state: v => 'Tip out' }                                                                       // the word beside the title; without it the name of the current step
```

`p.box` is about 340 × 300 px, half as high with two views or on a phone. `p.plot` gives the frame and the scales `x()`, `y()`, for curves as well as for shapes laid out flat. The pen: `p.graph(fn or points, x, y, { stroke, under, to: xNow, share: q })` (`share` walks a list of points, for closed cycles), `p.path(points, { close, fill, stroke, width, dash, opacity })`, `p.line(a, b)`, `p.rect([x, y, w, h])`, `p.circle(c, r)`, `p.dot(c)` for now, `p.label(name, point, { side })`, `p.text(text, point, { size, align })`; colours `ink quiet faint line amber coral blue green violet red`. [api-2d.md](api-2d.md) has the rest (`bars`, `lanes`, `network`, bodies in section).

## Shapes

Outlines `[[x, y], ...]` run counter-clockwise; a third number breaks that corner. All bodies come out closed.

| | |
| --- | --- |
| outlines | `rect(w, h, r)`, `oval(w, h, power)`, `polar(angle => radius, n)`, `arc(r, a0, a1, n)`, `round(pts, r)`, `offset(pts, d)` |
| curves | `curve(pts, { n })`, `helix(r, height, turns)`, `resample(pts, n)` |
| turned | `revolve([[r, y], ...], { bevel, corner, angle, closed })`, `sleeve(r, bore, height, bevel)` |
| pushed | `extrude(outline, height, { bevel, seg, holes, twist, scale })`, outline in x-z, along y; `block(w, h, d, r, bevel)` |
| carried | `sweep(outline, curve, { scale: u => s, twist, closed })`, `tube(curve, r or u => r)`, `arrow(a, b, r)` |
| skins | `skin(rings, { caps, crease })` lofts rings with equal counts, `surface((u, v) => [x, y, z], { nu, nv, thick, round, closeU, value })` |
| ground | `slab(top(x, z), bottom(x, z), [x0, x1, z0, z1], { n, value })`; stack slabs for layers |
| grown | `organic(distance, min, max, { res, value })` with `sdf.ball(c, r)`, `egg`, `bone(a, b, r0, r1)`, `path(pts, r)`, `box`, `half(normal, at)`, `join(k, ...)`, `minus(k, a, ...)`, `both(a, b, k)`, `shell(s, t)`, `rough(s, fn)` |
| networks | `branch({ from, dir, length, radius, levels, split, spread, seed })` gives `{ path, r0, r1 }`, `flow(p => direction, start, { step, n })` |
| writing | `text(string, { size, depth, map })`, flat in x-z; `map: around(r, { y, angle })` puts it on a barrel |
| change | `move(g, { at, rot, scale })`, `merge([...])`, `group(prims, { at, rot })`, `refine(g, passes)`, `warp(g, p => q)` with `bend(r)`, `twist(k)`, `taper(fn)` |
| copies | `row(n, step)`, `ring(n, r, { y, face })`, `grid([nx, ny, nz], [sx, sy, sz])` (centred), `wrap(around, rows, r, step)`, `along(curve, n)`, `scatter(g, n, { gap, keep, seed })`, `pivot(point, rot)`; the last argument `(i, random) => ({ scale, spin })` varies them |
| numbers | `lerp`, `clamp`, `smooth(a, b, x)`, `rand(seed)`, `noise(p)`, `fbm(p)`, `ridge(p)`, `TAU` |

All of them have their axis along y. `extrude`, `block`, `sleeve`, `helix` and `text` are centred on the origin; `revolve` keeps the y values of its outline. To lay a body along x use `rot: [0, 0, -Math.PI / 2]`.

## Materials

`{ base, L, C, h, metal, rough, ...}`: lightness 0..1, chroma 0..0.2, hue in degrees. Named bases: anodizedDark, anodizedSpace, anodizedSilver, brushedSteel, copperHeatpipe, darkPlastic, lightPlastic, matteElastomer, arGlass, opticalCoating, pcbMatte, siliconDie, batteryFoil, speakerMesh, tandemOled, miniledArray, glowLogo.

Whole body: `clearcoat` (wet, lacquered), `brush` (streaks across the tool marks), `film` (coating in nm), `clear: 1` + `ior`, `thick`, `tint: { L, C, h }` (glass, water; without `tint` a clear body has no colour), `soft: { amount, L, C, h }` (skin, wax, leaves), `emissive`, `core: { L, C, h, layers }` (what a cut shows).

`layers`: up to six `{ mask, at: [from, to], L, C, h, metal, rough, bump, amount, glow }`. Masks: `edge` (wear on bevels), `cavity`, `height` and `slope` with `dir`, `noise`, `cells`, `cellid`, `waves`, `rings`, `dots` with `scale` in cycles per unit (three numbers stretch it), `facing`, `value`, `live`, `all`. Also `warp`, `broken`, `space: 'uv'` (follows the shape), `drift: [x, y, z]` (travels, for flowing water).

```js
const steel = { base: 'brushedSteel', layers: [{ mask: 'edge', at: [.3, .8], broken: .4, L: .85, rough: .2 }] };
const flesh = { L: .66, C: .09, h: 32, rough: .34, clearcoat: .8, soft: { amount: .6 }, core: { L: .8, C: .06 }, layers: [{ mask: 'noise', scale: [.4, .1, .4], at: [.4, .8], L: .55, bump: .05 }, { mask: 'cavity', at: [.3, .8], L: .45 }] };
const sand  = { L: .77, C: .06, h: 82, rough: .9, layers: [{ mask: 'cells', scale: 1.2, at: [.2, .02], L: .6, bump: -.05 }, { mask: 'waves', scale: [0, .4, 0], warp: .5, at: [.2, .9], L: .7 }] };
```

## A whole figure

```js
// title: How does a push button come back up?
// intro: A spring stores the push and returns it.
const F = Form, steel = { base: 'brushedSteel', layers: [{ mask: 'edge', at: [.3, .8], broken: .4, L: .85, rough: .2 }] };
const coil = squeeze => F.tube(F.helix(6, 30 * squeeze, 7), .9), travel = q => 12 * q, force = d => 4 + 2 * d;
const parts = [
  { name: 'Seat', job: 'Holds the lower end of the spring.', at: [0, 0, 0], prims: [{ g: F.sleeve(10, 3, 4, .5), material: 'anodizedDark' }] },
  { name: 'Spring', job: 'Stores the push and gives it back.', specs: [['Rate', '2 N/mm, typical']], at: [0, 18, 0], bounds: [[-7, -16, -7], [7, 16, 7]],
    prims: [{ g: coil(1), material: steel }], macro: { at: [0, 0, 6], yaw: -20, pitch: 10, dist: 40 } },
  { name: 'Plunger', job: 'Passes the finger force on.', at: [0, 36, 0], prims: [{ g: F.revolve([[0, -2], [9, -2, .5], [9, 1, .5], [4, 2, 1], [4, 14, 1], [0, 14]]), material: 'lightPlastic' }] },
];
ExplodedViewKit.mount(document.querySelector('.figure-area'), { parts, axis: 'vertical', section: { label: 'Cut' },
  notes: ['The spring follows a straight line; a real one stiffens at the end.'], scenes: [{ label: 'At work', explode: false, section: 0, drive: .5 }],
  panel: { title: 'Force against travel', legend: { blue: 'force of the spring' },
    draw(p, v, q) { const { x, y } = p.plot(p.box, { x: [0, 12], y: [0, 30], xName: 'travel, mm', yName: 'force, N' }), d = travel(q); p.graph(force, x, y, { stroke: 'blue', to: d, under: true }); p.dot([x(d), y(force(d))]); },
    values: (v, q) => [['Force', force(travel(q)).toFixed(0) + ' N'], ['Spring', (30 - travel(q)).toFixed(1) + ' mm']] },
  mechanism: { label: 'Press', grip: ['Plunger'], readout: q => travel(q).toFixed(1) + ' mm', steps: [{ at: 0, name: 'At rest', label: 'The spring holds the plunger up; it is squeezed a little even now.' }, { at: .5, name: 'Halfway', label: 'Every millimetre costs the same extra force.' }, { at: 1, name: 'Pressed', label: 'All of the work of the finger now sits in the spring.' }],
    drive(q, view) { view.setGeometry(1, 0, coil(1 - .4 * q)); return { Plunger: { at: [0, -travel(q), 0] }, Spring: { at: [0, -travel(q) / 2, 0] } }; } } });
```

## What goes wrong

- One body inside another: hollow the outer one (`minus`, a hole, an inner wall), or the section shows the inner one drowned.
- A distance function of your own must not return more than the true distance.
- `warp` moves corners; a flat face needs `refine` first.
- Clear bodies show opaque things behind them, not other clear ones.
- Anything `drive` computes should come from q alone, so that every moment can be scrubbed and repeated.
