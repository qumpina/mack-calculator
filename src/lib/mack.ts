/** Метод Мака из пособия ММиМИО, с. 145–148. Все вычисления — в тысячных. */
export const MAX_SIZE = 10;
export const SCALE = 1000;
export const EXAMPLE = [
  [8, 1, 4, 8, 9],
  [14, 11, 5, 8, 12],
  [14, 2, 10, 11, 14],
  [13, 1, 8, 3, 9],
  [8, 3, 1, 2, 3],
];

export type Matrix = number[][];
export interface Calculation {
  row: number;
  a: number;
  b: number;
  difference: number;
  columns: number[];
}
export interface Step {
  id: number;
  iteration: number;
  phase: number | "result";
  title: string;
  explanation: string;
  matrix: Matrix;
  selected: number[];
  marked: number[];
  primes: boolean[][];
  shifts: number[];
  calculations: Calculation[];
  theta?: number;
  changedColumns: number[];
  moved?: { row: number; from: number; to: number };
}
export interface Solution {
  original: Matrix;
  steps: Step[];
  assignment: number[];
  total: number;
  iterations: number;
  rowMinimumSum: number;
  columnShiftSum: number;
}

const numberFormat = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 3,
});
export const formatNumber = (value: number) => numberFormat.format(value);
const list = (values: number[]) => values.map((value) => value + 1).join(", ");
const clone = (matrix: Matrix) => matrix.map((row) => [...row]);

export function parseCell(raw: string): number {
  const value = raw.trim().replace(",", ".");
  if (!/^\d+(?:\.\d{1,3})?$/.test(value)) {
    throw new Error(
      "Введите неотрицательное число: не более 3 знаков после запятой.",
    );
  }
  const number = Number(value);
  if (number > 1_000_000)
    throw new Error("Затраты не должны превышать 1 000 000.");
  return number;
}

export function parseMatrix(raw: string[][]): Matrix {
  if (
    raw.length < 1 ||
    raw.length > MAX_SIZE ||
    raw.some((row) => row.length !== raw.length)
  ) {
    throw new Error(
      `Нужна квадратная матрица размером от 1 × 1 до ${MAX_SIZE} × ${MAX_SIZE}.`,
    );
  }
  return raw.map((row, i) =>
    row.map((value, j) => {
      try {
        return parseCell(value);
      } catch (error) {
        throw new Error(
          `Ячейка (${i + 1}, ${j + 1}): ${(error as Error).message}`,
        );
      }
    }),
  );
}

export function parseTable(text: string): string[][] {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      // Preserve empty tab/semicolon-separated cells so a missing value is an error.
      if (line.includes("\t"))
        return line.split("\t").map((cell) => cell.trim());
      if (line.includes(";")) return line.split(";").map((cell) => cell.trim());
      return line.trim().split(/ +/);
    });
  parseMatrix(rows);
  return rows;
}

export function solveMack(input: Matrix): Solution {
  // Validate the public API as well as the editor. Fixed precision avoids theta drift.
  const original = parseMatrix(input.map((row) => row.map(String)));
  const matrix = original.map((row) =>
    row.map((value) => Math.round(value * SCALE)),
  );
  const n = matrix.length;
  const selected = Array<number>(n).fill(-1);
  let marked = new Set<number>();
  let primes = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const shifts = Array<number>(n).fill(0);
  const steps: Step[] = [];
  let iteration = 0;

  function counts() {
    const result = Array<number>(n).fill(0);
    for (const column of selected) if (column >= 0) result[column]++;
    return result;
  }

  function record(
    phase: Step["phase"],
    title: string,
    explanation: string,
    extra: Partial<Step> = {},
  ) {
    steps.push({
      id: steps.length,
      iteration,
      phase,
      title,
      explanation,
      matrix: matrix.map((row) => row.map((value) => value / SCALE)),
      selected: [...selected],
      marked: [...marked].sort((a, b) => a - b),
      primes: primes.map((row) => [...row]),
      shifts: shifts.map((value) => value / SCALE),
      calculations: [],
      changedColumns: [],
      ...extra,
    });
  }

  const minima = matrix.map((row) => {
    const min = Math.min(...row);
    return row.flatMap((value, column) => (value === min ? [column] : []));
  });
  // Unique minima first, then prefer unoccupied columns; ties use the leftmost column.
  const order = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) =>
      Number(minima[a].length > 1) - Number(minima[b].length > 1) || a - b,
  );
  for (const row of order) {
    const occupied = counts();
    selected[row] =
      minima[row].find((column) => occupied[column] === 0) ?? minima[row][0];
  }
  record(
    0,
    "Подчёркиваем минимумы строк",
    "Сначала выбираем минимум в строках, где он единственный. Затем обрабатываем строки с равными минимумами, по возможности выбирая свободный столбец. При равенстве выбираем левый столбец. В каждой строке — одно подчёркивание.",
  );

  while (counts().some((count) => count === 0)) {
    iteration++;
    if (iteration > n)
      throw new Error(
        "Нарушен инвариант метода: число свободных столбцов не уменьшилось.",
      );
    marked = new Set(
      counts().flatMap((count, column) => (count > 1 ? [column] : [])),
    );
    primes = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
    // A column's first prime remembers the predecessor in the alternating tree.
    // It was reached from an already marked column, so backtracking cannot cycle.
    const predecessor = new Map<number, number>();
    record(
      1,
      "Отмечаем перегруженные столбцы",
      `Ставим «+» над столбцами ${list([...marked])}: в каждом из них больше одного подчёркивания. Нужно перенести одно из назначений в свободный столбец.`,
    );

    let freeColumn = -1;
    let expansions = 0;
    while (freeColumn < 0) {
      if (++expansions > n + 1)
        throw new Error("Не удалось построить цепочку переноса.");
      const calculations: Calculation[] = [];
      for (let row = 0; row < n; row++) {
        if (!marked.has(selected[row])) continue;
        const outside = matrix[row].flatMap((value, column) =>
          !marked.has(column) ? [value] : [],
        );
        const a = Math.min(...outside);
        const b = matrix[row][selected[row]];
        calculations.push({
          row,
          a,
          b,
          difference: a - b,
          columns: matrix[row].flatMap((value, column) =>
            !marked.has(column) && value === a ? [column] : [],
          ),
        });
      }
      const theta = Math.min(...calculations.map((item) => item.difference));
      if (!Number.isFinite(theta) || theta < 0)
        throw new Error("Нарушен инвариант минимумов строк.");
      const shown = calculations.map((item) => ({
        ...item,
        a: item.a / SCALE,
        b: item.b / SCALE,
        difference: item.difference / SCALE,
      }));
      record(
        2,
        "Вычисляем θ",
        `Рассматриваем строки с подчёркиванием в столбце «+». В каждой строке bᵢ — подчёркнутый элемент, aᵢ — минимум вне столбцов «+». θ = min(aᵢ − bᵢ) = ${formatNumber(theta / SCALE)}.${theta === 0 ? " Нулевое θ допустимо: равный минимум уже существует вне отмеченных столбцов." : ""}`,
        { theta: theta / SCALE, calculations: shown },
      );

      for (const column of marked) {
        for (const row of matrix) row[column] += theta;
        shifts[column] += theta;
      }
      const newPrimes: string[] = [];
      for (const item of calculations.filter(
        (item) => item.difference === theta,
      )) {
        for (const column of item.columns) {
          primes[item.row][column] = true;
          if (!predecessor.has(column)) predecessor.set(column, item.row);
          newPrimes.push(`(${item.row + 1}, ${column + 1})`);
        }
      }
      record(
        3,
        "Прибавляем θ и ставим штрихи",
        `Прибавляем ${formatNumber(theta / SCALE)} ко всем элементам столбцов ${list([...marked])}. Ставим штрих у новых минимумов: ${newPrimes.join(", ")}. Если минимум достигается в нескольких ячейках, отмечаем все.`,
        { theta: theta / SCALE, changedColumns: [...marked] },
      );

      const occupied = counts();
      const reached = Array.from(predecessor.keys()).sort((a, b) => a - b);
      freeColumn = reached.find((column) => occupied[column] === 0) ?? -1;
      const added = reached.filter(
        (column) => occupied[column] > 0 && !marked.has(column),
      );
      added.forEach((column) => marked.add(column));
      record(
        4,
        "Проверяем столбцы со штрихами",
        `${added.length ? `Столбцы ${list(added)} содержат и штрих, и подчёркивание: добавляем «+». ` : ""}${
          freeColumn >= 0
            ? `В столбце ${freeColumn + 1} есть штрих и нет подчёркиваний. Начинаем перенос назначений (шаг 5).`
            : "Свободного столбца со штрихом пока нет. Возвращаемся к шагу 2 с расширенным множеством столбцов «+». "
        }`,
      );
    }

    // Trace an alternating path backwards, until its overloaded root loses one selection.
    let column = freeColumn;
    let moves = 0;
    while (true) {
      if (++moves > n) throw new Error("Обнаружен цикл переноса назначений.");
      const row = predecessor.get(column);
      if (row === undefined)
        throw new Error("Не найден штрих для продолжения цепочки.");
      const from = selected[row];
      selected[row] = column;
      primes[row][column] = false;
      record(
        5,
        "Переносим подчёркивание",
        `В строке ${row + 1} превращаем штрих в столбце ${column + 1} в подчёркивание, а прежнее подчёркивание в столбце ${from + 1} снимаем. Обозначаем прежний столбец D = ${from + 1}.`,
        { moved: { row, from, to: column } },
      );
      const remaining = counts()[from];
      record(
        6,
        "Проверяем прежний столбец D",
        remaining === 0
          ? `Столбец D = ${from + 1} остался без подчёркивания. В нём есть штрих: продолжаем цепочку с шага 5.`
          : `В столбце D = ${from + 1} осталось подчёркиваний: ${remaining}. Цепочка завершена; свободных столбцов стало на один меньше.`,
      );
      if (remaining > 0) break;
      column = from;
    }

    const empty = counts().flatMap((count, column) =>
      count === 0 ? [column] : [],
    );
    marked.clear();
    primes = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
    record(
      7,
      "Проверяем план назначений",
      empty.length
        ? `Столбцы ${list(empty)} ещё без подчёркиваний. Убираем вспомогательные отметки и возвращаемся к шагу 1.`
        : "В каждой строке и каждом столбце ровно одно подчёркивание. Оптимальный план найден; вспомогательные отметки убраны.",
    );
  }

  const total =
    selected.reduce(
      (sum, column, row) => sum + Math.round(original[row][column] * SCALE),
      0,
    ) / SCALE;
  record(
    "result",
    "Оптимальное назначение",
    `Каждый работник получает одну работу, каждая работа назначена одному работнику. Считаем сумму по исходной матрице: ${selected.map((column, row) => formatNumber(original[row][column])).join(" + ")} = ${formatNumber(total)}.`,
  );
  return {
    original: clone(original),
    steps,
    assignment: [...selected],
    total,
    iterations: iteration,
    rowMinimumSum:
      matrix.reduce((sum, row) => sum + Math.min(...row), 0) / SCALE,
    columnShiftSum: shifts.reduce((sum, shift) => sum + shift, 0) / SCALE,
  };
}
