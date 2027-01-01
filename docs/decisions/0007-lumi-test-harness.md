# 7. Test on Lumi only

Date: 2027-01-01

Status: accepted

## Context

Sebastian maintains h5p-nodejs-library and doesn't want PHP for development. Lumi uses H5P's original browser
code, but has no mass content upgrade (listed in its `WISHLIST.md`).

## Decision

The harness runs on `@lumieducation/h5p-server` and `h5p-express`. Upgrades are tested by running H5P core's own
JavaScript upgrade process directly.

## Consequences

- The Lumi packages are GPL-3: dev dependencies only.
- Differences on PHP platforms are not noticed before the release candidate.
