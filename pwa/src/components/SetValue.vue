<script setup lang="ts">
import { repUnit, showsWeight } from '@/domain/format';
import { formatKg } from '@/domain/strength';
import type { Exercise } from '@/domain/types';

/** 1セット分「17.5kg×10回」。大きさは親の文字サイズに合わせる */
defineProps<{ exercise: Exercise; weight: number; reps: number }>();
</script>

<template>
  <span class="whitespace-nowrap"
    ><template v-if="showsWeight(exercise, weight)"
      ><span class="num">{{ formatKg(weight) }}</span
      ><span class="unit">kg</span><span class="unit mx-[0.35em]">×</span></template
    ><span class="num">{{ reps }}</span
    ><span class="unit">{{ repUnit(exercise) }}</span></span
  >
</template>
