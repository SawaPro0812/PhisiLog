<script setup lang="ts">
import { ref } from 'vue';
import { env } from '@/env';
import { authErrorMessage, signIn, signInEmulator } from '@/services/authService';
import { useAppStore } from '@/stores/app';

const app = useAppStore();
const busy = ref(false);
async function run(f: () => Promise<void>): Promise<void> {
  busy.value = true;
  app.loginError = null;
  try {
    await f();
  } catch (e) {
    app.loginError = authErrorMessage(e);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <main class="page flex flex-col justify-between bg-go">
    <h1 class="num pt-6 text-[88px] leading-[0.8] tracking-tight">Phisi<br />Log</h1>
    <div class="flex flex-col gap-3">
      <p class="mb-4 text-2xl leading-snug font-extrabold">目標まで、あと何kgか。<br />今日は、何をするか。</p>
      <p v-if="app.loginError" role="alert" class="bg-paper p-3 text-sm font-bold text-danger">{{ app.loginError }}</p>
      <button class="btn btn-ink" :disabled="busy" @click="run(signIn)">Google でログイン</button>
      <button
        v-if="env.useEmulator"
        class="btn btn-line"
        :disabled="busy"
        @click="run(() => signInEmulator('me@example.com'))"
      >
        開発用ログイン
      </button>
    </div>
  </main>
</template>
