import formatKeyword from "../draft-07/format.js";

/**
 * @import { Keyword } from "../../keyword.d.ts"
 */

/**
 * `format` in draft-06. It's the same as draft-07's, but has a URI of its
 * own because the drafts define formats differently.
 *
 * @type Keyword<string, "data">
 */
export default {
  ...formatKeyword,
  uri: "https://json-schema.org/keyword/draft-06/format"
};
