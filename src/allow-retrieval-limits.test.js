import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { compose, defaultStack } from "@hyperjump/browser";
import { describe, test, beforeAll, beforeEach, afterEach, expect } from "vitest";
import { jsonSchemaConfig } from "./json-schema.js";
import { v1Dialect, v1DialectUri } from "./dialects/v1/index.js";
import { compile } from "./operations/compile.js";
import { validatorFor } from "./operations/validate-compiled.js";

/**
 * @import { JsonSchemaConfig } from "./json-schema.d.ts"
 */

/**
 * Load the exact `retrievalLimits` custom layer documented in
 * `website/guides/retrieval.md` under "Retrieving untrusted schemas".
 *
 * @type () => Promise<{ retrievalLimits: (options?: { timeout?: number; maxBytes?: number }) => any; cleanup: () => Promise<void> }>
 */
const loadDocumentedRetrievalLimits = async () => {
  const markdown = await readFile(join(import.meta.dirname, "../website/guides/retrieval.md"), "utf8");
  const codeMatch = /<!-- retrieval-limits -->\r?\n\r?\n```(?:javascript|typescript)\r?\n([\s\S]*?)```/.exec(markdown);
  if (!codeMatch) {
    throw new Error("Missing '<!-- retrieval-limits -->' code block in website/guides/retrieval.md");
  }

  const tempDir = await mkdtemp(join(tmpdir(), "retrieval-limits-doc-"));
  const browserIndex = import.meta.resolve("@hyperjump/browser");
  const source = codeMatch[1].replace("\"@hyperjump/browser\"", JSON.stringify(browserIndex))
    + "\nexport { retrievalLimits };\n";
  const filePath = join(tempDir, "example.mjs");
  await writeFile(filePath, source, "utf8");
  const mod = await import(pathToFileURL(filePath).href);
  return {
    retrievalLimits: mod.retrievalLimits,
    cleanup: () => rm(tempDir, { recursive: true, force: true })
  };
};

/**
 * Check whether an error or its cause chain is a timeout/abort error.
 *
 * @type (error: unknown) => boolean
 */
const isTimeoutError = (error) => {
  let current = error;
  while (current instanceof Error) {
    if (current.name === "TimeoutError" || current.name === "AbortError") {
      return true;
    }
    current = current.cause;
  }
  return false;
};

describe("allowRetrieval limits (documented guard layer)", () => {
  /** @type http.Server */
  let server;
  /** @type string */
  let baseUrl;
  /** @type Set<import("node:net").Socket> */
  let sockets;
  /** @type number */
  let bytesSent;
  /** @type boolean */
  let gzipResponseClosed;
  /** @type any */
  let retrievalLimits;
  /** @type () => Promise<void> */
  let cleanupDoc;
  /** @type Buffer */
  let gzipBomb;

  beforeAll(() => {
    const raw = Buffer.concat([
      Buffer.from(`{"$schema":"${v1DialectUri}","description":"`),
      Buffer.alloc(20 * 1024 * 1024, 0x20),
      Buffer.from("\",\"type\":\"string\"}")
    ]);
    gzipBomb = gzipSync(raw);
  });

  beforeEach(async () => {
    const loaded = await loadDocumentedRetrievalLimits();
    retrievalLimits = loaded.retrievalLimits;
    cleanupDoc = loaded.cleanup;
    sockets = new Set();
    bytesSent = 0;
    gzipResponseClosed = false;
    server = http.createServer((request, response) => {
      if (request.url === "/hang.schema.json") {
        // Intentionally never respond
        return;
      }

      if (request.url === "/slow-body.schema.json") {
        response.writeHead(200, { "content-type": "application/schema+json" });
        response.write(`{"$schema":"${v1DialectUri}","description":"`);
        const timer = setInterval(() => {
          if (response.destroyed) {
            clearInterval(timer);
            return;
          }
          response.write("a");
        }, 100);
        response.once("close", () => clearInterval(timer));
        return;
      }

      if (request.url === "/small.schema.json") {
        const payload = JSON.stringify({ $schema: v1DialectUri, type: "string" });
        response.writeHead(200, { "content-type": "application/schema+json" });
        response.end(payload);
        return;
      }

      if (request.url === "/a.schema.json") {
        response.writeHead(200, { "content-type": "application/schema+json" });
        response.end(JSON.stringify({
          $schema: v1DialectUri,
          type: "object",
          properties: { item: { $ref: "b.schema.json" } }
        }));
        return;
      }

      if (request.url === "/b.schema.json") {
        response.writeHead(200, { "content-type": "application/schema+json" });
        response.end(JSON.stringify({ $schema: v1DialectUri, type: "integer" }));
        return;
      }

      if (request.url === "/start.schema.json") {
        response.writeHead(302, { location: "/sub/final.schema.json" });
        response.end();
        return;
      }

      if (request.url === "/sub/final.schema.json") {
        response.writeHead(200, { "content-type": "application/schema+json" });
        response.end(JSON.stringify({ $schema: v1DialectUri, $ref: "./target.schema.json" }));
        return;
      }

      if (request.url === "/sub/target.schema.json") {
        response.writeHead(200, { "content-type": "application/schema+json" });
        response.end(JSON.stringify({ $schema: v1DialectUri, type: "boolean" }));
        return;
      }

      if (request.url === "/oversized.schema.json") {
        const totalBytes = 4 * 1024 * 1024;
        const prefix = `{"$schema":"${v1DialectUri}","description":"`;
        const suffix = "\",\"type\":\"string\"}";
        response.writeHead(200, {
          "content-type": "application/schema+json",
          "content-length": String(totalBytes)
        });
        response.write(prefix);
        bytesSent += Buffer.byteLength(prefix);
        const chunk = "a".repeat(64 * 1024);
        let remaining = totalBytes - Buffer.byteLength(prefix) - Buffer.byteLength(suffix);
        const push = () => {
          while (remaining > 0 && !response.destroyed) {
            const slice = remaining >= chunk.length ? chunk : "a".repeat(remaining);
            const ok = response.write(slice);
            bytesSent += slice.length;
            remaining -= slice.length;
            if (!ok) {
              response.once("drain", push);
              return;
            }
          }
          if (remaining <= 0 && !response.destroyed) {
            response.end(suffix);
            bytesSent += Buffer.byteLength(suffix);
          }
        };
        push();
        return;
      }

      if (request.url === "/chunked-oversized.schema.json") {
        response.writeHead(200, { "content-type": "application/schema+json" });
        const prefix = `{"$schema":"${v1DialectUri}","description":"`;
        response.write(prefix);
        bytesSent += Buffer.byteLength(prefix);
        const chunk = "b".repeat(64 * 1024);
        let sentChunks = 0;
        const push = () => {
          while (sentChunks < 48 && !response.destroyed) {
            const ok = response.write(chunk);
            bytesSent += chunk.length;
            sentChunks++;
            if (!ok) {
              response.once("drain", push);
              return;
            }
          }
          if (sentChunks >= 48 && !response.destroyed) {
            response.end("\",\"type\":\"string\"}");
          }
        };
        push();
        return;
      }

      if (request.url === "/gzip-bomb.schema.json") {
        response.writeHead(200, {
          "content-type": "application/schema+json",
          "content-encoding": "gzip",
          "content-length": String(gzipBomb.length)
        });
        bytesSent = gzipBomb.length;
        response.once("close", () => {
          gzipResponseClosed = true;
        });
        response.end(gzipBomb);
        return;
      }

      response.writeHead(404);
      response.end();
    });

    server.on("connection", (socket) => {
      sockets.add(socket);
      socket.once("close", () => sockets.delete(socket));
    });

    await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
    const address = /** @type import("node:net").AddressInfo */ (server.address());
    baseUrl = `http://127.0.0.1:${address.port}/`;
  });

  afterEach(async () => {
    await cleanupDoc?.();
    for (const socket of sockets ?? []) {
      socket.destroy();
    }
    server?.closeAllConnections?.();
    if (server) {
      await new Promise((resolve) => server.close(() => resolve(undefined)));
    }
  });

  /** @type (limits: { timeout: number; maxBytes: number }) => JsonSchemaConfig */
  const configWithLimits = (limits) => jsonSchemaConfig({
    dialects: [v1Dialect],
    allowRetrieval: [baseUrl],
    stack: compose(retrievalLimits(limits))(defaultStack())
  });

  test("compiles a normal small schema through the guard layer", async () => {
    const compiled = await compile(configWithLimits({ timeout: 2000, maxBytes: 1024 * 1024 }), `${baseUrl}small.schema.json`);
    expect(validatorFor(compiled)("hello")).to.equal(true);
    expect(validatorFor(compiled)(123)).to.equal(false);
  });

  test("preserves response.url for relative $ref and across redirects", async () => {
    const cfg = configWithLimits({ timeout: 2000, maxBytes: 1024 * 1024 });
    const compiledRel = await compile(cfg, `${baseUrl}a.schema.json`);
    expect(validatorFor(compiledRel)({ item: 42 })).to.equal(true);
    expect(validatorFor(compiledRel)({ item: "bad" })).to.equal(false);

    const compiledRedir = await compile(cfg, `${baseUrl}start.schema.json`);
    expect(validatorFor(compiledRedir)(true)).to.equal(true);
    expect(validatorFor(compiledRedir)("bad")).to.equal(false);
  });

  test("rejects a never-ending response within the timeout", async () => {
    const started = performance.now();
    const error = await compile(configWithLimits({ timeout: 200, maxBytes: 1024 * 1024 }), `${baseUrl}hang.schema.json`)
      .catch((/** @type unknown */ caught) => caught);
    const elapsed = performance.now() - started;
    expect(isTimeoutError(error)).to.equal(true);
    expect(elapsed).to.be.greaterThanOrEqual(150);
    expect(elapsed).to.be.lessThan(5000);
  });

  test("rejects a slow-body server within the total timeout", async () => {
    const started = performance.now();
    const error = await compile(configWithLimits({ timeout: 300, maxBytes: 1024 * 1024 }), `${baseUrl}slow-body.schema.json`)
      .catch((/** @type unknown */ caught) => caught);
    const elapsed = performance.now() - started;
    expect(isTimeoutError(error)).to.equal(true);
    expect(elapsed).to.be.greaterThanOrEqual(250);
    expect(elapsed).to.be.lessThan(5000);
  });

  test("rejects an over-cap response that declares Content-Length", async () => {
    await expect(
      compile(configWithLimits({ timeout: 5000, maxBytes: 1024 * 1024 }), `${baseUrl}oversized.schema.json`)
    ).rejects.toThrow(/1048576|exceed/i);
    expect(bytesSent).to.be.lessThan(4 * 1024 * 1024);
  });

  test("rejects a chunked response without Content-Length when decoded bytes exceed cap", async () => {
    await expect(
      compile(configWithLimits({ timeout: 5000, maxBytes: 512 * 1024 }), `${baseUrl}chunked-oversized.schema.json`)
    ).rejects.toThrow(/524288|exceed/i);
    expect(bytesSent).to.be.lessThan(48 * 64 * 1024);
  });

  test("rejects a gzip bomb that expands past the decoded cap", async () => {
    // `heapUsed` fluctuates with V8 GC cycles; `arrayBuffers` tracks buffered stream chunks directly.
    const buffersBefore = process.memoryUsage().arrayBuffers;
    const started = performance.now();
    await expect(
      compile(configWithLimits({ timeout: 5000, maxBytes: 1024 * 1024 }), `${baseUrl}gzip-bomb.schema.json`)
    ).rejects.toThrow(/1048576|exceed/i);
    const elapsed = performance.now() - started;
    const buffersDeltaMB = (process.memoryUsage().arrayBuffers - buffersBefore) / (1024 * 1024);
    expect(elapsed).to.be.lessThan(5000);
    expect(buffersDeltaMB).to.be.lessThan(16);
    expect(gzipResponseClosed).to.equal(true);
  });
});
