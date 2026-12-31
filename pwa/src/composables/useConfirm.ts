import { shallowRef } from 'vue';

export interface ConfirmOptions {
  message: string;
  okText: string;
  danger?: boolean;
}

export const pendingConfirm = shallowRef<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);

export function confirmDialog(o: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    pendingConfirm.value?.resolve(false);
    pendingConfirm.value = { ...o, resolve };
  });
}
