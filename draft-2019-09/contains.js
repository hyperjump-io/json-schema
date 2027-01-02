import * as Instance from "../lib/instance.js";
import { Validation } from "../lib/experimental.js";
import contains from "../lib/keywords/contains.js";


// In 2019-09, the items that pass `contains` aren't evaluated. `unevaluatedItems` reads `contains` from 2020-12 on.
const id = "https://json-schema.org/keyword/draft-2019-09/contains";

const interpret = ({ contains, minContains, maxContains }, instance, context) => {
  if (Instance.typeOf(instance) !== "array") {
    return true;
  }

  let matches = 0;
  for (const item of Instance.iter(instance)) {
    if (Validation.interpret(contains, item, context)) {
      matches++;
    }
  }
  return matches >= minContains && matches <= maxContains;
};

export default { id, compile: contains.compile, interpret };
