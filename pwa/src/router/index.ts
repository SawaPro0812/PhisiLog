import { createRouter, createWebHistory } from 'vue-router';
import HomeView from '@/views/HomeView.vue';
import SessionView from '@/views/SessionView.vue';

declare module 'vue-router' {
  interface RouteMeta {
    tab?: boolean;
  }
}

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: HomeView, meta: { tab: true } },
    { path: '/log', component: () => import('@/views/LogView.vue'), meta: { tab: true } },
    { path: '/settings', component: () => import('@/views/SettingsView.vue'), meta: { tab: true } },
    { path: '/settings/exercises', component: () => import('@/views/ExercisesView.vue') },
    { path: '/settings/import', component: () => import('@/views/ImportView.vue') },
    { path: '/session/new', component: SessionView },
    { path: '/session/:id', component: SessionView },
    { path: '/:rest(.*)*', redirect: '/' },
  ],
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
});
