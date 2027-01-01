---
name: verify-in-lumi
description: See an exercise running in the local Lumi server - play a fixture in an old version, check the result and take pictures, or open its editor. Use to check visible changes, to compare with an old version, or to reproduce a reported problem.
argument-hint: '[fixture] [version]'
---

# Verify in Lumi

`docs/architecture/testing.md` describes the harness, the fixtures and the recordings. Everything runs on this machine;
never use another platform.

1. **Prepare.** `npm run harness:setup`, once for each machine. It needs the network, later runs do nothing.
2. **Choose a fixture** in `tests/content` that shows the behaviour. To reproduce a report, write a new one: a
   `content.json` and a `steps.json` with what the learner does. Keep it only if it shows something new; then run
   `npm run record` and read the recording.
3. **Play it:** `npm run harness:show -- <fixture> <version>`, for example `hints 1.1.0`. It prints score, marks and
   messages after each step and saves a picture of each to `out/pictures/<fixture>-<version>/`.
4. **Look at the pictures**, not only at the text: is something cut off, covered, empty or in the wrong colour?
5. **Try something else by hand,** if needed: start `npm run harness` in the background, wait for the address, and open
   `<address>/fixture/<fixture>/<version>/play` in a browser. For the editor, start with `-- --only <version>` and
   open `.../edit`; otherwise it upgrades the content to the newest version. Stop the server afterwards.
6. **Report** fixture, version, what you expected and what happened, and name the picture.

Real packages from the private fixture repository: `npm run test:real -- <folder>`. Don't copy anything from them into
this repository.
