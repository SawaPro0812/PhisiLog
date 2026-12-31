<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from 'vue';
import { pendingConfirm } from '@/composables/useConfirm';

const dialog = useTemplateRef<HTMLDialogElement>('dialog');
watch(pendingConfirm, async (v) => {
  await nextTick();
  if (v) dialog.value?.showModal();
  else dialog.value?.close();
});
function close(v: boolean): void {
  const p = pendingConfirm.value;
  pendingConfirm.value = null;
  p?.resolve(v);
}
</script>

<template>
  <dialog
    ref="dialog"
    class="m-auto w-[min(320px,calc(100vw-48px))] border-2 border-ink bg-paper p-5 backdrop:bg-ink/60"
    @cancel.prevent="close(false)"
  >
    <template v-if="pendingConfirm">
      <p class="font-bold leading-relaxed whitespace-pre-line">{{ pendingConfirm.message }}</p>
      <div class="mt-5 flex gap-2">
        <button class="btn btn-line" @click="close(false)">やめる</button>
        <button class="btn" :class="pendingConfirm.danger ? 'bg-danger text-white' : 'btn-ink'" @click="close(true)">
          {{ pendingConfirm.okText }}
        </button>
      </div>
    </template>
  </dialog>
</template>
