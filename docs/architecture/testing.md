# Testing

Status: stub, to be completed in P0. Commands are in [AGENTS.md](../../AGENTS.md). Decision: [ADR 0007](../decisions/0007-lumi-test-harness.md).

| Level | What | Tool |
| --- | --- | --- |
| Unit | `core`: every rule in the requirements | Vitest |
| Recorded references | Same results as 1.1.0, 1.2.7, 1.4.0, 1.5.1 | Vitest, Playwright |
| Upgrade | `upgrades.js` run by H5P core's JavaScript | Vitest |
| End to end | Player and editor in a Lumi server | Playwright |
| Accessibility | Every state of a blank | axe, plus manual checks |

Test titles start with the requirement id. `npm run check:requirements` runs the tests to get their titles,
so ids from `it.each` count and skipped tests don't. Playwright tests have to be added to it in P0.1. Real packages from the private fixture repository run locally only.

## To describe

- Starting the harness; adding a fixture; how references are recorded and when they may change
