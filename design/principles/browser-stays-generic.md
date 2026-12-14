# Browser stays a generic client

`@hyperjump/browser` is a generic hypermedia client. JSON Schema builds on
it without bending it (see [Browser v2](../components/browser-v2.md)).

- No JSON Schema concepts in browser's API or docs. Embedding, anchors, and
  registries are this package's. A change to browser for this package has
  to make sense for any HTTP client, like the requested URL versus the one
  a redirect ended at.
- Browser's stack, down to the transport's schemes, only retrieves
  resources. Registries aren't retrieved, so they aren't in it: a schema
  in a registry is identified, by `$id`.
- Retrieval uses WHATWG URLs (`new URL`, `pathToFileURL`), because what's
  retrieved is a URL. Only identifying schemas, as registries do, needs
  URI semantics (`@hyperjump/uri`): JSON Schema identifiers are URIs, and
  WHATWG URLs aren't fully compatible with them.
