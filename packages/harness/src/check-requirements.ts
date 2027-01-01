// Usage: node packages/harness/src/check-requirements.ts
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { baseSnapshots } from './history.ts';
import { checkRequirements, listedTests, ranTests } from './requirements.ts';

const root = path.resolve(import.meta.dirname, '../../..');
const files = {
    requirements: 'docs/REQUIREMENTS.md',
    untested: 'tests/requirements-untested.txt'
};

/** Runs the tests, because only a run knows the expanded titles and what was skipped. */
function unitTests(): string[] {
    const folder = mkdtempSync(path.join(tmpdir(), 'requirements-'));
    const report = path.join(folder, 'report.json');
    try {
        execFileSync(
            'npx',
            [
                '--no',
                '--',
                'vitest',
                'run',
                '--reporter=json',
                `--outputFile=${report}`
            ],
            { cwd: root, stdio: 'ignore' }
        );
    } catch {
        // Failing tests are reported by "npm test"; they still name their requirement
    }
    try {
        return ranTests(JSON.parse(readFileSync(report, 'utf-8')));
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
}

/** End-to-end tests are only listed, because running them takes a while and "npm run e2e" does it. */
function endToEndTests(): string[] {
    const list = execFileSync(
        'npx',
        ['--no', '--', 'playwright', 'test', '--list', '--reporter=json'],
        { cwd: root, encoding: 'utf-8', maxBuffer: 2 ** 26 }
    );
    return listedTests(JSON.parse(list).suites);
}

const bases = baseSnapshots(root, files);
const errors = checkRequirements({
    requirements: readFileSync(path.join(root, files.requirements), 'utf-8'),
    untested: readFileSync(path.join(root, files.untested), 'utf-8'),
    testNames: [...unitTests(), ...endToEndTests()],
    bases
});

if (bases.length === 0) {
    console.log(
        'No earlier list to compare with, so additions to the list are not checked.'
    );
}
if (errors.length > 0) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
} else {
    console.log('Requirements are fine.');
}
