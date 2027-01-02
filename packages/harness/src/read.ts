// Usage: node packages/harness/src/read.ts <fixture or .h5p file>... [--json]
//
// Shows how our code reads an exercise of any version: text with its blanks and {passages}, answers,
// feedback, and problems. With --json, the whole model.
import path from 'node:path';
import { parseArgs } from 'node:util';
import { readContent } from '@advanced-blanks/core';
import { fixtureNames, readFixture } from './fixtures.ts';
import { readPackage } from './packages.ts';
import { describeExercise } from './read-text.ts';
import { exitOnSignals, removeFolder, temporaryFolder } from './temporary.ts';

function load(name: string): { format: string; params: unknown } {
    if (fixtureNames().includes(name)) {
        const { format, content } = readFixture(name);
        return { format, params: content };
    }
    if (!name.endsWith('.h5p')) {
        throw new Error(
            `There is no fixture "${name}". Name an .h5p file or one of: ${fixtureNames().join(', ')}`
        );
    }
    const folder = temporaryFolder('read-');
    try {
        return readPackage(name, folder);
    } finally {
        removeFolder(folder);
    }
}

exitOnSignals();
const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { json: { type: 'boolean', default: false } }
});
if (positionals.length === 0) {
    console.error('Usage: npm run read -- <fixture or .h5p file> [--json]');
    process.exitCode = 1;
}
for (const name of positionals) {
    try {
        const { format, params } = load(name);
        const exercise = readContent(params);
        console.log(`\n=== ${path.basename(name)} (format ${format})\n`);
        console.log(
            values.json
                ? JSON.stringify(exercise, null, 2)
                : describeExercise(exercise)
        );
    } catch (error) {
        console.error((error as Error).message);
        process.exitCode = 1;
    }
}
