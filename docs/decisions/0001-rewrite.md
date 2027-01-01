# 1. Rewrite instead of repair

Date: 2027-01-01

Status: accepted

## Context

The 1.1 code depends on Ractive 0.8 and webpack 4, has no automated tests, and `npm ci` fails. Views look up
blanks by global ids. NDLA has already replaced Ractive in its fork.

## Decision

Write core, player and editor anew. Use the old code as the reference for behaviour. Reuse NDLA's view, styles
and labels (MIT, with credit) where they fit.

## Alternatives

- Continue NDLA's fork: fastest for the player, but no tests, and no help with the WYSIWYG editor.
- Update dependencies only: fixes the alerts, but none of the wishes.

## Consequences

- Behaviour can get lost. Recordings of the old versions come first (P0).
- More work than an update.
