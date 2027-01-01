# Lint rules

A lint rule is a [unified](https://unifiedjs.com/) plugin that looks at a
schema AST and reports what it finds. Make one with `lintRule` from
`@hyperjump/json-schema/lint`.

## A first rule

This rule reports a `minimum` without a `maximum`:

```typescript
import {
  lintRule,
  siblingKeyword,
  visitKeywords
} from "@hyperjump/json-schema/lint";

const minimum = "https://json-schema.org/keyword/minimum";
const maximum = "https://json-schema.org/keyword/maximum";

export default lintRule({
  origin: "my-rules:min-without-max",
  url: "https://example.com/rules/min-without-max"
}, (tree, file) => {
  visitKeywords(tree, minimum, (keywordNode, schemaNode) => {
    if (siblingKeyword(schemaNode, maximum) === undefined) {
      file.message("'minimum' without 'maximum'", {
        ancestors: [keywordNode]
      });
    }
  });
});
```

- `origin` is the rule's source and name in the form `source:name`. You use
  the name to turn the rule off in a
  [configuration comment](../linting/configuration-comments.md).
- `url` is a page about the rule. It's added to every message the rule
  reports, and it's the `helpUrl` of
  [`lint`'s results](../linting/from-code.md#results).
- The function gets the schema AST, which is a `JsonSchemaDocumentNode`,
  and the file. It reports with `file.message`, passing the node the
  message is about as `ancestors`, which gives the message the node's
  position and, in `lint`'s results, its `valueLocation`. A schema given as
  a value has no positions, so its messages need `ancestors` to say where they
  are, and for configuration comments to turn them off. A property name has no
  location, so to report one, give its property before it, as in
  `{ ancestors: [propertyNode, propertyNode.children[0]] }`. The message's
  position is the name's, and its location is the property's.

`lintRule` is
[`unified-lint-rule`](https://github.com/remarkjs/remark-lint/tree/main/packages/unified-lint-rule)'s,
so the rule takes a severity and options like any other rule. `lintRule`
also applies configuration comments to the rule's messages, and it skips
instances, so it can be in the same list as instance rules. A rule made
with `unified-lint-rule` directly runs on instances too.

Use it like a built-in rule:

```typescript
import minWithoutMax from "./min-without-max.js";

const results = await lint(config, uri, {
  plugins: [recommended, [minWithoutMax, ["warn"]]]
});
```

## Invalid schemas

Rules also run on schemas with problems, so a keyword's value might not be
what the keyword allows. For example, a `minimum` could be a string. Check
a value's type before you use it. If a rule throws, its error is reported
as a result with the rule's name, next to the schema's problems.

If your rule reports that something is missing, an invalid keyword might be
what was meant to provide it. Use `hasInvalidKeyword` to find out whether a
schema has one.

## Finding keywords

A rule runs after every schema and keyword in the document has been
identified. Find keywords by URI, not by name, so the rule works in every
dialect that has the keyword, whatever its name is there.

`@hyperjump/json-schema/lint` has utilities to find what a rule needs. For
example, `visitKeywords` visits every keyword with a given URI.
`siblingKeyword` finds another keyword in the same schema. See
[`src/lint/index.d.ts`](../../src/lint/index.d.ts)
for the others. The built-in rules in
[`src/lint/rules/`](../../src/lint/rules/)
show how they're used.

To find nodes of a type, walk the tree. It's a
[unist](https://github.com/syntax-tree/unist) tree, so unist utilities like
[`unist-util-visit`](https://github.com/syntax-tree/unist-util-visit) work
on it. A schema's type is `"json-schema"`. A reference's type is
`"jref-reference"`, with the URI it refers to as `href`. Its one child is
the JSON it's written as.

```typescript
import { visit } from "unist-util-visit";

visit(tree, "jref-reference", (node) => {
  console.log(node.href);
});
```

## The document and what it reaches

A rule that needs more than the tree starts with `documentForLint`, which
gives the document with what rules read about it: what its schemas lower
to, and the schemas its references reach in other documents. It's found in
the session the schema was resolved in, so a rule only sees what your
application's registry and `allowRetrieval` allow. When the schema
couldn't be resolved, it's `undefined`, and there's nothing to look at.

```typescript
import { documentForLint } from "@hyperjump/json-schema/lint";

const document = await documentForLint(tree, file);
if (document === undefined) {
  return;
}
```

It's found once for each file, and every rule shares it. Everything else
in this section is a function of it, and none of them are async.

## Looking at other schemas

A rule that needs another schema, such as the target of a `$ref`, reads
what the reference found from `document.found`.

```typescript
import { visit } from "unist-util-visit";

visit(tree, "jref-reference", (node) => {
  const result = document.found.get(node.href);
  if (result?.status === "missing") {
    file.message(result.reason.message, { ancestors: [node] });
  }
});
```

Every `$ref` in every dialect is a `"jref-reference"` node. A result says
whether the schema is `found`, `missing`, or `unknown`. Only report
`missing`, because `unknown` means there's no way to tell, for example for
a URL that `allowRetrieval` doesn't allow. `schemaAt` gives the schema a
URI finds, a reference's or a location's.

## Schemas that apply together

`schemaGroup` finds every schema that can apply to the same value as a
given schema. Those are the schemas connected to it, in either direction,
by keywords like `allOf`, `anyOf`, and `if`, or by references. A rule uses
it to look beyond the schema a keyword is in, for example to find the
`properties` next to the `anyOf` that contains a `required`.

```typescript
const group = schemaGroup(document, schemaNode);
```

Which keywords connect schemas is worked out from what they lower to, so
custom keywords count too. The group's `links` say how schemas are
connected, which matters because schemas in an `anyOf` can apply without
all of them having to pass. The links also say whether a schema is applied
through `not` or as a condition, like `if`. `open` means a schema in the
group could be referenced from another document. `unknown` means a
reference couldn't be followed.

## What keywords mean

Some rules need to know what a keyword does, not just where it is. They
read what the keyword lowers to, so they support every keyword that
lowers, including custom ones.

- `document.schemas` is what every schema in the document lowers to,
  without compiling. It gives each keyword's group along with its node and
  the nodes of the siblings it read. `document.reached` also has the
  schemas in the documents its references reach.
- `keywordAppliesTo` says which types of value a keyword applies to.
  For `format`, that's the types its format is for, or every type if that
  isn't known.
- `assertsOnItsOwn` says whether a keyword can fail without applying a
  schema.
- `formatOfKeyword` gives the name of the format a keyword checks or
  annotates, whichever dialect's `format` it is. It returns `undefined` if
  the keyword isn't a `format`.

```typescript
for (const keywords of document.schemas.values()) {
  for (const { keywordNode } of keywords) {
    const types = keywordAppliesTo(document, keywords, keywordNode);
    if (types.length === 0) {
      file.message("This keyword has no effect", {
        ancestors: [keywordNode]
      });
    }
  }
}
```

## Evaluating values

`evaluatorForLint` evaluates the document's schemas against values in the
document, like a `default`, without compiling. A value passes, fails, or is
unknown. It's unknown when whatever decides it can't be known, like a
reference that can't be followed or a `$dynamicRef`, and then `valid` is
`undefined`. The evaluator also says whether a schema or keyword might
annotate the value or mark part of it as evaluated.

```typescript
const evaluator = evaluatorForLint(document);
if (evaluator.schema(schemaNode, defaultNode.children[1]).valid === false) {
  file.message("The default isn't valid", { ancestors: [defaultNode] });
}
```

## Rules for instances

Make a rule for instances with `instanceLintRule`. It gets the instance's
JSON AST after it's validated and annotated, with what each schema
evaluated (see [Annotations](../guides/annotations.md#what-a-schema-evaluated)).
An invalid instance isn't annotated, so a rule that reads annotations finds
none in it. Read annotations by keyword URI from
`node.data.annotations`. This rule reports values a schema says are
deprecated, a simpler version of the built-in
[`deprecated-value`](../linting/rules/deprecated-value.md):

```typescript
import { instanceLintRule } from "@hyperjump/json-schema/lint";
import { visit } from "unist-util-visit";

const deprecated = "https://json-schema.org/keyword/deprecated";

export default instanceLintRule({
  origin: "my-rules:deprecated-value",
  url: "https://example.com/rules/deprecated-value",
  needs: ["annotations"]
}, (tree, file) => {
  visit(tree, "json", (node) => {
    if (node.data?.annotations?.get(deprecated)?.includes(true)) {
      file.message("This value is deprecated", { ancestors: [node] });
    }
  });
});
```

`needs` says what the rule reads from `node.data`. In a
[unified pipeline](../unified/validating-json-files.md#linting-instances),
only what the rules need is added to the tree:

| Need | What the rule can read |
| --- | --- |
| `"annotations"` | `annotations` |
| `"evaluated"` | `evaluated` |
| `"formats"` | `invalidFormats` |

Without `needs`, a rule gets all of them, which is slower. Use `[]` for a
rule that only reads the instance's values.

It skips schemas, and it doesn't apply configuration comments, because an
instance's `$comment` is data.

## Publishing rules

A package can export a preset, which is a list of rules with their
settings. `@hyperjump/json-schema/lint/recommended` is an example.
