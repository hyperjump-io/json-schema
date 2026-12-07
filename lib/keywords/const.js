import * as Browser from "@hyperjump/browser";
import * as Instance from "../instance.js";
import { deterministicStringify } from "../common.js";
import { getKeywordName } from "../keywords.js";


const id = "https://json-schema.org/keyword/const";

// Read from the parent so a value that was processed as a schema isn't followed
const compile = (schema, _ast, parentSchema) => {
  const constKeywordName = getKeywordName(schema.document.dialectId, id);
  return deterministicStringify(Browser.value(parentSchema)[constKeywordName]);
};

const interpret = (const_, instance) => deterministicStringify(Instance.value(instance)) === const_;

export default { id, compile, interpret };
