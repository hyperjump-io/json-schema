# Annotations

Some keywords, like `title`, `description`, `default`, `examples`,
`deprecated`, and `readOnly`, don't validate anything. Instead, they
describe the value, and their values are annotations. A form generator can
use a `title` as a label. An editor can show a `description` on hover.

An annotation belongs to part of a value. In this schema, `"Name"` is the
`title` of the `name` property, not of the whole object.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://example.com/person",
  "title": "Person",
  "type": "object",
  "properties": {
    "name": { "title": "Name", "type": "string" }
  }
}
```

## Getting annotations

`annotate` validates a value and returns it as a JSON AST, which is a tree
of nodes with each node's annotations attached to it. It compiles the
schema every time, so to annotate more than one value, use `annotator`,
which compiles the schema once and returns a function that annotates.

```typescript
import { annotator } from "@hyperjump/json-schema";

const personUri = "https://example.com/person";
const annotatePerson = await annotator(config, personUri, { registry });
const { output, node } = annotatePerson({ name: "Jason" });

output; // true
node.data?.annotations;
// Map { "https://json-schema.org/keyword/title" => ["Person"] }
```

Each part of the value has its own node, with its own annotations. See
[Finding a node](#finding-a-node) for how to get to the one you want.

With `input: "json"`, it does the same for JSON text, and the nodes have
positions. With `input: "node"`, it annotates a node you already have, and
`node` is the one you passed in, or the root of a document you passed in.
Annotating adds to the annotations a node already has, so if you annotate
the same node twice, it has each annotation twice.

Like `validator`, it takes an [`output`](output.md) option, and the result's
`output` is what `validator` would return. The result also has a `status`,
which says how well JSON text could be parsed:

| Status | Description |
| --- | --- |
| `"success"` | The text has no syntax errors. |
| `"recovered"` | The text has syntax errors, like a trailing comma, but the parser could tell what each one was meant to be. |
| `"failure"` | Part of the text couldn't be parsed. If the text has no value at all, `node` is an error node. |

For a JavaScript value or a node, `status` is always `"success"`.

A value with `undefined` in it isn't JSON, so annotating it throws a
`TypeError`. When an object in JSON text or a node has a property name more
than once, only the last property with the name is annotated.

## Reading an annotation

Annotations are stored by keyword URI, because the same keyword can have
different names in different dialects. `annotation` looks them up by name
in the dialects you gave `jsonSchemaConfig`:

```typescript
import { annotation } from "@hyperjump/json-schema";

annotation(config, node, "title"); // ["Person"]
```

It always returns a list, because a node can have more than one value for
a keyword, one from each schema that applied to it. Two schemas in an
`allOf` might each have a `title`, for example. A node without the
annotation gets an empty list.

Some unknown keywords are annotations, like `x-` keywords in v1. You can
read them by name too:

```typescript
annotation(config, node, "x-internal"); // [true]
```

They're stored under `https://json-schema.org/keyword/unknown#` followed by
their name, so `x-internal` is stored under
`https://json-schema.org/keyword/unknown#x-internal`. If a dialect in the
config has a keyword with that name, the name alone throws an error. See
[Ambiguous names](#ambiguous-names).

## Finding a node

`node` is the whole value, but the `title` of the `name` property is on
the node for `name`, so you need to get to that node first. The tree is a
JSON AST from
[`@hyperjump/browser`](https://github.com/hyperjump-io/browser/blob/main/website/parsing.md),
so you can read it with that package's functions. `jsonPointerGet` takes a
JSON Pointer, and `jsonStep` takes one property name or array index:

```typescript
import { jsonPointerGet, jsonStep } from "@hyperjump/browser";

annotation(config, jsonPointerGet("/name", node), "title"); // ["Name"]
annotation(config, jsonStep("name", node), "title"); // ["Name"]
```

Both throw an error if there's nothing at that location, so check that an
optional property is there first, with `jsonObjectHas("name", node)`.
`jsonObjectEntries` and `jsonArrayIter` go through an object's properties
and an array's items.

To check every node, walk the tree. Because it's a
[unist](https://github.com/syntax-tree/unist) tree, unist utilities like
[`unist-util-visit`](https://github.com/syntax-tree/unist-util-visit) work
on it. Its nodes have the type `"json"`. With `input: "json"`, each node
has its position in the text, so you can say where something is. This
example finds the values a schema says are deprecated:

```typescript
import { visit } from "unist-util-visit";

const annotatePerson = await annotator(config, personUri, {
  registry,
  input: "json"
});
const { node } = annotatePerson(text);

visit(node, "json", (valueNode) => {
  if (annotation(config, valueNode, "deprecated").includes(true)) {
    console.log(`Line ${valueNode.position?.start.line} is deprecated`);
  }
});
```

## Which annotations are kept

Annotations follow the spec, so only schemas that a value passes can
annotate it. An `anyOf` schema that fails doesn't contribute anything, and
neither does the `else` of an `if` that passed.

That means a value that fails the schema has no annotations anywhere, not
even on the parts that are valid, because the schema for the whole value
failed. Check `output` before you rely on them.

Only values that exist have annotations. If `name` has a `default` and you
annotate `{}`, there's no node for `name`, so you don't get its `default`.

To also see annotations from schemas that fail, use an
[evaluation plugin](../extending/plugins.md), which is useful for showing a
`description` in a document that has errors.

## Ambiguous names

A name has to be the same keyword in every dialect in the config.
Otherwise, `annotation` can't tell which one you mean and throws an error.
If the config has only one dialect, that never happens. With more than one,
it depends on the name:

- `title`, `description`, and `default` are the same keyword in every
  dialect, so the name is all you need.
- `format` is a different keyword in each one. Dialects define formats
  differently, like `hostname`, which allows different values in draft-04
  than it does in 2020-12.
- Some keywords are only in some dialects. For example, `deprecated` is in
  2020-12, but not in draft-07.

When a name is ambiguous, pass the URI of the dialect you mean:

```typescript
import {
  draft202012DialectUri
} from "@hyperjump/json-schema/draft-2020-12";

// The config has draft-04 and 2020-12
annotation(config, node, "format");
// Error: The 'format' keyword is ambiguous...

annotation(config, node, "format", draft202012DialectUri); // ["hostname"]
```

It works the same way for an unknown keyword that has the same name as a
keyword in another dialect. For example, `id` is an unknown keyword in
2020-12, but draft-04 has a keyword with that name. You can also use the
unknown keyword's URI:

```typescript
const unknown = "https://json-schema.org/keyword/unknown";

annotation(config, node, "id");
// Error: The 'id' keyword is ambiguous...

annotation(config, node, "id", draft202012DialectUri); // ["person"]
annotation(config, node, `${unknown}#id`); // ["person"]
```

Adding a dialect to the config can make a call that worked before throw. If
the config might change, pass the dialect's URI from the start.

## Keywords from custom meta-schemas

If a [custom meta-schema](dialects.md#custom-meta-schemas) defines your
dialect, `annotation` can't look up names in it. That kind of dialect isn't
in the config. It's built from the meta-schema while a schema is being used,
so `annotation`, which only has the config, doesn't know about it. That's
also why you can't pass its URI.

Names still work for the keywords your dialect shares with the ones in the
config, like 2020-12's `title`. For a keyword from your own vocabulary, use
the keyword's URI:

```typescript
annotation(config, node, "units");
// Error: The 'units' keyword is ambiguous...

annotation(config, node, "https://example.com/keyword/units"); // ["kg"]
```

The name throws an error because the config's `vocabularies` say that
`units` is a keyword, but it isn't one in 2020-12.

## What a schema evaluated

With the `evaluated` option, each object and array node also gets the
property names or item indexes that a schema evaluated. These are the
ones `unevaluatedProperties` and `unevaluatedItems` skip. A property
that isn't in the set is one the schema doesn't describe, which in an
open schema is often a typo.

```typescript
const annotatePerson = await annotator(config, personUri, {
  registry,
  evaluated: true
});
const { node } = annotatePerson({ name: "Jason", nmae: "Jason" });

node.data?.evaluated; // Set { "name" }
```

Like annotations, the set comes only from schemas the value passes, and
it's from all of them. Every object and array a schema applied to has one,
even an empty one when nothing describes its properties.
`additionalProperties: true` evaluates every property it covers.

It's off by default, because it makes annotating slower: up to 1.4 times
as long on real schemas.

## Formats a value isn't in

Where `format` doesn't validate, like in 2020-12, a value that isn't in
its format is still valid. With the `formats` option, annotating checks
those formats anyway, and each value that isn't in one gets the format's
name in `data.invalidFormats`.

```typescript
import { annotate } from "@hyperjump/json-schema";
import { jsonPointerGet } from "@hyperjump/browser";

const contact = { email: "jason at example.com" };
const { output, node } = await annotate(config, {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  properties: { email: { format: "email" } }
}, contact, { formats: true });

output; // true
jsonPointerGet("/email", node).data?.invalidFormats; // ["email"]
```

Only formats your config defines are checked (see
[Formats](formats.md#which-formats-there-are)), and only from schemas the
value passes. It's off by default.
