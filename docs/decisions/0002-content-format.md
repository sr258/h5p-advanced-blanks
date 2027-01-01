# 2. Build on NDLA's 1.5 content format

Date: 2027-01-01

Status: accepted

## Context

1.1 stores one correct answer text and a list of wrong ones, splits at `/`, and has one mode for all blanks.
NDLA 1.5.1 (unmerged branch) stores a mode and one list of answers per blank. That covers mixed modes, numbers
and slashes.

## Decision

Use the 1.5.1 structure with three changes: several correct answers in every mode, the hint at the blank, and a
tolerance for numbers. Blanks stay marked by underscores in the text, because servers remove custom HTML
attributes. Don't coordinate with NDLA for now; Sebastian wants to see first how it works out.

## Alternatives

- Keep the 1.1 format with extra fields: it would grow by every feature NDLA's format already has.
- An own format: a fourth one, without a benefit.

## Consequences

- All older content must be converted; the normaliser does it in one place.
- H5P Group's 1.2.7 can't open new content.
- NDLA can change its format at any time. Our format is then a relative, not the same.
