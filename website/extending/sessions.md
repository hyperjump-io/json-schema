# Sessions

A session retrieves and browses schemas. Everything it finds belongs to
it, including the documents it retrieves and the dialects it builds from
meta-schemas. All of it goes away with the session.

Each operation, like `validator` or `bundle`, starts a session of its own.
A session is a `Hyperjump` from
[`@hyperjump/browser`](https://github.com/hyperjump-io/browser/blob/main/website/hyperjump-sessions.md),
made from your configuration. You can start one yourself with
`new Hyperjump(config)` to:

- **Browse schemas** with the
  [`@hyperjump/browser`](https://github.com/hyperjump-io/browser/blob/main/website/README.md)
  functions and [follow references](#following-references) in a tool of
  your own. See [Browsing](#browsing).

```typescript
import { Hyperjump } from "@hyperjump/browser";
import { browse } from "@hyperjump/json-schema";

const session = new Hyperjump({ ...config, registry });

const name = await browse(
  session,
  "https://example.com/person#/properties/name"
);
```

A session takes only a configuration, so for a session with its own
`registry` or `allowRetrieval`, give it a configuration that has them, as
in the example. That replaces the configuration's registry. If the
configuration has one and you want to keep it too, use
`registry: config.registry.concat(mine)`.

A session keeps documents as they were when it first retrieved them, so
start a new session to get changes. Sessions only share an HTTP cache when
their configuration has one, from `httpCache` or in its `stack`. See
[Retrieving less](../guides/retrieval.md#retrieving-less).

## Browsing

Because a session is a `Hyperjump`, you browse schemas with the functions
of
[`@hyperjump/browser`](https://github.com/hyperjump-io/browser/blob/main/website/README.md).
This package exports `browse` too:

| Function | What it does |
| --- | --- |
| `browse(session, uri)` | A target for what a URI identifies: its `node`, and the `document` the node is in. A fragment is an anchor or a JSON Pointer. It follows a draft-04 to draft-07 `$ref`. |
| `browse(session, uri, { reference: "manual" })` | The same, without following a `$ref`, so the target's `document` is always the document at the URI |
| `jrefSelect(session, selector, target)` and the other `jref` functions | Find the values under a target, following references. See browser's [Read values](https://github.com/hyperjump-io/browser/blob/main/website/read-values.md). |
| `getDialect(session, uri)` | A dialect, from the configuration or from a meta-schema the session finds |

A session looks for a schema in the configuration's registry first and
retrieves it only if it isn't there, so `allowRetrieval` doesn't apply to
a schema in a registry.

You don't need a session to look up the dialects, keywords, formats, and
vocabularies in the configuration. They're in the `definitions` of its first
media type, which is JSON Schema, by URI. The URIs of dialects and
vocabularies don't have a fragment, not even an empty one:

```typescript
const { dialects } = config.mediaTypes[0].definitions;
dialects["http://json-schema.org/draft-07/schema"];
```

A dialect that a meta-schema defines isn't there, so use `getDialect` to
find one of those.

You trace a session's requests, watch them, and close it the way you do
any browser session:

```typescript
import { Trace } from "@hyperjump/browser";

const trace = new Trace(session);
```

### What you get isn't always a schema

A reference can lead to any document the session can read, like a JSON
file, or a JRef document if the configuration has `jrefMediaType`. That
means the node of a target from `browse` or a `jref` function might not be
a schema, and its document might not be a schema document. You can check
with `isSchemaNode` and `isSchemaDocument`:

```typescript
import { browse, isSchemaNode } from "@hyperjump/json-schema";

const { node } = await browse(session, "https://example.com/person");
if (isSchemaNode(node)) {
  node.dialectUri; // "https://json-schema.org/draft/2020-12/schema"
}
```

In TypeScript, the type of what you get comes from the session. When the
session is from a configuration you created, a target's node is of one of
the configuration's media types: a schema's node, a JSON node, or another,
like a JRef node if the configuration has `jrefMediaType`. A schema's node
has the `type` `"json-schema"`. But a session that's only typed as
`Hyperjump<JsonSchemaConfig>`, like a function's parameter, could have any
media types, so a target's `document` and `node` are `unknown` until you
check them.

## Following references

Some tools, like a documentation generator or a bundler, follow references
themselves, finding what each one points to with `browse`. Pass the
reference's target, its node and the document it's in, as `referencedFrom`,
so the session knows which document to follow it from. To find the
references in a schema as it's written, walk its document with
[`unist-util-visit`](https://github.com/syntax-tree/unist-util-visit):

```typescript
import { Hyperjump } from "@hyperjump/browser";
import { browse, isSchemaNode, type JsonSchemaReferenceNode } from "@hyperjump/json-schema";
import { visit } from "unist-util-visit";

const session = new Hyperjump(config);
const { document } = await browse(session, "https://example.com/person");

const references: JsonSchemaReferenceNode[] = [];
visit(document, "jref-reference", (node) => {
  references.push(node);
});

for (const node of references) {
  const schema = await browse(session, node.href, {
    referencedFrom: { document, node }
  });
  if (isSchemaNode(schema.node)) {
    // The schema the reference finds, and the document it's in
  }
}
```

A reference is a node whose `type` is `"jref-reference"`, with the URI it
resolves to as `href`. Its one child is the JSON it's written as. From
draft-04 through draft-07, it's the schema with the `$ref`, which is the
whole schema. Since 2019-09, it's the value of `$ref`, 2020-12's
`$dynamicRef`, or 2019-09's `$recursiveRef`.

`referencedFrom` matters for a schema embedded in the same document, like
an `$id` in `$defs`, because the session only finds an embedded schema from
the document it's in. Without `referencedFrom`, the session doesn't find
it, or it finds a different schema with the same URI instead. The session
finds every other reference the usual way: first in the registries, then
by retrieving it. What `browse` gives you is a target too, so you follow a
reference in the schema it found by passing it as `referencedFrom` in turn.

Follow references in the session the document is in, so you only reach
what its registry and `allowRetrieval` allow. In a lint rule,
[`documentForLint`](lint-rules.md#the-document-and-what-it-reaches) has
already followed them for you.
