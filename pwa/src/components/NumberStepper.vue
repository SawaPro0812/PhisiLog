<script setup lang="ts">
import { Minus, Plus } from '@lucide/vue';

const props = defineProps<{ modelValue: number; label: string; unit: string; min: number; integer?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [number]; step: [1 | -1] }>();

function onInput(e: Event): void {
  const el = e.target as HTMLInputElement;
  const v = Number(el.value.replace(',', '.'));
  const ok = el.value.trim() !== '' && Number.isFinite(v) && v >= props.min && v <= 1000;
  if (ok) emit('update:modelValue', props.integer ? Math.round(v) : Math.round(v * 100) / 100);
  else el.value = String(props.modelValue);
}
</script>

<template>
  <div class="min-w-0">
    <div class="flex items-baseline justify-center">
      <input
        class="num w-full min-w-0 bg-transparent text-center !text-[64px] leading-none"
        :aria-label="label"
        :inputmode="integer ? 'numeric' : 'decimal'"
        :value="modelValue"
        @change="onInput"
        @focus="($event.target as HTMLInputElement).select()"
      />
    </div>
    <div class="mt-1 flex items-center border-2 border-ink">
      <button
        class="flex h-12 flex-1 items-center justify-center"
        :aria-label="`${label}を減らす`"
        @click="emit('step', -1)"
      >
        <Minus :size="22" />
      </button>
      <span class="w-9 text-center text-sm font-bold" aria-hidden="true">{{ unit }}</span>
      <button
        class="flex h-12 flex-1 items-center justify-center"
        :aria-label="`${label}を増やす`"
        @click="emit('step', 1)"
      >
        <Plus :size="22" />
      </button>
    </div>
  </div>
</template>
