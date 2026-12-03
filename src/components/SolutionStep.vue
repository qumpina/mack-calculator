<script setup lang="ts">
import CostMatrix from "./CostMatrix.vue";
import { formatNumber, type Step } from "../lib/mack";
defineProps<{ step: Step; total: number }>();
</script>

<template>
  <article class="solution-step">
    <div class="step-eyebrow">
      <span>{{
        step.phase === "result"
          ? "Результат"
          : step.phase === 0
            ? "Подготовка"
            : `Итерация ${step.iteration} · Шаг ${step.phase}`
      }}</span>
      <span class="step-count">{{ step.id + 1 }} / {{ total }}</span>
    </div>
    <h3>{{ step.title }}</h3>
    <p class="step-explanation">{{ step.explanation }}</p>
    <div class="step-matrix-wrap">
      <div class="matrix-label">
        <span>Рабочая матрица</span
        ><span v-if="step.theta !== undefined" class="theta-badge"
          >θ = {{ formatNumber(step.theta) }}</span
        >
      </div>
      <CostMatrix
        :matrix="step.matrix"
        :selected="step.selected"
        :marked="step.marked"
        :primes="step.primes"
        :changed-columns="step.changedColumns"
        :calculations="step.calculations"
        :theta="step.theta"
        :caption="`Матрица: ${step.title}`"
      />
    </div>
    <div v-if="step.calculations.length" class="calculation-wrap">
      <p class="small-label">Расчёт θ = min(aᵢ − bᵢ)</p>
      <div class="table-scroll">
        <table class="calculation-table">
          <caption class="sr-only">
            Расчёт разностей по строкам
          </caption>
          <thead>
            <tr>
              <th scope="col">Строка</th>
              <th scope="col">aᵢ</th>
              <th scope="col">bᵢ</th>
              <th scope="col">aᵢ − bᵢ</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in step.calculations"
              :key="item.row"
              :class="{ 'minimum-row': item.difference === step.theta }"
            >
              <th scope="row">Р{{ item.row + 1 }}</th>
              <td>{{ formatNumber(item.a) }}</td>
              <td>{{ formatNumber(item.b) }}</td>
              <td>
                {{ formatNumber(item.a) }} − {{ formatNumber(item.b) }} =
                <strong>{{ formatNumber(item.difference) }}</strong
                ><span v-if="item.difference === step.theta" class="minimum-tag"
                  >min</span
                >
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </article>
</template>
