import { describe, test, expect } from "vitest";
import { hasMultiple, intersectLimits, isWithinLimits, leastIntegerMultiple, limitsExclude, limitsImply } from "./limits.js";

describe("intersectLimits", () => {
  test("the greater minimum and the lesser maximum", () => {
    expect(intersectLimits({ min: 1, max: 10 }, { min: 3, max: 5 })).toStrictEqual({ min: 3, max: 5 });
  });

  test("a limit only one has", () => {
    expect(intersectLimits({ min: 1 }, { max: 5 })).toStrictEqual({ min: 1, max: 5 });
  });

  test("no limits", () => {
    expect(intersectLimits({}, {})).toStrictEqual({});
  });

  test("a tighter exclusive limit", () => {
    expect(intersectLimits({ min: 3, exclusiveMin: true }, { min: 1 })).toStrictEqual({ min: 3, exclusiveMin: true });
  });

  test("a looser exclusive limit is left out", () => {
    expect(intersectLimits({ max: 10, exclusiveMax: true }, { max: 5 })).toStrictEqual({ max: 5 });
  });

  test("equal limits are exclusive if either is", () => {
    expect(intersectLimits({ min: 3 }, { min: 3, exclusiveMin: true })).toStrictEqual({ min: 3, exclusiveMin: true });
    expect(intersectLimits({ max: 3, exclusiveMax: true }, { max: 3 })).toStrictEqual({ max: 3, exclusiveMax: true });
  });

  test("negative limits", () => {
    expect(intersectLimits({ min: -5, max: -1 }, { min: -3, max: 0 })).toStrictEqual({ min: -3, max: -1 });
  });
});

describe("limitsImply", () => {
  test("tighter limits imply looser ones", () => {
    expect(limitsImply({ min: 3, max: 5 }, { min: 1, max: 10 })).toBe(true);
    expect(limitsImply({ min: 1, max: 10 }, { min: 3, max: 5 })).toBe(false);
  });

  test("anything implies no limit", () => {
    expect(limitsImply({}, {})).toBe(true);
    expect(limitsImply({ min: 1 }, {})).toBe(true);
  });

  test("no limit doesn't imply one", () => {
    expect(limitsImply({}, { max: 5 })).toBe(false);
  });

  test("equal limits imply each other", () => {
    expect(limitsImply({ min: 3 }, { min: 3 })).toBe(true);
    expect(limitsImply({ min: 3, exclusiveMin: true }, { min: 3, exclusiveMin: true })).toBe(true);
  });

  test("an exclusive limit implies the inclusive one at the same value, not the other way", () => {
    expect(limitsImply({ max: 3, exclusiveMax: true }, { max: 3 })).toBe(true);
    expect(limitsImply({ max: 3 }, { max: 3, exclusiveMax: true })).toBe(false);
  });
});

describe("limitsExclude", () => {
  test("a minimum above the other's maximum", () => {
    expect(limitsExclude({ min: 5 }, { max: 4 })).toBe(true);
    expect(limitsExclude({ max: 4 }, { min: 5 })).toBe(true);
  });

  test("overlapping limits", () => {
    expect(limitsExclude({ min: 1, max: 5 }, { min: 3, max: 10 })).toBe(false);
  });

  test("equal limits overlap at the value", () => {
    expect(limitsExclude({ min: 4 }, { max: 4 })).toBe(false);
  });

  test("equal limits don't overlap if either is exclusive", () => {
    expect(limitsExclude({ min: 4, exclusiveMin: true }, { max: 4 })).toBe(true);
    expect(limitsExclude({ min: 4 }, { max: 4, exclusiveMax: true })).toBe(true);
  });

  test("one side's own limits are only compared with the other's", () => {
    expect(limitsExclude({ min: 5, max: 4 }, {})).toBe(false);
  });
});

describe("isWithinLimits", () => {
  test("inclusive limits", () => {
    expect(isWithinLimits(1, { min: 1, max: 3 })).toBe(true);
    expect(isWithinLimits(3, { min: 1, max: 3 })).toBe(true);
    expect(isWithinLimits(0, { min: 1, max: 3 })).toBe(false);
    expect(isWithinLimits(4, { min: 1, max: 3 })).toBe(false);
  });

  test("exclusive limits", () => {
    expect(isWithinLimits(1, { min: 1, exclusiveMin: true })).toBe(false);
    expect(isWithinLimits(3, { max: 3, exclusiveMax: true })).toBe(false);
    expect(isWithinLimits(2, { min: 1, max: 3, exclusiveMin: true, exclusiveMax: true })).toBe(true);
  });

  test("no limits", () => {
    expect(isWithinLimits(-100, {})).toBe(true);
  });
});

describe("hasMultiple", () => {
  test("an integer is a multiple of 1", () => {
    expect(hasMultiple({ min: 1.2, max: 2.5 }, [1])).toBe(true);
    expect(hasMultiple({ min: 2, max: 2 }, [1])).toBe(true);
    expect(hasMultiple({ min: 1.2, max: 1.8 }, [1])).toBe(false);
    expect(hasMultiple({ min: -1.8, max: -1.2 }, [1])).toBe(false);
  });

  test("exclusive limits at multiples", () => {
    expect(hasMultiple({ min: 1, max: 2, exclusiveMin: true, exclusiveMax: true }, [1])).toBe(false);
    expect(hasMultiple({ min: 1, max: 3, exclusiveMin: true, exclusiveMax: true }, [1])).toBe(true);
    expect(hasMultiple({ min: 1, max: 2, exclusiveMin: true }, [1])).toBe(true);
    expect(hasMultiple({ min: 1.5, max: 2, exclusiveMin: true, exclusiveMax: true }, [1])).toBe(false);
  });

  test("a divisor", () => {
    expect(hasMultiple({ min: 1, max: 4 }, [5])).toBe(false);
    expect(hasMultiple({ min: 1, max: 5 }, [5])).toBe(true);
    expect(hasMultiple({ min: -4, max: -1 }, [5])).toBe(false);
    expect(hasMultiple({ min: -6, max: -1 }, [5])).toBe(true);
  });

  test("decimals floating point can't represent", () => {
    expect(hasMultiple({ min: 0.25, max: 0.35 }, [0.1])).toBe(true);
    expect(hasMultiple({ min: 0.31, max: 0.39 }, [0.1])).toBe(false);
    expect(hasMultiple({ min: 0.3, max: 0.3 }, [0.1])).toBe(true);
  });

  test("a multiple of every divisor", () => {
    expect(hasMultiple({ min: 1, max: 5 }, [2, 3])).toBe(false);
    expect(hasMultiple({ min: 1, max: 6 }, [2, 3])).toBe(true);
    expect(hasMultiple({ min: 1, max: 2.9 }, [1, 1.5])).toBe(false);
    expect(hasMultiple({ min: 1, max: 3 }, [1, 1.5])).toBe(true);
  });

  test("a limit that's left out", () => {
    expect(hasMultiple({ min: 1.2 }, [1])).toBe(true);
    expect(hasMultiple({ max: 1.8 }, [5])).toBe(true);
    expect(hasMultiple({}, [5])).toBe(true);
  });

  test("limits that don't overlap", () => {
    expect(hasMultiple({ min: 5, max: 4 }, [1])).toBe(false);
  });

  test("limits past 2^53", () => {
    expect(hasMultiple({ min: 2 ** 60, max: 2 ** 60, exclusiveMin: true }, [1])).toBe(false);
    expect(hasMultiple({ min: 2 ** 60, max: 2 ** 61 }, [1])).toBe(true);
    expect(hasMultiple({ min: 1e300, max: 1e300 }, [7])).toBe(false);
  });
});

describe("leastIntegerMultiple", () => {
  test.each([
    [0.01, 1n],
    [0.3, 3n],
    [1.5, 3n],
    [12.34, 617n],
    [1e-7, 1n],
    [1, 1n],
    [100, 100n],
    [1e21, 10n ** 21n]
  ])("%d", (number, expected) => {
    expect(leastIntegerMultiple(number)).to.equal(expected);
  });
});
