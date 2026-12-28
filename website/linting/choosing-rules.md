# Choosing rules

You configure rules as a list of plugins, which can hold both presets and
rules, each with an optional setting. With [`lint`](from-code.md), the
list is its `plugins` option. In a
[unified pipeline](../unified/linting-in-a-pipeline.md), you `use` each one
with its setting instead.

```typescript
import recommended from "@hyperjump/json-schema/lint/recommended";
import thenElseWithoutIf from
  "@hyperjump/json-schema/lint/rules/then-else-without-if";
import typeImpliedByConstOrEnum from
  "@hyperjump/json-schema/lint/rules/type-implied-by-const-or-enum";

const results = await lint(config, "https://example.com/person", {
  plugins: [
    recommended,
    [thenElseWithoutIf, ["error"]],
    [typeImpliedByConstOrEnum, ["off"]]
  ]
});
```

## The recommended preset

`@hyperjump/json-schema/lint/recommended` turns on every rule, so you can
start with it and turn off the ones you don't want. The
[Rules](rules/README.md) page lists them.

## Changing a rule

You import each rule from `@hyperjump/json-schema/lint/rules/<name>`. When
you list a rule after the preset, its setting overrides the one in the
preset. The setting is an array with the severity first:

| Severity | Meaning |
| --- | --- |
| `"off"` | Don't run the rule |
| `"warn"` | Report it as a warning |
| `"error"` | Report it as an error |

If a rule has options, they go after the severity. Each rule's page lists
its options.

```typescript
import unknownKeyword from "@hyperjump/json-schema/lint/rules/unknown-keyword";

const plugins = [[unknownKeyword, ["warn", { ignore: ["markdownDescription"] }]]];
```

## Turning a rule off in one place

To keep a rule on but allow an exception, use a
[configuration comment](configuration-comments.md) in the schema rather
than turning the rule off everywhere.

## Your own rules

A rule is a unified plugin, so a package of your own can be in the list
too. See [Lint rules](../extending/lint-rules.md).
