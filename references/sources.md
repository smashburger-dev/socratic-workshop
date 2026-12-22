# Sources and design provenance

## Video

Miles Cranmer, [How to Avoid AI Brain Rot](https://www.youtube.com/watch?v=uXC7OuCas2Q&t=1438), uploaded by [MPhil in Data Intensive Science Cambridge](https://www.youtube.com/@MPhilDISCambridge), 16 October 2026. Requested segment: **23:58 through 34:33**.

The design was informed by YouTube's timestamped English automatic captions, retrieved on 17 October 2026 using the already available `yt-dlp` metadata client and YouTube timedtext. No full video download was needed. The chapter boundaries below are derived from those captions; they are not official chapter labels. Automatic transcription can contain errors. Slides and on-screen demonstrations were not independently inspected.

| Interval | Source-grounded design input |
| --- | --- |
| [24:00–24:59](https://www.youtube.com/watch?v=uXC7OuCas2Q&t=1440) | The learner explains; the AI asks questions; gaps lead to hints, reading, and another attempt. |
| [25:00–29:10](https://www.youtube.com/watch?v=uXC7OuCas2Q&t=1500) | Ground tutoring in books and papers; recognize limitations around niche subjects and new research. |
| [29:11–31:11](https://www.youtube.com/watch?v=uXC7OuCas2Q&t=1751) | A worked discussion of L2 regularization and Gaussian priors uses one question at a time, withheld answers, and requested hints. |
| [31:12–32:34](https://www.youtube.com/watch?v=uXC7OuCas2Q&t=1872) | Interactive concept demonstrations, including the learning rate in gradient descent; generated demos can be wrong. |
| [32:35–34:33](https://www.youtube.com/watch?v=uXC7OuCas2Q&t=1955) | Visual inspection can expose implausible agent results. A fitted trajectory crosses a floor despite apparently fitting motion measurements. |

This repository paraphrases the methods and links to the source. It does not redistribute the transcript, slides, or video. The video is inspiration, not an endorsement of this skill or evidence of its learning effectiveness.

## Jane Street's socratic-tutor

The November 2026 revision adopts the session structure of Jane Street's [socratic-tutor](https://github.com/janestreet/agent_skills/tree/master/socratic-tutor) skill (repository MIT-licensed, checked 23 November 2026): the intent guard, the split into 4 to 10 subskills, the diagnostic before any teaching, the 0 to 5 level scale and its ASCII skill map, the question types, devil's advocate on correct answers, two independent checks with one unprompted before a level rises, spaced review that can lower a level, the final mixed assessment, and the session commands. The text here is rewritten for this skill; no file from that repository is bundled.

This skill's additions on top of that structure: the learner's own explanation as the first diagnostic move, the evidence table per level, transfer and connect as a condition for level 4, saying afterwards that a devil's-advocate objection was a test, the transfer problem in the final assessment, the hint ladder kept from the first version, and figures with one job per level (orient, predict, probe, transfer, break) together with the recall mode, the prediction gate and the lens. They should not be attributed to Jane Street.

## Noa's design brief

The project owner specified learner-led explanations, requested hints, external study material, retrospective project learning, standalone HTML, a portable Workbench visualization adapter, no automated tests, and private development until approved examples and recordings exist. The private voice-note text is not bundled with the repository.

The hint ladder, small session handoff, completion criteria, optional prediction/application, spoiler boundaries inside HTML source, and illustrative promotional scenes are this skill's design choices. They should not be attributed to Cranmer as claims made in this segment.

The owner's UI feedback on 17 October 2026 added English presentation, quieter layouts, larger type, light/dark controls, immediate visual feedback, co-located actions, and optional spatial views. Those preferences are implemented in the portable adapter and copyable shell. The Spanish example replaces the initial German example.

## Workbench

The bundled [portable adapter](workbench.md) credits its Argmin source and records which principles were adapted. It carries the visual approach without Argmin's project structure or automated-test workflow. The adapter is not a claim that the original skill already generalized to every subject.

The owner also identified [Anatomy by wheresryan22](https://github.com/wheresryan22/anatomy) as visual inspiration. Its upstream repository and MIT license were checked on 17 October 2026. This version credits the approach without bundling Anatomy code or making it a dependency.

The exploded-view mode was inspired by Jakub Krehel's [/teardown skill](https://github.com/jakubkrehel/skills/tree/592aedc44d7d5b3e29740984252902f3e5402a1c/skills/teardown) ([announcement](https://x.com/jakubkrehel/status/2114379959263502712), 25 October 2026; repository MIT-licensed, checked 28 October 2026). He removed the skill from the main branch on 12 November 2026, so the link points to the last commit that contains it. His skill draws exportable technical illustrations of an object's parts. This mode is an independent implementation with a different goal: a learner walks an assembly in 3D (L-curve camera, turn and tilt, part popovers with real specifications). No code from his repository is bundled.

## Example figures

What each page simplifies is listed in [examples/README.md](../examples/README.md) and in the notes of the page. The sources behind the numbers:

| Page | Source |
| --- | --- |
| TCP handshake | [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293) for the exchange and the old duplicate SYN (figure 8), [RFC 6298](https://www.rfc-editor.org/rfc/rfc6298) for the first timer of 1 s |
| Watershed | The steady Dupuit solution for a water table between two rivers under even recharge |
| Petrol engine | Valve and spark timing: [NPTEL lecture on engine cycles](https://archive.nptel.ac.in/content/storage2/courses/112104033/lecture1/1_4.htm) (intake closes 40-60° after the bottom, exhaust opens 30-50° before it, spark 15-45° before the top). Pressures: [MIT 2.61, lectures 1, 3 and 9](https://ocw.mit.edu/courses/2-61-internal-combustion-engines-spring-2017/), where the peak lies 14-17° after the top at 21 bar for a throttled engine. The peak of about 42 bar shown here is computed for 0.9 bar in the intake, not measured |
| Pin tumbler lock | [LockWiki, Kwikset Classic](https://lockwiki.com/index.php/Kwikset_Classic) for spacing, depths of the cuts and lengths of the pins; the spacing is confirmed by [a table on Lock Picking 101](https://www.lockpicking101.com/viewtopic.php?p=208006) |
| MacBook Pro, Studio Display XDR | Apple's published specifications. Items marked reported or typical come from elsewhere |
| Limo door | Public reporting. The split into layers is a plausible reading |
| Aortic valve, bicycle hub, 50 mm lens, key switch, flashlight | Typical values, no single source |

## Demo media

The loops in `media/` were played from the example pages with a scripted pointer on 22 December 2026. `hero.gif` is cut from the project's own film and slowed down. Its dialogue is written, not recorded from a learner. None of this is evidence of learning effectiveness.

## Packaging

The folder layout and frontmatter follow the [Agent Skills specification](https://agentskills.io/specification), consulted on 17 October 2026. Product-specific UI metadata is kept in `agents/openai.yaml`; the learning workflow does not depend on it.

Installation commands follow the [skills CLI](https://github.com/vercel-labs/skills). Invocation syntax follows the official [Codex skills documentation](https://developers.openai.com/codex/skills/) and [Claude Code skills documentation](https://code.claude.com/docs/en/skills), checked on 17 October 2026. The [MIT license text](https://opensource.org/license/mit) replaces the private-development notice at the owner's request.

## Browser APIs

The theme implementation follows the system preference described by [MDN's prefers-color-scheme reference](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme), with a user override. This implementation reference was consulted on 17 October 2026.
