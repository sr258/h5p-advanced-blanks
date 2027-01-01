// Usage: node packages/harness/src/real.ts <folder with .h5p files>
//
// Plays real exercises in the version they came with and in all others, and lists where the results
// differ. Only for this machine: the packages are private, so nothing of them may be committed.
import { chromium } from '@playwright/test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Player, preparePage, type Moment, type Skipped } from './play.ts';
import { findPackages, readPackage, stepsFor } from './packages.ts';
import { versions } from './references.ts';
import { startHarness } from './server.ts';
import { minorOf, upgrade } from './upgrade.ts';

const results = path.resolve(import.meta.dirname, '../../../out/real');

/** Short enough for a list: "5/10: 5 correct, 5 wrong". Blanks without an answer don't count. */
const outcome = (moment: Moment | Skipped | undefined): string => {
    if (!moment || !('blanks' in moment)) {
        return 'not possible';
    }
    const marks = moment.blanks.map(({ value, mark }) =>
        value === '' ? 'empty' : (mark ?? 'not checked')
    );
    const counts = [...new Set(marks)]
        .sort()
        .map(
            (mark) =>
                `${marks.filter((other) => other === mark).length} ${mark}`
        );
    return `${moment.score}/${moment.maxScore}: ${counts.join(', ')}`;
};

const files = findPackages(process.argv[2]);
if (typeof files === 'string') {
    console.error(files);
    process.exitCode = 1;
} else {
    const harness = await startHarness();
    const browser = await chromium.launch();
    const media = mkdtempSync(path.join(tmpdir(), 'real-'));
    /** For each step, how many packages gave the same result in all versions */
    const same = new Map<string, number>();

    const playPackage = async (file: string) => {
        const name = path.basename(file, '.h5p');
        const { format, params } = readPackage(file, path.join(media, name));
        const own = `own (${format})`;
        const steps = stepsFor(params);
        const played: Record<string, (Moment | Skipped)[]> = {};
        for (const version of [own, ...versions] as const) {
            const id =
                version === own
                    ? await harness.add(
                          params,
                          `H5P.AdvancedBlanks ${format}`,
                          path.join(media, name)
                      )
                    : await harness.add(
                          await upgrade(
                              params,
                              format,
                              version as (typeof versions)[number]
                          ),
                          `H5P.AdvancedBlanks ${minorOf(version)}`,
                          path.join(media, name)
                      );
            const page = await browser.newPage();
            page.setDefaultTimeout(10_000);
            await preparePage(page);
            const player = new Player(page, params, { randomOptions: true });
            await player.open(`${harness.url}/play/${id}`);
            played[version] = await player.play(steps);
            await page.close();
        }
        mkdirSync(results, { recursive: true });
        writeFileSync(
            path.join(results, `${name}.json`),
            JSON.stringify(played, null, 1)
        );
        const lines = steps.flatMap((step, index) => {
            const label = `${index + 1} ${typeof step === 'string' ? step : 'answer'}`;
            const outcomes = new Map<string, string[]>();
            for (const [version, moments] of Object.entries(played)) {
                // The first moment is the start
                const found = outcome(moments[index + 1]);
                outcomes.set(found, [...(outcomes.get(found) ?? []), version]);
            }
            const count = same.get(label) ?? 0;
            same.set(label, count + (outcomes.size === 1 ? 1 : 0));
            return outcomes.size === 1
                ? []
                : [
                      `  ${label}`,
                      ...[...outcomes].map(
                          ([found, where]) =>
                              `    ${where.join(', ')}: ${found}`
                      )
                  ];
        });
        console.log([name, ...lines].join('\n'));
    };

    try {
        // First all libraries, because the packages bring an old version that the others need
        for (const file of files) {
            await harness.install(file);
        }
        const queue = [...files];
        await Promise.all(
            Array.from({ length: 4 }, async () => {
                for (let file = queue.shift(); file; file = queue.shift()) {
                    await playPackage(file).catch((error: Error) => {
                        console.error(`${file}: ${error.message}`);
                        process.exitCode = 1;
                    });
                }
            })
        );
        console.log(`\nThe same in all versions, of ${files.length} packages:`);
        for (const [label, count] of same) {
            console.log(`  ${label}: ${count}`);
        }
        console.log(`Details: ${results}`);
    } finally {
        await browser.close();
        await harness.close();
        rmSync(media, { recursive: true, force: true });
    }
}
