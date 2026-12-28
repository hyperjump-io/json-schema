# `duplicate-array-items`

In `recommended`, as an error.

An item that's equal to one before it, in an array the specs say must be
unique: `required`, `type`, `dependentRequired`, the arrays in `dependencies`
in draft-04 through draft-07, v1's `requireAllExcept`, and `enum` in draft-04.
Listing an item twice doesn't do anything. If you meant to list a different
item, correct the duplicate. Otherwise, remove it. This implementation accepts
duplicates, but other implementations might not, so it's an error in the
recommended preset.

Values are compared the way JSON Schema compares them, so `1` and `1.0` are
equal, and so are objects with the same properties in a different order. Each
duplicate is reported. Draft-06 and later say `enum`'s values should be
unique, which [`duplicate-enum-values`](duplicate-enum-values.md) reports. It
has no options.

## Examples

### Reported

#### A duplicate in `required`

The second `"name"` was probably meant to be `"email"`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "email": { "type": "string" }
  },
  "required": ["name", "name"]
}
```

> 'name' is already in 'required'

#### A duplicate in `dependentRequired`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "card": { "type": "string" },
    "billingAddress": { "type": "string" }
  },
  "dependentRequired": {
    "card": ["billingAddress", "billingAddress"]
  }
}
```

> 'billingAddress' is already in 'dependentRequired' for 'card'

#### A duplicate in draft-04's `enum`

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "enum": [1, 1.0]
}
```

> This value is already in 'enum'

### Not reported

#### Names that aren't equal

Property names are case-sensitive, so these are different properties.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "Name": { "type": "string" }
  },
  "required": ["name", "Name"]
}
```

#### `enum` after draft-04

`duplicate-enum-values` reports this one, as a warning.

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "enum": [1, 1.0]
}
```
