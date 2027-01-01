import { fromJs, fromJson } from "@hyperjump/browser";
import { withRelativeFileUris } from "./kernel-uris.js";
import { astInstance, jsInstance } from "./instance.js";
import { withLastNames } from "./last-names.js";
import { optimize } from "./optimize.js";
import { fast } from "./fast.js";
import { FLAG } from "../output/flag.js";
import { noUrl } from "../identifiers.js";

/**
 * @import { Json } from "@hyperjump/browser"
 * @import * as API from "./validator.d.ts"
 * @import { KernelDefinitions } from "./kernel.d.ts"
 * @import { AnnotationEvaluationOptions, EvaluationOptions } from "../operations/validate.d.ts"
 * @import { JsonSyntaxError, OutputFormat } from "../output/output-format.d.ts"
 * @import { EvaluationPlugin } from "./evaluation-plugin.d.ts"
 * @import { InstanceOps } from "../keyword.d.ts"
 * @import { Kernel } from "./kernel.d.ts"
 * @import { Instrumented, instrumented } from "./instrumented.js"
 * @import { InstanceNode } from "./instance.js"
 */

/**
 * @template I
 * @typedef {(instance: I, plugins?: EvaluationPlugin[]) => boolean} Evaluate
 */

/**
 * What an evaluation annotates, as bits: `0` for nothing, `ANNOTATES` for
 * annotations, and with them `EVALUATED` for what's evaluated and `FORMATS`
 * for formats that don't assert (`evaluated` and `formats` in
 * `AnnotationEvaluationOptions`)
 *
 * @typedef {number} Annotating
 */
const ANNOTATES = 1;
const EVALUATED = 2;
const FORMATS = 4;

// Shared by every evaluation of an instance that wasn't parsed from JSON text
/** @type JsonSyntaxError[] */
const noSyntaxErrors = /** @type JsonSyntaxError[] */ (/** @type unknown */ (Object.freeze([])));

/** @implements API.Validator */
export class Validator {
  /** @type KernelDefinitions */
  #definitions;

  /** @type Kernel */
  #kernel;

  /**
   * Evaluators are built the first time they're needed, each from the kernel
   * optimized for what it can observe. They're indexed by mode (see
   * {@link modeIndex}) because they're looked up on every evaluation.
   *
   * @type (Evaluate<Json> | undefined)[]
   */
  #jsEvaluators;

  /** @type (Evaluate<InstanceNode> | undefined)[] */
  #astEvaluators;

  /**
   * The evaluator for `validate` without output or plugins. It's the most
   * common call, so it doesn't go through `#evaluate`.
   *
   * @type ((instance: Json) => boolean) | undefined
   */
  #jsFlag;

  /**
   * @param {KernelDefinitions} definitions
   * @param {Kernel} kernel
   */
  constructor(definitions, kernel) {
    this.#definitions = definitions;
    this.#kernel = kernel;
    this.#jsEvaluators = [];
    this.#astEvaluators = [];
  }

  get uri() {
    return this.#kernel.uri;
  }

  get kernel() {
    return this.#kernel;
  }

  /** @type API.Validator["flagEvaluator"] */
  flagEvaluator() {
    this.#jsFlag ??= fast(this.#definitions, optimize(this.#kernel, { fast: true, plugins: false, annotations: false, marks: false }));
    return this.#jsFlag;
  }

  /** @type API.Validator["validate"] */
  validate(readonlyInstance, options, evaluator) {
    // Evaluating only reads the instance
    const instance = /** @type Json */ (readonlyInstance);
    if (options === undefined) {
      return /** @type any */ (this.flagEvaluator()(instance));
    }

    return this.#evaluate(this.#jsEvaluator, instance, 0, options, noSyntaxErrors, evaluator);
  }

  /** @type (annotating: Annotating, plugins: EvaluationPlugin[], evaluator: typeof instrumented | undefined) => Evaluate<Json> */
  #jsEvaluator = (annotating, plugins, evaluator) => {
    if (annotating) {
      throw Error("Annotating needs an AST");
    } else if (plugins.length === 0) {
      return this.flagEvaluator();
    }

    const index = modeIndex(0, plugins);
    this.#jsEvaluators[index] ??= this.#instrumented(evaluator, jsInstance, false, 0, plugins);
    return this.#jsEvaluators[index];
  };

  /** @type API.Validator["validateJson"] */
  validateJson(json, options, evaluator) {
    const { document, errors } = fromJson(json, noUrl);
    return this.#evaluateAst(document.children[0], 0, options, errors, evaluator);
  }

  /** @type API.Validator["validateNode"] */
  validateNode(node, options, evaluator) {
    return this.#evaluateAst(/** @type InstanceNode */ (node), 0, options, noSyntaxErrors, evaluator);
  }

  /** @type API.Validator["annotate"] */
  annotate(instance, options, evaluator) {
    let node;
    try {
      node = fromJs(instance, noUrl);
    } catch (error) {
      // An AST is of JSON, and a value can have what JSON doesn't
      throw TypeError("The value to annotate isn't JSON. It has something JSON can't have, like `undefined`.", { cause: error });
    }
    const output = this.#evaluateAst(node, annotatingFor(options), options, noSyntaxErrors, evaluator);
    return { output, status: "success", node };
  }

  /** @type API.Validator["annotateJson"] */
  annotateJson(json, options, evaluator) {
    const { document, errors } = fromJson(json, noUrl);
    const node = document.children[0];
    const output = this.#evaluateAst(node, annotatingFor(options), options, errors, evaluator);
    return { output, status: document.status, node };
  }

  /** @type API.Validator["annotateNode"] */
  annotateNode(node, options, evaluator) {
    return this.#evaluateAst(/** @type InstanceNode */ (node), annotatingFor(options), options, noSyntaxErrors, evaluator);
  }

  /** @type API.Validator["serialize"] */
  serialize() {
    return JSON.stringify(withRelativeFileUris(this.#kernel));
  }

  /** @type API.Validator["mapKernel"] */
  mapKernel(map) {
    return new Validator(this.#definitions, map(this.#kernel, this.#definitions));
  }

  /**
   * @template R
   * @param {InstanceNode} node
   * @param {Annotating} annotating
   * @param {EvaluationOptions<R> | undefined} options
   * @param {JsonSyntaxError[]} syntaxErrors
   * @param {typeof instrumented | undefined} evaluator
   * @returns {R}
   */
  #evaluateAst(node, annotating, options, syntaxErrors, evaluator) {
    // A name an object has more than once is the last property with it
    return this.#evaluate(this.#astEvaluator, withLastNames(node, annotating !== 0), annotating, options, syntaxErrors, evaluator);
  }

  /** @type (annotating: Annotating, plugins: EvaluationPlugin[], evaluator: typeof instrumented | undefined) => Evaluate<InstanceNode> */
  #astEvaluator = (annotating, plugins, evaluator) => {
    const index = modeIndex(annotating, plugins);
    this.#astEvaluators[index] ??= this.#instrumented(evaluator, astInstance, true, annotating, plugins);
    return this.#astEvaluators[index];
  };

  /**
   * An evaluator for plugins, annotating, or ASTs, from the kernel optimized
   * for what the plugins can see
   *
   * @type <I>(evaluator: typeof instrumented | undefined, ops: InstanceOps<I>, isAst: boolean, annotating: Annotating, plugins: EvaluationPlugin[]) => Instrumented<I>
   */
  #instrumented(evaluator, ops, isAst, annotating, plugins) {
    if (evaluator === undefined) {
      throw Error("Evaluating with output, plugins, annotations, or an AST needs the instrumented evaluator");
    }
    const evaluated = (annotating & EVALUATED) !== 0;
    const formats = (annotating & FORMATS) !== 0;
    const annotations = annotating !== 0 || plugins.some((plugin) => plugin.annotation !== undefined);
    const kernel = optimize(this.#kernel, { fast: annotating === 0 && plugins.length === 0, plugins: plugins.length > 0, annotations, marks: evaluated });
    return evaluator(this.#definitions, kernel, { instance: ops, isAst, annotating: annotating !== 0, evaluated, formats, instrumented: plugins.length > 0 });
  }

  /** @type API.Validator["prepare"] */
  prepare(isAst, annotate, options, evaluator) {
    const evaluatorFor = isAst ? this.#astEvaluator : this.#jsEvaluator;
    const annotating = annotate ? annotatingFor(options) : 0;
    const format = options?.output ?? FLAG;
    const plugins = options?.plugins ?? [];

    // The evaluators `#evaluate` uses for these options
    if (format === FLAG) {
      evaluatorFor(annotating, plugins, evaluator);
      return;
    }

    const { plugin } = format();
    if (plugins.length === 0) {
      evaluatorFor(annotating, plugins, evaluator);
      if (plugin) {
        evaluatorFor(0, [plugin], evaluator);
      }
    } else {
      evaluatorFor(annotating, plugin ? [...plugins, plugin] : plugins, evaluator);
    }
  }

  /**
   * Evaluate without plugins if possible, because that's fastest. The output
   * format's plugin only runs if the instance turns out to be invalid,
   * unless there are other plugins. Then everything runs in one evaluation
   * so no plugin sees the instance twice.
   *
   * @template I
   * @template R
   * @param {(annotating: Annotating, plugins: EvaluationPlugin[], evaluator: typeof instrumented | undefined) => Evaluate<I>} evaluatorFor
   * @param {I} instance
   * @param {Annotating} annotating
   * @param {EvaluationOptions<R> | undefined} options
   * @param {JsonSyntaxError[]} syntaxErrors
   * @param {typeof instrumented | undefined} evaluator
   * @returns {R}
   */
  #evaluate(evaluatorFor, instance, annotating, options, syntaxErrors, evaluator) {
    const format = /** @type OutputFormat<R> */ (options?.output ?? FLAG);
    const plugins = options?.plugins ?? [];
    const isParsed = syntaxErrors.length === 0;

    // FLAG doesn't need anything from its format, so it isn't called
    if (format === FLAG) {
      const valid = evaluatorFor(annotating, plugins, evaluator)(instance, plugins);
      return /** @type R */ (valid && isParsed);
    }

    const { plugin, output } = format();

    let valid;
    if (plugins.length === 0) {
      valid = evaluatorFor(annotating, plugins, evaluator)(instance);
      if (!valid && plugin) {
        evaluatorFor(0, [plugin], evaluator)(instance, [plugin]);
      }
    } else {
      /** @type EvaluationPlugin[] */
      const allPlugins = plugin ? [...plugins, plugin] : plugins;
      valid = evaluatorFor(annotating, allPlugins, evaluator)(instance, allPlugins);
    }

    return output(valid && isParsed, syntaxErrors);
  }
}

/**
 * Evaluators depend on whether there are plugins and whether one has an
 * `annotation` hook, not on which plugins they are. Plugins are often
 * created for each call, so a cache keyed by plugin would miss every time.
 *
 * @type (annotating: Annotating, plugins: EvaluationPlugin[]) => number
 */
const modeIndex = (annotating, plugins) => {
  const instrumented = plugins.length > 0;
  const annotationHook = instrumented && plugins.some((plugin) => plugin.annotation !== undefined);
  return annotating * 4 + (instrumented ? 2 : 0) + (annotationHook ? 1 : 0);
};

/** @type (options: AnnotationEvaluationOptions<any> | undefined) => Annotating */
const annotatingFor = (options) => ANNOTATES | (options?.evaluated ? EVALUATED : 0) | (options?.formats ? FORMATS : 0);
