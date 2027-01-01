import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { removeFolder, temporaryFolder } from '../src/temporary.ts';

const source = path.resolve(import.meta.dirname, '../src/temporary.ts');
let parent: string;

beforeEach(() => {
    parent = mkdtempSync(path.join(tmpdir(), 'temporary-'));
});
afterEach(() => rmSync(parent, { recursive: true, force: true }));

describe('temporaryFolder', () => {
    it('can be removed earlier', () => {
        const folder = temporaryFolder('test-');
        expect(existsSync(folder)).toBe(true);
        removeFolder(folder);
        expect(existsSync(folder)).toBe(false);
    });

    it.each(['SIGINT', 'SIGTERM', 'SIGHUP'] as const)(
        'is gone after %s',
        async (signal) => {
            const script = `
                const { exitOnSignals, temporaryFolder } = await import(${JSON.stringify(source)});
                exitOnSignals();
                temporaryFolder('test-');
                console.log('ready');
                setInterval(() => {}, 1000);`;
            const child = spawn(
                process.execPath,
                ['--input-type=module', '-e', script],
                { env: { ...process.env, TMPDIR: parent } }
            );
            await new Promise((resolve) => child.stdout.once('data', resolve));
            expect(readdirSync(parent)).toHaveLength(1);
            child.kill(signal);
            await new Promise((resolve) => child.once('exit', resolve));
            expect(readdirSync(parent)).toEqual([]);
        }
    );
});
