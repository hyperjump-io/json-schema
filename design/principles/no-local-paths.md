# No local paths in output

Messages and output don't say where files are on the machine. They're
copied into logs, issues, and pages, and a path says who the user is and
how their machine is laid out. This justifies deviating from the spec: an
output format's `absoluteKeywordLocation` for a schema in a file is
relative to the working directory.

- A `file:` URI in a message, error, or output is relative to the working
  directory (see
  [Local paths in messages and output](../components/file-uris.md)), even
  in a message usually about URIs that aren't files. A URI quoted from a
  schema is said as its author wrote it, because it's in the schema
  already.
- A test of a message about a file uses a path in the working directory
  and expects it relative, so a message with the whole path fails.
- Lint rule pages are checked with an `https:` URI, like the site, so a
  test's temporary path can't end up in one.
