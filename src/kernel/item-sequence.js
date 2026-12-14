/**
 * @import { Expression, ItemPattern } from "./kernel.d.ts"
 */

/**
 * A state of the NFA an item pattern is evaluated with. A state either moves
 * to `next` for an item that passes `evaluate`, or moves to its `epsilon`
 * states without consuming an item.
 *
 * @template E
 * @typedef {{ epsilon: number[]; evaluate?: E; next?: number }} State
 */

/**
 * The NFA for an item pattern, with an evaluator for each item expression
 *
 * @type <E>(pattern: ItemPattern, evaluator: (of: Expression) => E) => { states: State<E>[]; start: number; end: number }
 */
export const itemSequenceStates = (pattern, evaluator) => {
  /** @typedef {ReturnType<typeof evaluator>} E */

  /** @type State<E>[] */
  const states = [];
  const addState = () => states.push({ epsilon: [] }) - 1;

  /** @type (pattern: ItemPattern) => { start: number; end: number } */
  const fragment = (pattern) => {
    if ("item" in pattern) {
      const start = addState();
      const end = addState();
      states[start].evaluate = evaluator(pattern.item);
      states[start].next = end;
      return { start, end };
    } else if ("sequence" in pattern) {
      // An empty sequence matches no items
      if (pattern.sequence.length === 0) {
        const start = addState();
        const end = addState();
        states[start].epsilon.push(end);
        return { start, end };
      }

      const parts = pattern.sequence.map(fragment);
      for (let index = 1; index < parts.length; index++) {
        states[parts[index - 1].end].epsilon.push(parts[index].start);
      }
      return { start: parts[0].start, end: /** @type {{ end: number }} */ (parts.at(-1)).end };
    } else if ("either" in pattern) {
      const parts = pattern.either.map(fragment);
      const start = addState();
      const end = addState();
      for (const part of parts) {
        states[start].epsilon.push(part.start);
        states[part.end].epsilon.push(end);
      }
      return { start, end };
    }

    const inner = fragment(pattern.repeat);
    const start = addState();
    const end = addState();
    states[start].epsilon.push(inner.start);
    states[inner.end].epsilon.push(end);
    if (pattern.min === 0) {
      states[start].epsilon.push(end);
    }
    if (pattern.max === null) {
      states[inner.end].epsilon.push(inner.start);
    }
    return { start, end };
  };

  const { start, end } = fragment(pattern);
  return { states, start, end };
};

/**
 * Add a state and the states its epsilons reach
 *
 * @type (states: State<unknown>[], state: number, reached: Set<number>) => void
 */
export const addReachable = (states, state, reached) => {
  if (reached.has(state)) {
    return;
  }

  reached.add(state);
  for (const next of states[state].epsilon) {
    addReachable(states, next, reached);
  }
};
