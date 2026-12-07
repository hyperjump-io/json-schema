import * as Browser from "@hyperjump/browser";
import * as Instance from "../instance.js";
import { deterministicStringify } from "../common.js";


const id = "https://json-schema.org/keyword/enum";

const compile = (schema) => Browser.value(schema).map(deterministicStringify);

const interpret = (enum_, instance) => enum_.includes(deterministicStringify(Instance.value(instance)));

export default { id, compile, interpret };
