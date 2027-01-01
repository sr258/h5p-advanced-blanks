# S1: Toolchain

Phase: accepted
Branch: `session/s1-toolchain`, base: `bbf69ee`

## Plan

**Goal:** a new toolchain that every later session builds on. One command checks everything, and CI runs the
same checks.

**Not included:** any exercise behaviour, the Lumi harness (P0.1), end-to-end tests and Playwright (with P0.1),
deleting the old code (P1.9), pushing.

**Requirements:** none of its own. The tasks have the acceptance criteria below.

| Task | State | Tests |
| --- | --- | --- |
| T0 Move 1.1 to `legacy/` | ✅ | Build output is the same before and after the move; root audit is clean |
| P1.1 Workspaces and tools | ✅ | A unit test per package; build, types, lint and format pass |
| P1.2 Pack script | ✅ | Unit tests with a broken `library.json`, `semantics.json` and language file |
| P1.3 CI | ✅ | Workflow is valid; each of its commands passes locally. Seen running only after a push |
| P1.4 Husky hooks | ✅ | A commit with a lint or format error and a push with a failing test are refused |
| P1.5 Worktree setup | ✅ | Works in a fresh temporary worktree; a second run skips the install |
| P1.6 Dependency updates | ✅ | Renovate's config validator. Secret scanning: Sebastian |
| P1.7 Requirement check | ✅ | Unit tests for untested, unlisted, listed but tested, and unknown ids |
| P1.8 Size limit | ✅ | Unit tests just below and above the limit |

### Acceptance criteria

- **T0:** `legacy/` holds `src/`, the build configuration, `library.json`, `semantics.json`, `language/`,
  `upgrades.js`, `.h5pignore`, and its own `package.json` and lock file with unchanged versions.
  `cd legacy && npm ci && npm run build` works on the chosen Node version. `tests/` stays. Paths in docs, skills
  and `AGENTS.md` are updated. P1.9 in the plan becomes "delete `legacy/`".
- **P1.1:** `packages/core`, `player`, `editor` and `harness` exist as empty but working packages. `npm run check`
  runs all checks, independent ones at the same time.
- **P1.2:** `npm run pack` writes an `.h5p` file with the player and editor libraries and fails on: missing or
  inconsistent `library.json` fields, listed files that don't exist, invalid `semantics.json`, and language files
  with a different structure.
- **P1.3:** runs on every push: lint, format, types, unit, pack, size, docs check, requirement check,
  `npm audit --audit-level=high`.
- **P1.4:** before a commit: docs check, lint, format. Before a push: types, unit tests, pack.
- **P1.5:** `scripts/worktree-setup.sh` installs dependencies. A session-start hook in
  `.claude/settings.json` runs it.
- **P1.6:** Renovate groups updates and doesn't merge by itself. It leaves `legacy/` alone.
- **P1.7:** fails if a requirement is neither named by a test title nor listed as untested, if it is both, or
  if the list has an unknown id.
- **P1.8:** fails if the player's JavaScript and CSS together exceed 50 kB gzipped.

**Decisions by Sebastian:** (2027-01-01)

- The old build moves to `legacy/` with its own `package.json`.
- The requirement check uses a list of untested ids that may only shrink.
- Dependency updates with Renovate, without automerge until there are real end-to-end tests.
- Player size limit: 50 kB gzipped.
- Node 26.
- No stand-in end-to-end test: tests run in the Lumi harness or not at all. So S1 has none, and Playwright and
  the e2e step in CI come with P0.1.
- The editor library gets the same version as the player, 2.20.0.

**Defaults for open points:**

- TypeScript 6.0, because typescript-eslint doesn't support 7 yet. Otherwise the current major versions.
- ESLint and Prettier cover `packages/`, `scripts/` and root configuration, not `legacy/` or Markdown.
- Semantics and language files of both new libraries are small placeholders.
- The package contains libraries only, no example content. Installing it is tested from S2.
- CI doesn't build `legacy/`.

**Approved:** 2027-01-01, "approved"

## Implementation

**Assumptions:** (what, why, how to change it)

- The editor library has no `semantics.json`, because editor widgets don't have one. Its placeholder texts are
  in `language/en.json` and `de.json`.
- "50 kB" is 50 000 bytes: each file that `library.json` lists, compressed with gzip level 9. Limit in
  `packages/harness/src/check-size.ts`.
- "The list only shrinks" is checked by comparing with where the branch left `main` (local and `origin`) and,
  after a merge commit on `main`, with `main` before it. A new requirement may go straight onto the list. Not
  caught: an id put back by commits that reach `main` without a merge commit and were never checked on a branch.
- The hooks run what the plan names. The requirement check, size limit and audit run in `npm run check` and CI,
  not before a push.
- The pack and check scripts are in `packages/harness`, where the architecture puts packing. Node runs the
  TypeScript directly.
- New dev dependency `fflate` to write the zip file.
- The player declares H5P.Question 1.5, JoubelUI 1.3 and core API 1.6. P3 decides what it really needs.
- The old build needs `--openssl-legacy-provider` on Node 26; `legacy/package.json` sets it.
- Renovate doesn't offer TypeScript 6.1 or newer while typescript-eslint can't use it.

**Checked:** `npm run check` here and in a fresh worktree. The build in `legacy/` is byte for byte the old one,
with no changed dependency version. A commit with a lint or format error and a push with a failing test were
refused (pushed to a temporary local repository). actionlint 2.0.6 and the Renovate config validator accept
the files. **Not checked:** CI and Renovate running on GitHub, installing the package in a server.

**Parked:** nothing

## Review

| Round | Finding | Answer: fixed, rejected (evidence), open |
| --- | --- | --- |
| 1 | Pack leaves out `upgrades.js`, `presave.js`, `icon.svg` | fixed |
| 1 | A `library.json` that isn't an object drops the library silently | fixed |
| 1 | Wrong `library.json` fields pass (dependencies, lists, `runnable`, versions) | fixed |
| 1 | Option translations are only counted; labels may be no text | fixed |
| 1 | Language file names that Lumi rejects are packed | fixed, hidden files are no longer packed |
| 1 | An id can return to the untested list (old `origin/main`, or on `main`) | fixed, one gap under Assumptions |
| 1 | Ids from `it.each` aren't seen; tests skipping themselves count | fixed, the check now runs the tests |
| 1 | Worktree setup never installs again after the lock file changes | fixed |
| 1 | `update-translations` needs `language/.en.json` | fixed, added |
| 1 | Renovate reads its settings from the default branch, `master` | open, needs a GitHub setting |
| 2 | A local `.claude/settings.local.json` fails the format check and blocks commits | fixed, Git ignores it |
| 2 | A new requirement listed one commit later is rejected (both reviewers) | fixed |
| 2 | A wrong `embedTypes` is packed | fixed |
| 2 | Question: `./dist/...` gives an odd name in the zip | fixed |
| 3 | A fast-forward merge makes the requirement check fail on `main` (both reviewers) | fixed |
| 3 | Broken select options and `library` fields are packed | fixed |
| 3 | Pull requests from forks get no CI | fixed |
| 4 | An empty `description` that a translation leaves out is reported (behaviour; code: no findings) | fixed |
| 4 | Noted, not counted: a hidden file in `language/` fails the pack | fixed |
| 5 | No findings from either reviewer | clean |

## Sign-off

**How to check:** in the worktree, about ten minutes.

1. `scripts/worktree-setup.sh && npm run check`: ends without an error.
2. `unzip -l out/H5P.AdvancedBlanks.h5p`: one folder each for the player and the editor, both 2.20.
3. `echo 'const unused = 1;' > packages/core/src/bad.ts && git add packages/core/src/bad.ts && git commit -m 'test: probe'`:
   the commit is refused. Then `git rm -f packages/core/src/bad.ts`.
4. `cd legacy && npm ci && npm run build:prod`: the old version still builds.

**Open:** (at handover; CI, secret scanning and Renovate are done since)

- CI (P1.3) has not run: it needs a push.
- Secret scanning (P1.6): a repository setting.
- Renovate: enable the app. It reads `renovate.json` only from the default branch, now `master`.
- For P3: the pack check rejects the numeric `highlight` values of 1.1. For P5: `legacy/language/af.json` has one
  entry too many.
- Noted, not counted by the reviewer: if the editor's `en.json` is not an object, its translations aren't
  compared.

**Checked / not checked:** see Implementation. Five review rounds with these findings (code + behaviour): 6 + 6, 2 + 2, 2 + 2, 0 + 1 and 0 + 0.
Some were reported by both.

**Result:** 2027-01-01, "looks good, push", taken as the sign-off. CI then passed on GitHub (run 53165126380).
Merged into `main` and pushed; CI passed there too. P1.6 was done later that day: secret scanning is on,
`main` is the default branch and Renovate opened its dashboard (issue #72).

**Better next time:** (suggestions; ✔ is already done with consent)

- ✔ `run-session` now covers sessions without requirements, committing by name and small `/tmp` folders, and
  ends with this step.
- One session per worktree. A second one committed in this worktree while S1 ran. Costs one more worktree.
- `run-session` should say which answers count as sign-off, or tell the agent to ask. "looks good, push" had to
  be interpreted. Costs one sentence.
- Check settings on GitHub that the user reports as done. Secret scanning was reported as on and is off. Costs
  one request.
- Name the main checkout of h5p-nodejs-library as the reference, not a worktree. The one named was gone. Costs
  nothing.
