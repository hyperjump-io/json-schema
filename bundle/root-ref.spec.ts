import { Agent, setGlobalDispatcher } from "undici";
import { describe, it, expect, afterEach } from "vitest";
import { bundle, UUID } from "./index.js";
import { registerSchema, unregisterSchema, validate } from "../lib/index.js";
import { getKeywordName } from "../lib/experimental.js";
import "../v1/index.js";
import "../draft-2020-12/index.js";
import "../draft-2019-09/index.js";
import "../draft-07/index.js";
import "../draft-06/index.js";
import "../draft-04/index.js";

import type { SchemaObject } from "../lib/index.js";


setGlobalDispatcher(new Agent({ connect: { timeout: 100 } }));

const dialects = [
  "https://json-schema.org/v1",
  "https://json-schema.org/draft/2020-12/schema",
  "https://json-schema.org/draft/2019-09/schema",
  "http://json-schema.org/draft-07/schema",
  "http://json-schema.org/draft-06/schema",
  "http://json-schema.org/draft-04/schema"
];

const legacyDialects = [
  "http://json-schema.org/draft-07/schema",
  "http://json-schema.org/draft-06/schema",
  "http://json-schema.org/draft-04/schema"
];

const registered = new Set<string>();

const register = (schema: SchemaObject, uri: string, dialect: string) => {
  registered.add(uri);
  registerSchema(schema, uri, dialect);
};

afterEach(() => {
  for (const uri of registered) {
    unregisterSchema(uri);
  }
  registered.clear();
});

const tokens = (dialect: string) => {
  const definitionsToken = getKeywordName(dialect, "https://json-schema.org/keyword/definitions");
  const idToken = getKeywordName(dialect, "https://json-schema.org/keyword/id")
    || getKeywordName(dialect, "https://json-schema.org/keyword/draft-04/id");
  const refToken = getKeywordName(dialect, "https://json-schema.org/keyword/ref")
    || getKeywordName(dialect, "https://json-schema.org/keyword/draft-04/ref");

  return { definitionsToken, idToken, refToken };
};

const definitionsOf = (schema: SchemaObject, definitionsToken: string) => {
  return schema[definitionsToken] as Record<string, SchemaObject>;
};

describe("bundle", () => {
  describe("root $ref to a fragment of an external schema", () => {
    for (const dialect of dialects) {
      it(dialect, async () => {
        const { definitionsToken, idToken, refToken } = tokens(dialect);
        const mainUri = "https://example.test/main.json";
        const subUri = "https://example.test/sub.json";
        const ref = `${subUri}#/${definitionsToken}/integer`;

        register({
          [definitionsToken]: {
            integer: { type: "integer" }
          }
        }, subUri, dialect);
        register({ [refToken]: ref }, mainUri, dialect);

        expect((await validate(mainUri, "a")).valid).to.equal(false);
        expect((await validate(mainUri, 1)).valid).to.equal(true);

        const bundled = await bundle(mainUri);

        expect(bundled[idToken]).to.equal(mainUri);
        expect(bundled[refToken]).to.equal(ref);
        const embedded = definitionsOf(bundled, definitionsToken)[subUri];
        expect(embedded[idToken]).to.equal(subUri);
        expect(embedded[definitionsToken]).to.eql({ integer: { type: "integer" } });

        unregisterSchema(mainUri);
        unregisterSchema(subUri);
        registerSchema(bundled, mainUri, dialect);

        expect((await validate(mainUri, "a")).valid).to.equal(false);
        expect((await validate(mainUri, 1)).valid).to.equal(true);
      });
    }
  });

  describe("legacy root $ref", () => {
    for (const dialect of legacyDialects) {
      describe(dialect, () => {
        const { definitionsToken, idToken, refToken } = tokens(dialect);
        const mainUri = "https://example.test/main.json";

        it("to an external schema, not a fragment", async () => {
          const subUri = "https://example.test/sub.json";
          register({ type: "integer" }, subUri, dialect);
          register({ [refToken]: subUri }, mainUri, dialect);

          const bundled = await bundle(mainUri);

          expect(bundled[idToken]).to.equal(mainUri);
          expect(bundled[refToken]).to.equal(subUri);
          expect(definitionsOf(bundled, definitionsToken)[subUri]).to.include({
            [idToken]: subUri,
            type: "integer"
          });

          unregisterSchema(mainUri);
          unregisterSchema(subUri);
          registerSchema(bundled, mainUri, dialect);
          expect((await validate(mainUri, "a")).valid).to.equal(false);
          expect((await validate(mainUri, 1)).valid).to.equal(true);
          expect((await validate(mainUri, 1.5)).valid).to.equal(false);
        });

        it("follows references inside the referenced schema", async () => {
          const subUri = "https://example.test/sub.json";
          const otherUri = "https://example.test/other.json";
          register({ type: "integer" }, otherUri, dialect);
          register({
            [definitionsToken]: {
              integer: { [refToken]: otherUri }
            }
          }, subUri, dialect);
          register({ [refToken]: `${subUri}#/${definitionsToken}/integer` }, mainUri, dialect);

          const bundled = await bundle(mainUri);
          const definitions = definitionsOf(bundled, definitionsToken);

          expect(bundled[refToken]).to.equal(`${subUri}#/${definitionsToken}/integer`);
          expect(definitions[subUri][idToken]).to.equal(subUri);
          expect(definitions[otherUri]).to.include({ [idToken]: otherUri, type: "integer" });

          unregisterSchema(mainUri);
          unregisterSchema(subUri);
          unregisterSchema(otherUri);
          registerSchema(bundled, mainUri, dialect);
          expect((await validate(mainUri, "a")).valid).to.equal(false);
          expect((await validate(mainUri, 1)).valid).to.equal(true);
        });

        it("keeps a relative $ref and its fragment", async () => {
          const base = "https://example.test/schemas/";
          const mainUri = `${base}main.json`;
          const subUri = `${base}sub.json`;
          const ref = `sub.json#/${definitionsToken}/integer`;
          register({
            [definitionsToken]: {
              integer: { type: "integer" }
            }
          }, subUri, dialect);
          register({ [refToken]: ref }, mainUri, dialect);

          const bundled = await bundle(mainUri);

          expect(bundled[idToken]).to.equal(mainUri);
          expect(bundled[refToken]).to.equal(ref);
          expect(definitionsOf(bundled, definitionsToken)[subUri][idToken]).to.equal(subUri);

          unregisterSchema(mainUri);
          unregisterSchema(subUri);
          registerSchema(bundled, mainUri, dialect);
          expect((await validate(mainUri, "a")).valid).to.equal(false);
          expect((await validate(mainUri, 1)).valid).to.equal(true);
        });

        it("embeds a referenced schema whose root is also a $ref", async () => {
          const midUri = "https://example.test/mid.json";
          const leafUri = "https://example.test/leaf.json";
          register({ type: "integer" }, leafUri, dialect);
          register({ [refToken]: leafUri }, midUri, dialect);
          register({ [refToken]: midUri }, mainUri, dialect);

          const bundled = await bundle(mainUri);
          const definitions = definitionsOf(bundled, definitionsToken);

          expect(bundled[refToken]).to.equal(midUri);
          expect(definitions[midUri]).to.include({ [idToken]: midUri, [refToken]: leafUri });
          expect(definitions[leafUri]).to.include({ [idToken]: leafUri, type: "integer" });

          unregisterSchema(mainUri);
          unregisterSchema(midUri);
          unregisterSchema(leafUri);
          registerSchema(bundled, mainUri, dialect);
          expect((await validate(mainUri, "a")).valid).to.equal(false);
          expect((await validate(mainUri, 1)).valid).to.equal(true);
        });

        it("keeps a schema that is already embedded next to the root $ref", async () => {
          const embeddedUri = "https://example.test/integer.json";
          register({
            [refToken]: embeddedUri,
            [definitionsToken]: {
              integer: { [idToken]: embeddedUri, type: "integer" }
            }
          }, mainUri, dialect);

          const bundled = await bundle(mainUri);
          const embedded = definitionsOf(bundled, definitionsToken).integer;

          expect(bundled[idToken]).to.equal(mainUri);
          expect(bundled[refToken]).to.equal(embeddedUri);
          expect(embedded).to.include({ [idToken]: embeddedUri, type: "integer" });

          unregisterSchema(mainUri);
          registerSchema(bundled, mainUri, dialect);
          expect((await validate(mainUri, "a")).valid).to.equal(false);
          expect((await validate(mainUri, 1)).valid).to.equal(true);
        });

        it("does not embed a schema listed in externalSchemas", async () => {
          const subUri = "https://example.test/sub.json";
          const ref = `${subUri}#/${definitionsToken}/integer`;
          register({
            [definitionsToken]: {
              integer: { type: "integer" }
            }
          }, subUri, dialect);
          register({ [refToken]: ref }, mainUri, dialect);

          const bundled = await bundle(mainUri, { externalSchemas: [subUri] });

          expect(bundled[idToken]).to.equal(mainUri);
          expect(bundled[refToken]).to.equal(ref);
          expect(bundled[definitionsToken]).to.equal(undefined);
          expect((await validate(mainUri, "a")).valid).to.equal(false);
          expect((await validate(mainUri, 1)).valid).to.equal(true);
        });

        it("still resolves the $ref when definitions are named with uuid", async () => {
          const subUri = "https://example.test/sub.json";
          const ref = `${subUri}#/${definitionsToken}/integer`;
          register({
            [definitionsToken]: {
              integer: { type: "integer" }
            }
          }, subUri, dialect);
          register({ [refToken]: ref }, mainUri, dialect);

          const bundled = await bundle(mainUri, { definitionNamingStrategy: UUID });
          const definitions = definitionsOf(bundled, definitionsToken);
          const [name] = Object.keys(definitions);

          expect(bundled[refToken]).to.equal(ref);
          expect(name).to.not.equal(subUri);
          expect(definitions[name][idToken]).to.equal(subUri);

          unregisterSchema(mainUri);
          unregisterSchema(subUri);
          registerSchema(bundled, mainUri, dialect);
          expect((await validate(mainUri, "a")).valid).to.equal(false);
          expect((await validate(mainUri, 1)).valid).to.equal(true);
        });
      });
    }
  });
});
