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
  <main class="page flex flex-col justify-between">
    <h1 class="num rule pt-4 pb-2 text-[56px] leading-none">PhisiLog</h1>
    <div class="flex flex-col gap-3">
      <p v-if="app.loginError" role="alert" class="note font-bold text-danger">{{ app.loginError }}</p>
      <button class="btn btn-go" :disabled="busy" @click="run(signIn)">Google でログイン</button>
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
