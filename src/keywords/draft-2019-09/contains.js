/**
 * @import { Keyword } from "../../keyword.d.ts"
 * @import { Expression } from "../../kernel/kernel.d.ts"
 */

/**
 * `contains` in 2019-09. It's 2020-12's, but the items that pass aren't
 * evaluated: `unevaluatedItems` reads `contains` from 2020-12 on.
 *
 * @type Keyword<Expression, "schema">
 */
export default {
  uri: "https://json-schema.org/keyword/draft-2019-09/contains",
  siblings: { minContains: "https://json-schema.org/keyword/minContains", maxContains: "https://json-schema.org/keyword/maxContains" },
  shape: "schema",
  lower: (schema, { minContains, maxContains }) => ({
    op: "contains",
    of: schema,
    min: typeof minContains === "number" ? minContains : 1,
    max: typeof maxContains === "number" ? maxContains : null,
    marks: false
  })
};
