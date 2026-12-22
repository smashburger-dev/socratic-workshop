# Contributing

Thanks for helping improve Socratic Workshop. Bug reports, ideas and pull requests are welcome.

## Before you start

- For a bug or a feature idea, open an issue first so the change can be discussed before you spend time on it.
- Small fixes to wording, examples or documentation can go straight to a pull request.

## What lives where

| Path | Contents |
| --- | --- |
| `SKILL.md` | The tutoring protocol: session start, skill map, teaching loop, evidence rules, figures, completion and commands. |
| `agents/openai.yaml` | Optional Codex metadata: display name, short description and default prompt. |
| `references/` | Rules for codebase learning, visual guidelines (`workbench.md`), the grammar and calls of the figure kit, exploded views, and source notes. |
| `assets/` | The figure kit, the shells, `make.py` to assemble a figure and `check.py` to look it over. |
| `examples/` | Standalone HTML figures. |
| `media/` | README images and GIFs. |

## Making a change

1. Fork the repository and create a branch.
2. Keep the change focused on one thing.
3. If you change a rule in `SKILL.md`, check that the README and the references still agree with it.
4. If you change a figure, a shell or the kit, open the affected HTML files in a browser and look at light and dark themes, a narrow viewport and reduced motion. Figures that share chrome are built from one source, so a fix should land in all of them.
5. Hint figures must not reveal later answers in their HTML, data, comments or accessible names.
6. Describe in the pull request what you changed, why, and which checks you did yourself.

## Checks

This project deliberately does not use automated test suites, snapshot checks or coverage jobs, including for the learning artifacts the skill creates. `check.py` helps an author find covered text, unnamed axes or empty close-ups in a figure; it is not a test suite. Review is manual: read the changed instructions, and look at changed figures in a browser.

## Style

Write instructions in plain, direct English, as short rules. Keep the learning boundary intact: the learner does the explaining, and a hint never contains the answer.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
