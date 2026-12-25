import formatKeyword from "../format.js";

/**
 * @import { Keyword } from "../../keyword.d.ts"
 */

/**
 * `format` in 2020-12. It's the same as `format`, but every dialect's
 * `format` has a URI of its own, because an annotation is only the format's
 * name and dialects define the names differently.
 *
 * @type Keyword<string, "data">
 */
export default {
  ...formatKeyword,
  uri: "https://json-schema.org/keyword/draft-2020-12/format"
};
