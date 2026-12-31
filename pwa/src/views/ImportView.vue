<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import SubHeader from '@/components/SubHeader.vue';
import { buildFromV1, parseV1, sameTotals, totalsOfSessions, type V1Export, type V1Totals } from '@/domain/v1Import';
import { importV1 } from '@/services/dataService';
import { useAppStore } from '@/stores/app';

const app = useAppStore();
const file = shallowRef<V1Export | null>(null);
const error = ref('');
const busy = ref(false);
const result = shallowRef<{ after: V1Totals; ok: boolean } | null>(null);
const already = computed(() => app.sessions.filter((s) => s.source === 'v1').length);

async function onFile(e: Event): Promise<void> {
  error.value = '';
  result.value = null;
  file.value = null;
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  try {
    file.value = parseV1(await f.text());
  } catch (x) {
    error.value = (x as Error).message;
  }
}
async function run(): Promise<void> {
  if (!file.value || !app.user) return;
  if (!navigator.onLine) {
    error.value = '照合のため、通信できる場所で行ってください';
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    const { sessions, newExercises } = buildFromV1(file.value, app.exercises);
    const after = totalsOfSessions(await importV1(app.user.uid, sessions, newExercises));
    result.value = { after, ok: sameTotals(after, file.value.totals) };
  } catch (x) {
    console.error('[import]', x);
    error.value = '取り込めませんでした。もう一度お試しください';
  } finally {
    busy.value = false;
  }
}
const range = (t: V1Totals): string => `${t.dates[0]} 〜 ${t.dates.at(-1)}(${t.dates.length}日)`;
</script>

<template>
  <main class="page flex flex-col gap-5">
    <SubHeader title="前の記録を移す" fallback="/settings" />
    <p class="note">
      Mac の pwa フォルダで <code class="font-bold">npm run export:v1</code> を実行し、<wbr />できた
      <code class="font-bold">.migration/phisilog-v1.json</code> を<wbr />選んでください。
    </p>
    <p v-if="already" class="note border-y border-line py-3">
      すでに{{ already }}件を<wbr />移しています。<wbr />もう一度行うと、<wbr />移した記録は<wbr />前の PhisiLog
      の内容に<wbr />戻ります<wbr />(増えることは<wbr />ありません)。
    </p>
    <label class="text-sm"
      >移行ファイル<input
        type="file"
        accept=".json,application/json"
        class="mt-2 block w-full border-2 border-ink p-3"
        @change="onFile"
    /></label>
    <p v-if="error" role="alert" class="text-sm font-bold text-danger">{{ error }}</p>

    <section v-if="file" class="border-t-2 border-ink note pt-2">
      <h2 class="mb-1 text-lg font-extrabold">移す記録</h2>
      <p>{{ file.totals.sets }}セット / 総重量 {{ file.totals.volume }}kg</p>
      <p>{{ range(file.totals) }}</p>
    </section>
    <button v-if="file && !result" class="btn btn-ink" :disabled="busy" @click="run">
      {{ busy ? '取り込んでいます' : '取り込む' }}
    </button>
    <section v-if="result" role="status" class="border-t-2 border-ink note pt-2">
      <h2 class="mb-1 text-lg font-extrabold" :class="result.ok ? '' : 'text-danger'">
        {{ result.ok ? '取り込みました' : '元の記録と一致しません' }}
      </h2>
      <p v-if="result.ok">元の記録と一致しています</p>
      <p>保存後: {{ result.after.sets }}セット / 総重量 {{ result.after.volume }}kg</p>
      <p>{{ range(result.after) }}</p>
    </section>
  </main>
</template>
