# Testing

Commands are in [AGENTS.md](../../AGENTS.md). Decisions: [ADR 0007](../decisions/0007-lumi-test-harness.md),
[ADR 0008](../decisions/0008-recorded-references.md).

| Level | What | Tool |
| --- | --- | --- |
| Unit | `core`: every rule in the requirements | Vitest |
| Recorded references | Same results as 1.1.0, 1.2.7, 1.4.0, 1.5.1 | Vitest, Playwright |
| Upgrade | `upgrades.js` run by H5P core's JavaScript | Vitest |
| End to end | Player and editor in a Lumi server | Playwright |
| Accessibility | Every state of a blank | axe, plus manual checks |

Test titles start with the requirement id. `npm run check:requirements` runs the unit tests and lists the Playwright
tests to get their titles, so ids from `it.each` count and tests marked as skipped don't. A `test.skip(condition)` inside a
Playwright test isn't noticed. Tests of the old versions name
no ids, because they don't test our code.

So far only the old versions are played. The new player gets its own tests with the same fixtures in S6. What `core` reads is
already compared with every recording: text, points, options, solutions, feedback, hints and passages. Differences that we
want are in `packages/harness/src/compare.ts`, and every other one fails. Content that NDLA's `upgrades.js` has changed is
compared in the e2e tests, because it needs the old versions.

## The harness

`packages/harness` has a Lumi server that starts empty, keeps nothing, and installs the old versions side by side.

```bash
npm run harness                     # http://127.0.0.1:8090 lists all fixtures, to play or edit
npm run harness -- --only 1.1.0     # only one version
```

`npm run read -- <fixture or .h5p file>` needs no server. It prints how our code reads an exercise: the text with its blanks
and {passages}, answers, feedback, and problems. Use it to check `packages/core` before there is a player.

`/play/<id>` shows an exercise in a frame as tall as its content, like most platforms. H5P's dialogs need that. Tests open
`/exercise/<id>`, the same without the frame, in a tall window.

Lumi's editor upgrades content to the newest version that is installed. To edit with an old version, install only that one.

The old versions, the libraries they need, and H5P core and editor are pinned in `packages/harness/references.json`. The
first start downloads and builds them into `~/.cache/h5p-advanced-blanks` (or `H5P_HARNESS_CACHE`), which all worktrees
share. Every result is compared with a hash. To change a pin, change the commit, run `npm run harness:setup`, and take
over the hash from the error message. H5P core must fit to the Lumi version: take the commits from `scripts/install.sh` of
h5p-nodejs-library.

## Fixtures

`tests/content/<name>/` has `content.json` and `steps.json`:

```jsonc
{
    "shows": "What the fixture is for",
    "format": "1.1",            // the version whose format the content has
    "randomOptions": true,      // optional: only record how many options a dropdown has
    "steps": [
        { "answer": ["went", null] },   // type or choose, null skips a blank, "" clears it
        "check",                        // also: solution, retry, confirm, cancel, reload
        { "focus": 0 },                 // also: open (the (i) button), hint, enter, escape
        { "enter": 1, "text": "ran" }   // type and press Enter without leaving the blank
    ]
}
```

Content is upgraded for newer versions with their own `upgrades.js`, run by H5P core's upgrade code. Older versions can't
play newer formats. `all-fields` has our format (2.20) and every field of it. The 17 fixtures that came with 1.1 have the format 1.0 and stay as they are.

## Recordings

`tests/references/<fixture>/<version>.json` says what the learner and the platform get at the start and after each step:
score, value and mark of each blank, options, feedback, highlights, buttons, saved state, and the xAPI statement
"answered". A step that wasn't possible has `notPossible`, and an exercise that shows nothing has only its errors. The page's clock only moves when the test says so, and
"random" numbers are always the same, so that two runs give the same result. Animations are off, also that of dialogs. H5P
moves the focus into a dialog when its animation ends, so recordings show the focus before that.

- **Adding a fixture:** write both files, run `npm run record -- -g <fixture>`, and read the new recordings. NDLA's versions
  lock blanks after "Check", so let the steps end with a round after "retry".
- **Recording never overwrites a file.** If a recording is wrong because the harness was wrong, delete the file, record
  again, and say so in the commit.
- **When versions disagree,** 1.1.0 is the reference. An idea of another version needs a requirement. See ADR 0008.

## Intended differences

Where our version won't do what the recordings say. Add a line with the requirement when one is found.

| Recorded | Ours | Requirement |
| --- | --- | --- |
| **All versions** | | |
| Special spaces in the right answer cost the point, and a dropdown goes empty (#69) | The answer stays visible and gives the point | REQ-ANS-02 |
| Another case or extra spaces score 0 before the check. If case matters, extra spaces also do after it | The same score before and after, with the point | REQ-ANS-02, REQ-SCO-01 |
| A blank without a correct answer is skipped, and later answers shift to the gap before, if there are more gaps than answers | Each answer goes to the gap it was written for, unless the last answer would then have none. The gap without an answer isn't shown | REQ-EDT-04, REQ-CNT-01 |
| "Stop!! \_\_\_ Go!!" is a passage with underscores as text, and later answers shift | If the gaps don't fit the answers, but there are entries for all gaps, the gap in it counts. It stays a passage. Otherwise the same as before, with two underscores | REQ-EDT-04 |
| A slash at the start or end of the right answer gives the point for an empty blank | It doesn't | REQ-ANS-03 |
| If a blank has two wrong answers without text, only the first one counts, also if it has no feedback | The first one with feedback or a highlight | REQ-FBK-04 |
| An answer of only spaces counts as an answer, and is marked as wrong | To decide in S4 | REQ-CHK-01, REQ-SOL-02 |
| With accepted typos, a wrong answer close to the right one is marked as wrong, but gives the point | To decide in S4: marked as wrong, but the point? | REQ-ANS-04 |
| In a dropdown, an option that differs from the right one only in case gives the point | To decide in S4: keep the point for old content? | REQ-ANS-05 |
| In a dropdown, the same option can appear twice | Once | REQ-ANS-05 |
| With auto-check, the score appears after the first blank | When all blanks are filled | REQ-CHK-02 |
| With auto-check, coming back shows result and "Retry" although blanks are empty | Only when all blanks are filled | REQ-CHK-02 |
| The (i) button disappears once the feedback was opened | It stays as long as the answer is wrong | REQ-FBK-02 |
| Entering a dropdown after the check removes its mark, and its feedback doesn't open again | The mark stays until the answer changes, and the feedback opens | REQ-CHK-01, REQ-FBK-02 |
| A passage stays highlighted when other feedback opens | Only the passage of the open message | REQ-HLT-01 |
| Passages over 40 characters are ignored | The same for old content, `!!` stays visible there. Any length in new content | REQ-HLT-02 |
| Overlapping tags at the edge of a passage change the formatting of what follows | Only the passage is marked | REQ-HLT-02 |
| Snippets are replaced once. Some texts stop the exercise or get lost, and a list loses its tag | Every time, and with any text | REQ-CNT-02 |
| `@rule_long` can become the snippet "rule" and "_long" | The longest name that fits | REQ-CNT-02 |
| Snippets in addresses of links are replaced | Only in text | REQ-CNT-02 |
| HTML in a hint is shown as formatting, if the server let it through | It is shown as text, because a hint is a plain text in `semantics.json`. Snippets keep their formatting | Rule in `AGENTS.md` |
| `@score` and `@total` are replaced once | Every time | REQ-FBK-05 |
| The score bar has no text for screen readers if blanks are empty | It always has | REQ-FBK-05 |
| HTML that a learner types gets into the page | It is shown as text | Rule in `AGENTS.md` |
| Enter in the last blank stays there | It moves to "Check" | REQ-KEY-02 |
| Coming back sends "answered" again with auto-check | Nothing is sent | REQ-SCO-02 |
| With auto-check, Enter on a right answer sends "answered" twice | Once | REQ-SCO-02 |
| Ten or more underscores in the task count as a blank in reports | They don't | REQ-SCO-02 |
| **1.1 and 1.2** | | |
| The (i) button exists only in dropdowns | In every mode | REQ-FBK-02 |
| "Show solution" is hidden without a reason while blanks are empty | A message says why | REQ-SOL-02 |
| The solution gives points after coming back | It doesn't | REQ-SCO-01 |
| The solution replaces the learner's wrong answer | It appears next to it, as in 1.4 | REQ-SOL-01 |
| Hints can't be used at solved blanks and with the solution | They can, as in 1.4 | REQ-FBK-03 |
| An exercise without blanks is empty and has a "Check" button | It shows a message, as in 1.4 | REQ-CNT-01 |
| The label of the hint can't be translated | It can | REQ-L10N-01 |
| 1.1: with auto-check, "answered" is sent after each blank; later versions send it when all blanks are filled | To decide in S4 | REQ-SCO-02 |
| 1.1: the description in xAPI contains the `!!` of highlights | To decide in S4 | REQ-SCO-02 |
| **1.4 and 1.5** | | |
| Empty blanks are marked as wrong | They stay unmarked | REQ-CHK-01 |
| Dropdowns can be changed although the other blanks are locked | All are locked | REQ-CHK-03 |
| Coming back unlocks the blanks | They stay locked | REQ-CHK-03 |
| With auto-check, coming back marks empty blanks as wrong and locks them | The learner can go on | REQ-CHK-03, REQ-STA-01 |
| With auto-check, a space already checks the answer | Only leaving the blank or Enter does | REQ-CHK-02 |
| "Show solution" is offered although blanks are empty and an answer is required | The same if the exercise is locked. Otherwise a message says why not | REQ-CHK-03, REQ-SOL-02 |
| Only the first answer marked as correct counts, so such content scores higher with us | All do | REQ-ANS-03 |
| Enter doesn't move on, and Escape doesn't put the learner back | Both work | REQ-KEY-02, REQ-FBK-01 |
| 1.4: answers in dropdowns are lost when the learner comes back | They are restored | REQ-STA-01 |
| 1.5: xAPI doesn't contain the other correct answers | It does | REQ-SCO-02 |
| 1.5: several options can be chosen in one blank | Such a blank can't be filled in and doesn't count yet, so there are fewer points | REQ-ANS-06 |
| Formatting in a passage is shown as tags | It is formatted | REQ-HLT-02 |
| Content from 1.1 that NDLA upgraded has no setting for the order, so the correct option comes first | Random order, as in 1.1 | REQ-ANS-05 |

## Real packages

`npm run test:real -- <folder>` plays `.h5p` files with Advanced Blanks in the version they came with and in all others,
and lists the differences. It knows the formats 1.0 to 1.2 and names other packages. Use it with the private repository `h5p-content-fixtures`. The details go to `out/real`, which
Git ignores. Nothing of the packages may be committed.

Result with its ten packages, all from 1.0.1 (2027-01-01): 1.0.1, 1.1.0 and 1.2.7 do the same in all of them. 1.4.0 and
1.5.1 give the same points for the same answers, with two exceptions: 1.4 forgets the answers in dropdowns when the learner
comes back, and a space can mix up the words with auto-check (defects 19 and 21).

`test:real` also compares what our code reads with what 1.1.0 shows. In S3 all ten were read the same (2027-01-01).

In 1.0.1 asking for the score is the same as pressing "Check". Play it with `askForScore: false`.

## To describe

- Testing the new player and editor (S6, S8)
