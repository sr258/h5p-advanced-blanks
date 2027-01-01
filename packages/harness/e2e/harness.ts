import { test as base } from '@playwright/test';
import { startHarness, type Harness } from '../src/server.ts';

/** Tests with a server that has all old versions. Each worker has its own. */
export const test = base.extend<object, { harness: Harness }>({
    harness: [
        // Playwright wants an object pattern here, even an empty one
        // eslint-disable-next-line no-empty-pattern
        async ({}, use) => {
            const harness = await startHarness();
            await use(harness);
            await harness.close();
        },
        { scope: 'worker' }
    ]
});

export { expect } from '@playwright/test';
