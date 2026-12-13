import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser', testMatch: '**/*.pw.ts', workers: 1,
  use: { baseURL: 'http://127.0.0.1:4173', channel: process.platform === 'win32' ? 'msedge' : 'chromium', viewport: { width: 390, height: 844 } },
  webServer: { command: 'npm run build && npx --no-install vite preview --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173' },
});
