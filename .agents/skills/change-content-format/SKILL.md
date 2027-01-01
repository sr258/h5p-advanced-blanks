---
name: change-content-format
description: Change semantics.json or the stored content format safely. Use for any new, renamed, moved or removed field, changed default, changed option or tag list.
---

# Change the content format

Authors have content made with five older versions. A mistake here destroys their work.

1. Read `docs/architecture/content-format.md` and ADR 0002. Prefer a new optional field. Removing, renaming
   or changing the meaning of a field needs Sebastian's OK first.
2. Change together, in one change:
   - `content-format.md`
   - the types and the normaliser in `packages/core`
   - `packages/player/semantics.json`
   - `upgrades.js` and the minor version in `library.json`, both in `packages/player`, if stored data has to change
   - all files in `packages/player/language/` (same structure as the semantics)
   - the editor widget, if authors can set the field
3. Remember: an upgrade step runs only if its minor version is higher than the minor version of the old
   content. Never move content to a version with a lower minor number.
4. Add a fixture with the new field and one without it. Test:
   - every older shape still gives the same result
   - running the normaliser twice changes nothing more
   - open and save in the editor loses nothing
   - the Lumi server keeps the new field when saving
5. Say in the report whether content saved now can still be opened by the previous version.
