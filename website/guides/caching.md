# Caching compiled schemas

Compiling a schema retrieves and checks it and every schema it references.
`validate` does that on every call, so if you validate many values with a
schema, make a [`validator`](validating.md) once and keep it. A `validator`
compiles the schema when you make it, and never again.

Your application still compiles its schemas each time it starts. If that takes
too long, for example because a schema is on a slow server, you can compile them
ahead of time and save them.

If you only want to avoid retrieving the same schemas again, use an HTTP cache
instead. See [Retrieving less](retrieval.md#retrieving-less).

## Saving a compiled schema

Compile the schema with `compile`, and turn it into JSON text with `serialize`.
You might do this in a script that's part of your build:

```typescript
import { writeFile } from "node:fs/promises";
import { compile, serialize } from "@hyperjump/json-schema";

const person = await compile(config, "https://example.com/person");
await writeFile("./person.compiled.json", serialize(person));
```

Then, in your application, use `restore` to turn the text back into a compiled
schema, and make a validator from it with `validatorFor`:

```typescript
import { readFile } from "node:fs/promises";
import { restore, validatorFor } from "@hyperjump/json-schema";

const text = await readFile("./person.compiled.json", "utf8");
const isPerson = validatorFor(restore(config, text));

isPerson({ name: "Jason" }); // true
```

`restore` doesn't retrieve or compile anything, so it isn't async. To get
annotations, use `annotatorFor` instead of `validatorFor`. They take the same
options as `annotator` and `validator`, except the
[per-call options](configuration.md#per-call), like `registry`, which only
matter when a schema is compiled.

Only restore text that came from `serialize`. `restore` doesn't check everything
in it, so if the text was changed, the schema might not validate correctly.

## What the config needs

The config you pass to `restore` needs the keywords and formats the schema uses.
The easiest way is to use the same config you compiled it with, including any
[custom keywords](../extending/keywords.md) or
[formats](../extending/formats.md). `restore` throws if one is missing.

Whether `format` validates is decided when the schema is compiled, so changing
`validateFormats` in the config you restore it with has no effect.

## When to compile again

Compile the schema again when:

- **The schema or one it references changes.** The compiled schema doesn't
  change when they do.
- **You upgrade this library.** `restore` throws if the version that compiled
  the schema used a different format.

## Schemas in files

If the schema you compiled is in a file, use the `uri` option to tell `restore`
where that file is now, so that errors point to it:

```typescript
const person = restore(config, text, {
  uri: "./schemas/person.schema.json"
});
```

You need this because the text doesn't say where your files are. It only has
their paths relative to the schema you compiled, so you can restore it on another
machine. If the schema references other files, they need to be in the same
places relative to it for their locations to be right.

Without `uri`, the schema validates the same, but the locations in errors are
relative, like `#/properties/name/type`.
