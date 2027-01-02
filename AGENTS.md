# AGENTS.md

Instructions for all coding agents. `CLAUDE.md` only imports this file; make changes here.

## What this is

`H5P.AdvancedBlanks`: an H5P content type for fill-in-the-blanks exercises with feedback for each wrong
answer, mostly used for language learning. It is being rewritten.

**Current state:** `legacy/` is the old 1.1 code with its own dependencies. It is the reference for behaviour.
Don't improve it; build the new code in `packages/`.

## Where to look

| Question | File |
| --- | --- |
| What is next? | `docs/REVAMP_PLAN.md` |
| What happened in a session? | `docs/sessions/` (created by the first one) |
| What must it do? | `docs/REQUIREMENTS.md` |
| How is it built? | `docs/architecture/README.md` |
| How is content stored? | `docs/architecture/content-format.md` |
| How is it tested? What did the old versions do? | `docs/architecture/testing.md` |
| Why is it like this? | `docs/decisions/README.md` |

## Rules

1. **Work in sessions.** Work on the plan follows the `run-session` skill, one branch per session. Branch
   from `main` and merge into `main`; `master` is the old 1.1 state and stays untouched. Update the
   icons in the same change. Only Sebastian's sign-off ("abgenommen") makes something ✅.
2. **Requirements lead.** Each behaviour belongs to a requirement id, and its test names that id.
   If behaviour is unclear or a requirement seems wrong, ask. Don't change a requirement to fit the code.
3. **Existing content must keep working.** Content made with any earlier version must load, look the
   same to learners and score the same. Changes to stored data need the `change-content-format` skill.
4. **Never change a recorded reference to make a test pass.** Intended differences are listed with a reason.
   Such an entry excuses only what it names, not the whole text or result around it.
5. **Every bug fix has a test that failed before the fix.**
6. **Lumi only.** Develop and test on `@lumieducation/h5p-server` and `h5p-express`. Never use the PHP
   implementation. Those packages are GPL-3 and this project is MIT: dev dependencies only, never bundled.
7. **Nothing leaves the machine without Sebastian's OK:** no push, release, or GitHub and forum posts.
8. **The fixture repository `h5p-content-fixtures` is private.** Don't copy its content here.

## H5P facts that are easy to get wrong

- Libraries are found by exact major.minor. Several versions are installed side by side.
- Upgrade steps run only if their **minor** version is higher than the old one, even when the major
  version differs. See ADR 0003.
- Servers clean HTML by the tags in `semantics.json` and drop unknown fields. Custom attributes get lost.
- A group with only one field is stored without the group.
- Language files must have the same structure as `semantics.json`.
- Select values are strings.
- Lumi's editor registers at the H5P Hub and loads the content types from there. Use the harness for trials, it prevents
  that.
- Several instances can be on one page. No fixed DOM ids, no global state, no lookups in `document`.
- `getScore`, `showSolutions` and `getXAPIData` must not send xAPI or change answers.

## Code

- TypeScript strict, no `any` without a comment that says why.
- `packages/core` has no DOM and no H5P globals.
- Text from learners is never inserted as HTML. Author HTML only where the semantics allow it.
- 4 spaces, single quotes, no trailing commas, LF.
- Short comments that say why, not what.

## Commands

Fresh checkouts and worktrees need `scripts/worktree-setup.sh` once (a session-start hook does it for some
agents).

```bash
npm run check                # everything that CI runs, in parallel (two minutes)
npm run check:quick          # the same without package, browser tests and audit (seconds), for work in between
npm test                     # unit tests; npx vitest run <name> for some of them
npm run typecheck
npm run lint                 # and: npm run format
npm run lint:docs            # agent files, links, requirement and decision ids
npm run check:requirements   # every requirement is tested or listed in tests/requirements-untested.txt
npm run pack                 # build and write out/H5P.AdvancedBlanks.h5p
npm run check:size           # player size, after a build
npm run test:e2e             # pack, then Playwright tests in the Lumi harness; npm run e2e -- -g <title> for some
npm run harness              # local Lumi server with the old versions and all fixtures
npm run harness:show -- <fixture> <version>  # play a fixture, print the result, take pictures
npm run read -- <fixture or .h5p file>  # print how packages/core reads an exercise
npm run record               # add recordings that are missing; never changes one; -- -g <fixture> for some (seconds)
```

A requirement counts as tested if the title of a test names its id. Then remove the id from the list, or write
`<id> partly: <what is missing>` if the tests don't cover all of its criteria yet.
The first e2e run downloads and builds the old versions into `~/.cache/h5p-advanced-blanks`. It needs a browser:
`npm run harness:setup` installs both.

## Git hooks and commits

Husky runs after `npm install`. Never skip it with `--no-verify`.

- **pre-commit:** lint, format check, docs check
- **pre-push:** types, unit tests, pack
- **commit-msg:** commitlint (conventional commits)

Commit format: `type(scope): description`, scope optional
Types: `feat`, `fix`, `chore`, `test`, `refactor`, `docs`, `style`, `perf`, `build`, `ci`, `revert`, `agents`
(`agents`: instructions, skills and configuration for coding agents, e.g. `AGENTS.md`, `.agents/`, `.claude/`)
Example: `feat(core): compare numbers with a tolerance`

Breaking changes to stored content or the public behaviour need a `BREAKING CHANGE:` footer.

## Skills

Workflows live in `.agents/skills/<name>/SKILL.md`; `.claude/skills/<name>` are symlinks to them.
Write them for any agent: no product-specific tool names. Add new ones here and add the symlink:
`ln -s ../../.agents/skills/<name> .claude/skills/<name>`.

- `run-session`: plan with the user, implement without interruption, review, hand over for sign-off, suggest
  improvements
- `review-change`: review a branch or pull request
- `change-content-format`: change semantics or stored data
- `write-adr`: record a decision
- `update-translations`: sync the language files
- `verify-in-lumi`: play a fixture in the local Lumi server and look at it
