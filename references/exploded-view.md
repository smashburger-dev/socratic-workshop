# Exploded view

Read this when the learner's gap is about assembly: what something is made of, in which order, and why each part is there. The object is pulled apart along the axis it was put together on, so the order of the parts is the explanation. The way of working is in [grammar.md](grammar.md), the operations and options are in [api-3d.md](api-3d.md); this file holds the decisions that belong to exploded views. Shipped examples: [keyboard-switch](../examples/keyboard-switch.html) (vertical stack, a key that travels, a section), [bicycle-hub](../examples/bicycle-hub.html) (long row, a ratchet in motion, prepared scenes), [prime-lens-50mm](../examples/prime-lens-50mm.html) (nested cells), [macbook-pro](../examples/macbook-pro.html) (tilted lid and flat base, offsets by hand), [limo-door](../examples/limo-door.html) (layers through a thickness).

## Plan it

1. **Truth table first.** Write the parts as data before any geometry: name, one-sentence job, real dimensions, and the one or two numbers a learner would ask about (travel, force, thickness, capacity). Geometry, card and readout all read this table. Write the axis next to every size, so a 150 mm long speaker never becomes a 150 mm tall pillar.
2. **Pick the assembly axis.** `vertical` for stacks (a key switch, a phone), `horizontal` for things pushed together lengthwise or layered through their thickness (a torch, a drivetrain, a door), an `offset` per part when the real disassembly is mixed. The axis is a choice about meaning, not about fitting the frame.
3. **5 to 12 parts.** Fewer and nothing is learned; more and the learner stops reading. Merge screws and clips into the part they hold unless the fastener is the lesson. Every part has a job; a part without one is cut.
4. **Order is reading order.** Parts are listed as they are assembled, and part n+1 sits next to part n, so Up and Down always move to a neighbour.
5. **Room to see.** The kit leaves 0.6 of the larger footprint between neighbours, less between plates. When one wide part makes the row long and small, scale it with `gap` or place parts by `offset`.

## Draw it

- **It looks like the thing that was asked for.** Someone who knows the object recognises the assembled model from its silhouette and signature features: a monitor has its stand, a car door its window frame and handle, a keycap its sculpted, tapered profile. Give each part its one or two telling details (holes, slots, ribs, a hinge) and stop there.
- **Assembled means assembled.** Parts nest where they really sit, nothing pokes through a wall, and outer parts close the object the way the product does.
- **Neighbours never look alike.** Two parts next to each other differ by more than thickness: another lightness, another finish, or a structure that says what the part is. Prefer the real structure: armour ceramic as a grid of tiles, laminated glass with its films, a board with its chips. Cover the names in the exploded state: every part must still be told apart.
- **Finish follows the text.** If the card mentions a finish, the material shows it.
- **Model in local frames.** A hinged or tilted sub-assembly is modelled upright with the hinge at the origin, then placed as one with `group`.
- Names and explanations stay out of the 3D scene; marks the product itself carries belong to it.

## Show it working

An assembly that moves is shown moving, assembled, and cut open if the movement is inside. The exploded state answers what the parts are, the mechanism answers what they do together, and the second is usually what the learner is missing. Take every pose from the one parameter by geometry, so contact stays contact, and let the readout name the moment that matters. When the question lives in one view, prepare it with a `scenes` button.

## Learning

In a hint figure only parts the learner has already established carry their job and numbers; the others are "Part 4", with nothing more in the file. `recall` masks parts whose data is in the file, so it belongs to full-explanation figures: ask the learner to name the part and its job, then reveal.

The kit brings the rest: turning, zooming down to macro, picking, the card beside the part, neighbours that make room, keyboard and screen-reader access, a slow spin while nobody touches it, and a print-ready export as PNG and SVG.

## Record it

README previews and posts come from the real file. Capture with the browser's screencast, resample to a constant 30 fps (24 if the GIF would pass 8 MB), and encode at 960 px wide with a per-video palette. Start from a three-quarter view where the main face shows, open the part that carries the lesson for about three seconds, then show assembled and exploded once each. `?cinema=1` hides all chrome; `setCamera`, `setExplodeImmediate`, `setSpread`, `setMechanism` and `setSection` draw one exact state per call.
