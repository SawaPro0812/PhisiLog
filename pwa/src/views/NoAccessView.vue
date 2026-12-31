<script setup lang="ts">
import { useAppStore } from '@/stores/app';
const app = useAppStore();
</script>

<template>
  <main class="page flex flex-col justify-center gap-4">
    <h1 class="text-2xl font-extrabold">このアカウントでは使えません</h1>
    <p class="note !text-base">
      <span class="font-semibold break-all">{{ app.user?.email }}</span>
      が<wbr />許可リストに<wbr />ありません。<wbr />Firebase コンソールで Firestore の config/app にある allowedEmails
      に<wbr />追加してから、<wbr />もう一度<wbr />読み込んでください。
    </p>
    <button class="btn btn-ink" @click="app.retry()">もう一度読み込む</button>
    <button class="btn btn-line" @click="app.signOut()">別のアカウントを使う</button>
  </main>
</template>
