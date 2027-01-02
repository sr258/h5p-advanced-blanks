# Content format

Version 2.20. Decisions: [ADR 0002](../decisions/0002-content-format.md), [ADR 0009](../decisions/0009-reading-old-content.md).
Based on NDLA 1.5.1. Types: `packages/core/src/format.ts`. Form: `packages/player/semantics.json`. An example with every
field: `tests/content/all-fields`.

```jsonc
{
  "media": { "type": {}, "disableImageZooming": false },
  "content": {
    "task": "<p>Fill in the missing words.</p>",
    "blanksText": "<p>Yesterday she <mark>has</mark> ___ home.</p>",
    "blanksList": [
      {
        "mode": "global",              // global | typing | typingNumber | selection | selectionMultiple
        "hint": "Past tense",          // ours: NDLA stores it at the correct answer
        "hintHighlight": -1,           // ours, optional: passage that is shown with the hint
        "tolerance": 0.5,              // ours, optional: only for typingNumber
        "alternativesList": [
          { "text": "went", "isCorrect": true },
          { "text": "travelled", "isCorrect": true },   // ours: several correct answers in every mode
          {
            "text": "goed",            // without text: any other answer
            "isCorrect": false,
            "optionsIncorrect": {
              "incorrectAnswerFeedback": "<p>Irregular verb!</p>",
              "showHighlight": true,
              "highlight": -1          // ours: a number without a limit
            }
          }
        ]
      }
    ]
  },
  "snippets": [{ "snippetName": "irregular", "snippetText": "<p>…</p>" }],
  "behaviour": {
    "mode": "typing",
    "selectionSettings": { "selectAlternatives": "alternatives", "randomAnswers": true, "selectAlternativeRestriction": 5 },
    "typingSettings": { "spellingErrorBehaviour": "mistake", "caseSensitive": false },
    "afterCheck": "correct",           // ours: correct | lock
    "onlyFirstAnswerCounts": false,    // ours
    "hideRetryAfterFullScore": false   // ours
    // and the switches of 1.1
  }
}
```

## Rules

- **Gaps:** the n-th group of three or more underscores belongs to the n-th entry of `blanksList`. The editor always
  writes both together. An entry without a correct answer keeps its place.
- **Passages** are `<mark>`, without attributes. `!!` has no meaning.
  - Tags must not overlap, so a passage can consist of several marks. Marks with nothing but tags between them are one
    passage. Marks in neighbouring blocks are, too, if there is only white space between them.
  - An empty `<mark></mark>` between two marks makes them two passages. Write it whenever two passages would touch.
- **`highlight`** counts from the blank: `-1` is the nearest passage that starts before it, `1` the first one after.
- **`text`** is taken literally. `/` has no meaning. Spaces stay as the author wrote them and are cleaned when reading.
- **Order matters:** the first correct answer is shown as the solution, and the first wrong answer that fits counts.
- **Plain texts** (`text`, `hint`, `snippetName`) have special characters as HTML, such as `&amp;`. H5P does that.
- **`afterCheck`** must always be written. Content without it is taken for old content.

## Reading

`readContent(params)` in `packages/core` takes content of any version and gives an `Exercise`: the text in parts, the blanks
that count, messages with their snippets, and a list of problems. It never fails. Old content goes through
`upgradeContent` first, which gives our format and is also meant for `upgrades.js` (S10).

Not in `blanks`, but in `problems`: gaps without an answer, entries without a gap or a correct answer, blanks with several
options to choose. The latter leave an `unsupported` part in the text, so that learners can be told there. Also reported: messages whose passage is missing.

`options` of a blank are its answers in the order of the author, for dropdowns with a fixed order. `correctAnswers` of the
exercise are those of all entries, also without a gap: some authors add entries only to have more options. S4 makes the
options of a dropdown from them.

Media aren't changed. H5P's upgrade process updates their versions itself.

## Known input shapes

| Version | `blanksList` entry | What `upgradeContent` does |
| --- | --- | --- |
| 1.0 | Object with `correctAnswerText` | as 1.1; media is not in a group, `disableImageZooming` is in `behaviour` |
| 1.1, 1.2 | Object with `correctAnswerText`, `hint`, `incorrectAnswersList` | splits at `/`; highlight may be a number or a text |
| NDLA 1.4 | Array of alternatives | splits at `/`; moves the hint to the blank; `afterCheck` is `lock` |
| NDLA 1.5 | Object with `alternativesList` | moves the hint to the blank; `afterCheck` is `lock`; **doesn't** split at `/` |
| ours | Object with `alternativesList`, and `afterCheck` | nothing |

In all old versions:

- **`!!passages!!`** become marks, but only those that the old versions found: 1 to 40 characters of HTML in one line. Other
  exclamation marks stay. A passage that is only tags gets a space, because passages are counted.
- **Gaps and answers that don't line up:** the old versions skip entries without a correct answer, and don't see a gap in a
  passage. `upgradeContent` takes the first of these that fits:
  1. As many gaps as answers: nothing changes.
  2. There are entries for all gaps, also those in passages: each answer goes to the gap it was written for, and a passage
     stays around its gap. If there are also answers for all gaps, they follow each other.
  3. The same without the gaps in passages.
  4. As before. That is the case if an answer would have no gap in its own place.

  A gap in a passage that doesn't count gets two underscores, so that it isn't one. If answers follow each other, unused
  entries move behind the last gap, or are left out if they are empty. An empty entry fills each gap that is left over.
  Blanks and problems in the model name the position of an entry in the content that was read. Gaps are counted in the
  upgraded text, where a gap in a passage that stays text isn't one.
- **Empty answers** from a slash at the start or end are left out, and wrong answers with neither text, feedback nor highlight.
- **Missing switches** are off, as the old versions read them. Only the random order is on.
- **Hints:** if several correct answers of NDLA have one, the first is used.

## Open

To decide in S4: saved state (REQ-SCO-03, REQ-STA-01). 1.1 saves a list of answers, one for each blank that it shows. Ours also
needs to know which blanks were marked wrong, and must still read the old list.
