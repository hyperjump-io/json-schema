# Same input, same result

What an operation produces, and whether it fails, depends only on its
input: not on load order, the time, a random value, or the machine.

- Schemas are lowered one at a time, in the order they're found, so what's
  compiled and what fails is the same every time (see
  [Compile and evaluate](../components/kernel/README.md)).
- Resources with the same URI are checked where they're combined, not
  when a document is loaded, so a document can't make another fail by
  being loaded first (see [Schema AST](../specs/schema-ast.md)).
- A bundle doesn't write a per-call identifier, which made every bundle
  different, or make one up, which two bundles would both claim (see
  [Bundling](../components/bundling.md)).
- Output doesn't say where files are on the machine (see
  [No local paths in output](no-local-paths.md)).
