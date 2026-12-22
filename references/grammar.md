# Figures

Read this before building a figure that shows a thing, a place, a body, a field, a process or a quantity. The assets hold operations, never finished subjects: whatever the learner asks about is composed from them, and what seems to be missing is a new combination.

You write one short script, `figure.js`, that describes the subject. Page, renderer, light, layout, controls, themes, phones and keyboard come from the assets, and `make.py` puts them in. This file and the card of the chosen view are complete: everything a script can call is on the card, with whole figures as the pattern. Shipped examples are finished pages with the assets inside; they add nothing to the card.

| View | Card | Script starts with |
| --- | --- | --- |
| 2D, and simple bodies in parallel view | [api-2d.md](api-2d.md) | `Plane.mount` |
| 3D, and 2.5D land, sections and buildings | [api-3d.md](api-3d.md) | `ExplodedViewKit.mount` |

Two cases need one more file: a hint figure, where only what the hint permits may be in the file, and a page with a task panel. Both are in [workbench.md](workbench.md).

## From subject to figure

1. **Name what must be seen.** One sentence: the learner sees ___ and can then explain ___. What does not serve it stays out.
2. **Decompose.** Structures (what is there), relations (touches, contains, drives, flows into, comes before), quantities. Each structure gets a job sentence and a real size, each relation a way to be seen.
3. **Find the cause.** What can the learner move, and what follows from it? Write that as one small model (a function from the inputs and the time to numbers). Every pose, colour, curve and readout is taken from it, so nothing can contradict anything else. How something works outranks what it is made of.
4. **Choose the view** from the table below.
5. **Check facts** against a reference: a drawing, section, map or data sheet. For anatomy and mechanisms write down first what touches what, and in which order. Say "typical" where values vary. What you cannot source is left out. What you simplified goes into `notes`.
6. **Write the script**, silhouette first, then relations and behaviour, then materials. 40 to 120 lines carry almost any subject.
7. **Make it and look:**

```
python3 <skill>/assets/make.py figure.js     # writes figure.html, checks it, writes figure.check.png
```

It prints what is wrong and how to mend it. Edit `figure.js` and run it again until the list is empty, then open the one picture (dark, light, close up, cut or in motion, phone). For a movement add `--at 0 .2 .4 .6 .8 1` (and `--scene 0` for a prepared view): one more picture, `figure.strip.png`, shows these moments side by side. These two pictures replace screenshots of your own.

## Hold it against life

The check finds faults of drawing. Faults of truth are yours, and they are the ones that teach something wrong. Go through the pictures once with these five questions and mend what fails:

- **Place.** Is every thing where it is in life, held by what holds it, connected to what it is connected to? Follow each path from end to end (a nerve enters through the root canal, a shaft sits in its bearing).
- **Views.** Do all linked views show the same things in the same state?
- **Words.** Is every caption, name and number true at both ends of every control, and does each name lie on, or lead to, the thing it names?
- **Course.** Does what is smooth in life run smoothly, and does the picture show why something starts, stops or stays silent?
- **Answer.** Cover the words: is the cause still visible in the picture itself?

Then stop; `figure.html` is the file to hand over.

## One cause

The figures that teach best have one driver that the learner can feel. When something unfolds in time, `Run` moves that driver from its first to its last state (the decay goes deeper, the key slides in, the days pass), and every other mark, number and caption follows from it. Inputs change the conditions, not the same quantity a second time. The caption says what happens now, the readout or the panel's `values` give the few numbers that matter, the intro is a single sentence. Say each thing once: a number that stands in a slider or a curve needs no second place, and on a phone every word competes with the picture.

## Which view

Ask what would be lost in the simpler view. If nothing, take the simpler one.

| The learner must see | View |
| --- | --- |
| a quantity against another, a threshold | 2D: `plot`, `graph`, `bars` |
| who sends what to whom and when | 2D: `lanes` |
| what depends on, feeds or follows what | 2D: `network` |
| a quantity over an area, a direction at every place | 2D: `field`, `streams` |
| stages or bodies side by side, compared by size | parallel view: `iso` |
| a surface together with what lies under it, a building, a site | 2.5D: 3D kit with `view: 'block'` |
| how parts fit together | 3D assembly, with [exploded-view.md](exploded-view.md) |
| what is inside a closed or grown body | 3D with a `section` |
| how a movement is produced | 3D or 2D with one driving value |

A second view beside a 3D scene earns its place when it shows what the scene cannot: a contact that runs round an axis (a cam, a ratchet, a thread), laid out flat with its possible stops; a value over the whole movement (pressure, force, travel); a map of which states are possible and where we are. It goes into the kit's `panel`, moved by the same driver, because there the learner compares both at one glance and neither covers the other. What the scene already shows needs no second view.

## Detail

Spend it in this order and finish each step first: silhouette and proportion, broken edges, material, micro structure, marks. The part that carries the lesson gets most, its neighbours some, the rest only clean edges. Give that part a `macro` view and judge it there: flat grey faces, floating pieces, edges without a highlight and repeated texture are the four faults to look for. Real things have the colour they have, a little quieter; amber and coral are kept for what is selected or current. Grown and worn things are never identical, so vary copies.

When a figure needs a helper that other subjects would need too, say so in the session, so that it can move into the assets.
