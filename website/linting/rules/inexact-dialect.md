# `inexact-dialect`

In `recommended`, as a warning.

A `$schema` that isn't exactly its dialect's URI. This implementation knows which
dialect you mean, but another one might compare the URI as a string and not recognize
it.

There are three ways a URI can be different:

- **The `#` at the end:** the URIs for draft-04 through draft-07 have one. The URIs for
  later dialects don't.
- **A fragment that isn't empty:** a fragment like `#foo` isn't part of the dialect's
  URI.
- **It isn't normalized:** for example, `HTTPS://JSON-Schema.org/v1` has uppercase
  letters where they don't matter. Every version of the specification says the URI must
  be normalized.

To fix it, use the URI in the message. These are the URIs of the official dialects:

| Dialect | `$schema` |
| --- | --- |
| v1 | `https://json-schema.org/v1` |
| 2020-12 | `https://json-schema.org/draft/2020-12/schema` |
| 2019-09 | `https://json-schema.org/draft/2019-09/schema` |
| draft-07 | `http://json-schema.org/draft-07/schema#` |
| draft-06 | `http://json-schema.org/draft-06/schema#` |
| draft-04 | `http://json-schema.org/draft-04/schema#` |

These aren't reported:

- **A `$schema` that isn't a dialect's URI at all:** that's an error, whether this rule
  is on or not. For example, `https://json-schema.org/draft-07/schema#` has `https`
  where the dialect's URI has `http`.
- **A `#` at the end of a [custom dialect](../../extending/dialects.md)'s URI:** the rule
  doesn't know whether the URI should have one.

The rule applies to every dialect. It has no options.

## Examples

### Reported

#### The draft-07 URI without its `#`

```json
{
  "$schema": "http://json-schema.org/draft-07/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  }
}
```

> '$schema' might not be recognized, because the dialect's URI is 'http://json-schema.org/draft-07/schema#'

#### The 2020-12 URI with a `#`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema#",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  }
}
```

> '$schema' might not be recognized, because the dialect's URI is 'https://json-schema.org/draft/2020-12/schema'

#### A URI that isn't normalized

```json
{
  "$schema": "HTTPS://JSON-Schema.org/v1",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  }
}
```

> '$schema' might not be recognized, because the dialect's URI is 'https://json-schema.org/v1'

### Not reported

#### The draft-07 URI with its `#`

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  }
}
```

#### The 2020-12 URI without a `#`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": { "type": "string" }
  }
}
```
