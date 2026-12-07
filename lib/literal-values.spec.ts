import { describe, test, expect, afterEach } from "vitest";
import { registerSchema, unregisterSchema, validate } from "./index.js";
import { getSchema, toSchema } from "./experimental.js";
import { annotate } from "../annotations/index.js";
import * as AnnotatedInstance from "../annotations/annotated-instance.js";
import "../draft-2020-12/index.js";
import "../draft-04/index.js";


// Any location in a schema can be read as a schema or as data. A location that looks like an embedded schema is
// processed as one, but reading it as data still gets the JSON as it was written.
describe("Values that look like embedded schemas", () => {
  const schemaUri = "https://example.com/literal-values";
  const dialectId = "https://json-schema.org/draft/2020-12/schema";

  afterEach(() => {
    unregisterSchema(schemaUri);
  });

  test("const", async () => {
    registerSchema({ const: { $id: "urn:x:y" } }, schemaUri, dialectId);
    const check = await validate(schemaUri);

    expect(check({ $id: "urn:x:y" }).valid).to.equal(true);
    expect(check({}).valid).to.equal(false);
  });

  test("const with a nested value", async () => {
    registerSchema({ const: { foo: { $id: "urn:x:y", $anchor: "foo" } } }, schemaUri, dialectId);
    const check = await validate(schemaUri);

    expect(check({ foo: { $id: "urn:x:y", $anchor: "foo" } }).valid).to.equal(true);
    expect(check({ foo: {} }).valid).to.equal(false);
  });

  test("enum", async () => {
    registerSchema({ enum: [{ $id: "urn:x:y", a: 1 }, 42] }, schemaUri, dialectId);
    const check = await validate(schemaUri);

    expect(check({ $id: "urn:x:y", a: 1 }).valid).to.equal(true);
    expect(check({ a: 1 }).valid).to.equal(false);
    expect(check({}).valid).to.equal(false);
  });

  test("default", async () => {
    registerSchema({ default: { $id: "urn:x:y", a: 1 } }, schemaUri, dialectId);
    const instance = await annotate(schemaUri, {});

    expect(AnnotatedInstance.annotation(instance, "default", dialectId)).to.eql([{ $id: "urn:x:y", a: 1 }]);
  });

  test("examples", async () => {
    registerSchema({ examples: [{ $id: "urn:x:y", a: 1 }] }, schemaUri, dialectId);
    const instance = await annotate(schemaUri, {});

    expect(AnnotatedInstance.annotation(instance, "examples", dialectId)).to.eql([[{ $id: "urn:x:y", a: 1 }]]);
  });

  test("the location can still be referenced as a schema", async () => {
    registerSchema({
      $ref: "urn:x:y",
      const: { $id: "urn:x:y", type: "string" }
    }, schemaUri, dialectId);
    const check = await validate(schemaUri);

    expect(check(42).valid).to.equal(false);
  });

  test("toSchema", async () => {
    registerSchema({ const: { $id: "urn:x:y", a: 1 } }, schemaUri, dialectId);
    const schema = await getSchema(schemaUri);

    expect(toSchema(schema)).to.eql({
      $schema: dialectId,
      $id: schemaUri,
      const: { $id: "urn:x:y", a: 1 }
    });
  });

  describe("draft-04", () => {
    const draft04 = "http://json-schema.org/draft-04/schema";

    test("const-like enum with id", async () => {
      registerSchema({ enum: [{ id: "urn:x:y" }] }, schemaUri, draft04);
      const check = await validate(schemaUri);

      expect(check({ id: "urn:x:y" }).valid).to.equal(true);
      expect(check({}).valid).to.equal(false);
    });

    test("toSchema keeps an embedded id with a $ref", async () => {
      registerSchema({
        definitions: {
          foo: { id: "urn:x:y", $ref: "#/definitions/bar" },
          bar: { type: "string" }
        }
      }, schemaUri, draft04);
      const schema = await getSchema(schemaUri);

      expect(toSchema(schema)).to.eql({
        $schema: `${draft04}#`,
        id: schemaUri,
        definitions: {
          foo: { id: "urn:x:y", $ref: "#/definitions/bar" },
          bar: { type: "string" }
        }
      });
    });

    test("toSchema keeps a $ref", async () => {
      registerSchema({
        definitions: {
          foo: { $ref: "#/definitions/bar" },
          bar: { type: "string" }
        }
      }, schemaUri, draft04);
      const schema = await getSchema(schemaUri);

      expect(toSchema(schema)).to.eql({
        $schema: `${draft04}#`,
        id: schemaUri,
        definitions: {
          foo: { $ref: "#/definitions/bar" },
          bar: { type: "string" }
        }
      });
    });
  });
});
