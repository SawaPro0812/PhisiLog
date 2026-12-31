<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import SetsText from '@/components/SetsText.vue';
import { addMonths, calendarCells, formatMd, monthOf, WEEKDAYS } from '@/domain/date';
import { byNewest } from '@/domain/progression';
import { BODY_PART_LABEL, BODY_PARTS, SHOULDER_LABEL } from '@/domain/types';
import { useAppStore } from '@/stores/app';
import { useUiStore } from '@/stores/ui';

const app = useAppStore();
const ui = useUiStore();
const router = useRouter();

const selected = computed({
  get: () => ui.selectedDate ?? app.today,
  set: (v: string) => (ui.selectedDate = v),
});
const month = ref(monthOf(selected.value));
const cells = computed(() => calendarCells(month.value));
const daysWithLog = computed(() => new Set(app.sessions.map((s) => s.date)));
const list = computed(() => app.sessions.filter((s) => s.date === selected.value).sort((a, b) => byNewest(b, a)));

const picking = ref(false);
const groups = computed(() =>
  BODY_PARTS.map((p) => ({ part: p, items: app.exercises.filter((e) => e.bodyPart === p && !e.archived) })).filter(
    (g) => g.items.length,
  ),
);
function start(id: string): void {
  void router.push({ path: '/session/new', query: { exercise: id, date: selected.value } });
}
</script>

<template>
  <main class="page page-tab">
    <section aria-label="カレンダー">
      <div class="rule flex items-center justify-between">
        <h1 class="flex items-baseline gap-1 font-bold">
          <span class="text-5xl leading-none"
            ><span class="num">{{ Number(month.slice(5)) }}</span
            ><span class="unit">月</span></span
          ><span class="num ml-2 text-lg text-sub">{{ month.slice(0, 4) }}</span>
        </h1>
        <div class="-mr-3 flex">
          <button
            class="flex size-12 items-center justify-center"
            aria-label="前の月"
            @click="month = addMonths(month, -1)"
          >
            <ChevronLeft />
          </button>
          <button
            class="flex size-12 items-center justify-center"
            aria-label="次の月"
            :disabled="month >= monthOf(app.today)"
            @click="month = addMonths(month, 1)"
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div class="grid grid-cols-7 py-1 text-center text-xs text-sub" aria-hidden="true">
        <span v-for="w in WEEKDAYS" :key="w">{{ w }}</span>
      </div>
      <div class="num grid grid-cols-7 gap-px">
        <template v-for="(d, i) in cells" :key="i">
          <span v-if="!d" />
          <button
            v-else
            class="flex h-11 items-center justify-center text-xl"
            :class="[
              daysWithLog.has(d) ? 'bg-ink text-white' : '',
              d === selected ? 'outline-4 -outline-offset-4 outline-go' : '',
              d === app.today && !daysWithLog.has(d) ? 'underline decoration-2 underline-offset-4' : '',
            ]"
            :aria-pressed="d === selected"
            :aria-label="`${formatMd(d)}${daysWithLog.has(d) ? ' 記録あり' : ''}`"
            :disabled="d > app.today"
            @click="selected = d"
          >
            {{ Number(d.slice(8)) }}
          </button>
        </template>
      </div>
    </section>

    <h2 class="rule mt-6 pb-1 text-lg font-extrabold">{{ formatMd(selected) }}</h2>
    <p v-if="!list.length" class="py-4 text-sm">この日の記録はありません。</p>
    <ul v-else>
      <li v-for="s in list" :key="s.id" class="border-b border-line">
        <RouterLink :to="`/session/${s.id}`" class="block py-3">
          <span class="flex items-baseline justify-between gap-3">
            <span class="font-bold">{{ app.exerciseById.get(s.exerciseId)?.name ?? '不明な種目' }}</span>
            <span v-if="s.shoulder" class="shrink-0 text-sm">肩: {{ SHOULDER_LABEL[s.shoulder] }}</span>
          </span>
          <SetsText
            v-if="app.exerciseById.get(s.exerciseId)"
            :exercise="app.exerciseById.get(s.exerciseId)!"
            :sets="s.sets"
            class="mt-1 text-[22px] leading-snug"
          />
          <span v-if="s.memo" class="mt-1 block text-sm whitespace-pre-line text-sub">{{ s.memo }}</span>
        </RouterLink>
      </li>
    </ul>

    <button class="btn btn-line mt-5" :aria-expanded="picking" @click="picking = !picking">
      {{ selected === app.today ? '種目を選んで記録' : `${formatMd(selected)}に記録する` }}
    </button>
    <section v-if="picking" aria-label="種目を選ぶ">
      <div v-for="g in groups" :key="g.part" class="flex border-b border-line">
        <h3 class="w-14 shrink-0 pt-4 text-sm text-sub">{{ BODY_PART_LABEL[g.part] }}</h3>
        <div class="flex-1">
          <button
            v-for="e in g.items"
            :key="e.id"
            class="block min-h-12 w-full text-left font-bold"
            @click="start(e.id)"
          >
            {{ e.name }}
          </button>
        </div>
      </div>
    </section>
  </main>
</template>
