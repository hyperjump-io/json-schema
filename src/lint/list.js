/**
 * Names, like "a, b, and c"
 *
 * @type (names: string[], conjunction?: "and" | "or") => string
 */
export const list = (names, conjunction = "and") => names.length < 3
  ? names.join(` ${conjunction} `)
  : `${names.slice(0, -1).join(", ")}, ${conjunction} ${names.at(-1)}`;
