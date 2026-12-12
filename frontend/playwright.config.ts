import { defineConfig } from '@playwright/test';

const apiUrl = process.env.VITE_API_URL ?? 'http://localhost:4000/api/v1';

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: 'http://localhost:3100',
    channel: process.env.PLAYWRIGHT_CHANNEL,
    geolocation: { latitude: 19.9975, longitude: 73.7898, accuracy: 10 },
    permissions: ['geolocation', 'camera'],
    launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  },
  webServer: {
    command: 'npx vite --port 3100 --strictPort --bypass-lock',
    url: 'http://localhost:3100',
    env: { VITE_API_URL: apiUrl },
  },
});
