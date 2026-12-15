import { unified } from "unified";

/**
 * @import { PluggableList } from "unified"
 */

/**
 * The rules, `lint/recommended` if none are given. It's loaded when it's
 * needed, so code that never lints never loads the rules.
 *
 * @type (plugins: PluggableList | undefined) => Promise<ReturnType<typeof unified>>
 */
export const linter = async (plugins) => {
  return unified()
    .use(plugins ?? [(await import("../lint/recommended.js")).default])
    .freeze();
};
