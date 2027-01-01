# 4. Editor widget as its own library with its own name

Date: 2027-01-01

Status: accepted

## Context

H5P editor widgets are libraries of their own. NDLA already uses `H5PEditor.AdvancedBlanks` 1.0 and 1.1 for a
different widget. Two libraries with the same name and version overwrite each other on a server.

## Decision

Name it `H5PEditor.AdvancedBlanksWysiwyg`. It handles the whole `content` group, because text and blanks must
change together.

## Alternatives

- The same name with a higher version: both sides would have to agree on numbers.

## Consequences

- Both projects can be installed side by side, apart from the content type itself.
