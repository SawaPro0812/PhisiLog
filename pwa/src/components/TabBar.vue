<script setup lang="ts">
const tabs = [
  { to: '/', label: 'ホーム' },
  { to: '/log', label: '記録' },
  { to: '/settings', label: '設定' },
];
</script>

<template>
  <nav
    class="fixed inset-x-0 bottom-0 z-30 border-t-2 border-ink bg-paper"
    style="height: var(--tabbar); padding-bottom: env(safe-area-inset-bottom)"
    aria-label="メイン"
  >
    <div class="mx-auto flex h-[50px] max-w-[480px]">
      <RouterLink
        v-for="t in tabs"
        :key="t.to"
        :to="t.to"
        class="flex flex-1 items-center justify-center border-t-4 border-transparent pb-1 text-[15px] font-bold text-sub"
        exact-active-class="!border-ink !text-ink"
      >
        {{ t.label }}
      </RouterLink>
    </div>
  </nav>
</template>
