// Usage: node packages/harness/src/real.ts <folder with .h5p files>
//
// Plays real exercises in the version they came with and in all others, and lists where the results
// differ. Only for this machine: the packages are private, so nothing of them may be committed.
import { chromium } from '@playwright/test';
import { differences, kindsOf } from './compare.ts';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
    DoesNotStart,
    Player,
    preparePage,
    type Moment,
    type Skipped
} from './play.ts';
import { findPackages, readPackage, stepsFor } from './packages.ts';
import { versions } from './references.ts';
import { startHarness } from './server.ts';
import { exitOnSignals, removeFolder, temporaryFolder } from './temporary.ts';
import { minorOf, upgrade } from './upgrade.ts';

const results = path.resolve(import.meta.dirname, '../../../out/real');

const letters = {
    correct: 'c',
    wrong: 'w',
    'try again': 't',
    solution: 's'
} as const;

/** The points that the learner sees and one letter for each blank. "-" is empty, "?" isn't checked. */
const outcome = (moment: Moment | Skipped | undefined): string => {
    if (!moment || !('blanks' in moment)) {
        return 'not possible';
    }
    const marks = moment.blanks.map(({ value, mark }) =>
        value === '' ? '-' : mark ? letters[mark] : '?'
    );
    const points = /\d+\/\d+$/.exec(moment.scoreBar ?? '')?.[0];
    return [points, marks.join(''), moment.notPossible && '(partly)']
        .filter(Boolean)
        .join(' ');
};

exitOnSignals();
const { files, problems } = findPackages(process.argv[2]);
if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
}
if (files.length > 0) {
    // The packages bring their own libraries, which must not replace the pinned ones
    const pinned = await startHarness();
    const original = await startHarness({ versions: [] });
    const browser = await chromium.launch();
    const media = temporaryFolder('real-');
    /** For each step, how many packages gave the same result in all versions */
    const totals = new Map<
        string,
        { same: number; different: number; impossible: number }
    >();

    /** How often our own code reads the same as 1.1.0 shows */
    const readings = { same: 0, different: 0 };

    const playPackage = async (file: string) => {
        const name = path.basename(file, '.h5p');
        const { format, params } = readPackage(file, path.join(media, name));
        const own = `own (${format})`;
        const steps = stepsFor(params);
        const played: Record<string, (Moment | Skipped)[]> = {};
        for (const version of [own, ...versions] as const) {
            const id =
                version === own
                    ? await original.add(
                          params,
                          `H5P.AdvancedBlanks ${format}`,
                          path.join(media, name)
                      )
                    : await pinned.add(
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
            const player = new Player(page, params, {
                randomOptions: true,
                askForScore: version !== own
            });
            try {
                await player.open(
                    `${(version === own ? original : pinned).url}/exercise/${id}`
                );
                const exercise = await player.describe();
                played[version] = await player.play(steps);
                if (version === '1.1.0') {
                    const found = differences(params, {
                        exercise,
                        moments: played[version]
                    });
                    readings[found.length === 0 ? 'same' : 'different']++;
                    if (found.length > 0) {
                        console.log(
                            `${name}: we read it differently: ${kindsOf(found).join('; ')}`
                        );
                        mkdirSync(results, { recursive: true });
                        writeFileSync(
                            path.join(results, `${name}.reading.txt`),
                            found.join('\n')
                        );
                    }
                }
            } catch (error) {
                if (!(error instanceof DoesNotStart)) {
                    throw error;
                }
                console.log(`${name} in ${version}: ${error.message}`);
                played[version] = [];
            }
            await page.close();
        }
        mkdirSync(results, { recursive: true });
        writeFileSync(
            path.join(results, `${name}.json`),
            JSON.stringify(played, null, 1)
        );
        const lines = steps.flatMap((step, index) => {
            if (steps[index + 1] === 'confirm') {
                // Only the result after the dialog counts
                return [];
            }
            const done = step === 'confirm' ? steps[index - 1] : step;
            const position = steps
                .slice(0, index + 1)
                .filter((other) => other !== 'confirm').length;
            const label = `${position} ${typeof done === 'string' ? done : 'answer'}`;
            const outcomes = new Map<string, string[]>();
            for (const [version, moments] of Object.entries(played)) {
                // The first moment is the start
                const found = outcome(moments[index + 1]);
                outcomes.set(found, [...(outcomes.get(found) ?? []), version]);
            }
            const total = totals.get(label) ?? {
                same: 0,
                different: 0,
                impossible: 0
            };
            totals.set(label, total);
            if (outcomes.size > 1) {
                total.different++;
            } else if (outcomes.has('not possible')) {
                total.impossible++;
            } else {
                total.same++;
            }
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
        const queue: string[] = [];
        for (const file of files) {
            try {
                await original.install(file);
                queue.push(file);
            } catch (error) {
                console.error(
                    `${file}: Lumi rejects it (${(error as Error).message})`
                );
                process.exitCode = 1;
            }
        }
        let count = 0;
        await Promise.all(
            Array.from({ length: 4 }, async () => {
                for (let file = queue.shift(); file; file = queue.shift()) {
                    try {
                        await playPackage(file);
                        count++;
                    } catch (error) {
                        console.error(`${file}: ${(error as Error).message}`);
                        process.exitCode = 1;
                    }
                }
            })
        );
        console.log(`\n${count} packages were played. All versions gave:`);
        for (const [label, { same, different, impossible }] of totals) {
            console.log(
                `  ${label}: the same in ${same}, different in ${different}, not possible in ${impossible}`
            );
        }
        console.log(
            `Our code reads ${readings.same} like 1.1.0 and ${readings.different} differently.`
        );
        console.log(`Details: ${results}`);
    } finally {
        await browser.close();
        await pinned.close();
        await original.close();
        removeFolder(media);
    }
}
