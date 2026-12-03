import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createSolutionPdf } from "../src/lib/pdf.ts";
import { solveMack, EXAMPLE } from "../src/lib/mack.ts";
import type { jsPDF } from "jspdf";

// Use the exact self-contained browser distribution shipped with the application.
const sandbox = {
  atob,
  btoa,
  console,
  TextEncoder,
  TextDecoder,
  jspdf: undefined as { jsPDF: typeof jsPDF } | undefined,
};
runInNewContext(
  readFileSync(
    new URL("../public/vendor/jspdf.umd.min.js", import.meta.url),
    "utf8",
  ),
  sandbox,
);
const Pdf = sandbox.jspdf!.jsPDF;
const font = readFileSync(
  new URL("../public/fonts/DejaVuSans.ttf", import.meta.url),
).toString("base64");

test("PDF содержит исходные данные и все состояния, поддерживает кириллицу", () => {
  const solution = solveMack(EXAMPLE);
  const pdf = createSolutionPdf(solution, Pdf, font);
  const content = pdf.output();
  assert.ok(content.startsWith("%PDF-"));
  assert.ok(content.includes("/FontFile2"), "embedded font");
  assert.ok(content.includes("/ToUnicode"), "searchable Unicode text");
  assert.equal(pdf.getNumberOfPages(), solution.steps.length + 1);
  assert.equal(pdf.getFont().fontName, "DejaVuSans");
  assert.equal(solution.total, 21);
});

test("PDF строится для 1 × 1 и больших дробных затрат в матрице 10 × 10", () => {
  for (const matrix of [
    [[0]],
    Array.from({ length: 10 }, (_, i) =>
      Array.from(
        { length: 10 },
        (_, j) => 999999 + ((i * 7 + j * 13) % 999) / 1000,
      ),
    ),
  ]) {
    const solution = solveMack(matrix);
    const pdf = createSolutionPdf(solution, Pdf, font);
    assert.ok(pdf.getNumberOfPages() >= solution.steps.length + 1);
    assert.ok(pdf.output("arraybuffer").byteLength > 1000);
    assert.ok(pdf.output().includes("%%EOF"));
  }
});
