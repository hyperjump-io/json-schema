# Controlling retrieval

Schemas reference other schemas by URL, and your application retrieves
what they reference. You might validate against schemas you don't control,
such as ones uploaded by users. Then a schema could reference
`http://169.254.169.254/` or `file:///etc/passwd` and make your application
retrieve them.

That's why nothing is retrieved unless the `allowRetrieval` config allows
it. Schemas in [registries](loading-schemas.md#registries) are never
checked, because you put them there.

## `allowRetrieval`

It's a list of URLs:

- A URL that ends with `/` allows everything under it.
- Any other URL allows only itself.
- A relative URL is resolved against the working directory in Node.js and
  against the page in a browser.

The default allows what's local to your application. In Node.js it's
`["./"]`, which allows files in the working directory. In a browser it's
`["/"]`, which allows the page's origin. Nothing else is allowed.

```typescript
const config = jsonSchemaConfig({
  dialects: [v1Dialect],
  allowRetrieval: ["./", "https://schemas.example.com/"]
});
```

When you set your own list, include `"./"` if you still want to allow local
files. `[]` allows nothing, so only registries are used.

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

A call can have its own list, and a session can have a config with its
own. It replaces the config's list instead of adding to it, so a call or a
session can allow less.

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
config. Any schema can name any URL, so headers are given by URL and only the
URLs you list get them:

```typescript
const config = jsonSchemaConfig({
  dialects: [v1Dialect],
  allowRetrieval: ["./", "https://schemas.example.com/"],
  headers: {
    "https://schemas.example.com/": { Authorization: `Bearer ${process.env.SCHEMAS_TOKEN}` }
  }
});
```

A URL that ends with `/` gets its headers for everything under it, the same as
in `allowRetrieval`. A URL's headers can be a function instead, which can be
async, so you can refresh a token.

## Retrieving less

Each call starts a session, and by default each session retrieves through
a stack of its own. A remote schema is retrieved again each time it's
compiled. That matters for a schema on a server that you compile more than
once, like in a service that compiles for each request. Files are read
each time anyway, and a schema in a registry isn't retrieved.

For calls to share an HTTP cache, give the config one with the `httpCache`
option, and make the config once. Its value is where the cache keeps
responses:

```typescript
import { MemoryCacheStore } from "@hyperjump/browser";

const config = jsonSchemaConfig({
  dialects: [v1Dialect],
  allowRetrieval: ["./", "https://schemas.example.com/"],
  httpCache: new MemoryCacheStore()
});
```

Every call and session made with this config uses the same cache, which
keeps a response as long as its caching headers say it's fresh. The
results are the same without it. If the config has a `stack`, the cache
goes on top of it.

The store can be any of these:

- `new MemoryCacheStore()` keeps responses in memory, for as long as the
  process runs. It keeps at most 1000 URLs.
- `new FileCacheStore({ directory })` keeps them on disk, so they outlive
  the process.
- Your own, like one that keeps responses in Redis. A store is an object
  with `match`, `put`, and `delete`. See
  [browser's HTTP caching](https://github.com/hyperjump-io/browser/blob/v2/website/http-caching.md).

For the cache's other options, like a shared cache, put browser's
`httpCache` on the config's `stack` yourself.

It's for Node.js. In a browser you don't need it, because the browser
caches responses already, and setting it throws.

Retrieval comes from `@hyperjump/browser`. These work the same way here,
and its docs cover them:

- [HTTP caching](https://github.com/hyperjump-io/browser/blob/v2/website/http-caching.md)
- [Headers](https://github.com/hyperjump-io/browser/blob/v2/website/sessions.md#headers)
- [Redirects](https://github.com/hyperjump-io/browser/blob/v2/website/redirects.md)
- [Layers](https://github.com/hyperjump-io/browser/blob/v2/website/layers.md), for a `stack` of your own, such as one with another URL scheme

## Retrieving untrusted schemas

When `allowRetrieval` permits an HTTP(S) origin you don't control, `compile()`
and `validate()` have no built-in request timeout, no `AbortSignal` option,
and no cap on response or decompressed body size. A slow or hanging server can
stall compilation indefinitely, and a compressed payload (such as a gzip bomb)
can expand in memory before parsing.

To enforce a total timeout (covering both headers and body streaming) and a
cap on the **decoded** response body, wrap `defaultStack()` in a custom
`fetcher` layer and pass it as `stack`:

<!-- retrieval-limits -->

```javascript
import { compose, defaultStack, fetcher, withUrl } from "@hyperjump/browser";

const retrievalLimits = ({ timeout = 10_000, maxBytes = 1024 * 1024 } = {}) => (inner) => fetcher(async (request, context) => {
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]);
  const response = await inner.fetch(new Request(request, { signal }), context);

  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    await response.body?.cancel();
    throw new Error(`Response exceeds ${maxBytes} bytes`);
  }

  if (response.body === null) {
    return response;
  }

  const reader = response.body.getReader();
  let bytes = 0;
  const body = new ReadableStream({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        controller.close();
        return;
      }
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        const error = new Error(`Response exceeds ${maxBytes} bytes`);
        await reader.cancel(error);
        controller.error(error);
        return;
      }
      controller.enqueue(value);
    },
    cancel(reason) {
      return reader.cancel(reason);
    }
  });

  // `response.body` is already decoded, so drop encoding/length headers that
  // describe the compressed wire payload.
  const headers = new Headers(response.headers);
  headers.delete("content-encoding");
  headers.delete("content-length");

  const limited = new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
  return response.url ? withUrl(limited, response.url) : limited;
});
```

Pass the composed stack to [configuration](configuration.md):

```typescript
const config = jsonSchemaConfig({
  dialects: [v1Dialect],
  allowRetrieval: ["https://schemas.example.com/"],
  stack: compose(retrievalLimits({ timeout: 5_000, maxBytes: 512 * 1024 }))(defaultStack())
});
```

This layer bounds `fetch`-based retrieval (including compressed responses and
responses without `Content-Length`) and cancels the underlying stream so the
socket is released. It does not bound CPU time during schema compilation or
regular expression evaluation (`pattern` / `patternProperties`).
