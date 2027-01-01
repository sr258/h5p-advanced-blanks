# S3: Reading content

Phase: implement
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
| P2.0 Findings of round 5 in S2 | ⬜ | e2e: new recordings; unit: label that contains another |
| P2.1 Format: types, semantics, English and German | ⬜ | e2e: Lumi keeps every field; unit: semantics and types fit |
| P2.2 Conversion of old content | ⬜ | Unit: every shape gives the same model; a second run changes nothing |
| P2.3 Text: blanks and passages | ⬜ | Unit: each rule; all fixtures compared with the recordings |
| P2.7 Snippets | ⬜ | Unit: each rule; fixtures compared with the recordings |
| `npm run read` shows how a fixture or package is read | ⬜ | Unit: output for one fixture; run with the real packages |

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

**Parked:** (task, question, what was tried)

## Review

| Round | Finding | Answer: fixed, rejected (evidence), open |
| --- | --- | --- |

## Sign-off

**How to check:**

**Open:**

**Checked / not checked:**

**Result:**

**Better next time:**
