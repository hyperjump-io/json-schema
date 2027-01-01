/**
 * @import { Processor } from "unified"
 * @import { RuleNeed } from "./lint-rule.d.ts"
 */

// In a module of its own, so `jsonSchemaValidate` can read what rules need
// without loading what makes rules

/** @type readonly RuleNeed[] */
export const everyNeed = ["annotations", "evaluated", "formats"];

/**
 * What a plugin made with `instanceLintRule` has its needs as. It's
 * registered, so a rule made with another copy of this package is found too.
 */
export const ruleNeedsKey = Symbol.for("@hyperjump/json-schema/lint-rule-needs");

/**
 * What the instance rules a processor was given need from
 * `jsonSchemaValidate`, leaving out rules that are off. unified calls
 * `attachers` private, but nothing else has the plugins that come later.
 *
 * @type (processor: Processor | undefined) => Set<RuleNeed>
 */
export const neededByRules = (processor) => {
  /** @type Set<RuleNeed> */
  const needed = new Set();
  for (const [plugin, config] of processor?.attachers ?? []) {
    const needs = /** @type {{ [ruleNeedsKey]?: readonly RuleNeed[] }} */ (plugin)[ruleNeedsKey];
    if (needs !== undefined && !isOff(config)) {
      for (const need of needs) {
        needed.add(need);
      }
    }
  }
  return needed;
};

/** @type (config: unknown) => boolean */
const isOff = (config) => {
  const severity = Array.isArray(config) ? /** @type unknown */ (config[0]) : config;
  return severity === false || (Array.isArray(config) && (severity === "off" || severity === 0));
};
