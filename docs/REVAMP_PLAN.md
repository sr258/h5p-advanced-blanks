# Advanced Blanks revamp plan

The working list for the rewrite. Update the icon in the same change that does the work.

| Icon | Meaning |
| --- | --- |
| ⬜ | To do |
| 🔄 | In progress |
| 👀 | Waiting for Sebastian: a question or the sign-off |
| ⛔ | Blocked (say by what) |
| ✅ | Done, verified and signed off ("abgenommen") |
| ⏭️ | Dropped (say why) |

Related: [requirements](REQUIREMENTS.md), [architecture](architecture/README.md),
[decisions](decisions/README.md), [agent rules](../AGENTS.md).

## Status

| Phase | State | Starts after |
| --- | --- | --- |
| Setup: plan, requirements, docs, agent files | 👀 sign-off | – |
| P1 Toolchain | 🔄 P1.6 settings, P1.9 | – |
| P0 Safety net | ⬜ | P1 |
| P2 Core | ⬜ | P0 |
| P3 Player | ⬜ | P2 |
| P4 Editor | ⬜ | P2 (parallel to P3) |
| P5 Upgrade and languages | ⬜ | P3, P4 |
| P6 Release | ⬜ | P5 |

### Waiting for Sebastian

- ✅ **R1** The [requirements](REQUIREMENTS.md) are reviewed and Q1 to Q8 answered (2027-01-01). Each session still
      refines its own in the planning phase.
- 👀 **R3** For P1.6: turn on secret scanning (still off on 2027-01-01), make `main` the default branch and
      install the Renovate app.
- ✅ **R2** Version number: 2.20.0 ([ADR 0003](decisions/0003-version-number.md)).

## Sessions

The phases P0 to P6 group the work and have gates. The unit of work is a **session**: planned together,
implemented without interruption, reviewed, and signed off by Sebastian. See the `run-session` skill.
The split is a proposal; each planning phase can change it.

| Session | Tasks | State | After | To check at sign-off |
| --- | --- | --- | --- | --- |
| S1 Toolchain | P1.1–P1.8 | ✅ | – | All checks pass locally, and in CI once you have pushed |
| S2 Harness and references | P0.1–P0.7 | ⬜ | S1 | Old versions run in Lumi; defect list confirmed |
| S3 Reading content | P2.1–P2.3, P2.7 | ⬜ | S2 | Every old shape gives the same model |
| S4 Evaluation and score | P2.4–P2.6 | ⬜ | S3 | Same results as the recordings |
| S5 Editor spike | P4.1 | ⬜ | S3 | Try a first blank in the Lumi editor |
| S6 Player basics | P3.1–P3.3 | ⬜ | S4 | Solve an exercise in every mode |
| S7 Player finish | P3.4–P3.7, P1.9 | ⬜ | S6 | Keyboard, phone, theme, Column |
| S8 Editor: blanks | P4.2–P4.4 | ⬜ | S4, S5 | Build an exercise without markup |
| S9 Editor: finish | P4.5–P4.9 | ⬜ | S8 | Highlights, snippets, paste, warnings |
| S10 Upgrade and languages | P5.1–P5.4 | ⬜ | S7, S9 | Old exercises open and score as before |
| S11 Release | P6.1–P6.4 | ⬜ | S10 | Install the package into an empty server |

## Setup

- ✅ 0.1 Analyse repository, issues, PRs, alerts, Hub, forks
- 👀 0.2 Plan, architecture stubs, decision records
- 👀 0.3 `AGENTS.md`, `CLAUDE.md`, skills, `scripts/check-docs.mjs`
- 👀 0.4 Requirements inferred; review is R1
- 👀 0.5 Commitlint with type `agents` and Husky, as in h5p-nodejs-library

## P0 Safety net

Record what the existing versions do before anything is replaced.

- ⬜ P0.1 `packages/harness`: Lumi server with H5P core and editor at pinned commits; Playwright, and the e2e
      step in CI
- ⬜ P0.2 Build and install the references: 1.1.0, h5p 1.2.7, NDLA 1.4.0, NDLA 1.5.1
      (1.1.0 from its tag needs `npm install`, because its lock file is broken)
- ⬜ P0.3 Fixtures: the 17 cases in `tests/content`, plus new ones for highlights, feedback, snippets,
      hints, tables, several correct answers, missing answers, 10+ underscores, "any other answer",
      highlights over 40 characters, `!!` as punctuation
- ⬜ P0.4 Local-only run over the 10 real packages in the private `h5p-content-fixtures` repository
- ⬜ P0.5 Record score, feedback, saved state and xAPI per fixture and version
- ⬜ P0.6 Reproduce #69 "green blank" and confirm the defects listed below
- ⬜ P0.7 Skill `verify-in-lumi`: start the harness, load a fixture, check it, take a screenshot

**Gate:** all references load in Lumi and their results are stored in the repository.

## P1 Toolchain

- ✅ P1.1 npm workspaces, `.nvmrc`, strict TypeScript, Vite, Vitest, ESLint, Prettier
- ✅ P1.2 Script that packs `.h5p` files and checks `library.json`, `semantics.json` and languages
- ✅ P1.3 CI: lint, types, unit, pack, docs check, `npm audit` (e2e comes with P0.1)
- ✅ P1.4 Extend the Husky hooks: lint and format before a commit, tests before a push
- ✅ P1.5 `scripts/worktree-setup.sh` and a session-start hook, as in h5p-nodejs-library
- 👀 P1.6 Grouped dependency updates; secret scanning (👀 needs a repository setting)
- ✅ P1.7 Check that every requirement id is named by at least one test
- ✅ P1.8 Size limit for the player bundle
- ⬜ P1.9 Delete `legacy/` and `.travis.yml` (once P3 replaces the old code)

**Gate:** `npm ci` is clean; `npm audit` shows nothing high or critical; CI is green.

## P2 Core (`packages/core`, no DOM)

- ⬜ P2.1 Types for the [content format](architecture/content-format.md); settle its open points first
- ⬜ P2.2 Normaliser for every known input shape
- ⬜ P2.3 Text parser: blanks, and highlights of any length and distance; `!!` in old content stays as it was
- ⬜ P2.4 Evaluation: typing, number, selection
- ⬜ P2.5 Scoring with the option "Only the first answer counts" (#16); attempt state; save and restore, also of
      state from 1.1
- ⬜ P2.6 xAPI statements
- ⬜ P2.7 Snippets

**Gate:** same results as the P0 recordings, except for a written list of intended changes.

## P3 Player (`packages/player`)

- ⬜ P3.1 Shell on H5P.Question 1.5, buttons, media, overall feedback; say why the solution isn't available yet
- ⬜ P3.2 Blank views: text, number, dropdown that can show formulas
- ⬜ P3.3 Feedback, hint and highlight display, also highlights for hints; mark corrected blanks without a point
- ⬜ P3.4 Keyboard and screen reader support (WCAG 2.2 AA); Enter moves on to "Check" (#6)
- ⬜ P3.5 H5P theming
- ⬜ P3.6 Question contract; several instances on one page
- ⬜ P3.7 Column and Question Set with locally patched semantics

**Gate:** e2e in Chromium, Firefox and WebKit; axe (WCAG 2.2 AA) without serious findings; state saved by 1.1 is restored.

## P4 Editor (`packages/editor`)

- ⬜ P4.1 **Spike:** chip, popover, save and reload in the Lumi editor, standalone and inside a container.
      If it fails, stop and reopen [ADR 0005](decisions/0005-prosemirror-editor.md)
- ⬜ P4.2 Text formatting equal to the current field
- ⬜ P4.3 Blank chips: insert, convert selection, move, copy, delete, undo
- ⬜ P4.4 Blank popover: mode, answers, hint, feedback, "Any other answer"
- ⬜ P4.5 Highlights: mark text, pick by clicking, for feedback and hints
- ⬜ P4.6 Snippets in feedback fields
- ⬜ P4.7 Paste `*answer/alternative:hint*`
- ⬜ P4.8 Problems shown at the blank
- ⬜ P4.9 Keyboard and screen reader support (WCAG 2.2 AA)

**Gate:** open and save changes nothing for all fixtures; create, edit, copy and undo work by mouse and keyboard.

## P5 Upgrade and languages

- ⬜ P5.1 `upgrades.js` built from the normaliser
- ⬜ P5.2 Run it with H5P core's own JavaScript upgrade process (Lumi has no mass upgrade)
- ⬜ P5.3 Merge translations: this repo, PRs #53 #56 #70 #71, h5p (hu, ro, sl, fr), NDLA
- ⬜ P5.4 Map the old language files to the new semantics

**Gate:** content from 1.0, 1.1, 1.2, 1.4 and 1.5 upgrades and scores as before.

## P6 Release

- ⬜ P6.1 README, CHANGELOG, example packages, credits for NDLA and H5P Group code
- ⬜ P6.2 Skill `release`
- ⬜ P6.3 Release candidate; 👀 testers on Moodle or WordPress
- ⬜ P6.4 👀 Publish; answer and close issues and PRs; ask H5P Group about Hub and containers

**Gate:** the `.h5p` installs into an empty Lumi server.

## Later

- ⬜ L.1 Choosing several options in one blank (NDLA 1.5 mode `selectionMultiple`).
      Until then imported content must be reported clearly, never scored wrongly
- ⬜ L.2 Wildcards (#2)
- ⬜ L.3 Bulk import beyond paste (#13)

## Background

All lineages use the machine name `H5P.AdvancedBlanks`. None is in the public Hub list (checked 2027-01-01).

| Lineage | Version | State |
| --- | --- | --- |
| sr258 (this repo) | 1.1.0 | Last code change 2021 |
| h5p (H5P Group) | 1.2.7 | Maintenance; same format as 1.1; used on h5p.org |
| NDLANO | 1.4.0 | Active; own format |
| NDLANO `new-select-options` | 1.5.1 | Unmerged; format changed again |

### Defects found by reading the code (confirm in P0.6)

1. Blank ids repeat across instances and are looked up globally; `BlankLoader` is a global singleton (#3, #44).
2. Blanks without a correct answer are skipped, which shifts all later blanks.
3. The (i) button exists only in dropdown mode (#5, #45, #58).
4. Highlights longer than 40 characters are ignored silently.
5. Learner input is inserted as HTML in the spelling message.
6. Highlight positions are stored as numbers, but selects work with strings (#17).
7. Snippets are replaced once per text, and `@ab` also matches inside `@abc`.
8. Before "Check", a correct answer with different case or extra spaces scores 0. Matters in Question Set.
9. With auto-check, restoring saved answers sends "answered" again.
10. 10+ underscores break the H5P report view (h5p PR #15).
11. The labels "not filled out" and "Tip" can be translated but are never used.

### Risks

- NDLA may change its format again. We do not coordinate for now (Sebastian, 2027-01-01).
- NDLA's 1.5 upgrade keeps only the first of several correct answers. That loss cannot be undone by us.
- PHP platforms are not tested by us.
- The real packages are all version 1.0.1 and use no feedback, highlights or snippets.
