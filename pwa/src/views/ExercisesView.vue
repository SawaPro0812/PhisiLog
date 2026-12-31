<script setup lang="ts">
import { reactive, ref } from 'vue';
import SubHeader from '@/components/SubHeader.vue';
import {
  BODY_PART_LABEL,
  BODY_PARTS,
  EQUIPMENT_LABEL,
  type BodyPart,
  type Equipment,
  type Exercise,
} from '@/domain/types';
import { useAppStore } from '@/stores/app';
import { useUiStore } from '@/stores/ui';

const app = useAppStore();
const ui = useUiStore();
const equipments = Object.keys(EQUIPMENT_LABEL) as Equipment[];

const adding = ref(false);
const blank = () => ({ name: '', bodyPart: 'chest' as BodyPart, equipment: 'dumbbell' as Equipment, perSide: false });
const form = reactive(blank());

function add(): void {
  const name = form.name.trim();
  if (!name) return ui.toast('種目名を入れてください', { kind: 'error' });
  if (app.exercises.some((e) => e.name === name)) return ui.toast('同じ名前の種目があります', { kind: 'error' });
  app.saveExercise({
    ...form,
    name,
    id: app.newExerciseId(),
    big3: null,
    unit: 'reps',
    archived: false,
    order: Math.max(0, ...app.exercises.map((e) => e.order)) + 1,
  });
  Object.assign(form, blank());
  adding.value = false;
  ui.toast('種目を追加しました');
}
const toggle = (e: Exercise): void => app.saveExercise({ ...e, archived: !e.archived });
</script>

<template>
  <main class="page">
    <SubHeader title="種目の管理" fallback="/settings" />
    <p class="note py-3">
      使わない種目は隠せます。<wbr />過去の記録は残り、<wbr />「今日の1種目」には<wbr />出なくなります。
    </p>
    <ul class="border-t border-line">
      <li v-for="e in app.exercises" :key="e.id" class="row">
        <span class="flex-1" :class="e.archived ? 'text-sub line-through' : 'font-bold'">{{ e.name }}</span>
        <span class="text-xs text-sub">{{ BODY_PART_LABEL[e.bodyPart] }}・{{ EQUIPMENT_LABEL[e.equipment] }}</span>
        <button
          v-if="!e.big3"
          class="min-h-11 w-10 text-right text-sm font-bold underline underline-offset-4"
          :aria-label="`${e.name}を${e.archived ? '表示に戻す' : '隠す'}`"
          @click="toggle(e)"
        >
          {{ e.archived ? '戻す' : '隠す' }}
        </button>
        <span v-else class="w-10" />
      </li>
    </ul>
    <button v-if="!adding" class="btn btn-line mt-5" @click="adding = true">種目を追加</button>
    <form v-else class="mt-8" @submit.prevent="add">
      <h2 class="rule pb-1 text-xl font-extrabold">種目を追加</h2>
      <label class="row">種目名<input v-model="form.name" maxlength="40" /></label>
      <label class="row"
        >部位<select v-model="form.bodyPart">
          <option v-for="b in BODY_PARTS" :key="b" :value="b">{{ BODY_PART_LABEL[b] }}</option>
        </select></label
      >
      <label class="row"
        >器具<select v-model="form.equipment">
          <option v-for="q in equipments" :key="q" :value="q">{{ EQUIPMENT_LABEL[q] }}</option>
        </select></label
      >
      <label class="row justify-between"
        >左右を片方ずつ行う<input v-model="form.perSide" type="checkbox" class="!size-6 !min-h-0 !flex-none accent-ink"
      /></label>
      <div class="mt-4 flex gap-3">
        <button type="button" class="btn btn-line" @click="adding = false">やめる</button>
        <button class="btn btn-ink">追加</button>
      </div>
    </form>
  </main>
</template>
