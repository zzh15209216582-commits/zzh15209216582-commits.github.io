import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // 有新版本时自动更新，不需要用户手动点刷新
      registerType: 'autoUpdate',

      // 这些文件不经过打包，但要一起复制进 dist
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],

      // 手机主屏幕上的 App 信息（iPhone 首次打开时读取一次）
      manifest: {
        name: 'Mi Español · 西班牙语学习',
        short_name: 'Mi Español',
        description: '在手机上每天记一点西班牙语单词',
        lang: 'zh-CN',
        start_url: '/',
        scope: '/',
        display: 'standalone', // 全屏运行，不显示浏览器地址栏
        orientation: 'portrait',
        background_color: '#fbf4e9',
        theme_color: '#fbf4e9',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },

      // Service Worker：把构建产物全部预缓存，断网也能打开
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        cleanupOutdatedCaches: true,
        // 首次加载时立即接管，避免"要刷新两次才生效"
        clientsClaim: true,
        skipWaiting: true,
        navigateFallback: '/index.html',
      },

      // 开发模式不启用 SW，避免改了代码还看到旧缓存
      devOptions: {
        enabled: false,
      },
    }),
  ],
})
