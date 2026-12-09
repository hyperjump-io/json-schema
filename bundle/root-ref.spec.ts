import { Agent, setGlobalDispatcher } from "undici";
import { describe, it, expect, afterEach } from "vitest";
import { registerSchema, unregisterSchema } from "../lib/index.js";
import { getKeywordName } from "../lib/experimental.js";
import "../v1/index.js";
import "../draft-2020-12/index.js";
import "../draft-2019-09/index.js";
import "../draft-07/index.js";
import "../draft-06/index.js";
import "../draft-04/index.js";
import { bundle, BundleError } from "./index.js";

import type { SchemaObject } from "../lib/index.js";


setGlobalDispatcher(new Agent({ connect: { timeout: 100 } }));

const legacyDialects = [
  "http://json-schema.org/draft-04/schema",
  "http://json-schema.org/draft-06/schema",
  "http://json-schema.org/draft-07/schema"
];

const modernDialects = [
  "https://json-schema.org/v1",
  "https://json-schema.org/draft/2020-12/schema",
  "https://json-schema.org/draft/2019-09/schema"
];

const idToken = (dialect: string) => {
  return getKeywordName(dialect, "https://json-schema.org/keyword/id")
    || getKeywordName(dialect, "https://json-schema.org/keyword/draft-04/id");
};

const definitionsToken = (dialect: string) => {
  return getKeywordName(dialect, "https://json-schema.org/keyword/definitions");
};

const refToken = (dialect: string) => {
  return getKeywordName(dialect, "https://json-schema.org/keyword/ref")
    || getKeywordName(dialect, "https://json-schema.org/keyword/draft-04/ref");
};

// toSchema appends "#" for dialects whose identifier keyword is the legacy one.
const schemaKeyword = (dialect: string) => {
  const legacyId = getKeywordName(dialect, "https://json-schema.org/keyword/draft-04/id");
  return legacyId ? `${dialect}#` : dialect;
};

const registered: string[] = [];

const register = (schema: SchemaObject, uri: string, dialect: string) => {
  registered.push(uri);
  registerSchema(schema, uri, dialect);
};

afterEach(() => {
  for (const uri of registered) {
    unregisterSchema(uri);
  }
  registered.length = 0;
});

const rootRefMessage = (uri: string, ref: string, dialect: string) => {
  return `Cannot bundle '${uri}'. Its root is a $ref ('${ref}'). '${dialect}' ignores keywords beside $ref, so referenced schemas cannot be embedded without rewriting the schema. bundle() does not rewrite schemas. Wrap the $ref in allOf before bundling.`;
};

describe("bundle", () => {
  describe("legacy root $ref", () => {
    for (const dialect of legacyDialects) {
      it(`${dialect} throws instead of returning the referenced document`, async () => {
        const definitions = definitionsToken(dialect);
        const refKeyword = refToken(dialect);
        const mainUri = `https://example.test/${dialect}/main.json`;
        const subUri = `https://example.test/${dialect}/sub.json`;
        const ref = `${subUri}#/${definitions}/integer`;

        register({
          [definitions]: {
            integer: { type: "integer" }
          }
        }, subUri, dialect);
        register({ [refKeyword]: ref }, mainUri, dialect);

        await expect(bundle(mainUri)).rejects.toThrow(BundleError);
        await expect(bundle(mainUri)).rejects.toThrow(rootRefMessage(mainUri, ref, dialect));
      });
    }

    it("throws when a draft-07 root $ref has siblings", async () => {
      const dialect = "http://json-schema.org/draft-07/schema";
      const mainUri = "https://example.test/siblings/main.json";
      const subUri = "https://example.test/siblings/sub.json";
      const ref = `${subUri}#/definitions/integer`;

      register({
        definitions: {
          integer: { type: "integer" }
        }
      }, subUri, dialect);
      register({
        $ref: ref,
        definitions: {
          ignored: { type: "string" }
        }
      }, mainUri, dialect);

      await expect(bundle(mainUri)).rejects.toThrow(BundleError);
      await expect(bundle(mainUri)).rejects.toThrow(rootRefMessage(mainUri, ref, dialect));
    });

    it("throws when a draft-07 root $ref points at itself", async () => {
      const dialect = "http://json-schema.org/draft-07/schema";
      const mainUri = "https://example.test/self/main.json";

      register({ $ref: "#" }, mainUri, dialect);

      await expect(bundle(mainUri)).rejects.toThrow(rootRefMessage(mainUri, "#", dialect));
    });

    it("throws for a draft-07 file whose root is a $ref", async () => {
      await expect(bundle("./bundle/file-schemas/root-ref.schema.json")).rejects.toThrow(BundleError);
      await expect(bundle("./bundle/file-schemas/root-ref.schema.json")).rejects.toThrow("string.schema.json");
      await expect(bundle("./bundle/file-schemas/root-ref.schema.json")).rejects.toThrow("http://json-schema.org/draft-07/schema");
    });

    it("throws for a draft-07 file whose root $ref cannot be retrieved", async () => {
      await expect(bundle("./bundle/file-schemas/root-ref-missing.schema.json")).rejects.toThrow(BundleError);
      await expect(bundle("./bundle/file-schemas/root-ref-missing.schema.json")).rejects.toThrow("missing.schema.json");
    });
  });

  describe("root $ref where siblings are applied", () => {
    for (const dialect of modernDialects) {
      it(`${dialect} keeps the root $ref and embeds the referenced schema`, async () => {
        const definitions = definitionsToken(dialect);
        const refKeyword = refToken(dialect);
        const id = idToken(dialect);
        const mainUri = `https://example.test/${dialect}/main.json`;
        const subUri = `https://example.test/${dialect}/sub.json`;
        const ref = `${subUri}#/${definitions}/integer`;

        register({
          [definitions]: {
            integer: { type: "integer" }
          }
        }, subUri, dialect);
        register({ [refKeyword]: ref }, mainUri, dialect);

        const bundled = await bundle(mainUri);

        expect(bundled).to.eql({
          $schema: schemaKeyword(dialect),
          [id]: mainUri,
          [refKeyword]: ref,
          [definitions]: {
            [subUri]: {
              [id]: subUri,
              [definitions]: {
                integer: { type: "integer" }
              }
            }
          }
        });
      });
    }
  });

  describe("non-root $ref", () => {
    for (const dialect of [...modernDialects, ...legacyDialects]) {
      it(`${dialect} embeds the referenced schema`, async () => {
        const definitions = definitionsToken(dialect);
        const refKeyword = refToken(dialect);
        const id = idToken(dialect);
        const mainUri = `https://example.test/${dialect}/nested.json`;
        const subUri = `https://example.test/${dialect}/string.json`;

        register({ type: "string" }, subUri, dialect);
        register({
          type: "object",
          properties: {
            foo: { [refKeyword]: subUri }
          }
        }, mainUri, dialect);

        const bundled = await bundle(mainUri);

        expect(bundled).to.eql({
          $schema: schemaKeyword(dialect),
          [id]: mainUri,
          type: "object",
          properties: {
            foo: { [refKeyword]: subUri }
          },
          [definitions]: {
            [subUri]: {
              [id]: subUri,
              type: "string"
            }
          }
        });
      });
    }

    it("draft-07 still bundles a $ref wrapped in allOf", async () => {
      const dialect = "http://json-schema.org/draft-07/schema";
      const mainUri = "https://example.test/allof/main.json";
      const subUri = "https://example.test/allof/sub.json";

      register({ type: "string" }, subUri, dialect);
      register({
        allOf: [{ $ref: subUri }]
      }, mainUri, dialect);

      const bundled = await bundle(mainUri);

      expect(bundled).to.eql({
        $schema: `${dialect}#`,
        $id: mainUri,
        allOf: [{ $ref: subUri }],
        definitions: {
          [subUri]: {
            $id: subUri,
            type: "string"
          }
        }
      });
    });
  });
});
