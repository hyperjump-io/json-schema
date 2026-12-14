# Schema AST (`src/schema/schema-ast.d.ts`)

The node types and their annotations are in the `.d.ts`. These are the
rules it doesn't state.

- Properties that aren't keywords in the dialect get an unknown keyword
  URI because tooling needs to identify unknown keywords even in dialects
  that don't allow them.
- A reference to a schema is browser's `JrefReferenceNode`, which browser
  follows. It has no `jsonType`. The JSON type of its child tells the two
  kinds apart (`isReferenceSchema`):
  - A string: browsing into the keyword finds the schema it refers to.
  - An object (`$ref` in draft-04 through draft-07) isn't a keyword, so it
    never has a keyword location, and a JSON Pointer can't go into it (see
    [Schema validation](../components/schema-validation.md)).
  - Rejected: a keyword's reference as a `json` node with an `href`.
    Browser didn't know it was a reference, so whatever walked a schema
    found references itself and followed them one at a time.
  - Rejected: a `reference` type of this package's own, as an annotation
    on the node it's written as. Browser makes one reference node for
    every media type, so `browse`, the walks, and unist tooling find all
    of them the same way.
- The resolver annotates the tree in place, except a reference, which is
  a new node in place of what it's written as. So the resolver returns
  the node for each place it resolves, the caller puts it there, and
  `resolveSchemaAt` returns it with its messages.
  - Rejected: making the node into the reference where it is. Deleting its
    `jsonType` and `value` puts it on V8's slow path, and its child would
    be a copy of the node the parser made.
- A reference with `toSchema: false` isn't part of a schema:
  - A bundle doesn't include it.
  - Lint finds its target like any reference's (see
    [Other schemas](../components/lint/other-schemas.md)), and the
    reference rules don't report it. What it has to find, and what's
    allowed next to it, is its format's to say.
  - A reference to a schema can't find it.
  - Rejected: telling them apart by where they are. A 3.0 Schema Object
    that's a `$ref` is a reference to a schema with data around it, like
    a Reference Object to a Parameter.
  - Rejected: marking only the references the resolver makes, like with
    their dialect. A reference made by hand, in a test or by a tool,
    would silently stop being one to a schema.
  - Rejected: a node type of its own. Browser follows `jref-reference`
    nodes, and a format's reference finds its target the way a schema's
    does.
- A `href` is the same string as the `location` it finds (see
  [Identifiers](../components/identifiers.md)).
- Only a reference from the same document finds an embedded resource, so
  `compile` can't start from one. Browser finds it in the `embedded` of
  the reference's document. A reference is followed from a target
  (`referencedFrom`): its node and the retrieved document. So a
  resource's nodes keep their canonical URIs, and a document can't change
  what a reference in another document finds (see
  [Referenced schemas](../components/referenced-schemas.md)).
- A session can have documents with different resources for a URI. Each
  is only found from its own document. What combines documents can have
  only one resource per URI, and checks it where it combines them:
  compiling (see [Compile and evaluate](../components/kernel/README.md))
  and bundling (see [Bundling](../components/bundling.md)). An identical
  resource (same dialect, same JSON) can be in more than one document.
  - Rejected: a check when a document is added to a session. A document
    would make another fail by being loaded first, even when nothing
    combined them. It also didn't make a compiled schema consistent: a
    document's identical copy of a resource, reached first, had its
    references followed from that document, and the other document's
    were never loaded to be compared.
- What finds a schema keeps the resource it found it in, for what a
  resource has beyond its values, like its dynamic anchors. A node's
  resource isn't looked up from the node.
- Browser reads a resource's `anchors` to find what a fragment
  identifies, so it works for a resource browser didn't parse, like an
  embedded one or one in a linted tree. Browser doesn't know dynamic
  anchors.
- A fragment that isn't a JSON Pointer is an anchor. If the resource
  doesn't have it, browser throws an error with `cause.code`
  `ERR_ANCHOR_NOT_FOUND`, so it's never read as an invalid pointer.
