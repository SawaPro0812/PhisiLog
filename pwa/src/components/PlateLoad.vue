<script setup lang="ts">
import { computed } from 'vue';
import { BAR_KG, platesPerSide } from '@/domain/plates';

const props = defineProps<{ weight: number }>();
const plates = computed(() => platesPerSide(props.weight));

/** 競技用プレートの色分け。高さは実物の大小に合わせる */
const LOOK: Record<number, { h: number; w: number; fill: string }> = {
  25: { h: 56, w: 11, fill: '#c81e1e' },
  20: { h: 56, w: 10, fill: '#1d4ed8' },
  15: { h: 48, w: 9, fill: '#eab308' },
  10: { h: 40, w: 8, fill: '#15803d' },
  5: { h: 30, w: 7, fill: '#ffffff' },
  2.5: { h: 24, w: 6, fill: '#15181d' },
  1.25: { h: 18, w: 5, fill: '#9ca3af' },
};
const drawn = computed(() => {
  let x = 34;
  return (plates.value ?? []).map((kg) => {
    const l = LOOK[kg];
    const at = x;
    x += l.w + 2;
    return { ...l, x: at };
  });
});
</script>

<template>
  <div v-if="plates" class="flex items-center gap-3">
    <svg viewBox="0 0 120 60" class="h-15 w-30 shrink-0" aria-hidden="true">
      <rect x="0" y="28" width="28" height="4" fill="#575e69" />
      <rect x="28" y="24" width="4" height="12" fill="#575e69" />
      <rect x="32" y="27" width="84" height="6" fill="#9ca3af" />
      <rect
        v-for="(p, i) in drawn"
        :key="i"
        :x="p.x"
        :y="30 - p.h / 2"
        :width="p.w"
        :height="p.h"
        :fill="p.fill"
        stroke="#15181d"
      />
    </svg>
    <p class="text-sm">
      <template v-if="plates.length"
        >片側に <span class="num text-xl">{{ plates.join(' + ') }}</span><span class="unit">kg</span></template
      ><template v-else>バーだけ</template>
      <span class="block text-xs text-sub">バー{{ BAR_KG }}kgの場合</span>
    </p>
  </div>
</template>
