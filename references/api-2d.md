# Card: 2D

One function draws everything from the values and the time, in real pixels. The operations know past, present and future, light, label placement and phones; you say what is there.

```js
// title: The learner's question?
// intro: One sentence that says what is shown.
Plane.mount(document.querySelector('.figure-area'), {
  label: 'for screen readers', notes: ['what is simplified'],
  inputs: [{ id: 'k', label: 'Stiffness', min: 1, max: 9, step: 1, value: 3, unit: 'N/cm' }, { id: 'case', options: ['A', 'B'], value: 0 }, { id: 'air', label: 'Air', toggle: true }],
  play: { duration: 9, steps: [{ at: 0, label: 'Caption while this lasts.' }], loop, speed },   // seconds; duration and steps may be functions of the values
  draw(p, v, t, exact) { }, readout(exact, t) { return ''; }, caption(exact, t) { return ''; } });
```

`v` glides to a new value and is for drawing, `exact` has it at once and is for numbers and choices. `t` runs from 0 to `duration`; take the driver from it (`const depth = 6 * t / 9`). A step's label shows from its time on, and back and forward go through the steps (`name` gives them a word, else their number stands); `caption` replaces the steps' labels when it depends on more than time. Leave out `play` when nothing happens over time. Map long or short times onto a clip of 6 to 12 seconds.

A box is `[x, y, w, h]`, a point `[x, y]`; `p.box` is the whole drawing, `Plane.split(box, [2, 1])` divides it (side by side when wide, stacked when tall), `Plane.inset(box, 20)` shrinks it.

Colours are roles that follow the theme: `ink soft quiet faint line hair ground surface`, `amber coral` for what is current, `blue green violet red` for kinds, `earth sand rock leaf water` for places, `Plane.mix('amber', 'ground', .3)` is 30 % amber. `ink` and `ground` swap with the theme, so they are for marks and never for a thing. Styles everywhere: `fill, stroke, width, dash, opacity`, and `mark: { title, body, specs }` to explain a thing on click.

## Whole layouts

- `L = p.lanes(p.box, ['Client', 'Server'], [0, 900], { unit: 'ms', clock, tracks })`: parties over one time axis, sideways when wide, downwards on phones. `L.send(0, 1, t0, t1, 'SYN', { lost: true, mark })`, `L.state(0, t0, t1, 'waiting', { track, fill })`, `L.event(0, t, 'closed')`, `L.now()`. `clock` is the time on that axis if it differs from t.
- `p.network(box, [{ id, title, sub, mark }], [{ a, b, label, flow: .3, from, to }], { now: ['id'], dir })`: places things in layers and connects them; `now` lights some up.
- `const { x, y } = p.plot(box, { x: [0, 10], y: [0, 90], xName, yName, logX, fx })`: quiet axes and two scales. Then `p.graph(fn or points, x, y, { stroke, under: true, to: xNow, name })`, `p.dot([x(a), y(b)])`.
- `p.bars(box, [{ name, value, on, mark }], { max, limit, limitName, format })`.
- `p.field((x, y) => value, { box, x: [from, to], y: [from, to], range, colours: ['blue', 'ground', 'amber'], lines: 12, relief: .5 })`: heat, height, pressure, probability, loss. `p.streams((x, y) => [vx, vy], { box, x, y, key })`: moving lines that follow a direction; `key` names the state, so they are only recomputed when it changes.
- `p.iso({ box, yaw, pitch }, I => { I.box([x, y, z], [w, d, h], { fill, mark }); I.prism(outline, z0, z1); p.label('oven', I.P([x, y, z]), { side: 'top' }); })`: bodies in parallel view that fit themselves to the box; x right, y back, z up. Neutral bodies, one colour for what matters.

## Things

- `p.body(points, { matter: 'steel', at, rot, scale })` is a thing made of something: lit, with the grain of its matter, a broken edge and a shadow. Any outline works; `curve: true` rounds it organically, `round: 6` breaks its corners, `holes` cut through, `turned: 'x' | 'y'` makes a round bar, `cut: true` hatches a section. Matter: steel brass copper iron plastic black rubber wood paper concrete clay sand soil rock leaf flesh skin fat bone enamel dentin decay blood water glass ice air. Use it for everything that exists in life; its colours hold in both themes.
- `p.rod(points, width, { matter, curve })` is a wire, root, vessel or hose, `p.spring(a, b, { r, turns, wire })` a coil that keeps its turns when squeezed.

## Single marks

- `p.path(points, { curve, close, round })`, `p.line(a, b)`, `p.circle(c, r)`, `p.rect(box, { r })`, `p.card(box, { title, sub, on })`.
- `p.label(text, point, { side, fill })` names a thing: it finds a free place off curves, bars and other text, draws a leader if needed, and stays away on a phone without room. Use it for every name beside a thing. `p.text(text, point, { size, align: 'left' | 'right', mono, weight, rotate })` writes exactly there, centred by default; keep it for numbers and headings with room around them.
- `p.link(a, b, { bend, gap, label, from, to, carry, lost })`: with `from` and `to` it is a ghost before, a bright head on its way, ink once it has arrived. `p.flow(points, { n, speed })` a steady stream, `p.comet(points, u)` one traveller, `p.span(a, b, '40 mm')` a measured distance.
- Shapes in your own units: `const P = ([a, b]) => [cx + a * k, cy - b * k]` with `k = Math.min(w / width, h / height)` fills the box on every screen.
- `p.fade([colours], angle)`, `p.hatch(colour)`, `p.dots(colour)` are fills. `p.glow(c, r)` is light.
- `p.to('name', value)` glides, `p.show('name', on)` fades between 0 and 1, `p.once('slot', key, make)` keeps something expensive, `p.look(point, zoom)` moves the eye, `p.group({ transform: 'rotate(30 200 120)', clip: p.clip(points), opacity }, fn)`.
- `Plane.scale(d0, d1, r0, r1, log)` with `.ticks(n)` and `.inv`, `Plane.at(points, u)`, `Plane.rand(seed)`, `Plane.lerp`, `clamp`, `smooth`, `Plane.contour(field, box, level)`.

## A thing in section with its curve

```js
// title: Why does a bicycle pump get harder to push?
// intro: The same air in less room presses back harder.
const REST = 20, force = d => 8 * (REST / (REST - d) - 1); // stroke in cm; outer air 1 bar, piston 8 cm²
Plane.mount(document.querySelector('.figure-area'), {
  label: 'Bicycle pump in section beside its force curve', notes: ['The valve is shut and the air stays at one temperature.'],
  play: { duration: 8, steps: [{ at: 0, label: 'The air has all the room it wants.' }, { at: 4.7, label: 'Half the room, twice the pressure.' }, { at: 6.4, label: 'The last centimetres cost the most.' }] },
  draw(p, v, t) {
    const d = 16 * Plane.smooth(0, 8, t), [A, B] = Plane.split(p.box, [1, 1]), k = Math.min(A[2] / 16, A[3] / 44), P = (x, y) => [A[0] + A[2] / 2 + x * k, A[1] + A[3] - y * k], box = (x, y, w, h) => [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)];
    p.body(box(-3, 1, 6, REST), { matter: 'air', shadow: false }); p.body([P(-4, 0), P(4, 0), P(4, 23), P(3, 23), P(3, 1), P(-3, 1), P(-3, 23), P(-4, 23)], { matter: 'steel', cut: true });
    const r = Plane.rand(3); for (let i = 0; i < 60; i++) p.circle(P(r(-2.7, 2.7), 1.3 + r() * (REST - d - .6)), 2.2, { fill: 'blue' });
    p.body(box(-.6, 22 - d, 1.2, 19), { matter: 'steel', turned: 'y' }); p.body(box(-3, 21 - d, 6, 1.6), { matter: 'rubber' }); p.body(box(-5, 40 - d, 10, 1.8), { matter: 'wood', round: 6 });
    p.label('piston', P(4, 21.8 - d)); p.label('air', P(4, 1 + (REST - d) / 2)); p.label('wall', P(-4, 6), { side: 'left' });
    const { x, y } = p.plot(B, { x: [0, 18], y: [0, 40], xName: 'pushed in, cm', yName: 'force, kg' }); p.graph(force, x, y, { stroke: 'blue', to: d, under: true }); p.dot([x(d), y(force(d))]);
  },
  readout: (v, t) => { const d = 16 * Plane.smooth(0, 8, t); return `${d.toFixed(0)} cm · ${force(d).toFixed(0)} kg`; },
});
```

## Two curves

```js
// title: Why does the price settle where it does?
// intro: Two curves pull on the price until they meet.
const demand = (p, v) => 120 - 8 * p + v.taste, supply = p => 6 * p - 12;
Plane.mount(document.querySelector('.figure-area'), {
  label: 'Supply and demand with the price where they meet',
  inputs: [{ id: 'taste', label: 'More people want it', min: -30, max: 40, step: 5, value: 0 }, { id: 'price', label: 'Asking price', min: 4, max: 14, step: .5, value: 7, format: v => '€ ' + v.toFixed(2) }],
  draw(p, v) {
    const [A, B] = Plane.split(p.box, [2, 1]), { x, y } = p.plot(A, { x: [2, 15], y: [0, 120], xName: 'price, €', yName: 'pieces a day' });
    p.graph(q => demand(q, v), x, y, { stroke: 'blue', name: 'wanted' }); p.graph(supply, x, y, { stroke: 'green', name: 'offered' });
    const meet = (132 + v.taste) / 14; p.dot([x(meet), y(supply(meet))]); p.label('they meet', [x(meet), y(supply(meet))], { side: 'top' });
    p.line([x(v.price), y(0)], [x(v.price), y(120)], { stroke: 'amber', width: 1.5 });
    p.bars(B, [{ name: 'wanted', value: Math.max(0, demand(v.price, v)), fill: 'blue' }, { name: 'offered', value: Math.max(0, supply(v.price)), fill: 'green' }], { max: 130, format: Math.round });
  },
  readout: v => { const gap = Math.round(demand(v.price, v) - supply(v.price)); return gap > 0 ? `${gap} too few` : gap < 0 ? `${-gap} left over` : 'balanced'; },
});
```
