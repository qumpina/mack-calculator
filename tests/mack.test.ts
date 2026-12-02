import test from "node:test";
import assert from "node:assert/strict";
import {
  EXAMPLE,
  SCALE,
  parseCell,
  parseMatrix,
  parseTable,
  solveMack,
  type Matrix,
  type Solution,
} from "../src/lib/mack.ts";

// Independent oracle: enumerate every permutation for small matrices.
function bruteForce(matrix: Matrix): number {
  let best = Infinity;
  function visit(row: number, used: number, cost: number) {
    if (row === matrix.length) {
      best = Math.min(best, cost);
      return;
    }
    for (let column = 0; column < matrix.length; column++) {
      if (!(used & (1 << column)))
        visit(
          row + 1,
          used | (1 << column),
          cost + Math.round(matrix[row][column] * SCALE),
        );
    }
  }
  visit(0, 0, 0);
  return best / SCALE;
}

function checkInvariants(solution: Solution) {
  assert.equal(new Set(solution.assignment).size, solution.original.length);
  assert.equal(
    Math.round((solution.rowMinimumSum - solution.columnShiftSum) * SCALE),
    Math.round(solution.total * SCALE),
  );
  const steps = solution.steps;
  for (const step of steps) {
    for (let row = 0; row < step.matrix.length; row++) {
      assert.equal(
        step.matrix[row][step.selected[row]],
        Math.min(...step.matrix[row]),
        `row minimum: state ${step.id}, row ${row}`,
      );
      for (let column = 0; column < step.matrix.length; column++) {
        assert.equal(
          Math.round(step.matrix[row][column] * SCALE),
          Math.round(solution.original[row][column] * SCALE) +
            Math.round(step.shifts[column] * SCALE),
        );
        if (step.primes[row][column])
          assert.equal(
            step.matrix[row][column],
            Math.min(...step.matrix[row]),
            "prime is a row minimum",
          );
      }
    }
    if (step.phase === 3) {
      const prev = steps[step.id - 1];
      for (let row = 0; row < step.matrix.length; row++)
        for (let col = 0; col < step.matrix.length; col++) {
          assert.equal(
            Math.round(step.matrix[row][col] * SCALE) -
              Math.round(prev.matrix[row][col] * SCALE),
            step.marked.includes(col) ? Math.round(step.theta! * SCALE) : 0,
          );
        }
    }
  }
}

test("пример 11.2: 21 и последовательность θ из пособия", () => {
  const solution = solveMack(EXAMPLE);
  assert.equal(solution.total, 21);
  assert.deepEqual(solution.assignment, [0, 2, 1, 3, 4]);
  assert.deepEqual(
    solution.steps.filter((step) => step.phase === 2).map((step) => step.theta),
    [1, 1, 0, 1, 2, 2],
  );
  assert.equal(solution.iterations, 3);
  assert.equal(solution.steps.length, 34);
  checkInvariants(solution);
});

test("все операции 1–7 представлены, цепочка переноса действительно продолжается", () => {
  const { steps } = solveMack(EXAMPLE);
  assert.deepEqual(
    [...new Set(steps.map((step) => step.phase))],
    [0, 1, 2, 3, 4, 5, 6, 7, "result"],
  );
  assert.ok(
    steps.some((step, i) => step.phase === 6 && steps[i + 1]?.phase === 5),
  );
});

test("нулевые и одинаковые затраты, единственная ячейка, дроби и предельные значения", () => {
  const cases = [
    [[0]],
    [[1_000_000]],
    [[1.123]],
    [
      [1.001, 1.002],
      [1.001, 1.003],
    ],
    Array.from({ length: 5 }, () => Array(5).fill(0)),
    Array.from({ length: 4 }, () => Array(4).fill(17)),
    [
      [1_000_000, 0, 999_999.999],
      [1_000_000, 0.001, 1_000_000],
      [0, 0, 999_999.999],
    ],
    [
      [0, 0, 2],
      [0, 1, 0],
      [0, 1, 1],
    ],
  ];
  for (const matrix of cases) {
    const solution = solveMack(matrix);
    assert.equal(solution.total, bruteForce(matrix));
    checkInvariants(solution);
  }
});

test("равные минимумы: сначала строки с единственным минимумом", () => {
  const solution = solveMack([
    [1, 1, 9],
    [1, 8, 8],
    [9, 9, 1],
  ]);
  assert.deepEqual(solution.steps[0].selected, [1, 0, 2]);
  assert.equal(solution.iterations, 0);
});

test("1200 случайных матриц: сравнение с полным перебором и инварианты всех состояний", () => {
  let seed = 271828;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (let index = 0; index < 1200; index++) {
    const n = 2 + (index % 6);
    const matrix = Array.from({ length: n }, () =>
      Array.from(
        { length: n },
        () => Math.floor(random() * 20) / (index % 3 === 0 ? 1000 : 1),
      ),
    );
    const solution = solveMack(matrix);
    assert.equal(solution.total, bruteForce(matrix), JSON.stringify(matrix));
    checkInvariants(solution);
  }
});

test("максимальный размер 10 × 10: независимая проверка динамическим программированием", () => {
  const matrix = Array.from({ length: 10 }, (_, i) =>
    Array.from({ length: 10 }, (_, j) => (i * 19 + j * 7 + i * j * 13) % 97),
  );
  const dp = Array<number>(1 << 10).fill(Infinity);
  dp[0] = 0;
  for (let mask = 0; mask < dp.length; mask++) {
    const row = mask.toString(2).replaceAll("0", "").length;
    if (row === 10) continue;
    for (let column = 0; column < 10; column++) {
      if (!(mask & (1 << column))) {
        const next = mask | (1 << column);
        dp[next] = Math.min(dp[next], dp[mask] + matrix[row][column]);
      }
    }
  }
  const solution = solveMack(matrix);
  assert.equal(solution.total, dp.at(-1));
  checkInvariants(solution);
});

test("исходная матрица не изменяется, снимки состояний независимы", () => {
  const original = structuredClone(EXAMPLE);
  const solution = solveMack(original);
  assert.deepEqual(original, EXAMPLE);
  const before = structuredClone(solution.steps[1]);
  solution.steps[0].matrix[0][0] = 900;
  solution.steps[0].selected[0] = -1;
  solution.steps[0].primes[0][0] = true;
  assert.deepEqual(solution.steps[1], before);
});

test("ввод десятичных чисел, вставка из Excel и разделители", () => {
  assert.equal(parseCell(" 2,125 "), 2.125);
  assert.deepEqual(parseTable("1\t2\r\n3\t4"), [
    ["1", "2"],
    ["3", "4"],
  ]);
  assert.deepEqual(parseTable("1,2; 2,3\n3,4; 4,5"), [
    ["1,2", "2,3"],
    ["3,4", "4,5"],
  ]);
  assert.deepEqual(
    parseMatrix([
      ["0", "2.5"],
      ["3,125", "1000000"],
    ]),
    [
      [0, 2.5],
      [3.125, 1000000],
    ],
  );
});

test("ошибочные, неполные и чрезмерно точные данные отклоняются", () => {
  for (const value of [
    "",
    " ",
    "-1",
    "NaN",
    "Infinity",
    "1e3",
    "1.0001",
    "1.2.3",
    "1000000.001",
  ])
    assert.throws(() => parseCell(value));
  for (const matrix of [
    [],
    [["1", "2"]],
    [["1", "2"], ["3"]],
    Array.from({ length: 11 }, () => Array(11).fill("0")),
  ])
    assert.throws(() => parseMatrix(matrix));
  assert.throws(() => parseTable("1\t\t2\n3\t4\t5\n6\t7\t8"));
  assert.throws(() => parseTable("1 2\n\n3 4"));
  assert.throws(() => solveMack([[NaN]]));
});
