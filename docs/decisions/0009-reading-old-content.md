# 9. Passages as marks, and repair only what was broken

Date: 2027-01-01

Status: accepted

## Context

- `!!` is a mark for passages and normal punctuation. 1.1 tells them apart by a limit of 40 characters, which authors want to
  get rid of (REQ-HLT-02).
- Old versions skip entries without a correct answer and gaps between exclamation marks. Later answers then shift to
  other gaps (defects 2 and 15). But some exercises only work because an unused empty entry is skipped
  (fixture `missing-answer-unused`).
- Lumi keeps `<mark>`, also an empty one, if `semantics.json` lists it, and removes its attributes (tested). H5P's PHP code
  checks tags in the same way (read, not run).

## Decision

- Passages are stored as `<mark>`. An empty mark separates two that touch. Positions stay relative to the blank, as in NDLA's
  format.
- Old content is read as before if that leaves as many gaps as answers. Otherwise each answer goes to the gap it was written
  for (Sebastian, 2027-01-01). If the last answer would have no gap then, the answers follow each other as before.
- `behaviour.afterCheck` is always written. It tells our content from that of NDLA 1.5, which looks the same otherwise.

## Alternatives

- Keep `!!`: new text with exclamation marks would need invisible characters to escape them.
- An id for each passage: servers remove attributes, and there is no other place in the text.
- Read all old content as before: simplest, but broken exercises stay broken.
- Entries always keep their place: breaks exercises that work today.

## Consequences

- Broken exercises can have more points after the upgrade than before.
- NDLA's versions can't show our passages. They can't open our content anyway.
- Whoever writes content in our format by other means must set `afterCheck`.
- The editor must write the empty mark where two passages touch (S9).
