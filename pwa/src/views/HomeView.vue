<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { diffDays, formatMd } from '@/domain/date';
import { loadDraft } from '@/domain/draft';
import { repUnit } from '@/domain/format';
import { shouldSeeDoctor } from '@/domain/menu';
import { formatKg, totalOf } from '@/domain/strength';
import { LIFT_LABEL, LIFTS, SHOULDER_LABEL, type ShoulderStatus } from '@/domain/types';
import { useOnline } from '@/composables/useOnline';
import { useAppStore } from '@/stores/app';

const app = useAppStore();
const router = useRouter();
const online = useOnline();

const goal = computed(() => app.profile!.goal);
const daysLeft = computed(() => diffDays(app.today, goal.value.deadline));
const measured = computed(() => LIFTS.filter((l) => app.gap.mine[l]).length);
const anyEstimated = computed(() => LIFTS.some((l) => app.gap.mine[l]?.estimated));
const remaining = computed(() => (app.total === null ? null : Math.max(0, goal.value.totalKg - app.total)));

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

const isGym = computed(() => app.profile!.nextGymDate === app.today);
function setPlace(gym: boolean): void {
  if (gym !== isGym.value) app.updateProfile({ nextGymDate: gym ? app.today : null });
}

const more = ref(false);
const next = computed(() => app.plan.next);
const showNext = computed(() => !!next.value && (!app.plan.done || more.value));
const hasDraft = computed(() => {
  const d = loadDraft();
  return !!d && d.date === app.today && d.exerciseId === next.value?.exercise.id && d.sets.some((s) => s.done);
});
function begin(): void {
  const n = next.value;
  if (n) void router.push({ path: '/session/new', query: { exercise: n.exercise.id, place: n.place } });
}

const shoulderNow = computed(() => app.profile!.shoulderNow);
const shoulderOptions: ShoulderStatus[] = ['ok', 'uneasy', 'pain'];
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
        <p class="mt-2 flex items-baseline gap-2 font-extrabold">
          <template v-if="remaining > 0">
            <span class="text-lg">あと</span>
            <span class="num text-[112px] leading-[0.78]">{{ formatKg(remaining) }}</span>
            <span class="num text-3xl">kg</span>
          </template>
          <span v-else class="text-6xl leading-none">達成</span>
        </p>
        <div
          class="relative mt-4 h-3 border-2 border-ink"
          role="progressbar"
          aria-label="目標に対する現在の合計"
          :aria-valuenow="Math.round(app.total!)"
          aria-valuemin="0"
          :aria-valuemax="goal.totalKg"
        >
          <div class="h-full bg-ink" :style="{ width: percent(app.total!) }" />
        </div>
      </template>
      <template v-else>
        <p class="mt-2 flex items-end gap-3">
          <span class="num text-[96px] leading-[0.78]">{{ measured }}/3</span>
          <span class="text-lg leading-tight font-extrabold">まずジムで<br />3種目を測る</span>
        </p>
      </template>
      <p class="mt-2 flex justify-between text-sm">
        <span
          >{{ goal.isProvisional ? '仮目標' : '目標' }} <b class="num text-lg">{{ formatKg(goal.totalKg) }}</b>kg</span
        >
        <span v-if="app.monthly"
          >今月の目標 <b class="num text-lg">{{ formatKg(app.monthly.kg) }}</b>kg</span
        >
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
          >kg {{ app.gap.closed > 0 ? '縮まった' : '開いた' }}</template
        >
        <template v-else>変わらず</template>
      </p>
      <p v-else-if="app.gap.diff !== null" class="text-sm text-sub">縮まり幅は来月から出ます</p>
    </section>

    <section v-if="shoulderNow && shoulderNow.status !== 'ok'" class="px-5 pb-3" aria-label="肩の状態">
      <p class="text-sm">
        肩が「{{ SHOULDER_LABEL[shoulderNow.status] }}」({{ formatMd(shoulderNow.since) }}から)。{{
          shoulderNow.status === 'pain' ? '胸・肩は休み。' : '胸・肩の重量は据え置き。'
        }}今は?
      </p>
      <p v-if="shouldSeeDoctor(shoulderNow, app.today)" class="mt-1 text-sm font-bold text-danger">
        痛みが2週間以上続いています。整形外科の受診をおすすめします。
      </p>
      <div class="pick mt-1">
        <button
          v-for="s in shoulderOptions"
          :key="s"
          :aria-pressed="shoulderNow.status === s"
          @click="app.setShoulder(s)"
        >
          {{ SHOULDER_LABEL[s] }}
        </button>
      </div>
    </section>

    <!-- 3. 今日の1種目 -->
    <section
      class="flex flex-1 flex-col"
      :class="showNext ? 'bg-go' : 'border-t-2 border-ink'"
      aria-label="今日の1種目"
    >
      <div class="flex items-center justify-between pl-5">
        <h2 class="text-sm font-bold">
          今日の1種目<template v-if="showNext && next">: {{ next.label }}</template>
        </h2>
        <div class="flex">
          <button
            v-for="g in [false, true]"
            :key="String(g)"
            class="min-h-11 px-4 text-sm font-bold"
            :class="isGym === g ? 'bg-ink text-white' : ''"
            :aria-pressed="isGym === g"
            @click="setPlace(g)"
          >
            {{ g ? 'ジム' : '自宅' }}
          </button>
        </div>
      </div>

      <template v-if="showNext && next">
        <div class="flex flex-1 flex-col justify-center px-5 py-2">
          <p class="text-[26px] leading-tight font-extrabold">{{ next.exercise.name }}</p>
          <p v-if="next.calibration" class="mt-1 text-sm leading-relaxed">
            計測の日。軽い重量から5回ずつ上げ、余裕が残るところで止めます。限界には挑みません。
          </p>
          <template v-else>
            <p class="mt-1 flex items-baseline gap-1 whitespace-nowrap">
              <template v-if="next.prescription.weight">
                <span class="num text-5xl leading-none">{{ formatKg(next.prescription.weight) }}</span><span
                  class="mr-2 text-sm font-bold"
                  >kg</span
                >
              </template>
              <span class="num text-5xl leading-none">{{ next.prescription.reps }}</span><span
                class="mr-2 text-sm font-bold"
                >{{ repUnit(next.exercise) }}</span
              >
              <span class="num text-5xl leading-none">{{ next.prescription.sets }}</span><span class="text-sm font-bold"
                >セット</span
              >
            </p>
            <p class="mt-1 text-sm">
              {{ next.prescription.reason
              }}<template v-if="next.exercise.equipment === 'dumbbell'">・片方の重さ</template
              ><template v-if="next.exercise.perSide">・左右それぞれ</template>
            </p>
          </template>
        </div>
        <button class="btn btn-ink !min-h-16 text-xl" @click="begin">{{ hasDraft ? '続きから' : '始める' }}</button>
      </template>
      <div v-else-if="app.plan.done" class="flex flex-1 flex-col justify-between gap-3 px-5 pb-5">
        <p class="text-3xl font-extrabold">今日の分は完了</p>
        <button v-if="next" class="btn btn-line" @click="more = true">もう1種目</button>
      </div>
      <p v-else class="px-5 pb-5 text-sm">
        出せる種目がありません。設定の「種目の管理」で、使う種目を表示に戻してください。
      </p>
    </section>
  </main>
</template>
