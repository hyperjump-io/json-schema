/**
 * @import { PluggableList } from "unified"
 */

/**
 * The rules, `lint/recommended` if none are given. It's loaded when it's
 * needed, so code that never lints never loads the rules.
 *
 * @type (plugins: PluggableList | undefined) => Promise<PluggableList>
 */
export const rulesOf = async (plugins) => plugins ?? [(await import("../lint/recommended.js")).default];
