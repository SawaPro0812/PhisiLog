import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface Toast {
  id: number;
  message: string;
  kind: 'info' | 'error';
  action?: { label: string; run: () => void };
}

let seq = 0;

export const useUiStore = defineStore('ui', () => {
  const toasts = ref<Toast[]>([]);
  /** 記録タブで選んでいる日(タブを移っても保つ) */
  const selectedDate = ref<string | null>(null);

  function dismiss(id: number): void {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }
  function toast(message: string, o: Partial<Omit<Toast, 'id' | 'message'>> & { sticky?: boolean } = {}): void {
    const id = ++seq;
    toasts.value = [...toasts.value, { id, message, kind: o.kind ?? 'info', action: o.action }];
    if (!o.sticky) setTimeout(() => dismiss(id), o.kind === 'error' || o.action ? 6000 : 2500);
  }
  return { toasts, selectedDate, toast, dismiss };
});
