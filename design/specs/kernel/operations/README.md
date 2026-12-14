# Operations

`Expression` (`src/kernel/kernel.d.ts`) is any of these.

Unless it says otherwise, an operation marks nothing, annotates nothing, and
doesn't explain its failure.

- [Logic and schemas](logic-and-schemas.md)
- [Values of any type](#values-of-any-type)
- [Numbers](#numbers)
- [Strings](strings.md)
- [Arrays](arrays.md)
- [Objects](objects.md)
- [Annotations](#annotations)
- [Escape hatches](escape-hatches.md)

## Values of any type

| Operation | Applies to | Passes when |
| --- | --- | --- |
| `{ op: "typeIs", types: TypeName[] }` | everything | the instance is one of `types` (`integer` included) |
| `{ op: "equals", value: Json }` | everything | the instance equals `value` (`1` equals `1.0`) |
| `{ op: "oneOfValues", values: Json[] }` | everything | the instance equals one of `values` |

## Numbers

| Operation | Applies to | Passes when |
| --- | --- | --- |
| `{ op: "range", min?: number, max?: number, exclusiveMin?: boolean, exclusiveMax?: boolean }` | number | it's within the limits |
| `{ op: "multipleOf", divisor: number }` | number | it's a multiple, as decimals |

## Annotations

| Operation | Applies to | Passes when |
| --- | --- | --- |
| `{ op: "annotate", value: Json, types?: TypeName[] }` | `types`, or everything | always |

It annotates `value` on instances of `types`. Without annotations or
plugins it does nothing, so the optimizer leaves it out.
