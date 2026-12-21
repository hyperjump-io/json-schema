# Strings

| Operation | Applies to | Passes when |
| --- | --- | --- |
| `{ op: "stringLength", min?: number, max?: number }` | string | its length in code points is within the limits |
| `{ op: "matches", pattern: string }` | string | the ECMA-262 pattern matches, with the `u` flag, or without it if the pattern is only valid without it |
| `{ op: "format", name: string, uri: string \| null, assert: boolean }` | the format's `types` (to assert) | see below |

- **`format`** annotates `name` on instances of every type. If `assert` is
  true, it also asserts the format `uri`, but only on the format's
  `Format.types`, so lint gets them from the operation. It's the one
  exception to "applies to". Lowering sets `assert` from the dialect's
  `assertFormats` (set by the `validateFormats` config), so a serialized
  expression means the same wherever it's restored. Compiling or restoring
  fails if an asserting format isn't registered. A format that doesn't
  assert is loaded too, if it's registered, and annotating with the
  `formats` option checks it the same way. It still passes, and the
  value's node gets `name` in `data.invalidFormats`.
