# Built-in dialects

Each dialect's module exports its dialect (`v1Dialect`,
`draft202012Dialect`, …), carrying the keyword and format definitions it
uses. The media types have only the dialects in the options, plus
`$schema` and the unknown keyword.

- `jsonSchemaConfig` registers each definition a dialect brings that
  isn't registered yet, after the options' `keywords` and `formats`, so a
  keyword replaced through the options stays replaced in any order.
  Dialects are stored with URIs, the form everything that reads them
  uses.
- Each dialect imports every definition it uses and names its own
  formats. A dialect is read on its own, and a shared list would hide what
  each one uses.
- Rejected: presets like `addV1(config)`, or a preset value
  (`{ dialect, keywords, formats }`), with a list of the definitions a
  dialect uses. Dialects carry their definitions, so there are no setup
  functions (see [Dialects](../dialects/README.md#the-options)). Unified
  pipelines don't need them either: a plugin's `this` is the processor,
  and a pipeline that needs dialects gets a session whose config has
  them.
- Rejected: v1 in every config, so keyword schemas could be written in
  v1.
- Rejected: adding v1's unfinished proposals with `extendDialect` as a
  reminder.
- Formats that need Unicode data aren't in any dialect. A dialect names
  them by URI, and they're supported only when `fullFormats` is in the
  options.
- The built-in dialects, their definitions, and `liteFormats` and
  `fullFormats` are frozen (`deepFreeze`) and typed readonly. Every config
  in a process shares them, so a change would reach other modules'
  configs, even existing ones: global state (see
  [No global state](../../principles/no-global-state.md)). `extendDialect`
  is how to change one. Rejected: leaving them mutable, because freezing
  them after the first release would break code that changes them.

## Meta-schemas

- The official meta-schemas aren't included. Identifying, resolving, and
  validating schemas don't need them, because each dialect is in the
  config and schemas are validated keyword by keyword. Compiling one, or a
  schema that references one, retrieves it like any other schema.

## OpenAPI

- OpenAPI is
  [`@hyperjump/openapi`](https://github.com/hyperjump-io/openapi/blob/main/design/README.md):
  its dialects, Schema Objects in OpenAPI documents, and its lint rules and
  presets. They're one feature: the document resolver decides Schema
  Objects' dialect, the discriminator's rules read component names, and
  bundling needs both. A package of its own keeps OpenAPI's releases and
  dated meta-schemas from releasing this one, and tests that the public
  API is enough (see
  [Public API](../api/public-api.md#for-other-packages)). Rejected: the
  dialects built in and the documents in a package, which splits OpenAPI
  across two repositories.

## Contents

- [Built-in keywords](built-in-keywords.md)
- [2020-12](draft-2020-12.md)
- [2019-09](draft-2019-09.md)
- [draft-04, draft-06, and draft-07](draft-04-06-07.md)
