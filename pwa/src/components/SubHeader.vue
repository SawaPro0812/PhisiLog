<script setup lang="ts">
import { ChevronLeft } from '@lucide/vue';
import { useRouter } from 'vue-router';
const props = defineProps<{ title: string; fallback: string }>();
const router = useRouter();
function back(): void {
  if (window.history.state?.back) router.back();
  else void router.replace(props.fallback);
}
</script>

<template>
  <header class="rule flex items-center gap-1 pb-1">
    <button class="-ml-3 flex size-11 items-center justify-center" aria-label="戻る" @click="back">
      <ChevronLeft :size="26" />
    </button>
    <h1 class="min-w-0 flex-1 truncate text-xl font-extrabold">{{ title }}</h1>
    <slot />
  </header>
</template>
