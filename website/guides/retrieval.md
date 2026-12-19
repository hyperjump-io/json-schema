# Controlling retrieval

Schemas reference other schemas by URL, and your application retrieves
whatever they reference. If you validate against schemas you don't
control, such as ones your users upload, one of them could reference
`http://169.254.169.254/` or `file:///etc/passwd` and make your application
retrieve it.

So nothing is retrieved unless the `allowRetrieval` config allows it.
Schemas in [registries](loading-schemas.md#registries) are never checked,
because you put them there yourself.

## `allowRetrieval`

It's a list of URLs:

- A URL that ends with `/` allows everything under it.
- Any other URL allows only itself.
- A relative URL is resolved against the working directory in Node.js and
  against the page in a browser.

By default, only what's local to your application is allowed. In Node.js
that's `["./"]`, the files in the working directory, and in a browser it's
`["/"]`, the page's origin.

```typescript
const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  allowRetrieval: ["./", "https://schemas.example.com/"]
});
```

When you set your own list, include `"./"` if you still want to allow local
files. `[]` allows nothing, which leaves only registries.

Retrieving anything else throws a `TypeError`, the way `fetch` does for a
request that's blocked. Its `cause.code` is `"ERR_RETRIEVAL_NOT_ALLOWED"`,
and its `url` is the URL that was refused:

```text
Fetching 'https://example.com/other' isn't allowed. Add it to 'allowRetrieval' to allow it.
```

### What it protects against

- **Symlinks.** In Node.js, `file:` URLs are compared by their real paths.
  A symlink in an allowed directory can't lead outside it.
- **Redirects.** Where a redirect leads is checked before it's followed,
  so a server can't make your application send a request to a URL you
  didn't allow. In a browser, `fetch` follows redirects itself, so the
  request is sent, but a response from a URL you didn't allow isn't used.
- **The cache.** The check happens before anything is retrieved, so a
  cached response can't get around it.
- **Files.** Only a schema from a file can reference a `file:` URL, so a
  schema from the web can't make your application read one, even one you
  allow.

In a worker there's no page to resolve relative URLs against, so use
absolute URLs.

## Different rules for different requests

A call can have its own list, and so can a session, through the config
you make it with. Either one replaces the config's list instead of adding
to it, so a call or a session can allow less than the config does.

```typescript
const isPerson = await validator(config, uri, {
  allowRetrieval: ["./schemas/"]
});

const session = new Hyperjump({ ...config, allowRetrieval: ["./schemas/"] });
```

Use it when parts of your application trust different things. For example,
each tenant might have its own directory of schemas.

## Sending credentials

To send headers such as `Authorization` with requests, use the `headers`
config. Because any schema can name any URL, you give headers by URL, and
only the URLs you list get them:

```typescript
const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  allowRetrieval: ["./", "https://schemas.example.com/"],
  headers: {
    "https://schemas.example.com/": { Authorization: `Bearer ${process.env.SCHEMAS_TOKEN}` }
  }
});
```

As in `allowRetrieval`, a URL that ends with `/` gets its headers for
everything under it. A URL's headers can also be a function, even an async
one, so you can refresh a token.

## Retrieving less

Each call starts a session, and by default each session retrieves through
a stack of its own, which means a remote schema is retrieved again each
time it's compiled. That matters when you compile a schema from a server
more than once, as a service that compiles for each request does. It
doesn't matter for files, which are read each time anyway, or for a schema
in a registry, which isn't retrieved at all.

To have calls share an HTTP cache, make the config once and give it a
cache with the `httpCache` option. Its value is where the cache keeps
responses:

```typescript
import { MemoryCacheStore } from "@hyperjump/browser";

const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  allowRetrieval: ["./", "https://schemas.example.com/"],
  httpCache: new MemoryCacheStore()
});
```

Every call and session made with this config then uses the same cache,
which keeps a response for as long as its caching headers say it's fresh.
The cache doesn't change any results. If the config has a `stack`, the
cache goes on top of it.

The store can be any of these:

- `new MemoryCacheStore()` keeps responses in memory, for as long as the
  process runs. It keeps at most 1000 URLs.
- `new FileCacheStore({ directory })` keeps them on disk, so they outlive
  the process.
- Your own, like one that keeps responses in Redis. A store is an object
  with `match`, `put`, and `delete`. See
  [browser's HTTP caching](https://github.com/hyperjump-io/browser/blob/main/website/http-caching.md).

For the cache's other options, like a shared cache, put browser's
`httpCache` on the config's `stack` yourself.

`httpCache` is for Node.js. A browser already caches responses, so you
don't need it there, and setting it in a browser throws.

Retrieval comes from `@hyperjump/browser`, so these work the same way here
as they do there, and its docs cover them:

- [HTTP caching](https://github.com/hyperjump-io/browser/blob/main/website/http-caching.md)
- [Headers](https://github.com/hyperjump-io/browser/blob/main/website/hyperjump-sessions.md#headers)
- [Redirects](https://github.com/hyperjump-io/browser/blob/main/website/redirects.md)
- [Layers](https://github.com/hyperjump-io/browser/blob/main/website/layers.md), for a `stack` of your own, such as one with another URL scheme
