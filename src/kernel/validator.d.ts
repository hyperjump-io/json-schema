import type { Json, JsonErrorNode, JsonNode, ReadonlyJson } from "@hyperjump/browser";
import type { AnnotationEvaluationOptions, AnnotationResult, EvaluationOptions } from "../operations/validate.d.ts";
import type { Kernel, KernelDefinitions } from "./kernel.d.ts";
import type { instrumented } from "./instrumented.js";

/**
 * A compiled schema's evaluators, which `CompiledSchema` is. It isn't part
 * of the API. Operations evaluate with it (see `validatorFor`).
 *
 * Output formats, plugins, annotating, and ASTs need the instrumented
 * evaluator (`evaluator`), which the validator doesn't import, so code that
 * only validates values without output doesn't load it. The operations
 * that need it import it and pass it.
 */
export class Validator {
  constructor(definitions: KernelDefinitions, kernel: Kernel);

  readonly uri: string;

  /** The kernel as it was lowered, before it's optimized */
  readonly kernel: Kernel;

  /**
   * The evaluator for a value with FLAG output and no plugins, built the
   * first time it's asked for
   */
  flagEvaluator(): (instance: Json) => boolean;

  /**
   * Builds every evaluator an evaluation with these options can use, so
   * none is built during an evaluation. With an output format, that
   * includes the one for its plugin, which only runs if an instance is
   * invalid. The format is called once, to see what its plugin observes.
   */
  prepare(isAst: boolean, annotating: boolean, options: AnnotationEvaluationOptions<any> | undefined, evaluator?: typeof instrumented): void;

  validate<R = boolean>(instance: ReadonlyJson, options?: EvaluationOptions<R>, evaluator?: typeof instrumented): R;
  validateJson<R = boolean>(json: string, options?: EvaluationOptions<R>, evaluator?: typeof instrumented): R;
  validateNode<R = boolean>(node: JsonNode<unknown, JsonErrorNode> | JsonErrorNode, options?: EvaluationOptions<R>, evaluator?: typeof instrumented): R;
  annotate<R = boolean>(instance: ReadonlyJson, options?: AnnotationEvaluationOptions<R>, evaluator?: typeof instrumented): AnnotationResult<R>;
  annotateJson<R = boolean>(json: string, options?: AnnotationEvaluationOptions<R>, evaluator?: typeof instrumented): AnnotationResult<R>;
  annotateNode<R = boolean>(node: JsonNode<unknown, JsonErrorNode> | JsonErrorNode, options?: AnnotationEvaluationOptions<R>, evaluator?: typeof instrumented): R;
  serialize(): string;

  /** A validator for a kernel made from this one's, with the same definitions */
  mapKernel(map: (kernel: Kernel, definitions: KernelDefinitions) => Kernel): Validator;
}
