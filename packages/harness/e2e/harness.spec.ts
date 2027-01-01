import { subscribe, unsubscribe } from 'node:diagnostics_channel';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { readFixture } from '../src/fixtures.ts';
import { load, Player, preparePage } from '../src/play.ts';
import { versions } from '../src/references.ts';
import { startHarness, type Harness } from '../src/server.ts';
import { expect, test } from './harness.ts';

const packed = path.resolve(
    import.meta.dirname,
    '../../../out/H5P.AdvancedBlanks.h5p'
);

async function stored(page: Page, harness: Harness, id: string) {
    const response = await page.request.get(`${harness.url}/h5p/params/${id}`);
    const { library, params } = await response.json();
    const { content, media } = params.params;
    return { library, media, blanks: content.blanksList };
}

async function openEditor(page: Page, harness: Harness, id: string) {
    const form = page.frameLocator('iframe');
    await load(page, `${harness.url}/edit/${id}`, {
        ready: () => form.locator('.field-name-blanksText').waitFor()
    });
    return form;
}

async function save(page: Page, id: string) {
    await page.getByRole('button', { name: 'Create' }).click();
    await page.waitForURL(`**/play/${id}`);
}

test('the start page leads to every fixture', async ({ page, harness }) => {
    await page.goto(harness.url);
    const links = (fixture: string) =>
        page
            .getByRole('row')
            .filter({
                has: page.getByRole('rowheader', { name: fixture, exact: true })
            })
            .getByRole('link', { name: 'play' });
    await expect(links('hints')).toHaveCount(4);
    // 1.1.0 and 1.2.7 can't play content made with 1.4
    await expect(links('ndla-1.4')).toHaveCount(2);
    await links('hints').first().click();
    await expect(page.frameLocator('iframe').locator('.blank')).toHaveCount(3);
});

test('a dialog in a long exercise can be reached in a normal window', async ({
    page,
    harness
}) => {
    const id = await harness.addFixture(
        readFixture('long-text-confirm'),
        '1.1.0'
    );
    await page.goto(`${harness.url}/play/${id}`);
    const exercise = page.frameLocator('iframe');
    await exercise.getByRole('button', { name: 'Check' }).click();
    await exercise.getByRole('button', { name: 'Finish' }).click();
    await expect(exercise.getByRole('button', { name: 'Retry' })).toBeVisible();
});

test('the recorded focus in a dialog does not depend on the speed of the computer', async ({
    page,
    harness
}) => {
    await preparePage(page);
    const fixture = readFixture('check-confirm');
    const player = new Player(page, fixture.content, fixture);
    const id = await harness.addFixture(fixture, '1.4.0');
    await player.open(`${harness.url}/exercise/${id}`);
    await player.play(['check']);
    // H5P would move it after 0.1 seconds
    await page.waitForTimeout(500);
    const { dialog, focus } = await player.look('check');
    expect({ dialog, focus }).toEqual({ dialog: 'Finish ?', focus: 'Check' });
});

test('a script that is not loaded is not taken for a fault of the exercise', async ({
    page,
    harness
}) => {
    const fixture = readFixture('hints');
    const id = await harness.addFixture(fixture, '1.5.1');
    await page.route(/H5P\.Components.*\.js/, (route) => route.abort());
    await preparePage(page);
    const player = new Player(page, fixture.content, fixture);
    await expect(player.open(`${harness.url}/exercise/${id}`)).rejects.toThrow(
        /Not loaded: .*H5P\.Components/
    );
});

test('an exercise is loaded again if the network of the computer changes', async ({
    page,
    harness
}) => {
    const fixture = readFixture('hints');
    const id = await harness.addFixture(fixture, '1.5.1');
    let failures = 0;
    await page.route(/H5P\.Components.*\.js/, (route) =>
        failures++ === 0 ? route.abort() : route.continue()
    );
    await preparePage(page);
    const player = new Player(page, fixture.content, fixture);
    await player.open(`${harness.url}/exercise/${id}`);
    const start = await player.look('start');
    expect(start.blanks).toHaveLength(3);
    expect(start.errors).toBeUndefined();
    expect(failures).toBe(2);
});

test('unknown fixtures, versions and actions are refused', async ({
    request,
    harness
}) => {
    for (const address of [
        'none/1.1.0/play',
        // Made with 1.4
        'ndla-1.4/1.1.0/play',
        'hints/9.9.9/play',
        'hints/1.1.0/delete',
        '..%2F..%2Fdocs/1.1.0/play'
    ]) {
        const response = await request.get(`${harness.url}/fixture/${address}`);
        expect(response.status(), address).toBe(404);
    }
});

test('content is stored as it was, also special characters', async ({
    page,
    harness
}) => {
    const id = await harness.addFixture(
        readFixture('encoded-answers'),
        '1.1.0'
    );
    const { blanks } = await stored(page, harness, id);
    expect(blanks[0].correctAnswerText).toBe('it&#039;s');
});

for (const version of versions) {
    test(`the editor opens and saves content in ${version}`, async ({
        page
    }) => {
        const harness = await startHarness({ versions: [version] });
        try {
            const errors: string[] = [];
            page.on('pageerror', ({ message }) => errors.push(message));
            const id = await harness.addFixture(
                readFixture('highlights'),
                version
            );
            const before = await stored(page, harness, id);
            await openEditor(page, harness, id);
            await save(page, id);
            await expect(
                page.frameLocator('iframe').locator('.blank')
            ).toHaveCount(3);
            // NDLA's versions add defaults, but nothing may get lost
            const after = await stored(page, harness, id);
            expect(after).toMatchObject(before);
            // The editor adds an empty image if it doesn't know the library for videos
            expect(after.media).toEqual(before.media);
            expect(errors).toEqual([]);
        } finally {
            await harness.close();
        }
    });
}

test('the editor can replace an image', async ({ page }) => {
    const harness = await startHarness({ versions: ['1.1.0'] });
    try {
        const fixture = readFixture('image');
        const id = await harness.addFixture(fixture, '1.1.0');
        const form = await openEditor(page, harness, id);
        // H5P asks for the file with an input that it doesn't add to the page
        const chooser = page.waitForEvent('filechooser');
        await form
            .getByTitle('Change file')
            .evaluate((link: HTMLElement) => link.click());
        const uploaded = page.waitForResponse(/action=files/);
        await (
            await chooser
        ).setFiles(path.join(fixture.folder, 'images/file-5885c18261805.jpg'));
        expect((await uploaded).status()).toBe(200);
    } finally {
        await harness.close();
    }
});

test("a server that can't start leaves nothing behind", async ({ harness }) => {
    const folders = () =>
        readdirSync(tmpdir()).filter((name) => name.startsWith('h5p-harness-'));
    const own = process.env['TMPDIR'];
    const empty = mkdtempSync(path.join(tmpdir(), 'start-'));
    process.env['TMPDIR'] = empty;
    try {
        await expect(
            startHarness({ port: Number(new URL(harness.url).port) })
        ).rejects.toThrow('EADDRINUSE');
        expect(folders()).toEqual([]);
    } finally {
        if (own === undefined) {
            delete process.env['TMPDIR'];
        } else {
            process.env['TMPDIR'] = own;
        }
        rmSync(empty, { recursive: true });
    }
});

test('the editor upgrades to the newest version that is installed', async ({
    page,
    harness
}) => {
    const id = await harness.addFixture(readFixture('hints'), '1.1.0');
    expect((await stored(page, harness, id)).library).toBe(
        'H5P.AdvancedBlanks 1.1'
    );
    await openEditor(page, harness, id);
    await save(page, id);
    expect((await stored(page, harness, id)).library).toBe(
        'H5P.AdvancedBlanks 1.5'
    );
});

test('nothing but the harness is contacted', async ({ page }) => {
    const hosts = new Set<string>();
    const channel = 'http.client.request.start';
    // The server runs in this process, so this sees what it asks for
    const note = (message: unknown) =>
        hosts.add((message as { request: { host: string } }).request.host);
    page.on('request', (request) => hosts.add(new URL(request.url()).hostname));
    subscribe(channel, note);
    const harness = await startHarness({ versions: ['1.2.7'] });
    try {
        const id = await harness.addFixture(readFixture('hints'), '1.2.7');
        await openEditor(page, harness, id);
        await save(page, id);
        await page.frameLocator('iframe').locator('.blank').first().waitFor();
        expect([...hosts]).toEqual(['127.0.0.1']);
    } finally {
        unsubscribe(channel, note);
        await harness.close();
    }
});

test('the package of the new version can be installed', async () => {
    const harness = await startHarness({ versions: [] });
    try {
        expect((await harness.install(packed)).sort()).toEqual([
            'H5P.AdvancedBlanks 2.20',
            'H5PEditor.AdvancedBlanksWysiwyg 2.20'
        ]);
    } finally {
        await harness.close();
    }
});

test('REQ-EDT-04: a Lumi server keeps every field of our format', async ({
    page
}) => {
    const harness = await startHarness({ versions: [] });
    try {
        await harness.install(packed);
        const { content, folder } = readFixture('all-fields');
        const library = 'H5P.AdvancedBlanks 2.20';
        const id = await harness.add(content, library, folder);
        const read = async () => {
            const response = await page.request.get(
                `${harness.url}/h5p/params/${id}`
            );
            return response.json();
        };
        // What the editor sends when the author presses "Save"
        const saved = await page.request.post(`${harness.url}/edit/${id}`, {
            data: {
                library,
                params: {
                    params: {
                        ...content,
                        // Proof that the server cleans what it gets
                        tipLabel: 'Tip<script>alert(1)</script>'
                    },
                    metadata: (await read()).params.metadata
                }
            }
        });
        expect(saved.ok()).toBe(true);
        expect((await read()).params.params).toEqual({
            ...content,
            tipLabel: 'Tip'
        });
    } finally {
        await harness.close();
    }
});

// The other defects are in packages/harness/test/defects.test.ts
test.describe('defects of the old versions', () => {
    for (const [version, works] of [
        ['1.1.0', false],
        ['1.2.7', false],
        ['1.4.0', true],
        ['1.5.1', true]
    ] as const) {
        test(`1: several exercises on one page ${works ? 'work' : 'get mixed up'} in ${version}`, async ({
            page,
            harness
        }) => {
            await preparePage(page);
            const fixtures = ['hints', 'feedback-typing'].map((name) =>
                readFixture(name)
            );
            const ids = [];
            for (const fixture of fixtures) {
                ids.push(await harness.addFixture(fixture, version));
            }
            const [first, second] = fixtures.map(
                ({ content }, nth) => new Player(page, content, { nth })
            ) as [Player, Player];
            await first.open(`${harness.url}/exercise/${ids.join(',')}`);
            // The second exercise has no blanks, they are in the first one
            expect((await second.look('start')).blanks).toHaveLength(
                works ? 3 : 0
            );
            expect(
                (await first.look('start')).blanks.map(
                    ({ hintButton }) => hintButton
                )
            ).toEqual(works ? ['Tip', 'Tip', null] : [null, null, null]);
        });
    }

    test('6: the editor forgets the chosen highlight in 1.1.0', async ({
        page
    }) => {
        const harness = await startHarness({ versions: ['1.1.0'] });
        try {
            const id = await harness.addFixture(
                readFixture('highlights'),
                '1.1.0'
            );
            const chosen = async () =>
                (await openEditor(page, harness, id))
                    .locator('.field-name-highlight select')
                    .first();
            await (
                await chosen()
            ).evaluate((select: HTMLSelectElement) => {
                // The form is folded, so it can't be clicked
                select.value = '2';
                select.dispatchEvent(new Event('change', { bubbles: true }));
            });
            await save(page, id);
            const { blanks } = await stored(page, harness, id);
            // The semantics have numbers, the editor stores a text and doesn't find it again
            expect(blanks[0].incorrectAnswersList[0].highlight).toBe('2');
            await expect(await chosen()).toHaveValue('-1');
        } finally {
            await harness.close();
        }
    });

    // In 1.4.0 and 1.5.1 the first field belongs to the right answer
    for (const [version, position] of [
        ['1.2.7', 0],
        ['1.4.0', 1],
        ['1.5.1', 1]
    ] as const) {
        test(`6: the editor in ${version} doesn't find the highlights of 1.1`, async ({
            page
        }) => {
            const harness = await startHarness({ versions: [version] });
            try {
                const fixture = readFixture('highlights');
                const id = await harness.addFixture(fixture, version);
                const { blanks } = await stored(page, harness, id);
                expect(JSON.stringify(blanks[0])).toContain('"highlight":-2');
                const form = await openEditor(page, harness, id);
                await expect(
                    form.locator('.field-name-highlight select').nth(position)
                ).toHaveValue('-1');
            } finally {
                await harness.close();
            }
        });
    }
});
