<script setup lang="ts">
import { formatNumber, type Matrix } from "../lib/mack";

withDefaults(
  defineProps<{
    matrix: Matrix;
    selected?: number[];
    marked?: number[];
    primes?: boolean[][];
    changedColumns?: number[];
    caption?: string;
  }>(),
  {
    selected: () => [],
    marked: () => [],
    primes: () => [],
    changedColumns: () => [],
    caption: "Матрица затрат",
  },
);
</script>

<template>
  <div class="matrix-scroll" tabindex="0" role="region" :aria-label="caption">
    <table class="cost-matrix">
      <caption class="sr-only">
        {{
          caption
        }}
      </caption>
      <thead>
        <tr>
          <th class="matrix-corner" scope="col">i / j</th>
          <th
            v-for="(_, j) in matrix[0]"
            :key="j"
            scope="col"
            :class="{ 'marked-heading': marked.includes(j) }"
          >
            <span class="column-plus" aria-hidden="true">{{
              marked.includes(j) ? "+" : ""
            }}</span>
            <span>З{{ j + 1 }}</span
            ><span v-if="marked.includes(j)" class="sr-only"
              >, отмечен плюсом</span
            >
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, i) in matrix" :key="i">
          <th scope="row">Р{{ i + 1 }}</th>
          <td
            v-for="(value, j) in row"
            :key="j"
            :class="{
              'marked-column': marked.includes(j),
              'changed-cell': changedColumns.includes(j),
            }"
          >
            <span
              :class="[
                'matrix-value',
                {
                  'selected-value': selected[i] === j,
                  'primed-value': primes[i]?.[j],
                },
              ]"
            >
              {{ formatNumber(value)
              }}<sup v-if="primes[i]?.[j]" aria-hidden="true">′</sup>
              <span v-if="selected[i] === j" class="sr-only">, подчёркнут</span>
              <span v-if="primes[i]?.[j]" class="sr-only">, со штрихом</span>
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
