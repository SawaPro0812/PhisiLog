<script setup lang="ts">
import { computed } from 'vue';
import { repUnit, setGroups, showsWeight } from '@/domain/format';
import { formatKg } from '@/domain/strength';
import type { Exercise, SetRecord } from '@/domain/types';

/** 終えたセットのまとめ「片方13kg 10·10·10回」。重量ごとにひとかたまりで折り返す */
const props = defineProps<{ exercise: Exercise; sets: SetRecord[] }>();
const groups = computed(() => setGroups(props.sets));
</script>

<template>
  <span class="inline-flex flex-wrap items-baseline gap-x-4">
    <span v-for="(g, i) in groups" :key="i" class="whitespace-nowrap">
      <template v-if="showsWeight(exercise, g.weight)"
        ><span v-if="exercise.equipment === 'dumbbell'" class="unit mr-1 !ml-0">片方</span
        ><span class="num">{{ formatKg(g.weight) }}</span
        ><span class="unit mr-2">kg</span></template
      ><span class="num">{{ g.reps.join(' · ') }}</span
      ><span class="unit">{{ repUnit(exercise) }}</span>
    </span>
  </span>
</template>
