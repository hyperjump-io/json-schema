# Results are plain data

What an operation returns is plain data, complete when it's returned:
no functions, no classes that have to be called to read it, and nothing
filled in on first read.

- Validation errors are plain objects without messages, and messages are
  made where they're reported (see
  [Validation API](../components/validation-api/README.md)).
- An annotator's result doesn't carry a bound `annotation` function.
- Annotations are on each node when evaluation ends, so they work with
  the unified ecosystem. Ids indexed on first ask, or turned into a `Map`
  on first read, would leave them off the nodes until `annotation` read
  them (see [Annotations](../components/validation-api/annotations.md)).
