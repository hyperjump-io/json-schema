# Controlling retrieval

Schemas reference other schemas by URL, and your application retrieves
whatever they reference. If you validate against schemas you don't
control, such as ones your users upload, one of them could reference an
address inside your network, like `http://169.254.169.254/`, and make your
application send a request to it.

So nothing is retrieved unless the `allowRetrieval` config allows it.

## `allowRetrieval`

It's a list of URLs:

- A URL that ends with `/` allows everything under it.
- Any other URL allows only itself.
- A relative URL is resolved against the working directory in Node.js and
  against the page in a browser. A worker has no page, so use absolute URLs
  there.

By default, only what's local to your application is allowed. In Node.js
that's `["./"]`, the files in the working directory, and in a browser it's
`["/"]`, the page's origin. Those are relative, so in a worker you need to set
your own list.

```typescript
const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  allowRetrieval: ["./", "https://schemas.example.com/"]
});
```

When you set your own list, include `"./"` if you still want to allow local
files. `[]` allows nothing.

The list is only for what's retrieved. You can always use a schema that's in
a [registry](loading-schemas.md#registries), because you put it there
yourself, but what it references is checked unless that's in a registry too.
A `data:` URL is always allowed, because the schema is in the URL.

Retrieving a URL that isn't allowed throws a `TypeError`, the way `fetch` does
for a request that's blocked. Its `cause.code` is `"ERR_RETRIEVAL_NOT_ALLOWED"`,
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
- **Files.** A schema from the web can't make your application read a file,
  even one you allow. A reference that's written as a `file:` URL is an error
  in any schema, and only a schema in a file can reach another file with a
  relative reference.

### What it doesn't protect against

`allowRetrieval` checks URLs, not the addresses they connect to. If you allow
a host whose DNS points at an address inside your network, requests to it go
there. That matters when you allow hosts you don't control. Browser's docs
cover
[how to keep requests from reaching internal addresses](https://github.com/hyperjump-io/browser/blob/main/website/allow-retrieval.md#what-it-doesnt-protect-against).

## Changing what's allowed for one call

The config's `allowRetrieval` is for every call you make with the config. If
one call should allow something different, pass `allowRetrieval` to that call.

For example, if each of your customers has their own directory of schemas,
you don't want one customer's schema to reference another's. When you
compile a customer's schema, allow only that customer's directory:

```typescript
const uri = "./customers/acme/order.schema.json";
const isOrder = await validator(config, uri, {
  allowRetrieval: ["./customers/acme/"]
});
```

The call's list replaces the config's list. It isn't added to it, so include
everything the call needs.

If you browse schemas with a session of your own, you can give it its own list
too. See [Sessions](../extending/sessions.md).

## Sending credentials

To send headers such as `Authorization` with requests, use the `headers`
config. Because any schema can name any URL, you give headers by URL, and
only the URLs you list get them:

```typescript
const token = process.env.SCHEMAS_TOKEN;

const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  allowRetrieval: ["./", "https://schemas.example.com/"],
  headers: {
    "https://schemas.example.com/": { Authorization: `Bearer ${token}` }
  }
});
```

As in `allowRetrieval`, a URL that ends with `/` gets its headers for
everything under it. If more than one URL you list matches and they have the
same header, the longest URL's is used. A URL's headers can also be a function,
even an async one, so you can refresh a token.

Your token isn't sent to wherever a server redirects, unless you listed that
URL too. In Node.js, a redirected request gets the headers for the URL it's
redirected to. In a browser, it doesn't get any of them, so a redirect to a
URL that needs a token fails.

## Retrieving less

By default, a schema from a server is retrieved again each time you compile
it. If you compile it more than once, as a service that compiles for each
request does, give the config an HTTP cache with the `httpCache` option. Its
value is where the cache keeps responses:

```typescript
import { MemoryCacheStore } from "@hyperjump/browser";

const config = jsonSchemaConfig({
  dialects: [draft202012Dialect],
  allowRetrieval: ["./", "https://schemas.example.com/"],
  httpCache: new MemoryCacheStore()
});
```

Make the config once, because its cache is shared by every call and session
that uses it. A schema is retrieved again only when its caching headers say
it's stale, so if it changes on the server, you get the old one until then.

You don't need a cache for files, which are read each time anyway, or for
schemas in a registry, which aren't retrieved at all.

The store can be any of these:

- `new MemoryCacheStore()` keeps responses in memory, for as long as the
  process runs. It keeps up to 64 MB, which you can change with `maxSize`.
- `new FileCacheStore({ directory })` keeps them on disk, so they outlive
  the process.
- Your own, like one that keeps responses in Redis. A store is an object
  with `match`, `put`, and `delete`. See
  [browser's HTTP caching](https://github.com/hyperjump-io/browser/blob/main/website/http-caching.md).

If the config has a `stack`, the cache goes on top of it. For the cache's
other options, like a shared cache, put browser's `httpCache` on the `stack`
yourself.

`httpCache` is for Node.js. A browser already caches responses, so you
don't need it there, and setting it in a browser throws.

## More about retrieval

Retrieval comes from `@hyperjump/browser`, so it works the same way here as it
does there. Its docs have more about each part:

- [What a session can fetch](https://github.com/hyperjump-io/browser/blob/main/website/allow-retrieval.md)
- [HTTP caching](https://github.com/hyperjump-io/browser/blob/main/website/http-caching.md)
- [Headers](https://github.com/hyperjump-io/browser/blob/main/website/hyperjump-sessions.md#headers)
- [Redirects](https://github.com/hyperjump-io/browser/blob/main/website/redirects.md)
- [Layers](https://github.com/hyperjump-io/browser/blob/main/website/layers.md), for a `stack` of your own, such as one with another URL scheme
