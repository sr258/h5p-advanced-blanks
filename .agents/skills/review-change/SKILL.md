---
name: review-change
description: Review a branch or pull request of this repository for content compatibility, correctness, accessibility and test coverage, and report the findings. Never merges or pushes.
argument-hint: '<PR number | branch>'
---

# Review a change

Review what the user named, otherwise the current branch against `main`. Report in the chat; post to
GitHub only if asked. Never merge, approve or push. Don't change the working tree if it isn't clean.

Read `AGENTS.md` and the changed files in full, not only the diff. Confirm a problem in the code before
you report it; otherwise call it a question.

Check in this order:

1. **Content compatibility.** Does content from 1.0, 1.1, 1.2, 1.4 and 1.5 still load and score the same?
   Were recorded references changed, and is each difference explained? Is saved learner state still readable?
2. **Requirements.** Which ids does it touch? Are all their acceptance criteria met and tested?
3. **Correctness.** Several instances on one page, empty and missing fields, missing side effects in the
   question contract, leftover listeners.
4. **Security.** Learner input as HTML; author HTML beyond what the semantics allow.
5. **Accessibility.** Keyboard, focus, names and status messages, not colour alone.
6. **Tests.** Would they fail without the change? Is every error case covered?
7. **Scope and docs.** Unrelated changes, outdated docs, plan icons that claim too much, missing ADR.

Output: verdict (ready, needs changes, needs discussion), then blocking findings, other findings and
questions, each with `file:line`, what goes wrong, and for whom. Leave out empty sections.
