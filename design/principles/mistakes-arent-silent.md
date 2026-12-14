# Mistakes aren't silent

A mistake in a schema, a document, or a call is reported, and the report
says where it is. Nothing quietly stops working or quietly passes.

- A reference is one because of what it is, not because the resolver
  marked it, so a reference made by hand, in a test or by a tool, can't
  silently stop being one to a schema (see
  [Schema AST](../specs/schema-ast.md)).
- Lint reads the whole document, so a schema with an unknown dialect or a
  misshapen keyword value doesn't stop it quietly (see
  [Linting from code](../components/lint/lint-api.md)).
- A value that can't be parsed doesn't pass in place of what it should
  be checked against: letting a tag that couldn't be parsed pass hid
  errors that don't depend on the tag (724 mutants passed that hadn't).
- A problem in one registry entry is a `SchemaError` on that entry with
  its `origin`, not a plain `Error`, so a tool can show which file to fix.
  A check's messages are placed on the value that's wrong (see
  [Schema validation](../components/schema-validation.md)).
