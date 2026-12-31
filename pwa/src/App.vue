<script setup lang="ts">
import { onMounted, watch } from 'vue';
import { useRegisterSW } from 'virtual:pwa-register/vue';
import ConfirmDialog from '@/components/ConfirmDialog.vue';
import TabBar from '@/components/TabBar.vue';
import ToastHost from '@/components/ToastHost.vue';
import { useAppStore } from '@/stores/app';
import { useUiStore } from '@/stores/ui';
import LoginView from '@/views/LoginView.vue';
import NoAccessView from '@/views/NoAccessView.vue';

const app = useAppStore();
const ui = useUiStore();

const { needRefresh, updateServiceWorker } = useRegisterSW();
watch(needRefresh, (v) => {
  if (v)
    ui.toast('新しいバージョンがあります', {
      sticky: true,
      action: { label: '更新', run: () => void updateServiceWorker(true) },
    });
});
onMounted(() => void app.init());
</script>

<template>
  <LoginView v-if="app.status === 'signedOut'" />
  <NoAccessView v-else-if="app.status === 'noAccess'" />
  <template v-else-if="app.status === 'ready'">
    <RouterView v-slot="{ Component, route }">
      <component :is="Component" :key="route.path" />
    </RouterView>
    <TabBar v-if="$route.meta.tab" />
  </template>
  <main v-else class="page flex flex-col justify-end gap-6 bg-go">
    <p role="status" class="text-2xl font-extrabold">{{ app.bootError ?? '読み込んでいます' }}</p>
    <button v-if="app.bootError" class="btn btn-ink" @click="app.retry()">もう一度読み込む</button>
  </main>
  <ToastHost />
  <ConfirmDialog />
</template>
