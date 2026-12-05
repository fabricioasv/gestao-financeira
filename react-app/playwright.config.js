import { defineConfig } from '@playwright/test';

const port = 5183;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
    testDir: './e2e',
    outputDir: './node_modules/.cache/playwright-results',
    use: { baseURL, channel: 'chrome' },
    webServer: {
        command: `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${port} --strictPort`,
        url: baseURL,
        reuseExistingServer: false,
    },
});
