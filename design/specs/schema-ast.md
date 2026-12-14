# Schema AST (`src/schema/schema-ast.d.ts`)

A schema AST is a JSON AST with annotations, and each reference wrapped in
a node of its own. Nothing else is moved, added, or removed, so it
stringifies back to the original document and every node keeps its
position.

- Value nodes are `type: "json"` (data), `"json-schema"` (with
  `dialectUri`), or `"jref-reference"` (with `href`).
- Every property of an object schema has a `keywordUri`. Properties that
  aren't keywords in the dialect get
  `https://json-schema.org/keyword/unknown#<name>`, because tooling needs
  to identify unknown keywords even in dialects that don't allow them.
- A reference to a schema is a `jref-reference` node, browser's
  `JrefReferenceNode`, which browser follows, with the URI it resolves to
  as `href`. It isn't JSON, so it has no `jsonType`, and its one child is
  the JSON it's written as. The JSON type of that child tells the two
  kinds apart (`isReferenceSchema`):
  - A string is a value where a keyword's shape expects a reference, like
    `$ref` since 2019-09, `$dynamicRef`, and `$recursiveRef`. The schema
    it's in is a schema, with its other keywords. Browsing into the
    keyword finds the schema it refers to.
  - An object is a `$ref` in draft-04 through draft-07: a JRef-style
    reference, not a keyword, so it never has a keyword location. Its
    other properties are plain JSON, `definitions` included, and a JSON
    Pointer can't go into it (see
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
- A reference that isn't to a schema is a `jref-reference` node with
  `toSchema: false`. A format with schemas in it can have references of
  its own, like an OpenAPI Reference Object where a Parameter Object is
  expected, and browser follows those too. The resolver never makes one.
  It isn't part of a schema, so what's about schemas leaves it alone:
  - Compiling and bundling don't retrieve its target, and a bundle doesn't
    include it.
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
- A node's `location` is its canonical URI: relative to the schema
  resource that contains it, not the document. A resource's URI, a
  `location`, and a `href` are normalized, so a `href` is the same string
  as the `location` it finds (see
  [Identifiers](../components/identifiers.md)).
- Embedded resources stay in the tree. Each resource gets a
  `JsonSchemaDocumentNode` whose root is the same node object. Every
  resource in a document, the root included, shares one `embedded` map
  with all of them.
- Only a reference from the same document finds an embedded resource, so
  `compile` can't start from one. Browser finds it in the `embedded` of
  the reference's document. A reference is followed from a target
  (`referencedFrom`): its node and the retrieved document. So a
  resource's nodes keep their canonical URIs, and a document can't change
  what a reference in another document finds (see
  [Referenced schemas](../components/referenced-schemas.md)).
- A session can have documents with different resources for a URI, like a
  schema and a document that embeds another schema with its `$id`. Each is
  only found from its own document, so browsing them is fine. What
  combines documents can have only one resource per URI, and checks it
  where it combines them: compiling (see
  [Compile and evaluate](../components/kernel/README.md)) and bundling
  (see [Bundling](../components/bundling.md)). An identical resource (same
  dialect, same JSON) can be in more than one document, like a schema and
  a bundle that includes it.
  - Rejected: a check when a document is added to a session. A document
    would make another fail by being loaded first, even when nothing
    combined them. It also didn't make a compiled schema consistent: a
    document's identical copy of a resource, reached first, had its
    references followed from that document, and the other document's
    were never loaded to be compared.
- What finds a schema keeps the resource it found it in, for what a
  resource has beyond its values, like its dynamic anchors. A node's
  resource isn't looked up from the node.
- Anchors and dynamic anchors are recorded per resource as JSON Pointers.
  2019-09's `$recursiveAnchor: true` is a dynamic anchor named `""`.
  Browser reads a resource's `anchors` to find what a fragment
  identifies, so it works for a resource browser didn't parse, like an
  embedded one or one in a linted tree. Browser doesn't know dynamic
  anchors.
- A fragment that isn't a JSON Pointer is an anchor. If the resource
  doesn't have it, browser throws an error with `cause.code`
  `ERR_ANCHOR_NOT_FOUND`, so it's never read as an invalid pointer.
