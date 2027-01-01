# S2: Harness and references

Phase: accepted
Branch: `session/s2-harness`, base: `58129f1`

## Plan

**Goal:** the four old versions run in a local Lumi server, and what they do is recorded in this repository. Later
sessions compare the new code with it.

**Not included:** new player, editor or core code; Firefox and WebKit (S7); Column and Question Set (S7); running
upgrades (S10); pushing.

**Requirements:** none is implemented. REQ-CHK-03 is new and REQ-ANS-02 is extended (see the decisions).

| Task | State | Tests |
| --- | --- | --- |
| P0.2 Build the old versions | ✅ | Unit: pins, broken and interrupted builds, wrong checksum. Real build in CI |
| P0.1 Lumi server and Playwright | ✅ | e2e: every version plays and opens in the editor; our package installs |
| P0.3 Fixtures | ✅ | Unit: each has valid content and steps; e2e: each loads in every version |
| P0.5 Recordings | ✅ | e2e: replaying gives the stored results; unit: an existing recording is never overwritten |
| P0.6 Defects | ✅ | One test for each defect that shows it in the old version |
| P0.4 Real packages, local only | ✅ | Run with the ten packages; unit: clear message without the folder |
| P0.7 Skill `verify-in-lumi` | ✅ | Docs check; follow the skill once |

### Acceptance criteria

- **P0.2:** one file pins the commit of each old version, each needed H5P library, and H5P core and editor.
  `npm run harness:setup` downloads and builds them into a cache outside the repository, without running install
  scripts of packages. A second run does nothing. An interrupted or failed build is never used. Several worktrees
  can share the cache. 1.1.0 is built from its tag with the repaired lock file of `legacy/`.
- **P0.1:** `npm run harness` starts Lumi with all versions and a page that lists every fixture, to play in each
  version or open in the editor. `npm run harness -- --only 1.1.0` installs one version, because Lumi's editor
  upgrades old content if a newer version is there. Each start begins empty. `npm run test:e2e` runs Playwright in
  Chromium. `npm run check` and CI include it, and the requirement check reads its titles. The package from
  `npm run pack` can be installed.
- **P0.3:** the 17 existing cases stay as they are. New: highlights (positions, over 40 characters, `!!` as
  punctuation), feedback in each mode, any other answer, snippets (twice, similar names), hints, table, several correct
  answers, `/`, missing correct answer, more gaps than answers and the reverse, 10+ underscores in text and task, double
  and special spaces, typos, HTML as input, overall feedback. For 1.4 and 1.5 only: own modes per blank, numbers,
  choosing several. Each fixture has steps: what to answer, check, open, retry, and reload.
- **P0.5:** for each fixture, version and step: score and maximum, value and mark of each blank, options, feedback,
  hint and highlighted text, visible buttons, overall feedback, saved state, and the xAPI statement "answered". Content
  in the old format reaches 1.1, 1.4 and 1.5 through their own `upgrades.js`. Two runs give the same result. The command
  for recording only adds missing files.
- **P0.6:** the list in the plan says for each defect which versions have it and which fixture shows it. Wrong entries
  are corrected. #69 and new finds are added.
- **P0.4:** `npm run test:real -- <folder>` plays the packages in their own version 1.0.1 and in the four others, and
  reports differences. Results stay on this machine; the repository only gets counts.
- **P0.7:** an agent can start the harness, load a fixture, check it and take a screenshot by following the skill.

**Decisions by Sebastian:** (2027-01-01)

- Authors choose whether learners can correct after "Check" or blanks are locked ("two modes, selectable by author"):
  REQ-CHK-03.
- Extra spaces in the author's answer are ignored and the answer gives the point (#69): REQ-ANS-02. Affected exercises
  score higher than in 1.1, which is an intended difference.
- The old versions are built from pinned commits into a cache. Nothing of them is committed.
- CI replays all recordings on every push.

**Defaults for open points:**

- H5P core and editor: the commits that the Lumi repository uses. The newest ones break its editor.
- New dev dependencies: `@lumieducation/h5p-server`, `@lumieducation/h5p-express`, `express`, `@types/express`,
  `@playwright/test`.
- `underscore` is overridden to 1.13.8 or newer. `h5p-server` brings 1.13.6, which `npm audit` reports as high.
- Cache: `~/.cache/h5p-advanced-blanks`, or the folder in `H5P_HARNESS_CACHE`.
- xAPI "interacted" isn't recorded: 1.1 sends it for every key. Ids, times and the user are left out.
- Random order is made repeatable. Where the choice of options is random, only their number is recorded.
- Reference tests don't name requirement ids, because they test the old versions.
- The pre-push hook doesn't run the e2e tests.
- If a version can't play a fixture, that is recorded as its result.

**How Sebastian will check it:** start the harness, play some fixtures in several versions, compare the defect list with
what he sees, change a recording and watch the test fail. About ten minutes.

**Found while preparing:** all four versions build and play in Lumi 11.0.47. Saved answers are restored. #69 is
reproduced. Defect 10 is about the task description, not long blanks: the report view takes each `__________` as a
blank.

**Approved:** 2027-01-01, "Approved". Locked exercises stay locked after a reload ("Stay locked").

## Implementation

**Assumptions:** (what, why, how to change it)

- Where old versions disagree, 1.1.0 decides, except for the lock after "Check" (ADR 0008). Why: `AGENTS.md`
  names 1.1 as the reference. It means that content from 1.4 and 1.5 changes in small ways, listed under "Intended
  differences" in `docs/architecture/testing.md`.
- REQ-CHK-03 says that no blank can be changed when locked. In 1.4 and 1.5 dropdowns can still be changed, which looks
  like a mistake there (defect 18). Ours locks them too.
- The editor in the harness gets empty lists instead of the H5P Hub, so nothing leaves the machine. **During the trials
  before that, the editor did register at the H5P Hub**, as every Lumi installation does: versions, type "local", and a
  number made from the machine id. No content.
- The page's clock stands still between steps, and typing takes 100 ms per key. NDLA's versions react to single keys, so
  typing without pauses gave other results.
- The recordings have one JSON file per fixture and version, about 3 MB together. `1.2.7` and `1.1.0` are often the same, but
  separate files are easier to read and compare.
- `npm run check` includes the browser tests and takes about two minutes. The pre-push hook doesn't run them.
- The sources of 1.2.7 are built in production mode, as the other versions. Its own script builds a development version.
- New commands that the plan didn't name: `npm run harness:show` for the skill, and `npm run record`.
- Some fixtures got more steps during the reviews and were recorded again. Everything recorded before stayed the same,
  except for the order of options in `ndla-1.4-select` and a label in `labels`, both on purpose.

- New dev dependency `express-fileupload` with its types, which Lumi needs to receive files from the editor.

**Parked:** nothing

## Review

| Round | Finding | Answer: fixed, rejected (evidence), open |
| --- | --- | --- |
| 1 | Locked exercise with an empty blank: the solution can never be seen (REQ-CHK-03 with REQ-SOL-02) | open, a requirement |
| 1 | 1.4, too, counts only the first answer marked as correct (defect 20) | fixed |
| 1 | The fixed order of a dropdown isn't recorded | fixed |
| 1 | Steps after "Check" do nothing in 1.4 and 1.5, so feedback and highlights are missing there | fixed, 13 fixtures have more steps; what was recorded before is unchanged |
| 1 | Images can't be uploaded in the editor | fixed |
| 1 | Differences of 1.4 and 1.5 are missing in "Intended differences" | fixed |
| 1 | `test:real` gives meaningless results for packages from 1.4 and 1.5 | fixed, it names and skips them |
| 1 | One broken package stops `test:real` | fixed |
| 1 | Question: `test:real` only compares how many blanks are wrong, not which | fixed |
| 1 | `harness:show` hides browser errors and impossible steps (both reviewers) | fixed |
| 1 | A killed setup leaves large folders in the cache (both) | fixed |
| 1 | A server that can't start leaves its data, and the message is unclear (both) | fixed |
| 1 | Question: the mixed up words of defect 21 depend on the typing speed | kept: the harness always types at the same speed, and the test only needs a wrong result |
| 2 | If case matters, extra spaces cost the point although the blank is green | fixed, defect 23 |
| 2 | Enter fails in 1.4 and 1.5 | fixed, defect 17 |
| 2 | With auto-check, 1.4 and 1.5 lock the blanks after coming back | fixed, defect 24. REQ-CHK-03 says "as in 1.4 and 1.5", which is only right until then: open, a requirement |
| 2 | `enter-key-autocheck` never presses Enter on a right answer | fixed, new step; what was recorded before is unchanged |
| 2 | Clearing an answer does nothing | fixed, new fixture `cleared-answer` |
| 2 | Defects 16 and 22 are missing in "Intended differences" | fixed, 16 to decide in S4 |
| 2 | A package that Lumi rejects stops `test:real` | fixed |
| 2 | Lumi decodes `&#039;` when saving, so the fixture doesn't test it | fixed, content is stored as it was |
| 2 | Stopping a command leaves data in the temporary folder (both) | fixed |
| 2 | The address of a fixture accepts versions that can't play it | fixed |
| 3 | A dialog in a long exercise can't be reached, so one of the ten real packages wasn't played, but was counted (both) | fixed: frame of full height, new fixture `long-text-confirm`, and only played packages count |
| 3 | In 1.0.1 asking for the score presses "Check", which distorted `test:real` and a statement about 1.0.1 | fixed, all ten now play the same in 1.0.1, 1.1.0 and 1.2.7 |
| 3 | `test:real` can replace pinned libraries by those of the packages | fixed, own server for the packages |
| 3 | Question: H5P.Question 1.4.8 is pinned, real content has 1.4.10 | changed to 1.4.10, all recordings stay the same |
| 3 | `reload` fails if nothing has changed (both) | fixed, `solution-reload` comes back three times |
| 3 | Feedback opens only once, and entering a dropdown removes its mark | fixed, defect 25 |
| 3 | Enter sends "answered" twice with auto-check | fixed, defect 26 |
| 3 | Four more differences are missing in "Intended differences" | fixed |
| 4 | 1.1.0 runs without the video library it needs; its editor then adds an empty image | fixed: H5P.Video 1.5 is pinned, new fixture `video`, and the editor test compares the media |
| 4 | With accepted typos, an answer marked as wrong gives the point | fixed, defect 27 |
| 4 | A snippet without a paragraph stops the exercise, and that couldn't be recorded | fixed, defects 28 and 29. Such a recording has only the errors |
| 4 | Ten more differences are missing in "Intended differences" | fixed, the list is sorted by version |
| 4 | `test:real` counts steps that weren't possible as the same | fixed |
| 4 | A button whose label has an encoded character isn't found | fixed, the fixture `labels` has one |
| 5 | A blank without an answer (`missing-answer`) and choosing several options (`ndla-1.5-modes`) will differ from the recordings, but are missing in "Intended differences". The first one changes scores | accepted, open |
| 5 | The score bar has no text for screen readers if blanks were empty at the first check (all versions). Not listed | accepted, open |
| 5 | "Solution without answering first" is only recorded with auto-check; the normal case needs its own fixture | accepted, open |
| 5 | Audio in 1.4 and 1.5 has no fixture and doesn't appear in recordings | accepted, open |
| 5 | `@score` is replaced only once, and an answer of only spaces counts as filled. Not recorded | accepted, open |
| 5 | A step presses the wrong button if one label contains another | accepted, open |

Round 5 was the last one, so its findings aren't fixed. Findings per round (code + behaviour): 5 + 7, 3 + 8, 4 + 5,
2 + 4, 1 + 5. Some were reported by both.

## Sign-off

**How to check:** in the worktree, about ten minutes.

1. `npm run harness:setup`, then `npm run harness`, and open http://127.0.0.1:8090: a table with all fixtures.
2. `spaces-select`, 1.1.0, "play": choose "at 8  o'clock" in the first dropdown and press "Check". The field is green and
   empty (#69).
3. `feedback-typing`, 1.1.0 and 1.4.0: type "goed", press "Check". In 1.1.0 you can correct the answer, in 1.4.0 the blank is
   locked and has an (i) button.
4. Stop with Ctrl+C. `npm run harness -- --only 1.1.0`, `highlights`, "edit": the form opens with the old editor.
5. In `tests/references/hints/1.1.0.json` change a `"score": 1` to 2 and run `npm run e2e -- -g "hints in 1.1.0"`: it fails and
   shows the difference. Then `git checkout tests/references`.
6. Read the [defects](../REVAMP_PLAN.md#defects-of-the-old-versions) and the
   [intended differences](../architecture/testing.md#intended-differences).

**Open:** (answers by Sebastian, 2027-01-01)

- In a locked exercise with an empty blank the solution could never be seen: it is offered after "Check" (REQ-CHK-03).
- "as in 1.4 and 1.5" is removed from REQ-CHK-03.
- ADR 0008 is accepted: "yes, 1.1.0 ist the reference but I don't rule out idea of others".
- The findings of round 5 are fixed at the start of S3 (P2.0). The blank without an answer is a question for its planning.
- Three ideas from NDLA are taken over: the solution next to the answer (REQ-SOL-01), hints that stay usable (REQ-FBK-03),
  and a message if there are no blanks (REQ-CNT-01).
- CI passed on GitHub at the first push, also the browser tests (run 53184095874).

**Checked / not checked:** `npm run check` passes: 293 unit tests and 260 browser tests, about two minutes. Each recording was
played again many times with the same result. A fresh clone with an empty cache worked after the implementation (before the
reviews), and the reviewers built everything again. The ten real packages were played. Not checked: CI on GitHub, other
browsers, the report view of H5P (it is PHP).

**Result:** 2027-01-01, "abgenommen".

**Better next time:** (all five are done with consent)

- Before the reviews, go through the recordings or results once for every requirement and list what differs. Reviewers found
  missing entries in "Intended differences" in all five rounds. One more step in phase 2 of `run-session`, some minutes.
- Check a new requirement against the others that mention the same button or state. The dead end between REQ-CHK-03 and
  REQ-SOL-02 was only found by a reviewer. One sentence in phase 1.
- After round five, allow fixes that only touch documentation. Two of the six open findings are at least partly missing
  entries. One sentence in phase 3; the reviewers don't see these last changes.
- Write into `AGENTS.md` that Lumi's editor registers at the H5P Hub, and that trials must use the harness. It happened while
  trying things out. One line.
- A quick `npm run check` without browser tests for work in between. The full one takes two minutes instead of a few seconds.
  One more script.
