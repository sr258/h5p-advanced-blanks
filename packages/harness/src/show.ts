// Usage: node packages/harness/src/show.ts <fixture> [version]
//
// Plays a fixture, prints what happens, and takes a picture after each step.
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { fixtureNames, playableIn, readFixture } from './fixtures.ts';
import { DoesNotStart, Player, preparePage, type Moment } from './play.ts';
import { startHarness } from './server.ts';
import { exitOnSignals } from './temporary.ts';

function describe(moment: Moment): string {
    const blanks = moment.blanks.map(({ value, mark, solution }, index) =>
        [
            `[${index}] "${value}"`,
            mark,
            solution !== undefined && `solution "${solution}"`
        ]
            .filter(Boolean)
            .join(' ')
    );
    return [
        `${moment.score}/${moment.maxScore}`,
        ...blanks,
        moment.message !== null && `message: ${moment.message.trim()}`,
        moment.highlighted.length > 0 &&
            `highlighted: ${moment.highlighted.join(', ')}`,
        `buttons: ${moment.buttons.join(', ')}`,
        moment.overallFeedback !== null &&
            `overall feedback: ${moment.overallFeedback}`,
        moment.dialog !== null && `dialog: ${moment.dialog}`,
        moment.notPossible && 'PARTLY NOT POSSIBLE',
        moment.errors && `ERROR IN THE BROWSER: ${moment.errors.join(', ')}`
    ]
        .filter(Boolean)
        .join(' | ');
}

exitOnSignals();
const [name = '', wanted] = process.argv.slice(2);
if (!fixtureNames().includes(name)) {
    console.error(`Name a fixture: ${fixtureNames().join(', ')}`);
    process.exit(1);
}
const fixture = readFixture(name);
const playable = playableIn(fixture.format);
const version = playable.find((other) => other === (wanted ?? playable[0]));
if (!version) {
    console.error(`${name} can be played in ${playable.join(', ')}`);
    process.exit(1);
}

const pictures = path.resolve(
    import.meta.dirname,
    '../../../out/pictures',
    `${name}-${version}`
);
rmSync(pictures, { recursive: true, force: true });
mkdirSync(pictures, { recursive: true });
const harness = await startHarness();
const browser = await chromium.launch();
try {
    const page = await browser.newPage();
    await preparePage(page);
    const player = new Player(page, fixture.content, fixture);
    const id = await harness.addFixture(fixture, version);
    await player.open(`${harness.url}/exercise/${id}`);
    console.log(`${name} in ${version}: ${fixture.shows}`);
    for (const [index, step] of [
        'start' as const,
        ...fixture.steps
    ].entries()) {
        const [, moment] =
            step === 'start'
                ? [null, await player.look('start')]
                : await player.play([step]);
        const label = typeof step === 'string' ? step : JSON.stringify(step);
        console.log(
            `${index} ${label}: ${moment && 'blanks' in moment ? describe(moment) : 'not possible'}`
        );
        await page.screenshot({
            path: path.join(pictures, `${index}.png`),
            fullPage: true
        });
    }
    console.log(`Pictures: ${pictures}`);
} catch (error) {
    if (!(error instanceof DoesNotStart)) {
        throw error;
    }
    console.log(error.message);
} finally {
    await browser.close();
    await harness.close();
}
