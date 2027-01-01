import { execFileSync } from 'node:child_process';
import {
    chmodSync,
    copyFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    rmSync,
    utimesSync,
    writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.resolve(
    import.meta.dirname,
    '../../../scripts/worktree-setup.sh'
);
let root: string;

const file = (name: string) => path.join(root, name);
const age = (name: string, seconds: number) =>
    utimesSync(file(name), seconds, seconds);

/** Runs the script with a stand-in for npm and says whether it installed. */
function installs(): boolean {
    rmSync(file('installed'), { force: true });
    execFileSync(file('scripts/worktree-setup.sh'), {
        env: {
            ...process.env,
            PATH: `${file('bin')}${path.delimiter}${process.env['PATH']}`
        }
    });
    return existsSync(file('installed'));
}

beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'setup-'));
    for (const folder of ['bin', 'scripts', 'node_modules']) {
        mkdirSync(file(folder));
    }
    copyFileSync(script, file('scripts/worktree-setup.sh'));
    writeFileSync(file('bin/npm'), `#!/bin/sh\ntouch '${file('installed')}'\n`);
    chmodSync(file('bin/npm'), 0o755);
    writeFileSync(file('package-lock.json'), '{}');
    writeFileSync(file('node_modules/.package-lock.json'), '{}');
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('worktree-setup.sh', () => {
    it('installs in a fresh checkout', () => {
        rmSync(file('node_modules/.package-lock.json'));
        expect(installs()).toBe(true);
    });

    it('does nothing if the dependencies are up to date', () => {
        age('package-lock.json', 1000);
        age('node_modules/.package-lock.json', 2000);
        expect(installs()).toBe(false);
    });

    it('installs again after the lock file changed', () => {
        age('node_modules/.package-lock.json', 1000);
        age('package-lock.json', 2000);
        expect(installs()).toBe(true);
    });
});
