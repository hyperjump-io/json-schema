# `exclusive-limit-without-limit`

In `recommended`, as an error.

`exclusiveMaximum` without `maximum`, or `exclusiveMinimum` without
`minimum`, in draft-04. There, they're booleans that make the limit next
to them exclusive, so without that limit they have no effect, and the
limit might be missing by mistake.

Draft-04 says the limit must be there, but this implementation accepts it
anyway. Other implementations might not, so it's an error in the
recommended preset. It has no options.

## Examples

### Reported

#### Without maximum

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "number",
  "exclusiveMaximum": true
}
```

> 'exclusiveMaximum' has no effect without 'maximum'

#### The other limit doesn't count

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "number",
  "minimum": 0,
  "exclusiveMaximum": true
}
```

> 'exclusiveMaximum' has no effect without 'maximum'

#### Without minimum

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "number",
  "exclusiveMinimum": true
}
```

> 'exclusiveMinimum' has no effect without 'minimum'

### Not reported

#### With the limit

```json
{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "type": "number",
  "maximum": 1,
  "exclusiveMaximum": true
}
```
