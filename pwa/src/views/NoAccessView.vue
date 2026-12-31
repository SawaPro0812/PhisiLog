<script setup lang="ts">
import { useAppStore } from '@/stores/app';
const app = useAppStore();
</script>

<template>
  <main class="page flex flex-col justify-center gap-4">
    <h1 class="text-2xl font-extrabold">このアカウントでは使えません</h1>
    <p class="leading-relaxed">
      <span class="font-semibold break-all">{{ app.user?.email }}</span>
      が許可リストにありません。Firebase コンソールで Firestore の config/app にある allowedEmails
      に追加してから、もう一度読み込んでください。
    </p>
    <button class="btn btn-ink" @click="app.retry()">もう一度読み込む</button>
    <button class="btn btn-line" @click="app.signOut()">別のアカウントを使う</button>
  </main>
</template>
