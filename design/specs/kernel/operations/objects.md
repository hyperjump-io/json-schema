# Objects

| Operation | Applies to | Passes when | Marks |
| --- | --- | --- | --- |
| `{ op: "propertyCount", min?: number, max?: number }` | object | the number of properties is within the limits | – |
| `{ op: "hasProperty", name: string }` | object | it has the property | – |
| `{ op: "propertyEquals", name: string, value: Json }` | object | it has the property and its value equals `value` | – |
| `{ op: "property", name: string, of: Expression }` | object | it doesn't have the property, or its value passes | the name, if it passes |
| `{ op: "eachProperty", select: Selector, of: Expression }` | object | every selected property's value passes | each name it passes |
| `{ op: "eachPropertyName", of: Expression }` | object | every property name passes, as a string | – |

`Selector` is:

- `{ pattern: string }`: names the ECMA-262 pattern matches, with the `u`
  flag as in `matches`
- `{ except: { names: string[]; patterns: string[] } }`: names that aren't
  listed and don't match any of the patterns
- `{ unevaluated: true }`: names not marked yet

- `property`, `eachProperty`, and `eachPropertyName` explain their
  failures if what they apply does, like a schema, because property values
  and names are children. With an operation that doesn't explain, like
  `typeIs`, nothing else reports the failure, so the keyword does.
- **`propertyEquals`** isn't `property(name, equals(value))` because it
  doesn't mark the property. `propertyDependencies` uses it as a condition,
  and a passing condition keeps its marks, so the other form would mark the
  property as evaluated, which `propertyDependencies` doesn't.
