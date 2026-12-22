# Workbench for Socratic Workshop

Read this for a figure that belongs to one of the jobs below, for a hint figure, and for the page with a task panel beside the drawing. Figures that explain a thing, a place, a process or a quantity in full start in [grammar.md](grammar.md) and need this file only for the learning boundary. Choose a controllable cause and an observable effect, and give the figure one job. If interaction adds little, a small static diagram is enough.

## Origin and portable assets

Adapted from the Werkbankfiguren work in [Argmin](https://github.com/smashburger-dev/argmin). Retained principles are a visible mechanism, model-derived geometry and numbers, meaningful motion, accessible controls, and explicit limits where an analogy could mislead. The original Argmin scene registry, renderer, test workflow, and warm palette are not required here.

The visual approach is also inspired by [Anatomy](https://github.com/wheresryan22/anatomy), an open-source skill for interactive explanations. This adapter is standalone; Anatomy is an inspiration rather than a runtime dependency.

Two starting points exist. [figure-shell.html](../assets/figure-shell.html) is for a figure that fills the view, drawn with the assets of [grammar.md](grammar.md); the assets bring its layout, chrome, motion and controls, so the rules below about pillars, optics and motion are already met. [visualization-shell.html](../assets/visualization-shell.html) is for a figure beside a panel with tasks and controls: use it as a copyable starting point for layout, theme colors, typography, controls, and theme switching. Copy the relevant parts into one HTML file with inline CSS, JavaScript, and SVG or Canvas. Trim unused styles. The output works directly from disk with system fonts and no network, package installation, CDN, or build step.

Copy its comparison-row, annotated-item, or reference-task pattern when applicable, and its prediction-gate and lens patterns for the predict and transfer jobs below. The reference-task wrapper stretches both panels so a shorter reference can center beside the task. The showcase examples use these same patterns; apply general refinements here before adapting a particular scene.

## Preserve the learning boundary

The main skill determines the permitted scope:

| Mode | Information in the artifact | Interaction |
| --- | --- | --- |
| Hint | Only the current hint and already established information | Explore an observation or a smaller subproblem, then return to the conversation |
| Full explanation | The requested mechanism and explanation | Explore directly or predict and reveal, then explain the observation |

A hint file contains no later solution in its HTML, SVG, JavaScript, data, comments, accessible names, or computed states. Hiding content with CSS or a disabled button does not preserve this boundary. Keep sliders and previews within the permitted scope. A prediction or click cannot authorize another hint level. Add a new level only when the learner requests it.

## Give the figure one job

The main skill picks the job from the subskill's level and the open gap. The job decides what the figure withholds and which question the learner answers afterwards in chat. A figure produces an observation; the explanation that follows is the evidence.

| Job | Level | The figure shows | The figure withholds | End on a question like |
| --- | --- | --- | --- | --- |
| orient | 0–1 | the whole and its parts, in order | each part's name and purpose until the learner has said it | "Open part 3. What is it for, and what fails without it?" |
| predict | 2 | the current state and the input about to change | the outcome, until the learner commits a choice | "It landed there. Why?" |
| probe | 3 | the live effect across the control's whole range | the threshold and the rule behind it | "At which value does it flip, and why there?" |
| transfer | 3–4 | the same model under a second domain's labels and units | the role mapping, when the mapping is the question | "Which thing here plays the bottleneck's role?" |
| break | 4 | a plausible figure with one planted flaw, or the model driven past its valid range | where the flaw is and why | "Which mark is wrong, and what should it be?" |

- **Orient.** For structure, use the 3D kit with `recall: 'start'`: each part shows only its number until the learner presses Reveal. For a process, draw the stages in order and put the names in mark popovers. Names the learner meets for the first time may show at once; orient withholds what they can work out.
- **Predict.** Use the shell's prediction gate (`prediction-gate-pattern`, `bindPredictionGate`). Give the marks that draw the outcome a `data-outcome` attribute. The gate keeps them out of view until Commit, then shows the learner's choice beside the result, and closes again when an input changes. Gate one outcome per figure state; every other control still responds at once. The figure grades a bounded factual choice only, and open explanations go to chat. The gate needs about 250 px of pillar height, so drop a disclosure before shrinking type.
- **Probe.** Give the control its whole range on fixed axes, so the change of behaviour is visible when the learner reaches it. Readouts name what happens (the distance, the output). No label, tick, colour or snap point marks the threshold in advance.
- **Transfer.** Use the lens (`lens-pattern`, `bindLens`): a segmented control switches the domain. Labels, units and marks come from one `lenses` table, while the model, the geometry and the numbers are shared, so the learner sees that only the names changed. Pick a second domain far from the first: a factory line and a checkout queue, gradient descent and a thermostat. When the mapping is the question, leave those roles out of the second lens; they render empty and the learner supplies them in chat.
- **Break.** Plant exactly one flaw that follows from a misconception this learner showed, or a common one: a step in the wrong direction, a bar past its limit, a part out of order, a curve outside its valid range. Every candidate is a focusable mark, and the learner names the mark in chat. Add a prediction gate ("Which mark is wrong?") when the figure should confirm the location; the reason stays for chat. No comment, id, class, accessible name or note in the file points at the flaw. Once the learner has answered, deliver the corrected figure or state the correction in chat, so no wrong picture is left standing.

In hint mode a job works inside the hint's scope: a gate holds only an outcome the hint already permits, and recall, the gate and an empty lens role never stand in for leaving later material out of the file.

## Make the mechanism visible

Keep a small model containing inputs and derived quantities. Graph coordinates, quantitative geometry, numerical labels, and displayed calculations use that same model. Fixed layout spacing is fine; independently typed copies of scientific values are not. For language or other qualitative topics, use explicit cases rather than invented numerical measurements.

Choose the representation for the question:

- A 2D curve can make direction and step size easier to read than a perspective surface.
- An isometric process can distinguish stages, connections, and flow. Pair it with a common-scale capacity chart when the comparison matters.
- A 3D view can explain a spatial mechanism, a body or a field. The bundled studio renders it without a framework; provide view controls only when changing viewpoint helps the learner.
- Sentence tiles can make constituent movement visible while keeping the complete example readable.
- An exploded view answers "what is this made of and in which order": the object comes apart along its assembly axis, and each part explains itself on click. Read [exploded-view.md](exploded-view.md).

[grammar.md](grammar.md) holds the table that picks the view, the operations that build it in 2D, 2.5D and 3D, and the way from any subject to a figure. These are examples, not a fixed subject catalog. Apply the same cause-and-effect reasoning to science, mathematics, language, code, planning, or business. Every visible object should carry a meaning or a control.

For existing work, a plot can also expose an implausible result. Separate what the figure visibly establishes from what still needs evidence. Agreement between a model and its own drawing is not independent confirmation.

Use crisp vector geometry and legible HTML labels where possible. Label axes, units, and scale. Keep the scale stable during a comparison or playback so rescaling cannot disguise growth. Fix the axes for the whole range of every control, not for its current value: dragging an input moves the mark across a still chart and never rescales it. If a value leaves the view, show that fact and the actual value rather than clamping it silently. A second chart should answer another necessary question, not decorate the first.

## Keep the interface quiet

The default surface contains a short title, at most one useful introductory sentence, the visualization, its controls, and its current result. Use English for shared examples and default interface copy; honor the learner's explicit language choice. The subject's actual language remains unchanged in a language-learning example.

Respect the system preference initially and provide a visible toggle. Keep essential labels readable in both themes. Saving the theme is optional and must tolerate storage being unavailable. Do not persist learner answers without a request.

### Line B Brutalist Glass

The visual language follows Noa's `design` skill in **Line B** style, paired with **Geist** and **Geist Mono** (with system Neo-Grotesk fallbacks so standalone HTML runs offline with zero CDN). In one sentence: the mechanism fills a square viewport opening, persistent chrome recedes into ruled frosted-glass strips with 1 px non-overlapping hairlines, and Ember amber → coral appears only where a value, needle, or active state lives.

- **The work runs under the chrome.** Dock a square-cornered `.pillar` (392 px) on the right and a `.playback` bar (52 px) at the bottom. End the bar at `right:392px` so its hairline meets the pillar without doubling.
- **A place for everything, once.** The header holds the page (and a selected part), the bar the actions, the panel the mechanism with its numbers and words. What folds keeps its title and its state, a freed place goes to its neighbours, and notes on simplifications stand behind the i.
- **The sequence is the lowest row.** Back, name and number, forward stand under all other sliders and choices, never between them: first what is set, then what is played.
- **One grid.** Rows of 48 px, one left edge at 16 px, lines of 1 px in two strengths. A slider is a cell with its name and value inside, a chosen cell carries its line below, numbers stand in one row without lines between them. The CSS between `/* Panel grid */` and `/* End Panel grid */` holds this; keep it identical in every copy.
- **The drawing stays free of chrome.** No figure numbers, kickers or outlined letters on it. On a phone it is laid out anew at its real size: writing stays at 11 px or more, marks shrink with the plot, the area to touch does not.
- **Cells, not floating boxes.** Separate flush controls with edge-to-edge 1 px hairlines (`--sep-strong` / `--sep-soft`). At rest, cells have no fill or radius. Use neutral `--lit` on hover and semibold Ember ink for the primary action. Give standalone controls a 4 px corner radius and a hairline outline.
- **Glass for controls, never for content.** Chrome and floating popovers (`border-radius: 8px`, `--glass-dense`) use frosted glass. Curves, points, bars, tiles, and isometric parts are solid content.
- **OKLCH Dark & Light parity.** Both schemes share one structural hierarchy: deep obsidian ground (`oklch(0.155 0.003 55)`) in dark mode, warm gallery paper (`oklch(0.968 0.003 65)`) in light mode. Text uses four solid ink tiers (`--ink-1` to `--ink-4`). Multi-series charts add perceptual equal-luminance tokens (`--series-0` Ember, `--series-1` neutral, `--series-2` steel blue, `--series-3` jade, `--series-4` iris) so curves stay distinct without shouting.
- **Geist + Geist Mono ramp.** Sharp, timeless Neo-Grotesk (`"Geist", "Geist Sans", -apple-system, BlinkMacSystemFont, "Helvetica Neue", system-ui, sans-serif`) and monospace tabular figures (`"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace`). Title 28/32 semibold (`-0.025em`), panel heading 15/20 semibold, body 15/20 regular, control/button labels 13/16 medium, readout values 15/20 Geist Mono over 11/16 uppercase labels.
- **Multi-series curves & scatter plots.** When a concept compares a fitted model against ground truth, noise, or multiple regimes, render simultaneous curves on fixed axes alongside clickable scatter points (training filled circles, validation crisp hollow diamonds), optional residual drop-lines, and a synchronized secondary diagnostic plot (for example, Train/Val MSE vs. `log10(λ)` with a live vertical Ember needle). Pair every interactive point and legend item with a Line B glass popover (`openMarkPopover`).
- **One frame on desktop & responsive reflow.** Target 1280×720 with the stage, companion chart, and primary controls visible together. Below 900 px the pillar stacks below the figure with full-width ruled sections; below 600 px the theme button collapses to a 36 px square icon button. Honor `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast: more`, and `@media print`.
- **No visible gradient steps.** Interpolate wide gradients in OKLab (`linear-gradient(in oklab, ...)`) and pair with the inline SVG `--noise` dither layer.

#### Optical finish of the page with a task panel

Start with [visualization-shell.html](../assets/visualization-shell.html). Keep the CSS between `/* Optical Line B */` and `/* End Optical Line B */` identical in every copy. Put figure-specific geometry outside the block.

- Keep obsidian or warm paper dominant. Use a neutral radial cove with `--noise`, a 1 px inset top catch and `--frost` (`blur(16px) saturate(1.18)`) on glass. Use tabular numerals for changing values.
- Set `--p` from the range value. Draw a 2 px Ember needle over a neutral `--slider-fill` (4% to 11% ink). Selected cells use `--lit` and a 1.5 px Ember edge facing the work. No orange washes or blurred halos.
- Mark a focal dot with a low-opacity 0.9 px `.precision-ring`. Add faint elevation lines only when they help compare curvature.
- Use a damped spring for retargetable motion and a short `expoOut` for a one-time reveal. Keep the model exact and respect reduced motion. Check both themes offline, before and after revealing the outcome.

### Motion (`MotionKit`)

The shell embeds `window.MotionKit` with velocity-preserving springs, exact cubic-bezier curves (`easeOut: [0.23, 1, 0.32, 1]`, `easeInOut: [0.77, 0, 0.175, 1]`), a clamped `requestAnimationFrame` loop (`dt <= 1/30`), and `staggerReveal`.

- **Purpose before motion.** Animate only for feedback, spatial continuity, state change, or explanation. High-frequency keyboard toggling stays immediate.
- **Direct manipulation rides springs.** Dragged sliders, morphed multi-vertex curves, dial needles, and isometric spring coils follow targets via `MotionKit.createSpring` so rapid retargeting preserves velocity with zero queue jitter.
- **Entrances and exits use asymmetric easing.** Popovers fade and scale `0.96 -> 1` in `160 ms easeOut`; exits finish in `120 ms easeOut`. Initial plot layers stagger in at `35–50 ms` increments (`data-reveal`). Never use `scale(0)` or `ease-in` on UI chrome.
- **Discrete playback stays crisp.** Numeric readouts update immediately on exact model values; moving markers travel along the plotted step arrow or belt in `320 ms easeInOut` while step intervals remain longer than travel time.
- **Reduced motion wins.** `MotionKit` snaps springs immediately and reduces transitions to short opacity fades (`<= 80 ms`) under `prefers-reduced-motion: reduce`.

Always expose a thin deterministic hook (`window.workbenchScene`) on showcase figures so inspection captures can place the model in exact states without altering visible controls.

Size SVG text for its actual rendered width; shorten copy or reflow before shrinking it. Keep math tokens on one line (`x&nbsp;=&nbsp;3`, `η&nbsp;=&nbsp;0.25` with non-breaking spaces). Legend entries show the real mark shape next to their name. Use the accent for the current cause, state, or result, with a text or shape cue as well, so the figure still reads without colour.

Co-locate controls with what they change. Graph playback lives in the docked bar under the figure, its numbers beside it (on a phone in a row under the figure); the legend sits on the work directly under the graph. Reset stays inside the panel it resets. Put interpretation in a distinct feedback panel with a short headline and, if useful, one concise explanation. Avoid scattering a verdict, a calculation, and duplicate instructions across unrelated panels.

For dialogue, keep the roles in separate, consistently positioned chat panels with names and distinct subdued colors. Hold an overview long enough to read before advancing; a brief transition is not a readable introduction.

### Alignment and space

- Use the shell's shared header: title and theme toggle on one row, optional introduction below. Omit default branding and links to unrelated examples.
- Group the task's context and any item to place on one aligned row; put its question, choices, and actions together below. On narrow screens, wrap whole groups in that order.
- Center a shorter reference within its available panel when the adjacent task is taller. Keep panel headings on the same top line; do not leave the reference stranded at the top.
- One datum, one row: label, mark, and value share layout tracks and a scale.
- Metadata sits above the item in reserved space, outside its content surface.
- Keep labels attached when wrapping; let content size the row instead of synchronizing separate columns with offsets or guessed heights.
- Use one coherent set of layout rules. Replace obsolete overrides when changing the composition; do not stack compact fixes over earlier layouts.

### One frame on desktop

Target 1280×720, with the mechanism, controls, and current result visible together, including after a reveal. Budget height before adding a panel. Use columns, shorter copy, and viewport-relative scene height before shrinking labels. Keep notes collapsed. Never hide overflow, zoom, or scale the page to manufacture a fit. Mobile and opened reference details may scroll.

Remove numbered lesson kickers, repeated 'predict then reveal' labels, draft labels, and explanatory mini-paragraphs that repeat the visible control. Keep review status in repository documentation. Additional calculations can live in a 'Calculation' disclosure. Include model assumptions only where their absence could mislead, behind the i of the panel. Explain a material analogy limitation near the relevant claim rather than adding a boilerplate footer to every figure.

## Make interaction immediate and controllable

A slider must visibly change the mechanism, comparison, or an appropriate preview while it moves. Updating only its numeric label is insufficient. In hint mode, immediate feedback still respects the information boundary.

For a temporal process, offer explicit Run/Pause, Step, and Reset controls when they help. Start motion only after a user action; the slow turn of a resting 3D object is the one exception. Pause when inputs change, on reset, and at the end of a bounded sequence. Keep displayed state, active controls, and feedback synchronized. With reduced motion, use discrete updates without travel animations. A static diagram needs no playback bar.

### Motion

Every change of state moves briefly and softly; nothing teleports, nothing lingers. Motion explains where a thing came from, it never decorates.

- **Popovers and panels arrive.** A popover fades in while scaling from 0.96 and sliding 4 px from its anchor, 160 ms with `cubic-bezier(0.2, 0.8, 0.2, 1)`; it leaves in 120 ms ease-in. Disclosures open by animating their row height (`grid-template-rows: 0fr → 1fr`), 200 ms. Hover and press feedback 120 ms.
- **The model stays discrete, the drawing glides.** Slider steps and computed values stay exact. The drawn value (slider fill and thumb, the mark on the chart, a bar's length) follows its target with a critically damped spring of about 120 ms, and a new input retargets the running motion instead of queuing another. Draw the slider thumb inside the track background at `--p` and register `--p` with `@property` so fill and thumb glide together while the native input keeps its keyboard and screen-reader behaviour. Numbers the learner reads change instantly.
- **Steps travel the path the figure already shows.** A playback step moves its mark along the path drawn for that change, 320 ms ease-in-out: along the step arrow for a discrete jump (gradient descent jumps; it does not roll down the curve), along the belt for a conveyor. The arrow stays visible while the mark travels it, fades when the mark lands, and the next preview fades in. The chart scale never animates.
- **Motion guardrails.** Animations here fail in the same few ways, so build them like this:
  - Take the start and end of a motion from the model *before* changing state, and end exactly on the model's new state. Never compute the target after mutating (reading `current()` after a push gives the step after next).
  - One animation owner per value: a single `requestAnimationFrame` loop holds the drawn state. A new input cancels or retargets the running motion; a spring and a tween must never both drive the same value.
  - Integrate with the real frame time, clamped (`dt = min(now − last, 1/30 s)`), so motion runs at the same speed at 60 and 120 Hz.
  - Playback timing is longer than the travel (a step every 700 ms, travel 320 ms), so a step never starts from a half-finished one.
  - Measure where a thing ends only once it is in the page: an element that is not in the document yet reports 0, 0, and whatever flies there lands in the corner.
  - Verify with numbers, not one screenshot: log the drawn position every frame through a full Run of at least 5 steps and through a fast slider drag. Each step's positions move monotonically from the old state to the new one, land exactly on it, and never jump backward.
- **Every change of focus travels.** Moving the view or the selection from one thing to the next animates from wherever it is now, including from one selected item straight to another (not only from nothing to the first item). Camera target, distance and the popover all retarget the running motion; nothing snaps because a selection already existed. Focus changes use an ease-in-out tween of about 420 ms that starts from the current position and velocity zero; they never overshoot or bounce. Springs are only for values that follow a direct manipulation (dragging, sliding).
- **Reduced motion.** With `prefers-reduced-motion`, values and marks jump, popovers only fade (≤ 80 ms), and idle animation stops.

Use native buttons and inputs with visible labels, keyboard focus, and at least 44 px hit targets. Avoid capturing keys while someone is typing. Spatial dragging needs button or keyboard alternatives if changing the view is essential. Provide a meaningful accessible title/description and a text equivalent for visual state. Keep small-screen reading order aligned with the interaction order.

## Inspect and deliver

Create or run no automated tests, snapshot checks, coverage jobs, or benchmark suites. Inspect the model and state transitions directly. When browser access is available, manually look at light/dark themes, the permitted controls, a narrow viewport, and reduced motion. Check a hint artifact's source for later answers as well as its visible surface. A blocked browser action is not permission to use a workaround; report the missing visual review honestly. Every screenshot you rely on is captured after the last edit to the file it shows, and every claim about it describes what is visible in it, not what the code should produce. When several files share chrome (an exploded view and its examples), build them from one source so a fix cannot land in one and miss the others.

Deliver the file link with one short exploration prompt and return to the learner's explanation. Keep GIF capture separate until the owner approves the current HTML. When feedback changes a general design rule, update this reference or the shell as well as the example. Do not encode a particular scene's labels, equations, or learning steps into the reusable shell.
