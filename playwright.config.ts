import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: 'packages/harness/e2e',
    globalSetup: './packages/harness/e2e/setup.ts',
    fullyParallel: true,
    forbidOnly: !!process.env['CI'],
    // A test that only passes sometimes is broken
    retries: 0,
    reporter: process.env['CI'] ? [['github'], ['list']] : 'dot',
    // Traces double the time. To get one: npm run e2e -- --trace on -g "<title>"
    use: {
        browserName: 'chromium',
        actionTimeout: 10_000,
        screenshot: 'only-on-failure'
    }
});
