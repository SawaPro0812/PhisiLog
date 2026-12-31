<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Check } from '@lucide/vue';
import SetsText from '@/components/SetsText.vue';
import SetValue from '@/components/SetValue.vue';
import { diffDays, formatMd } from '@/domain/date';
import { unfinishedDrafts } from '@/domain/draft';
import { shouldSeeDoctor } from '@/domain/menu';
import { byNewest } from '@/domain/progression';
import { formatKg, totalOf } from '@/domain/strength';
import { LIFT_LABEL, LIFTS, SHOULDER_LABEL, type SetRecord, type ShoulderStatus } from '@/domain/types';
import { useOnline } from '@/composables/useOnline';
import { useAppStore } from '@/stores/app';
import { useUiStore } from '@/stores/ui';

const app = useAppStore();
const ui = useUiStore();
const router = useRouter();
const online = useOnline();
// 記録タブで選んだ過去の日を持ち越さない。今日の記録が別の日に入るのを防ぐ
ui.selectedDate = null;

const goal = computed(() => app.profile!.goal);
const daysLeft = computed(() => diffDays(app.today, goal.value.deadline));
const measured = computed(() => LIFTS.filter((l) => app.gap.mine[l]).length);
const anyEstimated = computed(() => LIFTS.some((l) => app.gap.mine[l]?.estimated));
const remaining = computed(() => (app.total === null ? null : Math.max(0, goal.value.totalKg - app.total)));
const monthLeft = computed(() => (app.total === null || !app.monthly ? null : app.monthly.kg - app.total));

const rivalName = computed(() => app.rival?.displayName ?? '友達');
const rivalUnknown = computed(() => LIFTS.some((l) => !app.gap.theirs[l]));
/** 試技表の行。どちらかが無い種目の差は出さない */
const rows = computed(() => {
  const line = (name: string, me: number | null, you: number | null) => ({
    name,
    me,
    you,
    diff: me === null || you === null ? null : me - you,
  });
  return LIFTS.map((l) => line(LIFT_LABEL[l], app.gap.mine[l]?.kg ?? null, app.gap.theirs[l]?.kg ?? null));
});
const theirTotal = computed(() => totalOf(app.gap.theirs));
const percent = (kg: number): string => `${Math.min(100, (kg / goal.value.totalKg) * 100)}%`;
const signed = (n: number): string => (n > 0 ? '+' : n < 0 ? '−' : '±') + formatKg(Math.abs(n));

const more = ref(false);
const next = computed(() => app.plan.next);
/** 途中の記録があれば、今日のおすすめより先に出す */
const unfinished = unfinishedDrafts().find((d) => app.exerciseById.has(d.draft.exerciseId)) ?? null;
const resumeExercise = unfinished && app.exerciseById.get(unfinished.draft.exerciseId)!;
const showNext = computed(() => !!next.value && (!app.plan.done || more.value));

/** オレンジの面に出す内容。途中の記録と、これから始める種目を同じ形にそろえる */
const now = computed(() => {
  if (unfinished && resumeExercise)
    return { exercise: resumeExercise, sets: unfinished.draft.sets, note: '', plan: null };
  if (!showNext.value || !next.value) return null;
  const { exercise, prescription: p, calibration } = next.value;
  const sets: SetRecord[] =
    calibration ?? Array.from({ length: p.sets }, () => ({ weight: p.weight, reps: p.reps, done: false }));
  const note = calibration
    ? '計測の日。余裕が残るところで止めます'
    : [p.reason, exercise.equipment === 'dumbbell' && '片方の重さ', exercise.perSide && '左右それぞれ']
        .filter(Boolean)
        .join('・');
  return { exercise, sets, note, plan: next.value };
});
const doneSets = computed(() => now.value?.sets.filter((s) => s.done).length ?? 0);
const previous = computed(() => {
  const id = now.value?.plan && !now.value.plan.calibration ? now.value.exercise.id : null;
  return id ? ([...app.sessions].sort(byNewest).find((s) => s.exerciseId === id) ?? null) : null;
});
/** セットを並べる場所の高さ。中身は重ねて置くので、中身によって変わらない */
const area = useTemplateRef<HTMLElement>('area');
const room = ref(0);
const observer = new ResizeObserver(([e]) => (room.value = e.contentRect.height));
watch(area, (el) => {
  observer.disconnect();
  if (el) observer.observe(el);
});
onBeforeUnmount(() => observer.disconnect());
/** 高さが足りれば試技表と同じ行で、足りなければ1行にまとめて出す */
const ROW_MIN = 32;
const asRows = computed(() => {
  if (!now.value) return false;
  const head = 48 + (now.value.note ? 20 : 0) + (previous.value ? 28 : 0);
  return room.value >= head + now.value.sets.length * ROW_MIN;
});
/** 計測の日のように重量が上がっていくときの、最初と最後 */
const ramp = computed(() => {
  const w = now.value?.sets.map((s) => s.weight) ?? [];
  return w[0] !== w.at(-1) ? `${formatKg(w[0])}–${formatKg(w.at(-1)!)}` : null;
});
const todays = computed(() =>
  app.sessions
    .filter((s) => s.date === app.today && app.exerciseById.has(s.exerciseId))
    .sort((x, y) => byNewest(y, x))
    .map((s) => ({ ...s, exercise: app.exerciseById.get(s.exerciseId)! })),
);

function begin(): void {
  const n = now.value;
  if (!n) return;
  const query = n.plan ? { place: n.plan.place } : { date: unfinished!.openedOn };
  void router.push({ path: '/session/new', query: { exercise: n.exercise.id, ...query } });
}

const shoulderNow = computed(() => app.profile!.shoulderNow);
const shoulderOptions: ShoulderStatus[] = ['ok', 'uneasy', 'pain'];
function setShoulder(s: ShoulderStatus): void {
  if (s === shoulderNow.value?.status) return;
  const before = app.setShoulder(s);
  ui.toast(`肩を「${SHOULDER_LABEL[s]}」にしました`, {
    action: { label: '元に戻す', run: () => app.updateProfile({ shoulderNow: before }) },
  });
}
</script>

<template>
  <main
    class="mx-auto flex max-w-[480px] flex-col"
    style="min-height: 100dvh; padding: env(safe-area-inset-top) 0 var(--tabbar)"
  >
    <!-- 1. 目標までの残り -->
    <section class="px-5 pt-2" aria-label="目標までの残り">
      <div class="flex items-baseline justify-between text-sm">
        <h1 class="font-bold">{{ formatMd(app.today) }}</h1>
        <span v-if="!online || app.pending" role="status" class="font-bold">{{
          online ? '同期しています' : '圏外(後で同期します)'
        }}</span>
        <span v-else>{{ daysLeft >= 0 ? `期限まで${daysLeft}日` : '期限を過ぎています' }}</span>
      </div>

      <template v-if="remaining !== null">
        <p class="mt-2 flex items-baseline gap-2 font-extrabold whitespace-nowrap">
          <template v-if="remaining > 0">
            <span class="text-lg">あと</span>
            <!-- 推定値なので大きくは整数で出す。小数は下の表にある -->
            <span class="num text-[104px] leading-[0.78]">{{ Math.ceil(remaining) }}</span>
            <span class="text-2xl">kg</span>
          </template>
          <span v-else class="text-6xl leading-none">達成</span>
        </p>
        <div
          class="relative mt-6 h-3 border-2 border-ink"
          role="progressbar"
          aria-label="目標に対する現在の合計"
          :aria-valuenow="Math.round(app.total!)"
          aria-valuemin="0"
          :aria-valuemax="goal.totalKg"
        >
          <div class="h-full bg-ink" :style="{ width: percent(app.total!) }" />
          <div v-if="app.monthly" class="absolute -inset-y-1.5 w-0.5 bg-ink" :style="{ left: percent(app.monthly.kg) }">
            <span class="absolute bottom-full left-1/2 -translate-x-1/2 text-xs leading-tight whitespace-nowrap"
              >今月</span
            >
          </div>
        </div>
      </template>
      <p v-else class="mt-1 flex items-baseline gap-3 whitespace-nowrap">
        <span class="num text-[56px] leading-none">{{ measured }}/3</span>
        <span class="text-lg font-extrabold">{{
          measured ? `残り${3 - measured}種目をジムで測る` : 'まずジムで3種目を測る'
        }}</span>
      </p>
      <p class="mt-2 flex items-baseline justify-between text-sm whitespace-nowrap">
        <span v-if="monthLeft !== null && app.monthly">
          今月<span class="num ml-1 text-lg">{{ formatKg(app.monthly.kg) }}</span
          ><span class="unit">kg</span
          ><template v-if="monthLeft > 0"
            >まで あと<span class="num ml-1 text-lg">{{ formatKg(monthLeft) }}</span
            ><span class="unit">kg</span></template
          ><template v-else>を達成</template>
        </span>
        <span>
          {{ goal.isProvisional ? '仮目標' : '目標' }}<span class="num ml-1 text-lg">{{ formatKg(goal.totalKg) }}</span
          ><span class="unit">kg</span>
        </span>
      </p>
    </section>

    <!-- 2. 友達との差 -->
    <section class="px-5 pt-1 pb-3" :aria-label="`${rivalName}との差`">
      <table class="w-full table-fixed">
        <thead>
          <tr class="rule text-xs">
            <th class="w-[34%] py-1 text-left font-normal">BIG3</th>
            <th class="text-right font-normal">自分{{ anyEstimated ? '(推定)' : '' }}</th>
            <th class="truncate text-right font-normal">{{ rivalName }}</th>
            <th class="text-right font-normal">差</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.name" class="border-b border-line">
            <th class="py-1 text-left text-sm font-bold whitespace-nowrap">{{ r.name }}</th>
            <td class="num text-right text-xl">{{ r.me === null ? '―' : formatKg(r.me) }}</td>
            <td class="num text-right text-xl">{{ r.you === null ? '―' : formatKg(r.you) }}</td>
            <td class="num text-right text-xl">{{ r.diff === null ? '―' : signed(r.diff) }}</td>
          </tr>
          <tr>
            <th class="py-1 text-left text-sm font-extrabold">合計</th>
            <td class="num text-right text-2xl">{{ app.total === null ? '―' : formatKg(app.total) }}</td>
            <td class="num text-right text-2xl">{{ theirTotal === null ? '―' : formatKg(theirTotal) }}</td>
            <td class="num text-right text-2xl">{{ app.gap.diff === null ? '―' : signed(app.gap.diff) }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="rivalUnknown" class="text-sm">
        <RouterLink to="/settings" class="inline-flex min-h-8 items-center font-bold underline underline-offset-4"
          >友達の記録を入れる</RouterLink
        >
      </p>
      <p v-else-if="app.gap.closed !== null" class="text-sm font-bold">
        先月末より
        <template v-if="app.gap.closed"
          ><span class="num text-lg">{{ formatKg(Math.abs(app.gap.closed)) }}</span
          ><span class="unit">kg</span> {{ app.gap.closed > 0 ? '縮まった' : '開いた' }}</template
        >
        <template v-else>変わらず</template>
      </p>
      <p v-else-if="app.gap.diff !== null" class="text-sm text-sub">縮まり幅は来月から出ます</p>
    </section>

    <section v-if="shoulderNow && shoulderNow.status !== 'ok'" class="px-5 pb-3" aria-label="肩の状態">
      <p class="note">
        肩が「{{ SHOULDER_LABEL[shoulderNow.status] }}」<span class="whitespace-nowrap"
          >({{ formatMd(shoulderNow.since) }}から)</span
        ><br />{{ shoulderNow.status === 'pain' ? '胸と肩は休み。' : '胸と肩の重量は据え置き。' }}<wbr />今の状態は?
      </p>
      <p v-if="shouldSeeDoctor(shoulderNow, app.today)" class="note mt-1 font-bold text-danger">
        痛みが2週間以上<wbr />続いています。<wbr />整形外科の受診を<wbr />おすすめします。
      </p>
      <div class="pick mt-1">
        <button v-for="s in shoulderOptions" :key="s" :aria-pressed="shoulderNow.status === s" @click="setShoulder(s)">
          {{ SHOULDER_LABEL[s] }}
        </button>
      </div>
    </section>

    <!-- 3. 今日の1種目 -->
    <section class="flex flex-1 flex-col" :class="now ? 'bg-go' : 'border-t-2 border-ink'" aria-label="今日の1種目">
      <div class="flex min-h-11 items-center justify-between pl-5">
        <h2 v-if="unfinished" class="text-sm font-bold">途中の記録</h2>
        <h2 v-else class="text-sm font-bold">
          今日の1種目<template v-if="showNext && next">: {{ next.label }}</template>
        </h2>
        <p v-if="unfinished" class="pr-5 text-sm font-bold">
          {{ unfinished.draft.date === app.today ? '' : formatMd(unfinished.draft.date) }}
        </p>
        <div v-else class="flex">
          <button
            v-for="g in [false, true]"
            :key="String(g)"
            class="min-h-11 px-4 text-sm font-bold"
            :class="app.isGym === g ? 'bg-ink text-white' : ''"
            :aria-pressed="app.isGym === g"
            @click="app.setPlace(g ? 'gym' : 'home')"
          >
            {{ g ? 'ジム' : '自宅' }}
          </button>
        </div>
      </div>

      <template v-if="now">
        <div ref="area" class="relative min-h-31 flex-1">
          <div class="absolute inset-0 flex flex-col px-5 pb-2">
            <p class="text-[26px] leading-tight font-extrabold">{{ now.exercise.name }}</p>
            <p v-if="now.note" class="text-sm leading-snug">{{ now.note }}</p>
            <p v-if="previous && room >= 140" class="mt-1 flex items-baseline gap-2 text-sm">
              <span class="shrink-0">前回</span>
              <SetsText :exercise="now.exercise" :sets="previous.sets" class="text-lg leading-tight" />
            </p>
            <ol v-if="asRows" class="mt-2 flex flex-1 flex-col border-t-2 border-ink">
              <li
                v-for="(s, i) in now.sets"
                :key="i"
                class="-mx-5 flex max-h-14 flex-1 items-center gap-4 border-b px-5"
                :class="s.done ? 'border-white/25 bg-ink text-white' : 'border-ink/40'"
              >
                <span class="num w-5 text-lg">{{ i + 1 }}</span>
                <SetValue
                  :exercise="now.exercise"
                  :weight="s.weight"
                  :reps="s.reps"
                  class="flex-1 text-[28px] leading-none"
                />
                <Check v-if="s.done" :size="24" aria-label="完了" />
              </li>
            </ol>
            <p v-else class="mt-1 flex items-baseline gap-4 whitespace-nowrap">
              <span v-if="ramp" class="text-[44px] leading-none"
                ><span class="num">{{ ramp }}</span
                ><span class="unit">kg</span></span
              >
              <SetValue
                v-else
                :exercise="now.exercise"
                :weight="now.sets[0].weight"
                :reps="now.sets[0].reps"
                class="text-[44px] leading-none"
              />
              <span class="text-[44px] leading-none"
                ><span class="num">{{ doneSets ? `${doneSets}/${now.sets.length}` : now.sets.length }}</span
                ><span class="unit">セット</span></span
              >
            </p>
          </div>
        </div>
        <button class="btn btn-ink !min-h-16 text-xl" @click="begin">{{ unfinished ? '続きから' : '始める' }}</button>
      </template>
      <div v-else-if="app.plan.done" class="flex flex-1 flex-col">
        <p class="px-5 pb-3 text-3xl font-extrabold">今日の分は完了</p>
        <!-- 1種目ならセットごと、増えたら種目ごとに、終わった行として残す -->
        <div v-for="t in todays" :key="t.id" class="border-b border-white/25 bg-ink px-5 py-3 text-white">
          <p class="font-bold">{{ t.exercise.name }}</p>
          <SetsText v-if="todays.length > 1" :exercise="t.exercise" :sets="t.sets" class="text-[22px] leading-snug" />
          <ol v-else>
            <li v-for="(s, i) in t.sets" :key="i" class="flex min-h-10 items-center gap-4">
              <span class="num w-5 text-lg">{{ i + 1 }}</span>
              <SetValue
                :exercise="t.exercise"
                :weight="s.weight"
                :reps="s.reps"
                class="flex-1 text-[28px] leading-none"
              />
              <Check :size="24" aria-hidden="true" />
            </li>
          </ol>
        </div>
        <div v-if="next" class="mt-auto px-5 py-5">
          <button class="btn btn-line" @click="more = true">もう1種目</button>
        </div>
      </div>
      <p v-else class="note px-5 pb-5">
        出せる種目がありません。<wbr />設定の「種目の管理」で、<wbr />使う種目を<wbr />表示に戻してください。
      </p>
    </section>
  </main>
</template>
