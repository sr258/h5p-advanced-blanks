import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    utimesSync,
    writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    folderOf,
    hashFolder,
    provide,
    references,
    type Download,
    type Pin
} from '../src/references.ts';

let cache: string;
let downloads: number;

/** Stands in for GitHub */
const download: Download = async (_source, folder) => {
    downloads++;
    writeFileSync(path.join(folder, 'library.json'), '{}');
    mkdirSync(path.join(folder, 'src'));
    writeFileSync(path.join(folder, 'src/index.ts'), '');
    writeFileSync(path.join(folder, '.gitignore'), '');
};
const pin: Pin = { repository: 'a/b', commit: '1', sha256: '' };
const provided = (changes: Partial<Pin> = {}, load = download) =>
    provide('Test', { ...pin, ...changes }, { cache, download: load });

beforeEach(() => {
    cache = mkdtempSync(path.join(tmpdir(), 'references-'));
    downloads = 0;
    const expected = path.join(cache, 'expected');
    mkdirSync(expected);
    writeFileSync(path.join(expected, 'library.json'), '{}');
    pin.sha256 = hashFolder(expected);
    rmSync(expected, { recursive: true });
});

afterEach(() => rmSync(cache, { recursive: true, force: true }));

describe('pins', () => {
    it.each(
        Object.values(references).flatMap((group) => Object.entries(group))
    )('%s has a full commit and hash', (_name, { commit, sha256 }) => {
        expect(commit).toMatch(/^[0-9a-f]{40}$/);
        expect(sha256).toMatch(/^[0-9a-f]{64}$/);
    });
});

describe('provide', () => {
    it('keeps only what is needed to run the library', async () => {
        const { folder, isNew } = await provided();
        expect(isNew).toBe(true);
        expect(readdirSync(folder)).toEqual(['library.json']);
        expect(readdirSync(cache)).toEqual([path.basename(folder)]);
    });

    it('does nothing the second time', async () => {
        await provided();
        expect((await provided()).isNew).toBe(false);
        expect(downloads).toBe(1);
    });

    it('starts again if the pin changes', async () => {
        await provided();
        expect((await provided({ commit: '2' })).isNew).toBe(true);
    });

    it('leaves nothing behind if the hash is wrong', async () => {
        await expect(provided({ sha256: 'x' })).rejects.toThrow(
            /^Test: expected the hash x/
        );
        expect(readdirSync(cache)).toEqual([]);
    });

    it('leaves nothing behind if the download fails', async () => {
        const broken: Download = async (source, folder) => {
            await download(source, folder);
            throw new Error('offline');
        };
        await expect(provided({}, broken)).rejects.toThrow('Test: offline');
        expect(readdirSync(cache)).toEqual([]);
    });

    it('leaves nothing behind if the build fails', async () => {
        await expect(provided({ build: ['true'] })).rejects.toThrow(
            /^Test: "npm ci .*" failed/
        );
        expect(readdirSync(cache)).toEqual([]);
    });

    it('removes what an interrupted run has left, but not the work of others', async () => {
        for (const name of ['.work-old', '.work-other']) {
            mkdirSync(path.join(cache, name, 'result'), { recursive: true });
        }
        const twoHoursAgo = Date.now() / 1000 - 7200;
        utimesSync(path.join(cache, '.work-old'), twoHoursAgo, twoHoursAgo);
        const { folder, isNew } = await provided();
        expect(isNew).toBe(true);
        expect(readdirSync(cache).sort()).toEqual(
            ['.work-other', path.basename(folder)].sort()
        );
    });

    it('accepts that another worktree was faster', async () => {
        const target = folderOf('Test', pin, cache);
        const slow: Download = async (source, folder) => {
            await download(source, folder);
            mkdirSync(target);
            writeFileSync(path.join(target, 'library.json'), 'theirs');
        };
        const { folder } = await provided({}, slow);
        expect(folder).toBe(target);
        expect(existsSync(path.join(cache, '.work-old'))).toBe(false);
        expect(readFileSync(path.join(target, 'library.json'), 'utf-8')).toBe(
            'theirs'
        );
    });
});
