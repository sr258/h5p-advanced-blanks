---
name: update-translations
description: Sync the files in packages/player/language/ with its semantics.json, add a language, or merge translations from pull requests and forks.
---

# Update translations

The files are in `packages/player/language/`; those of 1.1, to merge from, are in `legacy/language/`.

Language files repeat the structure of `semantics.json` and contain only translatable texts (`label`,
`description`, `placeholder`, `default` of texts, `entity`, labels of options, `important`).
H5P matches them **by position**, so one missing entry shifts everything after it.

1. Update `language/.en.json` from `semantics.json` first.
2. Bring every other file to the same structure. Keep existing translations whose English source is
   unchanged. Put the English text where a translation is missing.
3. Keep placeholders exactly: `@mistake`, `@score`, `@total`, `:num`, `:total`. Keep HTML tags.
4. Translate new texts only into languages you were asked for. List machine translations in the report so
   that a speaker can check them.
5. When merging a pull request or fork, match texts by meaning and not by position, because its semantics
   may differ. Keep the translator's credit in the commit.
6. Validate the JSON and compare the structure of every file with `.en.json`.
