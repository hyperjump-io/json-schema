# Design

How `@hyperjump/json-schema` is designed. It's built on
[`@hyperjump/browser`](https://github.com/hyperjump-io/browser) v2 and
[unified](https://unifiedjs.com/). These documents record what was
decided, why, and what was rejected. The `.d.ts` files in `src/` are the
source of truth for the API. User documentation is in
[`website/`](../website/README.md).

## Goals

- Optimized for the JSON Schema v1 dialect, but capable of supporting
  draft-04 and later.
- Everything is per instance (see
  [No global state](principles/no-global-state.md)).
- Built on unified so schema documents and instances can be ASTs with
  positions. The language server is a first-class use case.

## How it's organized

- [Principles](principles/README.md): the rules decisions are made by
- [Style](style/README.md): how code is laid out
- Specs, the contracts other code builds on:
  [the kernel](specs/kernel/README.md),
  [keywords](specs/keyword/README.md), and
  [the schema AST](specs/schema-ast.md)
- [Benchmarks](benchmarks/README.md) and
  [bundle size](benchmarks/bundle-size.md)

## Components

- [Architecture](architecture.md): the pipeline, a code map, the
  validate plugin, and the CLI
- [The API as functions](components/api/README.md)
  - [Public API](components/api/public-api.md)
  - [JSON Schema as a media type](components/api/json-schema-media-type.md):
    the definitions on the media type plugin, and registries in browser
- [Dialects](components/dialects/README.md)
  - [Vocabularies](components/dialects/vocabularies.md)
  - [Dialects from meta-schemas](components/dialects/from-meta-schemas.md)
- [Formats](components/formats.md)
- [Built-in dialects](components/built-in-dialects/README.md)
  - [Built-in keywords](components/built-in-dialects/built-in-keywords.md)
  - [draft-04, draft-06, and draft-07](components/built-in-dialects/draft-04-06-07.md)
  - [OpenAPI](components/built-in-dialects/README.md#openapi): a package of
    its own, [`@hyperjump/openapi`](https://github.com/hyperjump-io/openapi/blob/main/design/README.md)
- [Schema validation](components/schema-validation.md)
- [Schema types](components/schema-types.md): checking schemas written in
  TypeScript
- [Sessions](components/sessions/README.md)
- [Registries](components/registries/README.md)
- [Validation API](components/validation-api/README.md)
  - [Annotations](components/validation-api/annotations.md)
- [Compile and evaluate](components/kernel/README.md)
  - [Evaluators](components/kernel/evaluators.md)
  - [Optimizations](components/kernel/optimizations/README.md)
  - [Evaluation state](components/kernel/evaluation-state.md)
  - [Plugins](components/kernel/plugins.md)
  - [Output formats](components/kernel/output-formats.md)
  - [Implication and exclusion](components/kernel/implies.md)
- [Bundling](components/bundling.md)
- [Identifiers](components/identifiers.md)
- [Referenced schemas](components/referenced-schemas.md)
- [Local paths in messages and output](components/file-uris.md)
- Linting, built on unified for its ecosystem: rules that are plugins,
  configured per project, with presets, like remark-lint
  - [Validity and lint](components/lint/validity.md)
  - [Rules](components/lint/rules.md)
  - [Configuration comments](components/lint/configuration-comments.md)
  - [Other schemas](components/lint/other-schemas.md)
  - [Linting from code](components/lint/lint-api.md)
  - [What a keyword group does](components/lint/effect.md)
  - [Schema groups](components/lint/schema-groups.md)
  - [Redundant, covered, and exclusive schemas](components/lint/redundant-schemas.md)
  - [Linting instances](components/lint/instances.md)
  - [Portable patterns](components/lint/patterns.md)
- [Testing](components/testing.md)
- [Internationalization](components/i18n.md): which messages can be
  translated, and what the rest would take
- [Browser v2](components/browser-v2.md): what this relies on from browser
