---
name: write-adr
description: Record an architecture decision in docs/decisions. Use when a choice limits later work, was contested, or replaces an earlier decision.
---

# Write a decision record

1. Take the next free number: `docs/decisions/NNNN-short-title.md`.
2. Use this structure, at most one page:

   ```markdown
   # N. Title

   Date: YYYY-MM-DD

   Status: proposed | accepted | replaced by [000N](000N-title.md)

   ## Context
   ## Decision
   ## Alternatives
   ## Consequences
   ```

3. Context holds facts and how they were checked. Mark what is assumed. Consequences include the bad ones.
4. Use `accepted` only if Sebastian agreed. Otherwise use `proposed` and add a 👀 line to the plan.
5. Don't rewrite an accepted decision. Write a new one and mark the old one as replaced.
6. Add it to `docs/decisions/README.md` and run `node scripts/check-docs.mjs`.
