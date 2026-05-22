# ADR-001: Wiki markdown pipeline

## Status

Accepted

## Context

We need a single read renderer for wiki pages.

## Decision

Use `react-markdown` + `remark-gfm` in `wiki-markdown.ts`.

## Consequences

- View mode never mounts Toast UI
- Saves persist `getMarkdown()` only
