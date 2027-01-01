# AGENTS.md

Instructions for all coding agents. `CLAUDE.md` only imports this file; make changes here.

## What this is

`H5P.AdvancedBlanks`: an H5P content type for fill-in-the-blanks exercises with feedback for each wrong
answer, mostly used for language learning. It is being rewritten.

**Current state:** `src/`, `semantics.json`, `library.json` and the webpack setup are the old 1.1 code.
They are the reference for behaviour. Don't improve them; build the new code in `packages/`.

## Where to look

| Question | File |
| --- | --- |
| What is next? | `docs/REVAMP_PLAN.md` |
| What happened in a session? | `docs/sessions/` (created by the first one) |
| What must it do? | `docs/REQUIREMENTS.md` |
| How is it built? | `docs/architecture/README.md` |
| How is content stored? | `docs/architecture/content-format.md` |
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
- Several instances can be on one page. No fixed DOM ids, no global state, no lookups in `document`.
- `getScore`, `showSolutions` and `getXAPIData` must not send xAPI or change answers.

## Code

- TypeScript strict, no `any` without a comment that says why.
- `packages/core` has no DOM and no H5P globals.
- Text from learners is never inserted as HTML. Author HTML only where the semantics allow it.
- 4 spaces, single quotes, no trailing commas, LF.
- Short comments that say why, not what.

## Commands

```bash
npm run lint:docs   # agent files, links, requirement and decision ids
```

Build and test commands are added in P0 and P1. Until then none of the old npm scripts is reliable.

## Git hooks and commits

Husky runs after `npm install`. Never skip it with `--no-verify`.

- **pre-commit:** `npm run lint:docs` (more checks follow in P1)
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

- `run-session`: plan with the user, implement without interruption, review, hand over for sign-off
- `review-change`: review a branch or pull request
- `change-content-format`: change semantics or stored data
- `write-adr`: record a decision
- `update-translations`: sync the language files
