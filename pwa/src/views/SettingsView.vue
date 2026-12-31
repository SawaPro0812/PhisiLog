<script setup lang="ts">
import { computed, reactive } from 'vue';
import { confirmDialog } from '@/composables/useConfirm';
import { isDateStr, monthOf } from '@/domain/date';
import { formatKg, totalOf } from '@/domain/strength';
import { LIFT_LABEL, LIFTS, type Lift, type RivalRecord } from '@/domain/types';
import { useAppStore } from '@/stores/app';
import { useUiStore } from '@/stores/ui';

const app = useAppStore();
const ui = useUiStore();
const p = app.profile!;
const r = app.rival;

type Num = number | '' | null;
const me = reactive({
  displayName: p.displayName,
  heightCm: p.heightCm as Num,
  weightKg: p.weightKg as Num,
  totalKg: p.goal.totalKg as Num,
  deadline: p.goal.deadline,
  isProvisional: p.goal.isProvisional,
  monthly: (p.monthlyOverride?.month === monthOf(app.today) ? p.monthlyOverride.totalKg : null) as Num,
  nextGymDate: p.nextGymDate && p.nextGymDate >= app.today ? p.nextGymDate : '',
});
const friend = reactive({
  displayName: r?.displayName ?? '友達',
  heightCm: (r?.heightCm ?? null) as Num,
  weightKg: (r?.weightKg ?? null) as Num,
  lifts: Object.fromEntries(LIFTS.map((l) => [l, app.gap.theirs[l]?.kg ?? null])) as Record<Lift, Num>,
});

const toNum = (v: Num): number | null => (typeof v === 'number' ? v : null);
const inRange = (v: Num, min: number, max: number): boolean =>
  toNum(v) === null || ((v as number) >= min && (v as number) <= max);
const fail = (m: string): void => ui.toast(m, { kind: 'error' });

function saveMe(): void {
  if (!me.displayName.trim()) return fail('自分の名前を入れてください');
  if (!inRange(me.heightCm, 50, 250) || !inRange(me.weightKg, 20, 400)) return fail('身長か体重の値を確認してください');
  const total = toNum(me.totalKg);
  if (total === null || !inRange(total, 1, 2000)) return fail('目標の合計を入れてください');
  if (!isDateStr(me.deadline)) return fail('期限を選んでください');
  const monthly = toNum(me.monthly);
  if (!inRange(monthly, 1, 2000)) return fail('今月の目標の値を確認してください');
  app.updateProfile({
    displayName: me.displayName.trim(),
    heightCm: toNum(me.heightCm),
    weightKg: toNum(me.weightKg),
    goal: { totalKg: total, deadline: me.deadline, isProvisional: me.isProvisional },
    monthlyOverride: monthly === null ? null : { month: monthOf(app.today), totalKg: monthly },
    nextGymDate: me.nextGymDate || null,
  });
  ui.toast('保存しました');
}

const rivalTotal = computed(() => totalOf(app.gap.theirs));
function saveFriend(): void {
  if (!friend.displayName.trim()) return fail('友達の表示名を入れてください');
  if (!inRange(friend.heightCm, 50, 250) || !inRange(friend.weightKg, 20, 400))
    return fail('友達の身長か体重の値を確認してください');
  if (LIFTS.some((l) => !inRange(friend.lifts[l], 1, 1000))) return fail('友達の重量の値を確認してください');
  let records: RivalRecord[] = [...(app.rival?.records ?? [])];
  for (const lift of LIFTS) {
    const kg = toNum(friend.lifts[lift]);
    if (kg === (app.gap.theirs[lift]?.kg ?? null)) continue;
    // 空にしたら未入力へ戻す。変えたら今日の記録として足し、過去の値は推移のために残す
    if (kg === null) records = records.filter((x) => x.lift !== lift);
    else
      records = [
        ...records.filter((x) => !(x.lift === lift && x.date === app.today)),
        { lift, weightKg: kg, date: app.today },
      ];
  }
  app.saveRival({
    displayName: friend.displayName.trim(),
    heightCm: toNum(friend.heightCm),
    weightKg: toNum(friend.weightKg),
    linkedUid: null,
    records,
  });
  ui.toast('友達の記録を保存しました');
}
function useRivalTotal(): void {
  if (rivalTotal.value === null) return;
  me.totalKg = rivalTotal.value;
  me.isProvisional = false;
  saveMe();
}

async function logout(): Promise<void> {
  const message = app.pending
    ? 'まだ同期していない記録があります。通信できる場所で同期してからログアウトしてください。\nこのままログアウトしますか?'
    : 'ログアウトしますか?';
  if (await confirmDialog({ message, okText: 'ログアウト', danger: app.pending })) await app.signOut();
}
</script>

<template>
  <main class="page page-tab">
    <h1 class="sr-only">設定</h1>
    <form novalidate @submit.prevent="saveMe">
      <h2 class="rule pt-3 pb-1 text-2xl font-extrabold">自分と目標</h2>
      <label class="row">表示名<input v-model="me.displayName" maxlength="20" /></label>
      <label class="row"
        >身長(cm)<input v-model.number="me.heightCm" type="number" step="0.1" inputmode="decimal"
      /></label>
      <label class="row"
        >体重(kg)<input v-model.number="me.weightKg" type="number" step="0.1" inputmode="decimal"
      /></label>
      <label class="row"
        >目標の合計(kg)<input v-model.number="me.totalKg" type="number" step="0.5" inputmode="decimal"
      /></label>
      <label class="row">期限<input v-model="me.deadline" type="date" /></label>
      <label class="row justify-between">
        仮の目標として表示
        <input v-model="me.isProvisional" type="checkbox" class="!size-6 !min-h-0 !flex-none accent-ink" />
      </label>
      <label class="row"
        >今月の目標(kg)<input
          v-model.number="me.monthly"
          type="number"
          step="0.5"
          inputmode="decimal"
          :placeholder="app.monthly && !app.monthly.manual ? `自動 ${formatKg(app.monthly.kg)}` : `自動`"
      /></label>
      <label class="row"
        >次のジムの日<input
          v-model="me.nextGymDate"
          type="date"
          :min="app.today"
          :class="{ 'is-empty': !me.nextGymDate }"
      /></label>
      <p class="note py-3 text-sub">
        今月の目標は、<wbr />空なら<wbr />期限までの残りを<wbr />月割りで出します。<wbr />ジムの日を入れると、<wbr />前日の自宅メニューで<wbr />胸と脚を避けます。
      </p>
      <button class="btn btn-ink">自分と目標を保存</button>
    </form>

    <form class="mt-10" novalidate @submit.prevent="saveFriend">
      <h2 class="rule pb-1 text-2xl font-extrabold">友達</h2>
      <label class="row">表示名<input v-model="friend.displayName" maxlength="20" /></label>
      <label class="row"
        >身長(cm)<input v-model.number="friend.heightCm" type="number" step="0.1" inputmode="decimal"
      /></label>
      <label class="row"
        >体重(kg)<input v-model.number="friend.weightKg" type="number" step="0.1" inputmode="decimal"
      /></label>
      <label v-for="l in LIFTS" :key="l" class="row">
        {{ LIFT_LABEL[l] }}(kg)
        <input v-model.number="friend.lifts[l]" type="number" step="0.5" inputmode="decimal" placeholder="未入力" />
      </label>
      <button class="btn btn-ink mt-4">友達を保存</button>
      <button
        v-if="rivalTotal !== null && rivalTotal !== app.profile!.goal.totalKg"
        type="button"
        class="btn btn-line mt-3"
        @click="useRivalTotal"
      >
        友達の合計 {{ formatKg(rivalTotal) }}kg を目標にする
      </button>
    </form>

    <nav class="mt-10 border-t-2 border-ink" aria-label="その他の設定">
      <RouterLink to="/settings/exercises" class="row font-bold">種目の管理</RouterLink>
      <RouterLink to="/settings/import" class="row font-bold">前の PhisiLog から記録を移す</RouterLink>
      <button class="row w-full font-bold text-danger" @click="logout">ログアウト</button>
    </nav>
    <p class="mt-2 text-sm break-all text-sub">{{ app.user?.email }}</p>
  </main>
</template>
