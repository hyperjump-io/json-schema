# Extending

You can add keywords, formats, dialects, output formats, and lint rules.
This page explains the ideas they share. The pages after it show how to
add each one.

## Everything has a URI

Keywords, formats, and dialects are identified by URI, not by name. The
names come from a dialect, which maps each one to a URI: in 2020-12, for
example, `minimum` is `https://json-schema.org/keyword/minimum`. So the
same keyword can have different names in different dialects, and two
dialects can use the same name for different keywords.

That's why you define a keyword with its URI and then give it a name in a
dialect. Dialects carry their keyword definitions, so to add one, you make
a new dialect with `extendDialect` and put it in the `dialects` option of
`jsonSchemaConfig`.

```typescript
const evenKeyword = { uri: "https://example.com/keyword/even", ... };

const config = jsonSchemaConfig({
  dialects: [extendDialect(draft202012Dialect, { keywords: { even: evenKeyword } })]
});
```

Use a domain you control in your URIs so they don't conflict with anyone
else's.

Errors and annotations identify their keyword by URI too, in `ruleId`.
Lint rules also find keywords by URI, which is why they work in every
dialect that has the keyword.

## Keywords say what they mean with the kernel

A keyword doesn't validate values itself. Instead, it lowers its value to
an expression in the kernel, a small language of operations like
`{ op: "range", min: 0 }` and `{ op: "property", name: "age", of: ... }`.
Every built-in keyword works this way.

That's what lets one keyword definition work with everything: validation,
the output formats, annotations, the optimizer, bundling, and even lint
rules that need to know what a keyword means, like
[`keyword-without-effect`](../linting/rules/keyword-without-effect.md).

For things the kernel can't express, there are escape hatches that let
your keyword evaluate values with its own code. See
[Custom keywords](keywords.md).

## The API

Every part of the API has TypeScript declarations, so your editor shows
each method and type as you use it.

- [Custom keywords](keywords.md)
- [Custom formats](formats.md)
- [Custom dialects](dialects.md)
- [Custom output formats](output-formats.md)
- [Lint rules](lint-rules.md)
- [Evaluation plugins](plugins.md): observing an evaluation
- [Sessions](sessions.md): browsing schemas, following references, and
  compiling several with the same documents
