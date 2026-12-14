# Local paths in messages and output

A `file:` URI in a message, error, or output says where files are on the
machine, wherever it ends up: a CI log, an issue, a docs page, an error
reporter. So everywhere one leaves the library as text or output, it's
said relative to the working directory, with browser's `relativeFileUrl`
(see [No local paths in output](../principles/no-local-paths.md)).
Browser's errors do the same (see its
[Local paths in errors](https://github.com/hyperjump-io/browser/blob/v2/design/components/file-uris.md)),
and the library exports it too, for output formats and plugins.

- It's always the working directory, the base browser resolves relative
  URLs against, so a message reads the same whichever file it's on, and
  an output doesn't depend on where evaluation started.
- BASIC and DETAILED do it when the output is made, for the errors kept.
- Only `file:` URIs change. Other URIs are public identifiers, and the
  spec says `absoluteKeywordLocation` is absolute, so this is as small a
  deviation as it can be.
- Only a document's location can be a `file:` URI. An identifier,
  reference, or `$schema` written as one is an error (see
  [Schema validation](schema-validation.md)), quoted as written, like any
  URI quoted from a schema, because it's in the schema already. Rejected:
  quoting it relative to the working directory.
- URIs that usually aren't files, like a dialect's or a handle, still go
  through `relativeFileUrl`, so one that is can't leak.
- Messages are made from the URIs, not rewritten afterwards.
- A problem whose message is a thrown error's gets that error's cause as
  its cause, not the error, which would say it again.
- `reference-without-target` has no cause: a missing schema is a
  finding, not a failure.
- A stack trace still says where the library is installed, so the CLI
  prints causes without them.
- A bundle of files is identified by its `id` option (see
  [Bundling](bundling.md)).
- A serialized kernel's `file:` URIs are relative to its entry's
  document, so it can be restored wherever the files move (see
  [Compile and evaluate](kernel/README.md)).
- The exact URI stays on a property where code needs it, like the `url`
  of browser's errors. `SchemaMessage.uri` and a `VFileMessage`'s `file`
  stay absolute, because they identify the document for code.

Rejected:

- Relative to the file a message is on, or the schema being validated. A
  message would read differently depending on its file, and every place
  that makes one would need its own base.
- Absolute URIs in thrown errors, so callers know exactly what failed. A
  thrown error becomes a cause, and causes are reported. Code that needs
  the URI has it on a property.
- Relativizing in the CLI's reporter. Messages reach more than the CLI:
  the language server, `lint(uri)`, and code that logs
  `outputErrorMessage`.
- Rewriting every `file:` URI in message text. Which part is a URI isn't
  known. The places that make messages know.
