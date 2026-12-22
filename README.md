# Socratic Workshop

**The learner explains. The tutor asks.**

A skill for Claude Code, Codex and other coding agents. You explain an idea in your own words. The tutor finds the gap and asks one question about it. When words are not enough, it builds a figure you can move. It works for any subject: a loss function, a Spanish sentence, an unfamiliar codebase, the back wheel of your bicycle.

```sh
npx skills add smashburger-dev/socratic-workshop
```

<p align="center">
  <img src="media/hero.gif" width="100%" alt="Two monitors in the dark. On the first, a learner types: Subtract the gradient and you always go downhill. On the second, the Devil's Advocate asks: What if the step is so large you overshoot the minimum? Then a curve on which every step lands farther out, until a smaller step reaches the minimum.">
</p>

<!-- Film: attach the mp4 to a GitHub release or drop it into an issue, then put its URL alone on the line below this comment. The page reads complete without it. -->

<sub>From the film about this skill, slowed down. The dialogue is written for it and does not come from a real learner.</sub>

## Start a session

The [skills CLI](https://github.com/vercel-labs/skills) asks which agent you use. Add `-g` to install for your user instead of one project. Then say what you want to learn:

| Agent | Type this |
| --- | --- |
| [Claude Code](https://code.claude.com/docs/en/skills) | `/socratic-workshop Teach me gradient descent. Let me explain first.` |
| [Codex](https://developers.openai.com/codex/skills/) | `$socratic-workshop Teach me gradient descent. Let me explain first.` |

Plain language works too: "teach me", "quiz me", "help me master". A one-off "explain X" gets a normal answer and starts no session.

Bring your own book, course, paper or project. The tutor uses it as the reference. If you have nothing yet, it recommends up to three sources, each with the chapter or timestamp to start from.

## How a session goes

1. **Place.** The tutor splits your topic into 4 to 10 subskills. You explain what you already know, answer two to four short questions, and get a level on each subskill.
2. **Explain.** You get one question at a time: predict an outcome, justify a step, find the flaw in a wrong claim, carry the idea into another field, connect two subskills.
3. **Repair.** The tutor names the gap and leaves the fix to you. Ask for a hint and you get the smallest one that helps. After a third miss it explains the step directly and tests it again later from another angle.
4. **Defend.** When you are right, it sometimes argues the opposite. Afterwards it tells you that this was a test and whether your defense held.
5. **Finish.** One question per subskill, one problem that combines at least three of them, and one from a field the session has not used.

Here is the film's question as a figure. Raise the learning rate above 1, press Run, and every step lands farther from the minimum than the last one.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/gradient-descent-dark.gif">
  <img src="media/gradient-descent.gif" width="100%" alt="Gradient descent on a parabola. The learning rate goes from 0.25 to 1.1, then the ball jumps from side to side, higher each time, until it leaves the graph.">
</picture>

<sub>Open the page: <a href="examples/gradient-descent.html">gradient-descent.html</a></sub>

## The skill map

You see your progress in the chat after the first questions and after every change of level:

```text
Topic: L2 regularization                       overall █████░░░░░ 50%
─────────────────────────────────────────────────────────────────────
penalty term in the loss      [████████░░] 4/5  ✓ target
effect on the weights         [██████░░░░] 3/5  ← focus
Gaussian prior link           [██░░░░░░░░] 1/5
choosing lambda               [████░░░░░░] 2/5  ▼ review
─────────────────────────────────────────────────────────────────────
```

| Level | You |
| :---: | --- |
| 0 | have not met the idea |
| 1 | recognize it |
| 2 | follow an explanation |
| 3 | explain or solve it with hints |
| 4 | explain and apply it unaided |
| 5 | transfer it, handle edge cases, could teach it |

Only what you say and solve raises a level. Agreeing with the tutor does not. Level 4 takes two correct answers to different questions without a hint, one of them after other work in between. It also takes one transfer to another field and one connection to another subskill. The tutor returns to earlier subskills without warning, and a miss there lowers the level.

You can say these at any time, in your own language:

| Say | What happens |
| --- | --- |
| show progress | the skill map |
| harder / easier | the next questions move one level up or down |
| hint | one small hint, then you try again |
| just tell me | a direct explanation of the current step |
| show me | a figure for the current gap |
| skip | the next subskill |
| save state / resume from: | a short block of text that continues the session later |

## Figures

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/pin-tumbler-lock-dark.gif">
  <img src="media/pin-tumbler-lock.gif" align="right" width="30%" alt="A lock and its key on a phone. Two arrows step the key in until five red marks have turned green and the plug turns. A tap on a pin puts its name into the top bar and its job below the picture.">
</picture>

A figure is one HTML file you open in a browser, on a large screen or on a phone. It needs no server and no network and follows your light or dark theme. Beside this text you see the [pin tumbler lock](examples/pin-tumbler-lock.html) on a phone. Most others are used the same way:

- **Move something.** A panel shows the numbers and one sentence about what is happening. Both follow your hand.
- **Go step by step.** When something happens in stages, two arrows take you forward and back.
- **Tap a part.** The top bar takes its name and the job stands below the picture. Close it and the question of the page is back.

On a large screen the panel stands to the right, and a part shows its name when you point at it.

The tutor builds a figure when you ask. It also builds one unasked when the same gap survives two attempts in words, or when you miss a question about a structure, a process or quantities that depend on each other. What counts in the end is the explanation you give after looking.

<br clear="right">

Each figure has one job, picked from your level on the subskill:

| Job | You | Try it |
| --- | --- | --- |
| orient | name the parts and say what each is for | [50 mm lens](#take-it-apart) |
| predict | commit to an outcome before you see it | [Spanish word order](#commit-before-you-look) |
| probe | find the point where the behavior changes | [Watershed](#find-the-point-where-it-changes) |
| transfer | carry the same mechanism into a second field | [L2 regularization](examples/l2-regularization.html) as [springs](examples/ridge-rig.html) |
| break | find the planted flaw, or the case where the idea stops working | [Pin tumbler lock](examples/pin-tumbler-lock.html) with a key cut 0.6 mm wrong |

### Commit before you look

Where does the color go in Spanish? The figure shows the sentence only after you have picked a side.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/spanish-word-order-dark.gif">
  <img src="media/spanish-word-order.gif" width="100%" alt="Sentence tiles for The red car is here. The learner picks Before coche, presses Reveal, and the tile rojo moves behind coche.">
</picture>

<sub>Open the page: <a href="examples/spanish-word-order.html">spanish-word-order.html</a></sub>

### Find the point where it changes

Rain falls on a hill between two rivers. Far to the west, all of it reaches the western river. Move it closer to the ridge and the water splits: what runs off still goes west, what soaks in drains east. The ground water has a crest of its own, and it does not lie under the ridge.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/watershed-dark.gif">
  <img src="media/watershed.gif" width="100%" alt="A block of land cut open between two rivers. The rain moves toward the ridge. Then four steps follow the water: one trail of drops runs down the slope to the west, another sinks and travels under ground to the east.">
</picture>

<sub>Open the page: <a href="examples/watershed.html">watershed.html</a></sub>

### Go through it step by step

Which stroke of a petrol engine does the work? Step from one stroke to the next and back, or turn the crank slowly through a single one. Two curves draw themselves along with the piston: the pressure in the cylinder and the work done so far. Over the whole cycle the gas gives 306 joules. Switch the spark off and the crank loses 8.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/petrol-engine-dark.gif">
  <img src="media/petrol-engine.gif" width="100%" alt="A cylinder cut open beside two curves. Two clicks lead through intake and compression to the power stroke. The crank then turns slowly: the burning gas pushes the piston down while both curves grow. One click goes back to the start of the stroke.">
</picture>

<sub>Open the page: <a href="examples/petrol-engine.html">petrol-engine.html</a></sub>

### Follow a cause

A heart valve has no muscle. It opens when the ventricle pushes harder than the aorta and shuts when the push turns around. Set the ventricle to 60 mmHg against 80 in the aorta and it stays shut for the whole beat.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/heart-valve-dark.gif">
  <img src="media/heart-valve.gif" width="100%" alt="One heartbeat in slow motion. On the left the valve, cut open: three cusps swing apart, blood streams through, and they close again. On the right a marker runs along the pressure curves of ventricle and aorta.">
</picture>

<sub>Open the page: <a href="examples/heart-valve.html">heart-valve.html</a></sub>

### Take it apart

Ask how something is built and you get its parts in the order they go together:

```text
/socratic-workshop How is a 50 mm lens built? Show me the parts, then ask me what each one is for.
```

With Recall on, a part shows only its number until you have said what it does. Here the pointer zooms in on part 4, closes its blades, opens them again, and then checks.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/prime-lens-dark.gif">
  <img src="media/prime-lens.gif" width="100%" alt="A lens in seven assemblies. The learner picks part 4, whose card asks: What is this part for? The view zooms to nine blades that close and open again, then the card reveals: Iris diaphragm.">
</picture>

<sub>Open the page: <a href="examples/prime-lens-50mm.html">prime-lens-50mm.html</a></sub>

Drag to turn, scroll to go from the bird's-eye view down to eye level and closer, click a part for its job and its dimensions. With a part open, Up and Down go to its neighbors. Some figures can be cut open. The button with the arrow saves the current view as a PNG or SVG with the names of the parts, ready for print.

### More figures

<table>
<tr>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="media/bicycle-hub-dark.gif"><img src="media/bicycle-hub.gif" width="100%" alt="A bicycle ratchet seen from the side. Three pawls grip the teeth, then slide over them while the wheel keeps turning, then grip again."></picture>
<b><a href="examples/bicycle-hub.html">Bicycle hub</a></b><br>Stop pedaling and the wheel runs on. Three pawls click over the teeth, 40 times slower than on a real ride.
</td>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="media/tcp-handshake-dark.gif"><img src="media/tcp-handshake.gif" width="100%" alt="Messages travel between client and server over time: SYN, SYN-ACK, ACK, then the request. Green bars show what each side knows."></picture>
<b><a href="examples/tcp-handshake.html">TCP handshake</a></b><br>Two sides, three messages. Lose one, or let an old one turn up, and see who knows what.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="media/keyboard-switch-dark.gif"><img src="media/keyboard-switch.gif" width="100%" alt="A key switch cut in half. The key goes down twice: the stem compresses the spring and the contact closes."></picture>
<b><a href="examples/keyboard-switch.html">Key switch</a></b><br>Press the key and follow the stem, the spring and the contact through one 4 mm stroke.
</td>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="media/macbook-pro-dark.gif"><img src="media/macbook-pro.gif" width="100%" alt="A laptop folds together from its layers and separates again."></picture>
<b><a href="examples/macbook-pro.html">MacBook Pro</a></b><br>The 14-inch model from October 2026. The lid is a stack of glass, OLED, touch sensor and shell.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="media/limo-door-dark.gif"><img src="media/limo-door.gif" width="100%" alt="An armored car door separates into glass, ceramic, steel and frame, and closes again."></picture>
<b><a href="examples/limo-door.html">Limousine door</a></b><br>The armored door of the US state car, from public reporting. What is not public is marked as a guess.
</td>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="media/bottleneck-dark.gif"><img src="media/bottleneck.gif" width="100%" alt="A three-station production line above a bar chart. The middle station gets faster until the first one becomes the limit."></picture>
<b><a href="examples/bottleneck.html">Bottleneck</a></b><br>Speed up the slowest station until another one limits the line.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="media/l2-regularization-dark.gif"><img src="media/l2-regularization.gif" width="100%" alt="A fitted curve through scattered points bends sharply, then flattens almost to a line as the penalty grows."></picture>
<b><a href="examples/l2-regularization.html">L2 regularization</a></b><br>Turn the penalty up and watch the curve go from chasing noise to ignoring the data.
</td>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="media/ridge-rig-dark.gif"><img src="media/ridge-rig.gif" width="100%" alt="An isometric bench with six carriages on springs. A wheel tightens the springs and the carriages move toward zero."></picture>
<b><a href="examples/ridge-rig.html">Balance rig</a></b><br>The same penalty as a machine: six weights on springs, one wheel to tighten them.
</td>
</tr>
</table>

Two more come apart the same way: a [flashlight](examples/flashlight.html) and a [Studio Display XDR](examples/studio-display-xdr.html) with its 2,304 backlight zones.

GitHub shows the source of an HTML file, so download a page to open it. Installing the skill also puts all of them into its `examples` folder.

These 17 pages explain everything at once, because they are examples. In a session a figure shows only what your current step needs. The loops here are played from the pages themselves. The pointer in them is scripted, no real learner is shown. What each page simplifies is listed in [examples/README.md](examples/README.md).

## Works in Codex

Socratic Workshop is a standard agent skill with a `SKILL.md` at the repository root, plus [`agents/openai.yaml`](agents/openai.yaml), the optional Codex metadata for the display name, short description and default prompt. Install it with the command at the top, then mention the skill with `$` or pick it from `/skills`:

```text
$socratic-workshop Teach me L2 regularization. Let me explain first.
```

The skill is listed on [skills.sh](https://www.skills.sh/smashburger-dev/socratic-workshop). The [Codex skills documentation](https://developers.openai.com/codex/skills/) describes how Codex finds and invokes skills.

## Your files

Study material stays out of the chat. In a codebase the tutor asks before it creates a learning file and offers a worktree, a branch or read-only study. It does not change, commit or publish your code on its own, and it writes no tests for learning material.

## Make it yours

The skill is text and a few scripts. Change how hints work, add a rule to the evidence table, or give the figures your own look. Start with [SKILL.md](SKILL.md) for the session, [grammar.md](references/grammar.md) for new figures and [workbench.md](references/workbench.md) for pages with a task panel. Or ask your agent to help. If you want to give something back, [CONTRIBUTING.md](CONTRIBUTING.md) says how.

## Credits

- [Miles Cranmer's talk](https://www.youtube.com/watch?v=uXC7OuCas2Q&t=1438) "How to Avoid AI Brain Rot", shared by MPhil in Data Intensive Science Cambridge, inspired the way of learning, especially 23:58 to 34:33.
- Jane Street's [socratic-tutor](https://github.com/janestreet/agent_skills/tree/master/socratic-tutor) skill (MIT) gave the session its structure: subskills, the diagnostic, the level scale and its map in the chat, devil's advocate, strict evidence, spaced review, the final assessment and the commands.
- [Anatomy](https://github.com/wheresryan22/anatomy) inspired the visual approach and the exploded views, adapted from my Werkbankfiguren work in [Argmin](https://github.com/smashburger-dev/argmin).
- Jakub Krehel's [/teardown skill](https://github.com/jakubkrehel/skills/tree/592aedc44d7d5b3e29740984252902f3e5402a1c/skills/teardown) inspired the exploded views and their PNG and SVG export. The kit here is an independent implementation.
- The frosted-glass look comes from my chiasma design system, with guidance on material and legibility from Apple's [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/materials).

The [source notes](references/sources.md) keep the talk's ideas, Jane Street's structure and this skill's own additions apart.

By [Noa Katana](https://noakatana.com/work/socratic-workshop/), creative technologist in Munich. [MIT license](LICENSE).
