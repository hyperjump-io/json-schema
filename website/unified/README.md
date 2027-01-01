# Using unified

[unified](https://unifiedjs.com/) is a plugin-based framework for
processing text as syntax trees. Tools like remark, which processes
markdown, are built on it. This library has unified plugins for JSON and
JSON Schema, so you can build your own tools that validate and lint JSON
files and report every problem at its line and column.

The examples in this section use `unified`, `vfile`, and `vfile-reporter`,
which you install along with this library:

```bash
npm install unified vfile vfile-reporter
```

They also use the `config` and the `registry` with the person schema from
[Getting started](../getting-started.md#create-a-config).

A pipeline starts with `rejsonParse` from `@hyperjump/browser`, which
parses JSON text into a JSON AST. The parser is error-tolerant: with
`accept: "recovered"`, a file is still processed as long as the parser
could recover from its syntax errors, such as a trailing comma. You then
see those syntax errors as warnings.

| Plugin | From | Description |
| --- | --- | --- |
| `rejsonParse` | `@hyperjump/browser` | Parses JSON text into a JSON AST |
| `jsonSchemaValidate` | `@hyperjump/json-schema` | Validates the JSON against a compiled schema |
| `jsonSchemaResolve` | `@hyperjump/json-schema` | Turns the JSON AST of a schema into a schema AST and reports its problems |
| Lint rules and presets | `@hyperjump/json-schema/lint/...` | Lint a schema AST |
| `rejsonStringify` | `@hyperjump/browser` | Turns the tree back into JSON text |

The plugins add problems to the file as
[vfile](https://github.com/vfile/vfile) messages, so any unified reporter,
such as [`vfile-reporter`](https://github.com/vfile/vfile-reporter), can
print them.

- [Validating JSON files](validating-json-files.md)
- [Linting in a pipeline](linting-in-a-pipeline.md)
- [Reporting errors](reporting-errors.md)
