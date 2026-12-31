<script setup lang="ts">
import { SHOULDER_LABEL, type ShoulderStatus } from '@/domain/types';

const model = defineModel<ShoulderStatus | null>({ required: true });
const options: ShoulderStatus[] = ['ok', 'uneasy', 'pain'];
</script>

<template>
  <section aria-label="肩の状態">
    <h2 class="mb-2 text-sm font-bold">肩の状態<span class="font-normal text-sub">(省略できます)</span></h2>
    <div class="pick">
      <button v-for="s in options" :key="s" :aria-pressed="model === s" @click="model = model === s ? null : s">
        {{ SHOULDER_LABEL[s] }}
      </button>
    </div>
  </section>
</template>
