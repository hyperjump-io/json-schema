# Choosing rules

Rules are configured as a list of plugins. The list holds presets and
rules, and each can have an optional setting. It's the `plugins` option of
[`lint`](from-code.md). In a
[unified pipeline](../unified/linting-in-a-pipeline.md), `use` each one
with its setting.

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

`@hyperjump/json-schema/lint/recommended` turns on every rule except the
few that are matters of style. Start with it and turn off the ones you
don't want. The [Rules](rules/README.md) page lists them, and the ones
that aren't in it.

## Changing a rule

Each rule is `@hyperjump/json-schema/lint/rules/<name>`. A rule listed after
the preset overrides the preset's setting for it. Its setting is an array
with the severity first:

| Severity | Meaning |
| --- | --- |
| `"off"` | Don't run the rule |
| `"warn"` | Report it as a warning |
| `"error"` | Report it as an error |

A rule with options takes them after the severity. Each rule's page lists
its options.

```typescript
import unknownKeyword from "@hyperjump/json-schema/lint/rules/unknown-keyword";

const plugins = [[unknownKeyword, ["warn", { ignore: ["x-internal"] }]]];
```

## Turning a rule off in one place

To keep a rule on but allow an exception, use a
[configuration comment](configuration-comments.md) in the schema. That's
better than turning the rule off everywhere.

## Your own rules

A rule is a unified plugin, so a package of your own can be in the list
too. See [Lint rules](../extending/lint-rules.md).
