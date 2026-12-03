<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { downloadSolutionPdf } from "./lib/downloadPdf";
import CostMatrix from "./components/CostMatrix.vue";
import SolutionStep from "./components/SolutionStep.vue";
import {
  EXAMPLE,
  MAX_SIZE,
  formatNumber,
  parseCell,
  parseMatrix,
  parseTable,
  solveMack,
  type Solution,
} from "./lib/mack";

const storageKey = "mack-calculator:matrix:v1";
const raw = ref(EXAMPLE.map((row) => row.map(String)));
try {
  const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
  if (
    Array.isArray(saved) &&
    saved.every(
      (row) =>
        Array.isArray(row) && row.every((value) => typeof value === "string"),
    )
  ) {
    parseMatrix(saved);
    raw.value = saved;
  }
} catch {
  /* Invalid or unavailable storage must not prevent local use. */
}

const size = computed(() => raw.value.length);
const solution = ref<Solution | null>(solveMack(parseMatrix(raw.value)));
const activeStep = ref(0);
const stepNumber = ref("1");
const stepError = ref("");
const resultCard = ref<HTMLElement | null>(null);
const pdfBusy = ref(false);
const pdfError = ref("");
watch(activeStep, (index) => {
  stepNumber.value = String(index + 1);
  stepError.value = "";
});
const view = ref<"steps" | "all">("steps");
const page = ref<"calculator" | "theory">("calculator");
const error = ref("");
const dirty = ref(false);
const importOpen = ref(false);
const importText = ref("");
const importError = ref("");
const notice = ref("");
const current = computed(() => solution.value?.steps[activeStep.value]);
const validation = computed(() => {
  try {
    parseMatrix(raw.value);
    return "";
  } catch (cause) {
    return (cause as Error).message;
  }
});
const formula = computed(() =>
  solution.value?.assignment
    .map((column, row) => formatNumber(solution.value!.original[row][column]))
    .join(" + "),
);

watch(
  raw,
  () => {
    solution.value = null;
    activeStep.value = 0;
    stepNumber.value = "1";
    stepError.value = "";
    pdfError.value = "";
    dirty.value = true;
    error.value = "";
    notice.value = "";
    try {
      localStorage.setItem(storageKey, JSON.stringify(raw.value));
    } catch {
      /* Storage is optional. */
    }
  },
  { deep: true, flush: "sync" },
);

function changeSize(event: Event) {
  const nextSize = Number((event.target as HTMLSelectElement).value);
  raw.value = Array.from({ length: nextSize }, (_, i) =>
    Array.from({ length: nextSize }, (_, j) => raw.value[i]?.[j] ?? "0"),
  );
}
function example() {
  raw.value = EXAMPLE.map((row) => row.map(String));
  calculate();
  notice.value = "Загружен пример 11.2 из пособия.";
}
function calculate() {
  error.value = "";
  stepNumber.value = "1";
  stepError.value = "";
  try {
    solution.value = solveMack(parseMatrix(raw.value));
    activeStep.value = 0;
    dirty.value = false;
  } catch (cause) {
    error.value = (cause as Error).message;
  }
}
function invalidCell(value: string) {
  try {
    parseCell(value);
    return false;
  } catch {
    return true;
  }
}
function importMatrix() {
  try {
    raw.value = parseTable(importText.value);
    importOpen.value = false;
    importError.value = "";
    notice.value = "Матрица вставлена. Нажмите «Решить задачу».";
  } catch (cause) {
    importError.value = (cause as Error).message;
  }
}
function pasteMatrix(event: ClipboardEvent) {
  const text = event.clipboardData?.getData("text") ?? "";
  if (!/[\t\n;]/.test(text)) return;
  event.preventDefault();
  importText.value = text;
  importMatrix();
  if (importError.value) importOpen.value = true;
}
async function showAnswer() {
  if (!solution.value) calculate();
  await nextTick();
  resultCard.value?.scrollIntoView({ block: "start" });
  resultCard.value?.focus({ preventScroll: true });
}
function jumpToStep() {
  const number = Number(stepNumber.value);
  if (
    !solution.value ||
    !Number.isInteger(number) ||
    number < 1 ||
    number > solution.value.steps.length
  ) {
    stepError.value = `Введите целый номер от 1 до ${solution.value?.steps.length ?? 1}.`;
    return;
  }
  activeStep.value = number - 1;
  stepError.value = "";
  view.value = "steps";
}
async function savePdf() {
  if (!solution.value || pdfBusy.value) return;
  pdfBusy.value = true;
  pdfError.value = "";
  try {
    await downloadSolutionPdf(solution.value);
  } catch {
    pdfError.value = "Не удалось скачать PDF. Попробуйте ещё раз.";
  } finally {
    pdfBusy.value = false;
  }
}
const phases = [
  "Минимумы",
  "Столбцы «+»",
  "Расчёт θ",
  "Сдвиг и штрихи",
  "Проверка штрихов",
  "Перенос",
  "Столбец D",
  "Проверка плана",
];
function plural(count: number, forms: [string, string, string]) {
  const lastTwo = count % 100;
  if (lastTwo >= 11 && lastTwo <= 14) return forms[2];
  const last = count % 10;
  return last === 1 ? forms[0] : last >= 2 && last <= 4 ? forms[1] : forms[2];
}
</script>

<template>
  <div class="app-shell">
    <header class="site-header">
      <a
        class="brand"
        href="#"
        @click.prevent="page = 'calculator'"
        aria-label="Метод Мака, калькулятор"
      >
        <span class="brand-icon" aria-hidden="true"
          ><svg viewBox="0 0 32 32"><path d="M7 24V8l9 11 9-11v16" /></svg
        ></span>
        <span
          >метод<span class="brand-accent">мака</span
          ><span class="brand-subtitle">ИССЛЕДОВАНИЕ ОПЕРАЦИЙ</span></span
        >
      </a>
      <nav aria-label="Основная навигация">
        <button
          :class="{ active: page === 'calculator' }"
          :aria-current="page === 'calculator' ? 'page' : undefined"
          @click="page = 'calculator'"
        >
          Калькулятор
        </button>
        <button
          :class="{ active: page === 'theory' }"
          :aria-current="page === 'theory' ? 'page' : undefined"
          @click="page = 'theory'"
        >
          Как это работает
        </button>
      </nav>
    </header>

    <main>
      <section class="hero">
        <div>
          <div class="eyebrow">
            <span class="eyebrow-line"></span> Линейное программирование
          </div>
          <h1>Задача о назначениях<span class="heading-dot">.</span></h1>
          <p>
            Найдите оптимальное распределение работ методом Мака.<br
              class="desktop-break"
            />
            От исходной матрицы до ответа — с объяснением каждого шага.
          </p>
        </div>
        <div
          class="hero-formula"
          aria-label="Минимизировать сумму затрат: сумма c i j, умноженных на x i j"
        >
          <span class="formula-label">Каждому работнику — одна работа</span>
          <div>
            <span class="math-min">min</span> <span class="math-sum">∑</span
            ><span class="math-term">c<sub>ij</sub> x<sub>ij</sub></span>
          </div>
          <span class="formula-foot">Минимум общих затрат</span>
        </div>
      </section>

      <template v-if="page === 'calculator'">
        <div class="workspace">
          <aside class="input-column">
            <section class="card input-card" aria-labelledby="input-title">
              <div class="card-heading">
                <div class="section-icon" aria-hidden="true">▦</div>
                <h2 id="input-title">Исходные данные</h2>
              </div>
              <p class="muted input-intro">
                Задайте затраты для каждой пары «работник — работа».
              </p>
              <div class="size-control">
                <label for="matrix-size">Размер матрицы</label>
                <div class="select-wrap">
                  <select id="matrix-size" :value="size" @change="changeSize">
                    <option v-for="n in MAX_SIZE" :key="n" :value="n">
                      {{ n }} × {{ n }}
                    </option>
                  </select>
                </div>
              </div>
              <div class="editor-labels">
                <span>Р — работник</span><span>З — задание</span>
              </div>
              <div
                class="matrix-scroll input-scroll"
                tabindex="0"
                role="region"
                aria-label="Ввод матрицы затрат"
              >
                <table class="input-matrix">
                  <caption class="sr-only">
                    Исходная матрица затрат
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">i / j</th>
                      <th v-for="j in size" :key="j" scope="col">З{{ j }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, i) in raw" :key="i">
                      <th scope="row">Р{{ i + 1 }}</th>
                      <td v-for="(_, j) in row" :key="j">
                        <input
                          v-model="raw[i][j]"
                          type="text"
                          inputmode="decimal"
                          autocomplete="off"
                          :aria-label="`Затраты: работник ${i + 1}, задание ${j + 1}`"
                          :aria-invalid="invalidCell(raw[i][j])"
                          :class="{ invalid: invalidCell(raw[i][j]) }"
                          @paste="pasteMatrix"
                          @keydown.enter="calculate"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p class="input-hint">
                Числа от 0 до 1 000 000, до 3 знаков после запятой. Можно
                вставить таблицу из Excel.
              </p>
              <div class="input-tools">
                <button class="text-button" @click="example">
                  Пример из пособия</button
                ><button
                  class="text-button"
                  :aria-expanded="importOpen"
                  @click="importOpen = !importOpen"
                >
                  Вставить таблицу
                </button>
              </div>
              <div v-if="importOpen" class="import-area">
                <label for="matrix-import">Вставьте квадратную таблицу</label>
                <textarea
                  id="matrix-import"
                  v-model="importText"
                  rows="5"
                  placeholder="8 1 4&#10;14 11 5&#10;14 2 10"
                  aria-describedby="import-hint"
                ></textarea>
                <p id="import-hint" class="input-hint">
                  Строки — с новой строки. Между числами — пробел, табуляция или
                  «;». Запятая — десятичный разделитель.
                </p>
                <p v-if="importError" role="alert" class="error-message">
                  {{ importError }}
                </p>
                <button class="button secondary small" @click="importMatrix">
                  Применить матрицу
                </button>
              </div>
              <p v-if="validation || error" class="error-message" role="alert">
                {{ validation || error }}
              </p>
              <button
                class="button primary solve-button"
                :disabled="!!validation"
                @click="calculate"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m7 4 8 6-8 6Z" /></svg
                >Решить задачу
              </button>
              <p class="local-note">Вычисления выполняются в вашем браузере</p>
              <button
                class="button secondary answer-button"
                :disabled="!!validation"
                @click="showAnswer"
              >
                Посмотреть ответ
              </button>
              <p v-if="notice" class="notice" role="status">{{ notice }}</p>
            </section>
          </aside>

          <div class="solution-column">
            <section class="card walkthrough" aria-labelledby="solution-title">
              <div class="solution-toolbar">
                <div class="card-heading">
                  <div class="section-icon" aria-hidden="true">≡</div>
                  <h2 id="solution-title">Ход решения</h2>
                </div>
                <div
                  class="view-switch"
                  role="group"
                  aria-label="Режим просмотра"
                >
                  <button
                    :class="{ active: view === 'steps' }"
                    :aria-pressed="view === 'steps'"
                    @click="view = 'steps'"
                  >
                    По шагам</button
                  ><button
                    :class="{ active: view === 'all' }"
                    :aria-pressed="view === 'all'"
                    @click="view = 'all'"
                  >
                    Полный разбор
                  </button>
                </div>
              </div>
              <template v-if="solution && current">
                <form class="step-jump" @submit.prevent="jumpToStep" novalidate>
                  <label for="step-number">Номер шага</label>
                  <input
                    id="step-number"
                    v-model="stepNumber"
                    type="number"
                    min="1"
                    :max="solution.steps.length"
                    step="1"
                    :aria-invalid="!!stepError"
                    :aria-describedby="stepError ? 'step-error' : 'step-range'"
                  />
                  <span id="step-range">из {{ solution.steps.length }}</span>
                  <button class="button secondary small" type="submit">
                    Перейти
                  </button>
                  <p
                    v-if="stepError"
                    id="step-error"
                    class="error-message"
                    role="alert"
                  >
                    {{ stepError }}
                  </p>
                </form>
                <div class="legend" aria-label="Обозначения">
                  <span
                    ><b class="legend-underline">8</b> выбранный минимум</span
                  ><span><b class="legend-plus">+</b> отмеченный столбец</span
                  ><span
                    ><b class="legend-prime">8′</b> кандидат на перенос</span
                  >
                </div>
                <template v-if="view === 'steps'">
                  <div
                    class="step-content"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    <SolutionStep
                      :step="current"
                      :total="solution.steps.length"
                    />
                  </div>
                  <div class="step-navigation">
                    <button
                      class="button secondary"
                      :disabled="activeStep === 0"
                      @click="activeStep--"
                    >
                      Назад</button
                    ><label class="step-picker"
                      ><span class="sr-only">Перейти к состоянию</span
                      ><select v-model.number="activeStep">
                        <option
                          v-for="step in solution.steps"
                          :key="step.id"
                          :value="step.id"
                        >
                          {{ step.id + 1 }}.
                          {{
                            step.phase === "result"
                              ? "Результат"
                              : step.phase === 0
                                ? "Подготовка"
                                : `Ит. ${step.iteration} · ${phases[step.phase]}`
                          }}
                        </option>
                      </select></label
                    ><button
                      class="button primary"
                      :disabled="activeStep === solution.steps.length - 1"
                      @click="activeStep++"
                    >
                      Далее
                    </button>
                  </div>
                  <div
                    class="step-progress"
                    role="progressbar"
                    :aria-valuenow="activeStep + 1"
                    :aria-valuemin="1"
                    :aria-valuemax="solution.steps.length"
                    aria-label="Просмотр решения"
                  >
                    <span
                      :style="{
                        width: `${((activeStep + 1) / solution.steps.length) * 100}%`,
                      }"
                    ></span>
                  </div>
                </template>
                <div v-else class="full-walkthrough">
                  <SolutionStep
                    v-for="step in solution.steps"
                    :key="step.id"
                    :step="step"
                    :total="solution.steps.length"
                  />
                </div>
              </template>
              <div v-else class="empty-state">
                <div class="empty-matrix" aria-hidden="true">
                  [ c<sub>ij</sub> ]
                </div>
                <h3>
                  {{ dirty ? "Матрица изменена" : "Начните с исходных данных" }}
                </h3>
                <p>
                  Нажмите «Решить задачу», чтобы получить назначения и подробный
                  ход решения.
                </p>
              </div>
            </section>

            <section
              v-if="solution"
              class="card result-card"
              ref="resultCard"
              tabindex="-1"
              aria-labelledby="result-title"
            >
              <div class="result-heading">
                <div>
                  <div class="eyebrow">Оптимальный план</div>
                  <h2 id="result-title">Каждому — своё задание</h2>
                </div>
                <span class="success-mark" aria-label="Решение найдено">✓</span>
              </div>
              <div class="result-body">
                <div class="assignment-list">
                  <div
                    v-for="(column, row) in solution.assignment"
                    :key="row"
                    class="assignment-row"
                  >
                    <span class="worker-badge">Р{{ row + 1 }}</span
                    ><span>Работник {{ row + 1 }}</span
                    ><span
                      class="assignment-connector"
                      aria-hidden="true"
                    ></span
                    ><span>Задание {{ column + 1 }}</span
                    ><strong>{{
                      formatNumber(solution.original[row][column])
                    }}</strong>
                  </div>
                </div>
                <div class="total-box">
                  <span>Минимальные затраты</span
                  ><strong data-testid="total">{{
                    formatNumber(solution.total)
                  }}</strong
                  ><span class="total-formula"
                    >{{ formula }} = {{ formatNumber(solution.total) }}</span
                  >
                </div>
              </div>
              <details class="proof">
                <summary>Почему это оптимум?</summary>
                <p>
                  Подчёркнутые элементы остаются минимумами своих строк. В
                  итоговой матрице они занимают разные столбцы, поэтому
                  одновременно достигается минимум каждой строки.
                </p>
                <p>
                  Прибавление константы ко всему столбцу одинаково меняет
                  стоимость любого допустимого назначения: из каждого столбца
                  берётся ровно один элемент.
                </p>
                <p>
                  Сумма минимумов итоговой матрицы − сумма сдвигов столбцов =
                  {{ formatNumber(solution.rowMinimumSum) }} −
                  {{ formatNumber(solution.columnShiftSum) }} =
                  <strong>{{ formatNumber(solution.total) }}</strong
                  >. Если оптимальных планов несколько, показан один из них.
                </p>
                <CostMatrix
                  :matrix="solution.original"
                  :selected="solution.assignment"
                  caption="Оптимальные назначения в исходной матрице"
                />
              </details>
              <div class="result-footer">
                <span
                  >{{ solution.steps.length }}
                  {{
                    plural(solution.steps.length, [
                      "состояние",
                      "состояния",
                      "состояний",
                    ])
                  }}
                  ·
                  {{ solution.iterations }}
                  {{
                    plural(solution.iterations, [
                      "итерация",
                      "итерации",
                      "итераций",
                    ])
                  }}</span
                ><button
                  class="text-button"
                  :disabled="pdfBusy"
                  :aria-busy="pdfBusy"
                  @click="savePdf"
                >
                  {{ pdfBusy ? "Подготовка PDF…" : "Скачать PDF" }}
                </button>
              </div>
              <p v-if="pdfError" class="error-message" role="alert">
                {{ pdfError }}
              </p>
            </section>
          </div>
        </div>
      </template>

      <section v-else class="theory-layout">
        <article class="card theory-card">
          <div class="eyebrow">Коротко о главном</div>
          <h2>Как работает метод Мака</h2>
          <p>
            Есть n работников и n заданий. Элемент cᵢⱼ — затраты работника i на
            задание j. Нужно назначить каждому работнику ровно одно задание, а
            каждое задание — ровно одному работнику так, чтобы сумма затрат была
            минимальной.
          </p>
          <div class="theory-formula">
            min ∑ᵢ ∑ⱼ cᵢⱼxᵢⱼ <span>∑ⱼ xᵢⱼ = 1 · ∑ᵢ xᵢⱼ = 1 · xᵢⱼ ∈ {0, 1}</span>
          </div>
          <h3>Подготовка</h3>
          <p>
            Подчеркните минимум каждой строки. Сначала обработайте строки с
            единственным минимумом, затем при равенстве выбирайте свободные
            столбцы. Если в каждом столбце ровно одно подчёркивание, решение уже
            оптимально.
          </p>
          <ol class="method-list">
            <li>
              <h3>Отметить столбцы</h3>
              <p>
                Поставьте «+» над столбцами с несколькими подчёркнутыми
                элементами.
              </p>
            </li>
            <li>
              <h3>Найти θ</h3>
              <p>
                Для каждой строки с подчёркиванием в столбце «+» найдите bᵢ —
                подчёркнутый элемент и aᵢ — минимум вне отмеченных столбцов.
                Возьмите θ = min(aᵢ − bᵢ). Нулевое θ допустимо.
              </p>
            </li>
            <li>
              <h3>Преобразовать матрицу</h3>
              <p>
                Прибавьте θ ко всем элементам отмеченных столбцов. Поставьте
                штрихи у элементов aᵢ, на которых достигнуто минимальное
                различие.
              </p>
            </li>
            <li>
              <h3>Проверить штрихи</h3>
              <p>
                Отметьте «+» столбцы, где есть и штрих, и подчёркивание. Если
                есть столбец со штрихом без подчёркивания, переходите к
                переносу. Иначе повторите шаг 2.
              </p>
            </li>
            <li>
              <h3>Перенести назначение</h3>
              <p>
                В свободном столбце замените штрих подчёркиванием. Уберите
                прежнее подчёркивание в той же строке. Назовите его столбец D.
              </p>
            </li>
            <li>
              <h3>Продолжить цепочку</h3>
              <p>
                Если в столбце D не осталось подчёркивания, вернитесь к шагу 5
                для штриха в этом столбце. Иначе завершите цепочку.
              </p>
            </li>
            <li>
              <h3>Проверить результат</h3>
              <p>
                Если остались свободные столбцы, уберите вспомогательные отметки
                и повторите с шага 1. Иначе посчитайте стоимость назначений по
                исходной матрице.
              </p>
            </li>
          </ol>
          <div class="source-note">
            <strong>Источник: пособие ММиМИО, раздел 11, с. 144–148.</strong>
            <p>
              Встроенная матрица — из примеров 11.1 и 11.2. В пояснении первого
              переноса на с. 147 опечатка: прежнее подчёркивание находится в
              строке 5, столбце 3, а новое — в столбце 4. Здесь перенос
              выполняется по правилу шага 5. При равных кандидатах выбор
              детерминирован: меньший номер столбца, затем строки.
            </p>
          </div>
          <button class="button primary" @click="page = 'calculator'">
            Перейти к калькулятору
          </button>
        </article>
        <aside class="theory-aside">
          <h3>Условия этой версии</h3>
          <ul>
            <li>Квадратная матрица от 1 × 1 до 10 × 10.</li>
            <li>Минимизация неотрицательных затрат.</li>
            <li>Точность ввода — до 0,001.</li>
            <li>Все назначения разрешены.</li>
          </ul>
          <p>
            Прямоугольные матрицы, максимизация и запрещённые назначения в этой
            учебной версии не рассматриваются.
          </p>
          <p>
            Данные остаются в браузере. Матрица сохраняется локально между
            посещениями, если браузер разрешает это.
          </p>
        </aside>
      </section>

      <section
        v-if="solution"
        class="print-report"
        :class="{ 'wide-report': solution.original.length > 7 }"
      >
        <h2>Полный разбор методом Мака</h2>
        <h3>Исходная матрица</h3>
        <CostMatrix :matrix="solution.original" caption="Исходная матрица" />
        <p>
          Оптимальные назначения:
          {{
            solution.assignment
              .map((column, row) => `Р${row + 1} — З${column + 1}`)
              .join("; ")
          }}.
        </p>
        <p>
          Минимальные затраты: {{ formula }} =
          <strong>{{ formatNumber(solution.total) }}</strong
          >.
        </p>
        <SolutionStep
          v-for="step in solution.steps"
          :key="step.id"
          :step="step"
          :total="solution.steps.length"
        />
      </section>
    </main>
  </div>
</template>
