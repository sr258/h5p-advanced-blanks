# S3: Reading content

Phase: accepted
Branch: `session/s3-reading-content`, base: `94e23df`

## Plan

**Goal:** `packages/core` reads content of every earlier version and of ours, and gives the same typed model for the same
exercise. Our format is settled, and a real Lumi server keeps it.

**Not included:** comparing answers, points, saved state and xAPI (S4); anything that learners or authors see (S5, S6);
`upgrades.js` and languages other than English and German (S10); pushing.

**Requirements:** the parts about reading of REQ-ANS-02, REQ-ANS-03, REQ-ANS-06, REQ-CHK-03, REQ-SCO-03, REQ-FBK-04,
REQ-HLT-01, REQ-HLT-02, REQ-CNT-01, REQ-CNT-02, REQ-EDT-04.

| Task | State | Tests |
| --- | --- | --- |
| P2.0 Findings of round 5 in S2 | ✅ | e2e: new recordings; unit: label that contains another |
| P2.1 Format: types, semantics, English and German | ✅ | e2e: Lumi keeps every field; unit: semantics and types fit |
| P2.2 Conversion of old content | ✅ | Unit: every shape gives the same model; a second run changes nothing |
| P2.3 Text: blanks and passages | ✅ | Unit: each rule; all fixtures compared with the recordings |
| P2.7 Snippets | ✅ | Unit: each rule; fixtures compared with the recordings |
| `npm run read` shows how a fixture or package is read | ✅ | Unit: output for one fixture; run with the real packages |

### Acceptance criteria

- **P2.0:** the missing entries are in "Intended differences". New fixtures with recordings: audio, the solution without
  answering first, `@score` twice, an answer of only spaces. A step presses the button with exactly this label. Existing
  recordings stay as they are. `check-confirm in 1.4.0` failed once on a busy computer: find out why and fix the harness.
- **P2.1:** the open points in `content-format.md` are decided and written down. `semantics.json` has all fields and texts,
  and passes the checks of `npm run pack`. Saving in Lumi changes nothing in an exercise that uses every field.
- **P2.2:** the same exercise written in 1.0, 1.1, 1.4 and 1.5 gives the same model, apart from the lock (REQ-CHK-03) and
  what NDLA's own upgrades lose. Broken or incomplete content gives a model and a list of problems, never an error.
- **P2.3, P2.7:** for every fixture and version, these are as recorded or named in "Intended differences": the text with
  its blanks, the number of points, feedback, hints, and highlighted passages.
- **`npm run read -- <fixture or .h5p file>`** prints text, blanks, answers, feedback with its passage, and problems.

**Decisions by Sebastian:** (2027-01-01)

- Gaps and answers that don't line up are repaired only if the old reading doesn't fit (defects 2 and 15).
- A slash at the start or end of an answer no longer gives a point for an empty blank (defect 13).
- Passages are stored as `<mark>`, so `!!` is normal text in new content.
- Blanks with several options to choose: content is kept, they don't count and are reported.
- Snippets: the longest name that fits. Snippets may contain others.
- A gap without a correct answer isn't shown, as before.
- An old correct answer that is only `/` or a space is hidden and doesn't count (2027-01-02).
- The complete `semantics.json` with English and German belongs to this session.
- The ten real packages are cloned into a temporary folder, which is deleted at the end. Only counts are committed.

**Defaults for open points:**

- New optional fields: `hintHighlight` at the blank; `afterCheck` (`correct` or `lock`), `onlyFirstAnswerCounts` and
  `hideRetryAfterFullScore` in `behaviour`. `tolerance` is a number.
- `highlight` stays a position relative to the blank, as in NDLA's format, but as a number without a limit.
- `afterCheck` is always written by us and unknown to older versions. Content without it is read as old content.
- Stored answers aren't changed because of spaces. They are cleaned when they are read.
- Switches that are missing in old content are off, as the old versions read them. The random order is on, as in 1.1.
- If several correct answers of NDLA's content have a hint, the first one is used.
- Hints are text. HTML in them is shown as text, except for that of snippets.
- Character references such as `&amp;` are decoded without a DOM: numeric ones and the common names.
- A snippet of one paragraph is inserted without its `<p>`, as before. Other tags around it stay.
- No new dependency. `core` has its own types. The unofficial `h5p-types` (with `type-fest`, which it needs but doesn't
  name) can become a dev dependency of player and editor in S5 and S6. It can't derive types from `semantics.json`.
- The form in Lumi shows the plain fields until S5 brings the widget.

**How Sebastian will check it:** read some fixtures with `npm run read` and compare them with the old version in the
harness, and save the exercise with all fields in Lumi. About ten minutes.

**Found while preparing:** Lumi 11.0.47 keeps `<mark>` without attributes and numbers of any size. H5P's PHP code checks tags
against `semantics.json` in the same way (read, not run).

**Approved:** 2027-01-01, "approved, go".

## Implementation

**Assumptions:** (what, why, how to change it)

- A blank for numbers becomes a blank for typing if one of its answers isn't a number. NDLA 1.5 does that, too.
- A gap inside of `!!` that stays text gets two underscores instead of three, because three are a gap.
- Entries without a correct answer and without a gap move to the end of the list if they have a hint or wrong answers.
- Overlapping tags at the edge of an old passage are repaired. 1.1 then shows the rest of the text in the wrong format.
- Snippets in tags, such as the address of a link, aren't replaced. Old versions do that, which breaks the link.
- Of the paragraph around a snippet only `<p>` and `<div>` are left out. Old versions take away any single tag, also a list.
- `semantics.json` has the texts of 1.1 and the message for no blanks. Texts for new functions come with the functions,
  because every offered text must be used (REQ-L10N-01).
- Choosing several options is an option in `semantics.json`, marked as not supported. Otherwise servers would replace the
  value when saving.
- New fixtures that the plan didn't name, because reading needs them: `missing-answer-unused`, `exclamation-marks-fit`, `exclamation-marks-unused`, `select-fixed-order`, `select-all-extra`,
  `highlights-formatted`, `snippets-nested`, `labels-alike`, `all-fields`.
- 12 requirements are no longer in the list of untested ones, but some are only tested for reading. What is left: points and
  player for ANS-06, ANS-07, CHK-03, SCO-03 and FBK-04, and the display of passages and messages for HLT-01 and CNT-01.

**Found:**

- The focus in a dialog depended on the speed of the computer, in all tests with a dialog. Fixed.
- Tests failed now and then because Chromium drops requests when the network of the computer changes, for example when a
  container starts (`ERR_NETWORK_CHANGED`). The harness now loads the page again, and names scripts that stay missing.
- `retry-confirm in 1.1.0` failed once before the fix for the dialogs was complete. Its difference wasn't kept.
- In one full run, the browsers of all four workers were closed at the same moment. No reason was found, and it didn't
  happen in the other runs.
- Defects 30 to 34 are new.
- Lumi keeps every field of the format, also when its plain form is opened and saved. It then adds empty fields to correct
  answers and takes `<p>` away from short texts, which changes nothing for the reader. Not tested: what H5P's text editor does
  with `<mark>` when an author clicks into the text. S5 replaces that field.

**Parked:** (task, question, what was tried)

## Review

| Round | Finding | Answer: fixed, rejected (evidence), open |
| --- | --- | --- |
| 1 | The comparison with the recordings doesn't notice a passage that we lost (both) | fixed, with a test. It only hid the passage in `exclamation-marks` |
| 1 | If a gap between `!!` counts, its passage was gone, and other positions then meant the wrong one | fixed: the passage stays around the gap. Simpler, and no position changes |
| 1 | "Any other answer" that only highlights a passage was deleted when upgrading (both) | fixed |
| 1 | A passage that is only tags wasn't counted, so others shift | fixed, it gets a space |
| 1 | A problem with the hint looks the same as one with a wrong answer "hint" | fixed |
| 1 | Options that don't exist reach the model (both) | fixed, they have their default |
| 1 | "Intended differences" describes another rule for "Stop!! \_\_\_ Go!!" than the code (both) | fixed |
| 1 | `npm run read` prints `&lt;` instead of `<` | fixed |
| 1 | Question: a blank with several options vanishes from the text, so learners can't be told where it is | changed: the text has an `unsupported` part there |
| 1 | Question: after a repaired gap, `!!word!!` stays text | solved by keeping the passage |
| 1 | Some small rules have no test: entries skipped in 1.4 and 1.5, old `<mark>` tags, negative tolerance | tests added |
| 1 | 50,000 unclosed tags take half a minute | fixed |
| 2 | A working exercise changes if it has a gap in `!!` and also an entry without an answer | fixed: such gaps only count if there are entries for all gaps |
| 2 | Entries of 1.5 with mode `global` are skipped wrongly if the exercise has the mode for several options (both) | fixed, and the test now tests the rule |
| 2 | A gap without any answer is reported as "several options" in that mode | fixed |
| 2 | A hint is lost if NDLA's upgrade has moved it to an empty wrong answer | fixed |
| 2 | No test notices if the fixed order of options gets lost | test added |
| 2 | The last word of a paragraph and the first of the next one become one word in passages | fixed |
| 2 | An empty medium isn't left out in our own format | fixed |
| 2 | Question: what H5P's text editor does with `<mark>` | added to P4.1 (S5) |
| 2 | Question: a correct answer that is only `/` makes a blank in 1.1 that should stay empty. We don't show it | kept, decided by Sebastian (2027-01-02) |
| 3 | The order of the options gets lost, so a dropdown with a fixed order can't be shown (both) | fixed, with a new fixture. The comparison now checks the order |
| 3 | Entries without a gap are options of other dropdowns in old versions, and were missing in the model | fixed, with a new fixture |
| 3 | Of two wrong answers without text, 1.1 only looks at the first, even if it has no feedback. Ours shows that of the second | kept, it is what the author wanted (REQ-FBK-04). Added to "Intended differences" |
| 3 | `npm run read` drops `<` and `>` in highlighted passages | fixed |
| 4 | HTML in hints looks different from the old versions, and isn't listed | added to "Intended differences" |
| 4 | Question: a correct answer that is only a space is hidden, like the one that is only `/` | kept, decided together with that |
| 4 | The tolerance is set for blanks that aren't for numbers | fixed |
| 4 | The comparison doesn't notice a wrong passage if it was highlighted before | fixed |
| 4 | Some rules have no test: unused entries with only wrong answers, empty wrong answers, entries that offer nothing | tests added |
| 4 | Question: an empty paragraph with `&nbsp;` splits a passage | fixed, it counts as white space |
| 5 | Old content with more entries than gaps and more gaps than answers can lose an answer: `A ___ B ___ C ___` with `one`, empty, empty, `four` has 2 points in 1.1 and 1 with us | fixed after the handover, on Sebastian's request, with a test |
| 5 | No test protects the rule "nothing changes if the old reading fits". The code is right | fixed after the handover, on Sebastian's request, with a test |
| 5 | Problems of old content count entries after the upgrade, which moves unused ones to the end. `npm run read` then names another entry than the file | fixed after the handover, on Sebastian's request, with a test |

Round 5 was the last one, so its findings were fixed only after Sebastian said so (2027-01-02, "Fix the issues"). Findings per round (code + behaviour): 6 + 6, 4 + 4, 2 + 3, 3 + 1, 3 + 0.
Some were reported by both. All checks passed on the final code.

### After the handover

New count, for the changes since `9a1d2bf`. New fixtures: `missing-answer-last` and `exclamation-marks-skipped`.

| Round | Finding | Answer |
| --- | --- | --- |
| 1 | If a gap in `!!` counts and the last answer then has no gap, both answers land in other gaps than in 1.1 (both) | fixed: read as before then. New fixture `exclamation-marks-last`, and a test with every mix of up to 4 gaps and 5 entries |
| 1 | An unused entry that moves to the end can take a gap that is left over, and become a blank (both) | fixed: an empty entry fills the gap. New fixture `ndla-1.5-unused` |
| 1 | Question: REQ-EDT-04 doesn't name the exception if an answer would have no gap | added at the sign-off |
| 1 | Found while fixing: the comparison excused the whole text of fixtures with `!!`, which hid the first finding | fixed: only the two underscores are excused |
| 2 | An entry of 1.5 whose first correct answer is empty is a blank in its own place, and 1.5.1 skips it | rejected: "Intended differences" has it (1.5 only counts the first correct answer, ours all), and the author wrote it for this gap. It only happens if gaps and answers don't line up |
| 2 | The number in "gap without answer" doesn't count gaps in passages that stay text, so the file has another one | documented in `content-format.md`. Only this message is concerned |
| 2 | The numbers of tests in this file are outdated | fixed |

Findings per round (code + behaviour): 2 + 2, 2 + 1. After round 2 only documentation changed, which nobody has reviewed. One
reviewer compared 150,000 random exercises with the rules of 1.1: the same wherever gaps and answers line up, and never fewer
blanks.

## Sign-off

**How to check:** in the worktree, about ten minutes.

1. `npm run read -- highlights hints ndla-1.4`: text with its blanks as `[1]` and passages as `{...}`, then answers, feedback and
   hints. Entry 2 and 3 of `highlights` each report a missing passage.
2. `npm run read -- missing-answer`: "one" is at A, "three" at C, nothing at B, 2 points. For comparison run `npm run harness`,
   open http://127.0.0.1:8090 and play `missing-answer` in 1.1.0: there B wants "three".
3. `npm run read -- missing-answer-unused missing-answer-last exclamation-marks exclamation-marks-unused`: the first two are as
   in 1.1.0. In the third one the gap in `!!` counts, and there are 3 points. In the last one it stays text, and the second
   answer is at "I ... it", where 1.1.0 has it at "He ... here".
4. `npm run read -- all-fields`: our own format with every field. Blank 5 is "not supported", 4 points.
5. `npm run pack && npm run e2e -- -g "keeps every field"`: a real Lumi server saves this exercise without a loss.
6. If you like, `npm run read -- <file.h5p>` with an exercise of your own.

**Open:**

- Not known: why the browsers of all workers closed once in one of the full runs.

**Checked / not checked:** `npm run check` passes with 779 unit tests and 322 browser tests. What we read is compared with all
recordings, also after NDLA's upgrades. The ten real packages are read like 1.1.0. Not checked: what H5P's text editor does with
`<mark>` (S5), H5P's PHP code, and CI on GitHub, because nothing was pushed.

**Result:** 2027-01-02, "Abgenommen".

**Better next time:** (all six are done with consent)

- When a rule combines several cases, test every small mix from the start instead of single examples. The rule for gaps and
  answers that don't line up had findings in most rounds; the test with all mixes takes less than a second. One sentence in
  phase 2 of `run-session`.
- An entry in the list of intended differences may only excuse what it names. Excusing the whole text hid a mistake twice. One
  sentence at rule 4 in `AGENTS.md`.
- Before the handover, compare the result of each step with what the handover says. One step claimed the same result as in
  1.1.0, and that was wrong. One sentence in phase 4 of `run-session`.
- Requirements leave the list of untested ones as soon as one test names them. 12 did so here although only reading is tested.
  A mark for "partly tested" in the list, and a small change to `check:requirements`.
- Write into `reviewer.md` that reviewers don't stop processes or delete files of others, and don't run the whole browser suite.
  It had to be in every prompt. Two lines.
- Write into `AGENTS.md` that `npm run record -- -g <fixture>` records only some. It takes 4 seconds instead of 3 minutes. One
  line.
