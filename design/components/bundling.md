# Bundling (`src/bundle/`)

- What a bundle is and its options are in `src/operations/bundle.d.ts`,
  and how it's made is in `src/bundle/bundle.js`'s comments.
- References are found by reading each whole document as written.
  Bundling what compiling loaded would follow any keyword, but misses
  unused definitions, which is what a library of definitions is. Not
  followed: references not to a schema (`toSchema: false`, see
  [schema AST](../specs/schema-ast.md)), `$recursiveRef` and v1's
  `$dynamicRef` (they never leave the document), and custom keywords.
- A resource already in the bundle is looked for across every gathered
  document, which is why bundling keeps its own gathering loop instead of
  browsing with references followed.
- A document is found with `browse` and `reference: "manual"`, so it's
  whole, even if its root is a `$ref`.
- The schema AST serializes back to the original text, so documents are
  embedded with `jsonValue` and nothing is restored.
- `$schema` comes first, because the resolver reads it to know which
  keyword is the `$id`. Rejected: writing another dialect into a
  draft-04–07 bundle anyway, which fails `misplaced-dialect` and
  validates differently elsewhere.
- `id` is named for what it sets, not "base URI", which is what
  references resolve against. Embedded files stay resources, so
  `$dynamicRef`, `#` references, and annotations are the same.
  - An `id` that gives two schemas the same identifier is an error
    before anything is embedded, so it doesn't depend on how definitions
    are named. With UUIDs, nothing else would catch it.
  - An `id` that's different from the identifier the main schema already
    has is an error. Rejected: ignoring it, which is silent (see
    [Mistakes aren't silent](../principles/mistakes-arent-silent.md)),
    and replacing the schema's, which its references were resolved
    against.
  - Without `id`, embedded files get relative identifiers, which are
    resolved against wherever the bundle is (see
    [Schema validation](schema-validation.md)). The bundle has no local
    paths in it and is the same in every checkout. The main schema has no
    identifier, so a reference to its path is an error: it would only be
    found if the bundle was saved under the same name.
  - Rejected: rewriting references into the bundle
    (`#/$defs/address/...`), which makes an embedded file not a resource
    and changes how its references and dynamic anchors resolve.
- A schema given as a value without `$id` isn't written with its
  per-call `urn:uuid:` (see
  [Same input, same result](../principles/same-input-same-result.md)).
- A main schema that's only a draft-04–07 `$ref` with nothing to embed is
  returned as it is, because its dialect isn't recorded.
- Meta-schemas aren't bundled: `$schema` isn't a reference, and
  `getDialect` doesn't look in embedded resources (see
  [Dialects from meta-schemas](dialects/from-meta-schemas.md)). One
  that's referenced with `$ref` is, with its `$vocabulary`, because the
  reference uses it as a schema. Rejected: an error, because it wouldn't
  work as a meta-schema in the bundle. That isn't what the reference is
  for, and a custom dialect's meta-schema that references another couldn't be
  bundled.

## Open questions

- **Portable bundles.** A folder of schemas (a tar?) rather than one
  document, so schemas move between machines and implementations (a JS
  frontend and a C# backend) and are restored in one step, straight into
  a registry. Paths would be the retrieval URIs. Unclear: how paths map to
  URIs, whether `$id`-less schemas need a base, and what other
  implementations would need. It's only worth it if they read the same
  format, so it would be agreed with them, not decided here.
