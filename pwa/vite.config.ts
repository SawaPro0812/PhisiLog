import { fileURLToPath, URL } from 'node:url';
import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string };

/** 本番ビルドで設定が足りないまま公開してしまうのを防ぐ */
function checkProductionEnv(mode: string): Plugin {
  return {
    name: 'check-production-env',
    apply: 'build',
    configResolved() {
      if (mode !== 'production') return;
      const e = loadEnv(mode, process.cwd(), 'VITE_');
      const problems = [
        'VITE_FIREBASE_API_KEY',
        'VITE_FIREBASE_AUTH_DOMAIN',
        'VITE_FIREBASE_PROJECT_ID',
        'VITE_FIREBASE_APP_ID',
      ]
        .filter((k) => !e[k]?.trim())
        .map((k) => `${k} が未設定です`);
      if (e.VITE_USE_EMULATOR === 'true') problems.push('VITE_USE_EMULATOR が true になっています');
      if (e.VITE_FIREBASE_PROJECT_ID?.startsWith('demo-')) problems.push('プロジェクト ID が開発用(demo-)です');
      if (problems.length)
        throw new Error(
          `\n.env.production.local を確認してください(README「公開手順」)\n  - ${problems.join('\n  - ')}\n`,
        );
    },
  };
}

export default defineConfig(({ mode }) => ({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    checkProductionEnv(mode),
    vue(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'PhisiLog',
        short_name: 'PhisiLog',
        description: '目標と友達との差が見える筋トレ記録',
        lang: 'ja',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#1d2430',
        theme_color: '#1d2430',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        // Firebase Auth の画面(/__/)を横取りしない
        navigateFallbackDenylist: [/^\/__\//],
        globPatterns: ['**/*.{js,css,html,png,woff2}'],
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      devOptions: { enabled: false },
    }),
  ],
  server: { port: 5180, strictPort: true },
  preview: { port: 5181, strictPort: true },
}));
