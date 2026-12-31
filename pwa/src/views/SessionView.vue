<script setup lang="ts">
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Check, Trash2 } from '@lucide/vue';
import NumberStepper from '@/components/NumberStepper.vue';
import PlateLoad from '@/components/PlateLoad.vue';
import SetValue from '@/components/SetValue.vue';
import ShoulderPick from '@/components/ShoulderPick.vue';
import SubHeader from '@/components/SubHeader.vue';
import { confirmDialog } from '@/composables/useConfirm';
import { formatMd, isDateStr } from '@/domain/date';
import { calibrationSets } from '@/domain/defaultExercises';
import { clearDraft, loadDraft, saveDraft, type Draft } from '@/domain/draft';
import { repUnit, targetText } from '@/domain/format';
import { prescribe, stepWeight } from '@/domain/progression';
import { liftMaxes } from '@/domain/strength';
import type { Session, SetRecord } from '@/domain/types';
import { useAppStore } from '@/stores/app';
import { useUiStore } from '@/stores/ui';

const app = useAppStore();
const ui = useUiStore();
const route = useRoute();
const router = useRouter();

const editing = route.params.id ? (app.sessions.find((s) => s.id === route.params.id) ?? null) : null;
const exercise = app.exerciseById.get(editing?.exerciseId ?? String(route.query.exercise)) ?? null;
if (!exercise) void router.replace('/');

const calibrating = ref(false);
/** 開いたときの日付。画面の中で日付を変えても、同じ下書きに書き続ける */
const openedOn = isDateStr(route.query.date) && route.query.date <= app.today ? route.query.date : app.today;
const form = reactive<Draft>(initial());

function initial(): Draft {
  const empty: Draft = {
    exerciseId: '',
    date: app.today,
    place: 'home',
    sets: [],
    target: null,
    shoulder: null,
    memo: '',
  };
  if (!exercise) return empty;
  if (editing) return JSON.parse(JSON.stringify({ ...empty, ...pick(editing) })) as Draft;

  const date = openedOn;
  const before = app.sessions.filter((s) => s.date <= date);
  const place =
    route.query.place === 'gym' || (!route.query.place && exercise.equipment === 'barbell') ? 'gym' : 'home';
  const lift = exercise.big3;
  const measured = lift ? liftMaxes(before, app.exercises, date)[lift] : null;
  const cal = measured ? null : calibrationSets(lift);
  calibrating.value = !!cal;

  const draft = loadDraft(exercise.id, date);
  if (draft) return draft;

  if (cal) return { ...empty, exerciseId: exercise.id, date, place, sets: cal };
  const { weight, reps, sets } = prescribe(exercise, before, app.shoulder);
  return {
    ...empty,
    exerciseId: exercise.id,
    date,
    place,
    target: { weight, reps, sets },
    sets: Array.from({ length: sets }, () => ({ weight, reps, done: false })),
  };
}
function pick(s: Session): Draft {
  const { exerciseId, date, place, sets, target, shoulder, memo } = s;
  return { exerciseId, date, place, sets, target, shoulder, memo };
}

/** 押し直しても二重に増えないよう、ID は画面を開いたときに決める */
const sessionId = editing?.id ?? app.newSessionId();
let finished = false;
if (!editing && exercise)
  watch(form, (v) => {
    if (!finished) saveDraft(v, openedOn);
  });

/** 自分で選んだセット。選んでいなければ、次にやるセットを開く */
const picked = ref<number | null>(null);
const active = computed(() => {
  if (picked.value !== null) return picked.value;
  const i = form.sets.findIndex((s) => !s.done);
  return i < 0 ? null : i;
});
// 次のセットが下のボタンに隠れないようにする
const list = useTemplateRef<HTMLOListElement>('list');
watch(active, async (i) => {
  await nextTick();
  if (i !== null) list.value?.children[i]?.scrollIntoView({ block: 'center' });
});
const current = computed(() => (active.value === null ? null : form.sets[active.value]));
const doneCount = computed(() => form.sets.filter((s) => s.done).length);
/** 直前に終えたセット。押し間違えたら、その行からすぐ取り消せる */
const lastDone = computed(() => (editing ? -1 : form.sets.map((s) => s.done).lastIndexOf(true)));
const asksShoulder = exercise?.bodyPart === 'chest' || exercise?.bodyPart === 'shoulders';
const shoulderBelow = computed(() => asksShoulder && !editing && active.value === null && doneCount.value > 0);
const repStep = exercise?.unit === 'seconds' ? 5 : 1;
/** 計測の日は1セットごとに重量が違うので、変更を後ろへ引き継がない */
const carries = !editing && !calibrating.value;

function change(i: number, key: 'weight' | 'reps', value: number): void {
  const from = form.sets[i][key];
  form.sets[i][key] = value;
  // 重量を変えたら、まだ終えていない後ろのセットにもそろえる
  if (carries && key === 'weight')
    for (const s of form.sets.slice(i + 1)) if (!s.done && s.weight === from) s.weight = value;
}
function tapRow(i: number): void {
  picked.value = active.value === i ? null : i;
}
/** 汗をかいた手で二度触れても、次のセットや保存まで進まないようにする */
const DOUBLE_TAP_MS = 600;
let lockedUntil = 0;
function finish(): void {
  if (Date.now() >= lockedUntil) void save();
}
/** 画面下のボタン。セットを順に終え、すべて終えたら記録する */
function advance(): void {
  if (Date.now() < lockedUntil) return;
  if (editing || !current.value) {
    void save();
    return;
  }
  current.value.done = true;
  picked.value = null;
  lockedUntil = Date.now() + DOUBLE_TAP_MS;
}
function undo(i: number): void {
  form.sets[i].done = false;
  picked.value = i;
}
function addSet(): void {
  const base: SetRecord = form.sets.at(-1) ?? { weight: 0, reps: 10, done: false };
  form.sets.push({ weight: base.weight, reps: base.reps, done: !!editing });
  picked.value = editing ? form.sets.length - 1 : null;
}
function removeSet(i: number): void {
  form.sets.splice(i, 1);
  picked.value = null;
}
const mainLabel = computed(() => {
  if (editing) return '変更を保存';
  if (active.value === null) return '記録を終える';
  return current.value?.done ? `${active.value + 1}セット目を直した` : `${active.value + 1}セット目を完了`;
});

const saving = ref(false);
async function save(): Promise<void> {
  if (!exercise || !doneCount.value || saving.value) return;
  if (!isDateStr(form.date) || form.date > app.today) {
    ui.toast('日付は今日までで選んでください', { kind: 'error' });
    return;
  }
  const now = Date.now();
  saving.value = true;
  const ok = await app.saveSession({
    ...(JSON.parse(JSON.stringify(form)) as Draft),
    id: sessionId,
    // 挙げなかったセットは残さない
    sets: form.sets.filter((s) => s.done).map((s) => ({ ...s })),
    memo: form.memo.trim(),
    source: editing?.source ?? 'app',
    createdAt: editing?.createdAt ?? now,
    updatedAt: now,
  });
  saving.value = false;
  if (!ok) {
    // 下書きは残っているので、もう一度押せばよい
    ui.toast('まだ保存できていません。もう一度押してください', { kind: 'error' });
    return;
  }
  finished = true;
  if (!editing) clearDraft(exercise.id, openedOn);
  ui.toast(editing ? '変更を保存しました' : `${exercise.name}を記録しました`);
  if (editing || form.date !== app.today) {
    ui.selectedDate = form.date;
    void router.replace('/log');
  } else void router.replace('/');
}

async function discard(): Promise<void> {
  if (doneCount.value && !(await confirmDialog({ message: '入力した内容を消しますか?', okText: '消す', danger: true })))
    return;
  finished = true;
  if (exercise) clearDraft(exercise.id, openedOn);
  void router.replace('/');
}
async function remove(): Promise<void> {
  if (!editing) return;
  if (!(await confirmDialog({ message: 'この記録を削除しますか?\n元に戻せません。', okText: '削除', danger: true })))
    return;
  app.deleteSession(editing.id);
  ui.toast('記録を削除しました');
  void router.replace('/log');
}
</script>

<template>
  <main v-if="exercise" class="page !pb-60">
    <SubHeader :title="exercise.name" :fallback="editing ? '/log' : '/'">
      <button
        v-if="editing"
        class="-mr-3 flex size-11 items-center justify-center text-danger"
        aria-label="記録を削除"
        @click="remove"
      >
        <Trash2 :size="22" />
      </button>
      <button v-else class="-mr-2 min-h-11 px-2 text-sm font-bold" @click="discard">やめる</button>
    </SubHeader>

    <p v-if="!editing && form.date !== app.today" class="-mx-5 bg-ink px-5 py-3 font-bold text-white">
      {{ formatMd(form.date) }}の記録
    </p>
    <p v-if="calibrating" class="note border-b border-line py-3">
      計測の日です。<wbr />軽い重量から<wbr />5回ずつ上げます。<wbr />挙げなかったセットは<wbr />記録に入りません。
    </p>
    <p v-else-if="form.target && !editing" class="border-b border-line py-2 text-sm">
      目標 {{ targetText(exercise, form.target) }}
    </p>

    <ol ref="list">
      <li
        v-for="(s, i) in form.sets"
        :key="i"
        class="-mx-5 border-b px-5"
        :class="s.done ? 'border-white/25 bg-ink text-white' : 'border-line'"
      >
        <div class="flex items-center">
          <button
            class="flex min-h-13 min-w-0 flex-1 items-center gap-4 text-left"
            :aria-expanded="active === i"
            :aria-label="`${i + 1}セット目 ${s.weight}kg ${s.reps}${repUnit(exercise)}${s.done ? ' 完了' : ''}`"
            @click="tapRow(i)"
          >
            <span class="num w-5 text-lg">{{ i + 1 }}</span>
            <SetValue
              v-if="active !== i"
              :exercise="exercise"
              :weight="s.weight"
              :reps="s.reps"
              class="flex-1 text-[28px] leading-none"
            />
            <span v-else class="flex-1 text-sm font-bold">{{ s.done ? '直す' : 'つぎ' }}</span>
            <Check v-if="s.done && lastDone !== i" :size="24" aria-hidden="true" />
          </button>
          <button
            v-if="lastDone === i && active !== i"
            class="-mr-2 min-h-13 shrink-0 px-2 text-sm font-bold underline underline-offset-4"
            :aria-label="`${i + 1}セット目の完了を取り消す`"
            @click="undo(i)"
          >
            取り消す
          </button>
        </div>
        <div v-if="active === i" class="-mx-5 bg-paper px-5 pt-1 pb-4 text-ink">
          <div class="grid grid-cols-2 gap-4">
            <NumberStepper
              :model-value="s.weight"
              label="重量"
              unit="kg"
              :min="0"
              @update:model-value="change(i, 'weight', $event)"
              @step="change(i, 'weight', stepWeight(exercise, s.weight, $event))"
            />
            <NumberStepper
              :model-value="s.reps"
              label="回数"
              :unit="repUnit(exercise)"
              :min="1"
              integer
              @update:model-value="change(i, 'reps', $event)"
              @step="change(i, 'reps', Math.max(1, s.reps + $event * repStep))"
            />
          </div>
          <PlateLoad v-if="exercise.equipment === 'barbell'" class="mt-3" :weight="s.weight" />
          <p v-else-if="exercise.equipment === 'dumbbell' || exercise.perSide" class="mt-2 text-xs text-sub">
            <template v-if="exercise.equipment === 'dumbbell'">重量は片方の重さ。</template
            ><template v-if="exercise.perSide">回数は片側ずつの数。</template>
          </p>
          <p v-if="calibrating && !s.done" class="note mt-3 font-bold">
            5回挙げて、<wbr />あと2〜3回が限界と感じたら、<wbr />その重さで終わりです。
          </p>
          <div v-if="picked === i" class="mt-2 flex gap-6 text-sm font-bold">
            <button v-if="s.done && !editing" class="min-h-11 underline underline-offset-4" @click="undo(i)">
              完了を取り消す
            </button>
            <button
              v-if="form.sets.length > 1"
              class="min-h-11 text-danger underline underline-offset-4"
              @click="removeSet(i)"
            >
              このセットを消す
            </button>
          </div>
        </div>
      </li>
    </ol>
    <button
      class="min-h-13 text-sm font-bold underline underline-offset-4"
      :disabled="form.sets.length >= 30"
      @click="addSet"
    >
      セットを追加
    </button>

    <ShoulderPick v-if="asksShoulder && doneCount && !shoulderBelow" v-model="form.shoulder" class="mt-3" />

    <details class="mt-4 border-t border-line" :open="!!editing || !!form.memo">
      <summary class="flex min-h-13 cursor-pointer items-center text-sm font-bold">メモ・日付・場所</summary>
      <textarea
        v-model="form.memo"
        class="w-full border-2 border-ink p-3"
        rows="3"
        maxlength="1000"
        aria-label="メモ"
        placeholder="メモ"
      />
      <label class="row text-sm">日付<input v-model="form.date" type="date" :max="app.today" /></label>
      <div class="pick mt-3">
        <button :aria-pressed="form.place === 'home'" @click="form.place = 'home'">自宅</button>
        <button :aria-pressed="form.place === 'gym'" @click="form.place = 'gym'">ジム</button>
      </div>
    </details>

    <div class="fixed inset-x-0 bottom-0 z-20 bg-paper" style="padding-bottom: env(safe-area-inset-bottom)">
      <div class="mx-auto max-w-[480px]">
        <!-- 最後のセットの後は、記録を終えるボタンのすぐ上で聞く -->
        <ShoulderPick v-if="shoulderBelow" v-model="form.shoulder" class="border-t-2 border-ink px-5 pt-2 pb-4" />
        <div :class="calibrating ? 'flex' : ''">
          <button
            v-if="!editing && active !== null && doneCount"
            class="w-full border-t-2 border-ink font-bold"
            :class="calibrating ? 'min-h-18 text-lg' : 'min-h-12 text-sm'"
            :disabled="saving"
            @click="finish"
          >
            {{ calibrating ? `${doneCount}セットで終える` : `${doneCount}セットで記録を終える` }}
          </button>
          <button
            class="btn btn-go !min-h-18"
            :class="calibrating && doneCount && active !== null ? '!px-2 text-lg' : 'text-xl'"
            :disabled="saving || (!!editing && !doneCount)"
            @click="advance"
          >
            {{ mainLabel }}
          </button>
        </div>
      </div>
    </div>
  </main>
</template>
