# 5. Own ProseMirror editor

Date: 2027-01-01

Status: proposed (until the spike P4.1 succeeds)

## Context

Current H5P versions bring CKEditor 5, older ones CKEditor 4. The build belongs to the platform, so we can't
rely on its version or parts. Blanks need their own inline elements with data.

## Decision

Bundle an editor based on ProseMirror (Tiptap) in our widget, with Preact for the popovers.

## Alternatives

- A plugin for H5P's CKEditor: looks the same as other fields and is smaller, but depends on the platform.
  Function plugins are possible (H5P uses one itself). Not tested.

## Consequences

- A larger editor bundle, and a toolbar that we have to build ourselves. Learners don't load it.
- We must keep all formatting that the current field allows, including tables and fonts.
