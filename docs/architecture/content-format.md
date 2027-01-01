# Content format

Status: draft. Decision: [ADR 0002](../decisions/0002-content-format.md). Based on NDLA 1.5.1.

```jsonc
{
  "media": { "type": {}, "disableImageZooming": false },
  "content": {
    "task": "<p>Fill in the missing words.</p>",
    "blanksText": "<p>Yesterday she !!has!! _____ home.</p>",
    "blanksList": [
      {
        "mode": "global",              // global | typing | typingNumber | selection | selectionMultiple
        "hint": "Past tense",          // ours: NDLA stores it at the correct answer
        "tolerance": 0,                // ours: only for typingNumber
        "alternativesList": [
          { "text": "went", "isCorrect": true },
          { "text": "travelled", "isCorrect": true },   // ours: several correct answers in every mode
          {
            "text": "goed",
            "isCorrect": false,
            "optionsIncorrect": {
              "incorrectAnswerFeedback": "<p>Irregular verb!</p>",
              "showHighlight": true,
              "highlight": "-1"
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
    "typingSettings": { "spellingErrorBehaviour": "mistake", "caseSensitive": false }
  }
}
```

## Rules

- The n-th group of three or more underscores belongs to the n-th entry of `blanksList`. The editor always
  writes both together. An entry without a correct answer still keeps its place.
- `!!text!!` marks a highlight. `highlight` counts from the blank: `-1` is the nearest before, `1` after.
- `text` is taken literally. `/` has no meaning.
- Order matters: the first correct answer is the one shown as solution.

## Known input shapes

| Version | `blanksList` entry | To convert |
| --- | --- | --- |
| 1.0 | Object with `correctAnswerText` | as 1.1; media is not in a group, `disableImageZooming` is in `behaviour` |
| 1.1, 1.2 | Object with `correctAnswerText`, `hint`, `incorrectAnswersList` | split at `/`; highlight may be a number |
| NDLA 1.4 | Array of alternatives | split at `/`; move hint to the blank |
| NDLA 1.5 | Object with `alternativesList` | move hint to the blank; **don't** split at `/` |
| ours | Object with `alternativesList` | nothing |

## Open

To decide in S3, with the `change-content-format` skill:

- Highlights at any distance (REQ-HLT-02): `highlight` is a select with the values -3 to 3, and servers check
  selects against their options.
- Highlights of any length (REQ-HLT-02): `!!` is also normal punctuation. 1.1 takes it as a mark only around 1 to 40
  characters, so "Stop!! … Go!!" in old content must not become a highlight.
- Gaps between exclamation marks: in "Stop!! _____ Go!!" the old versions take the gap as part of a passage, so it is no
  gap and later answers shift. Should old content keep that (fixture `exclamation-marks`)?
- Special spaces (REQ-ANS-02, #69): which ones count as a normal space, and are stored answers changed or only compared
  differently?
- A blank without a correct answer: the old versions skip it, so later answers shift (fixture `missing-answer`). If it keeps
  its place, as the rules above say, such content scores differently, and saved answers don't fit. Which one for old content?
- A slash at the start or end of an old answer gives an empty correct answer. Dropping it costs the point for an empty blank
  (fixture `slash-at-the-end`).
- A highlight for the hint (REQ-HLT-01): new optional fields at the blank.
- "Only the first answer counts" (REQ-SCO-03): new optional field in `behaviour`, off if missing.
- Correct or lock after "Check" (REQ-CHK-03): new optional field in `behaviour`. If it is missing, learners can correct;
  the upgrade from 1.4 and 1.5 has to write "locked".
- Saved state (REQ-SCO-03, REQ-STA-01): 1.1 saves a list of answers. Ours also needs to know which blanks were
  marked wrong, and must still read the old list.

Others:

- Does NDLA's version keep our extra fields when it saves? Probably not: unknown fields are dropped.
- Number format of `tolerance`, and which decimal separators are read.
