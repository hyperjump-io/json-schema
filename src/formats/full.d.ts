import type { Format } from "../format.d.ts";

/**
 * Every format JSON Schema defines. It adds draft-07 through 2020-12's
 * `hostname`, `idn-hostname`, and `idn-email` to the lite formats. They need
 * large tables of Unicode data, so no dialect comes with them, and a bundle
 * only has the tables if it uses this. Pass them in the `formats` config.
 */
export const fullFormats: readonly Format[];
