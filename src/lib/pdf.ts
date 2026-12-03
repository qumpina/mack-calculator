import type { jsPDF } from "jspdf";
import { formatNumber, type Solution, type Step, type Matrix } from "./mack.ts";

/** Vector PDF with embedded Cyrillic font. Independent of the current UI state. */
export function createSolutionPdf(
  solution: Solution,
  Pdf: typeof jsPDF,
  font: string,
): jsPDF {
  const pdf = new Pdf({
    orientation: solution.original.length > 7 ? "landscape" : "portrait",
    compress: true,
    putOnlyUsedFonts: true,
  });
  pdf.addFileToVFS("DejaVuSans.ttf", font);
  pdf.addFont("DejaVuSans.ttf", "DejaVuSans", "normal");
  pdf.setFont("DejaVuSans");
  pdf.setProperties({
    title: "Решение задачи о назначениях методом Мака",
    subject: "Полный пошаговый разбор",
  });
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const usable = width - 2 * margin;
  let y = margin;

  function newPage() {
    pdf.addPage();
    y = margin;
  }
  function room(space: number) {
    if (y + space > height - 15) newPage();
  }
  function paragraph(text: string, size = 10, gap = 4) {
    pdf.setFontSize(size);
    pdf.setTextColor(38, 59, 53);
    const lines: string[] = pdf.splitTextToSize(text, usable);
    const lineHeight = size * 0.48;
    for (const line of lines) {
      room(lineHeight);
      pdf.text(line, margin, y + lineHeight);
      y += lineHeight;
    }
    y += gap;
  }

  function table(
    headers: string[],
    rows: string[][],
    decorate?: (
      row: number,
      column: number,
      x: number,
      top: number,
      cellWidth: number,
      cellHeight: number,
    ) => void,
  ) {
    const cellWidth = usable / headers.length;
    const cellHeight = 8;
    function drawRow(values: string[], row: number) {
      values.forEach((value, column) => {
        const x = margin + column * cellWidth;
        pdf.setFillColor(
          row < 0 ? 234 : 255,
          row < 0 ? 243 : 255,
          row < 0 ? 237 : 255,
        );
        pdf.setDrawColor(209, 221, 213);
        pdf.rect(x, y, cellWidth, cellHeight, "FD");
        if (row >= 0) decorate?.(row, column, x, y, cellWidth, cellHeight);
        pdf.setTextColor(38, 59, 53);
        pdf.setFontSize(9);
        const textWidth = pdf.getTextWidth(value);
        if (textWidth > cellWidth - 3)
          pdf.setFontSize((9 * (cellWidth - 3)) / textWidth);
        pdf.text(value, x + cellWidth / 2, y + 5.2, { align: "center" });
      });
      y += cellHeight;
    }
    room(cellHeight * 2);
    drawRow(headers, -1);
    rows.forEach((row, index) => {
      if (y + cellHeight > height - 15) {
        newPage();
        drawRow(headers, -1);
      }
      drawRow(row, index);
    });
    y += 5;
  }

  function matrix(data: Matrix, step?: Step) {
    const calculations = step?.calculations ?? [];
    const headers = [
      "i / j",
      ...data[0].map(
        (_, j) => `${step?.marked.includes(j) ? "+ " : ""}З${j + 1}`,
      ),
    ];
    if (calculations.length) headers.push("aᵢ − bᵢ");
    const rows = data.map((row, i) => {
      const values = [
        `Р${i + 1}`,
        ...row.map(
          (value, j) =>
            `${formatNumber(value)}${step?.primes[i]?.[j] ? "′" : ""}`,
        ),
      ];
      if (calculations.length) {
        const item = calculations.find((item) => item.row === i);
        values.push(
          item
            ? `${formatNumber(item.difference)}${item.difference === step?.theta ? " min" : ""}`
            : "—",
        );
      }
      return values;
    });
    table(headers, rows, (row, column, x, top, w, h) => {
      const j = column - 1;
      if (j < 0 || j >= data.length || !step) return;
      if (step.selected[row] === j) pdf.setFillColor(223, 238, 227);
      else if (step.primes[row]?.[j]) pdf.setFillColor(238, 231, 248);
      else if (step.marked.includes(j)) pdf.setFillColor(250, 243, 222);
      else return;
      pdf.rect(x + 0.2, top + 0.2, w - 0.4, h - 0.4, "F");
      if (step.selected[row] === j) {
        pdf.setDrawColor(23, 107, 84);
        pdf.setLineWidth(0.4);
        pdf.line(x + 2, top + h - 1, x + w - 2, top + h - 1);
        pdf.setLineWidth(0.2);
      }
    });
  }

  paragraph("Задача о назначениях. Метод Мака", 16, 6);
  paragraph("Исходная матрица", 12);
  matrix(solution.original);
  paragraph("Оптимальное назначение", 12);
  table(
    ["Работник", "Задание", "Исходные затраты"],
    solution.assignment.map((column, row) => [
      String(row + 1),
      String(column + 1),
      formatNumber(solution.original[row][column]),
    ]),
  );
  paragraph(
    `Минимальные затраты: ${solution.assignment.map((column, row) => formatNumber(solution.original[row][column])).join(" + ")} = ${formatNumber(solution.total)}.`,
    12,
  );
  paragraph(
    `Сумма минимумов итоговой матрицы минус сумма сдвигов столбцов: ${formatNumber(solution.rowMinimumSum)} − ${formatNumber(solution.columnShiftSum)} = ${formatNumber(solution.total)}.`,
  );
  paragraph(
    "Обозначения: подчёркивание — выбранный минимум; + — отмеченный столбец; штрих ′ — кандидат на перенос. min в столбце разностей показывает значение θ.",
  );

  for (const step of solution.steps) {
    newPage();
    paragraph(`Состояние ${step.id + 1} из ${solution.steps.length}`, 10);
    const phase =
      step.phase === "result"
        ? "Результат"
        : step.phase === 0
          ? "Подготовка"
          : `Итерация ${step.iteration}, шаг ${step.phase}`;
    paragraph(`${phase}. ${step.title}`, 13);
    paragraph(step.explanation);
    if (step.theta !== undefined)
      paragraph(`θ = ${formatNumber(step.theta)}`, 11);
    matrix(step.matrix, step);
    if (step.calculations.length) {
      room(23);
      paragraph("Расчёт θ = min(aᵢ − bᵢ)", 11);
      table(
        ["Строка", "aᵢ", "bᵢ", "aᵢ − bᵢ"],
        step.calculations.map((item) => [
          `Р${item.row + 1}`,
          formatNumber(item.a),
          formatNumber(item.b),
          `${formatNumber(item.a)} − ${formatNumber(item.b)} = ${formatNumber(item.difference)}${item.difference === step.theta ? " min" : ""}`,
        ]),
      );
    }
  }
  const pages = pdf.getNumberOfPages();
  for (let index = 1; index <= pages; index++) {
    pdf.setPage(index);
    pdf.setFontSize(8);
    pdf.setTextColor(110, 125, 115);
    pdf.text(`Метод Мака · ${index} / ${pages}`, width - margin, height - 7, {
      align: "right",
    });
  }
  return pdf;
}
