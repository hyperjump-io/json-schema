# Referenced schemas

What a reference refers to is found by browser's `browse`, from the
reference's target, which has the document it's in. Compiling follows
what it finds. Linting doesn't.

- A reference is a `jref-reference` node (see
  [Schema AST](../specs/schema-ast.md)), so browser follows it, whether
  it's a keyword's value or a schema that's a reference.
- Compiling reads a schema through targets (see
  [Compile and evaluate](kernel/README.md)), so a reference it reaches is
  a target, followed with `browse` and `referencedFrom`. That finds what
  the document embeds before retrieving anything, and follows chains of
  references to a value, with browser's `ERR_REFERENCE_CYCLE`. What's
  found is a target with its document, where its own references are
  followed from.
- A schema's resource is the one in its document's `embedded` with its
  location's URI. Every resource of a document shares one `embedded`, so
  a message can name the document a resource came from.
- Linting finds a reference with `findSchema` (`src/lint/find-schema.js`),
  `browse` with `reference: "manual"`, so lint reports on references as
  written. What's found has the whole document it's in.
  - A linted tree can be one the session didn't retrieve, like an
    editor's. Browser's functions take the tree where they take a target,
    and find what it embeds as for a retrieved document.
- What isn't a schema is an error with `cause.code` `ERR_NOT_A_SCHEMA`.
  For linting, that's what the reference finds. For compiling, it's only
  where references end, so a reference can pass through a document that
  isn't a schema, like JRef. Only what's compiled has to be a schema.
- Bundling gathers whole documents (see [Bundling](bundling.md)).

Rejected:

- A `referencedSchema(session, uri, embedded)` for linting. It rewrote
  how browser follows a reference, because browser couldn't follow one
  from a document it didn't retrieve, and a reference in another document
  found what the linted tree embeds.
- A target made from a node. Reading a schema through targets gives each
  one as a target.
- A `followedSchema(session, uri, from)` for compiling: two lookups for
  what `browse` had when it found the node, and compiling kept its own
  record of which document each schema came from. A target has both.
- This package keeping a lookup of the document a node is in. The
  session kept every resource by URI for it and walked a location's
  pointer in each resource with the URI.
- `browse` returning a node, plus `documentOf(session, node)`. Every
  caller that wanted a document looked it up from the root, and the
  lookup could fail. A target has its document.
- A node that refers to its document. Simplest, but unist ASTs are
  JSON-serializable, and such a tree is cyclic.
- Bundling by following references. A reference is looked for in every
  gathered document, and only whole documents are embedded (see
  [Bundling](bundling.md)).
