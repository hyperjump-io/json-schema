import * as Browser from "@hyperjump/browser";
import { jrefToJson } from "../common.js";
import { getKeywordName } from "../keywords.js";


const id = "https://json-schema.org/keyword/examples";

// Read from the parent so a value that was processed as a schema isn't followed
const compile = (schema, _ast, parentSchema) => {
  const keywordName = getKeywordName(schema.document.dialectId, id);
  return jrefToJson(Browser.value(parentSchema)[keywordName]);
};
const interpret = () => true;
const annotation = (examples) => examples;

export default { id, compile, interpret, annotation };
