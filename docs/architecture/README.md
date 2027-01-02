# Architecture overview

Status: target picture. `core` reads content. `player` and `editor` are placeholders.

```mermaid
flowchart LR
    subgraph Browser
        editor[packages/editor<br>H5PEditor widget] --> core
        player[packages/player<br>H5P.AdvancedBlanks] --> core[packages/core<br>no DOM]
        player --> question[H5P.Question, JoubelUI]
        editor --> h5peditor[H5P editor]
    end
    harness[packages/harness<br>Lumi server, Playwright] -. tests .-> Browser
```

| Package | Task | May use |
| --- | --- | --- |
| `core` | Read content of any version, parse, evaluate, score, state, xAPI | nothing with a DOM |
| `player` | H5P library: semantics, languages, upgrades, view | `core`, H5P runtime |
| `editor` | H5P library: editor for the `content` group | `core`, ProseMirror, Preact, H5P editor |
| `harness` | Private: server, fixtures, recordings, e2e, packing | everything; never shipped |

`player` and `editor` are separate H5P libraries. `player` names `editor` in `editorDependencies`.

## Data flow

1. Stored content of any version goes through `readContent` in `core` and becomes one typed model, the `Exercise`. It
   also lists problems of the content.
2. The text in it is HTML in parts, with the numbers of the blanks between them and marks around the highlights.
3. The view sends input to `core` and draws the returned state. It makes no decisions about correctness.
4. Reading functions such as `getScore` only read.

## Pages

- [Content format](content-format.md)
- [Player](player.md) (stub)
- [Editor](editor.md) (stub)
- [Testing](testing.md) (stub)

## Terms

| Term | Meaning |
| --- | --- |
| Blank | A gap in the text |
| Answer | A text the author entered for a blank, correct or wrong |
| Highlight | A passage that is emphasised when certain feedback opens |
| Snippet | Reusable text, inserted with `@name` |
| Container | Content type that embeds others, such as Column |
| Reference | Recorded behaviour of an older version |
