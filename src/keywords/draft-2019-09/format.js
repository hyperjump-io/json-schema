import formatKeyword from "../draft-07/format.js";

/**
 * @import { Keyword } from "../../keyword.d.ts"
 */

/**
 * `format` in 2019-09. It's the same as draft-07's: a format the dialect
 * doesn't support is only an annotation, even when formats are validated, as
 * the draft says. It has a URI of its own because the drafts define formats
 * differently.
 *
 * @type Keyword<string, "data">
 */
export default {
  ...formatKeyword,
  uri: "https://json-schema.org/keyword/draft-2019-09/format"
};
