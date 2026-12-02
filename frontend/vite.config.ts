import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({ plugins: [react(), VitePWA({ registerType: 'autoUpdate', includeAssets: ['icons/icon.svg'], manifest: { name: 'HabitFlow', short_name: 'HabitFlow', description: 'Construa rotinas melhores, um dia de cada vez.', theme_color: '#2563eb', background_color: '#f8fafc', display: 'standalone', start_url: '/', icons: [{ src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }] }, workbox: { globPatterns: ['**/*.{js,css,html,svg,png,ico}'] } })] });
