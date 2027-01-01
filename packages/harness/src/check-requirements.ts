// Usage: node packages/harness/src/check-requirements.ts
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { checkRequirements, type Snapshot } from './requirements.ts';

const root = path.resolve(import.meta.dirname, '../../..');
const files = {
    requirements: 'docs/REQUIREMENTS.md',
    untested: 'tests/requirements-untested.txt'
};

const run = (command: string, args: string[]) =>
    execFileSync(command, args, {
        cwd: root,
        encoding: 'utf-8',
        stdio: ['ignore', 'pipe', 'ignore'],
        maxBuffer: 64 * 1024 * 1024
    });

/** Where this branch left main, if that can be found and had a list already. */
function baseSnapshot(): Snapshot | undefined {
    for (const branch of ['origin/main', 'main']) {
        try {
            const base = run('git', ['merge-base', 'HEAD', branch]).trim();
            return {
                requirements: run('git', [
                    'show',
                    `${base}:${files.requirements}`
                ]),
                untested: run('git', ['show', `${base}:${files.untested}`])
            };
        } catch {
            // Try the next one
        }
    }
    return undefined;
}

// Vitest lists only tests that really run: skipped and commented out ones don't count
const tests = JSON.parse(
    run('npx', ['--no', '--', 'vitest', 'list', '--json'])
) as {
    name: string;
}[];
const base = baseSnapshot();
const errors = checkRequirements({
    requirements: readFileSync(path.join(root, files.requirements), 'utf-8'),
    untested: readFileSync(path.join(root, files.untested), 'utf-8'),
    testNames: tests.map((test) => test.name),
    ...(base && { base })
});

if (!base) {
    console.log(
        'No list on main to compare with, so additions to the list are not checked.'
    );
}
if (errors.length > 0) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
} else {
    console.log('Requirements are fine.');
}
