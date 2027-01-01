# 6. Toolchain

Date: 2027-01-01

Status: accepted

## Context

All 58 open Dependabot alerts come from the old build tools. None is in shipped code.

## Decision

npm workspaces, strict TypeScript, Vite, Vitest, Playwright, ESLint, Prettier, Husky and commitlint, close to
h5p-nodejs-library so that one set of habits fits both. The player uses no UI framework.

## Alternatives

- webpack, as most H5P libraries use: more configuration and more dependencies.

## Consequences

- H5P loads plain scripts, so the build must produce single non-module files.
