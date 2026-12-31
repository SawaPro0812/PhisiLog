<script setup lang="ts">
import { useUiStore } from '@/stores/ui';
const ui = useUiStore();
</script>

<template>
  <!-- 下には「始める」「完了」があるので、上に出す -->
  <div
    class="pointer-events-none fixed inset-x-0 top-0 z-40 mx-auto max-w-[480px]"
    style="padding-top: env(safe-area-inset-top)"
    aria-live="polite"
  >
    <div
      v-for="t in ui.toasts"
      :key="t.id"
      class="flex min-h-12 items-center justify-between gap-4 px-5 py-2 font-bold text-white"
      :class="t.kind === 'error' ? 'bg-danger' : 'bg-ink'"
    >
      <span>{{ t.message }}</span>
      <button
        v-if="t.action"
        class="pointer-events-auto min-h-11 shrink-0 text-go underline underline-offset-4"
        @click="
          t.action.run();
          ui.dismiss(t.id);
        "
      >
        {{ t.action.label }}
      </button>
    </div>
  </div>
</template>
