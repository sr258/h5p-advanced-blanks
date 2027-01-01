/**
 * Downloads and builds the old versions, the libraries they need, and H5P core and editor.
 * All of them are pinned in references.json and kept in a cache that all worktrees share.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    renameSync,
    rmSync,
    statSync,
    writeFileSync
} from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import pins from '../references.json' with { type: 'json' };

const run = promisify(execFile);

interface Source {
    /** Owner and name on GitHub */
    repository: string;
    commit: string;
}

export interface Pin extends Source {
    /** Commands that build it, after the dependencies are installed */
    build?: string[];
    /** Files to take from somewhere else, such as a repaired lock file */
    replace?: Record<string, Source & { path: string }>;
    /** Hash of all files of the result */
    sha256: string;
}

export const references: Record<
    'core' | 'libraries' | 'versions',
    Record<string, Pin>
> = pins;

export type Version = keyof typeof pins.versions;
export const versions = Object.keys(pins.versions) as Version[];

/** Not needed to run a library. Without them, the hash covers only what H5P can load. */
const leftOut =
    /^(node_modules|src|tests?|releases|Documentation|package(-lock)?\.json|.*\.config\.m?js|\..*|.*\.patch)$/;

export const cacheFolder = (): string =>
    process.env['H5P_HARNESS_CACHE'] ??
    path.join(homedir(), '.cache/h5p-advanced-blanks');

/** Where the result of a pin is. The name changes with everything that has an effect on it. */
export function folderOf(name: string, pin: Pin, cache = cacheFolder()) {
    const key = createHash('sha256')
        .update(JSON.stringify(pin))
        .digest('hex')
        .slice(0, 12);
    return path.join(cache, `${name}-${key}`);
}

/** One hash for the names and contents of all files in a folder. */
export function hashFolder(folder: string): string {
    const hash = createHash('sha256');
    const files = readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) =>
            path
                .relative(folder, path.join(entry.parentPath, entry.name))
                .replaceAll(path.sep, '/')
        )
        .sort();
    for (const file of files) {
        const content = readFileSync(path.join(folder, file));
        hash.update(`${file}\0${content.length}\0`).update(content);
    }
    return hash.digest('hex');
}

async function fetchBytes(url: string): Promise<Uint8Array> {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`${url}: ${response.status} ${response.statusText}`);
    }
    return new Uint8Array(await response.arrayBuffer());
}

/** Puts the files of a commit into a folder. Tests replace it. */
export type Download = (source: Source, folder: string) => Promise<void>;

const download: Download = async ({ repository, commit }, folder) => {
    const archive = `${folder}.tar.gz`;
    writeFileSync(
        archive,
        await fetchBytes(
            `https://codeload.github.com/${repository}/tar.gz/${commit}`
        )
    );
    await run('tar', ['xzf', archive, '--strip-components=1', '-C', folder]);
};

async function build(pin: Pin, folder: string): Promise<void> {
    for (const [name, from] of Object.entries(pin.replace ?? {})) {
        writeFileSync(
            path.join(folder, name),
            await fetchBytes(
                `https://raw.githubusercontent.com/${from.repository}/${from.commit}/${from.path}`
            )
        );
    }
    const commands = pin.build
        ? // Scripts of packages that we don't know never run
          ['npm ci --ignore-scripts --no-audit --no-fund', ...pin.build]
        : [];
    for (const command of commands) {
        await run('sh', ['-c', command], {
            cwd: folder,
            maxBuffer: 2 ** 26
        }).catch((error: Error & { stdout?: string }) => {
            throw new Error(
                `"${command}" failed\n${error.message}\n${error.stdout ?? ''}`
            );
        });
    }
}

/** A run that was killed leaves its work behind. Younger folders may belong to another worktree. */
function removeLeftovers(cache: string): void {
    const anHourAgo = Date.now() - 3_600_000;
    for (const name of readdirSync(cache)) {
        const folder = path.join(cache, name);
        if (
            name.startsWith('.work-') &&
            (statSync(folder, { throwIfNoEntry: false })?.mtimeMs ?? Infinity) <
                anHourAgo
        ) {
            rmSync(folder, { recursive: true, force: true });
        }
    }
}

/**
 * Makes sure that the result of a pin is in the cache and returns its folder.
 * It only gets its final name when it is complete, so an interrupted run leaves nothing usable behind.
 */
export async function provide(
    name: string,
    pin: Pin,
    options: { cache?: string; download?: Download } = {}
): Promise<{ folder: string; isNew: boolean }> {
    const cache = options.cache ?? cacheFolder();
    const target = folderOf(name, pin, cache);
    if (existsSync(target)) {
        return { folder: target, isNew: false };
    }
    mkdirSync(cache, { recursive: true });
    removeLeftovers(cache);
    const work = mkdtempSync(path.join(cache, '.work-'));
    try {
        const source = path.join(work, 'source');
        const result = path.join(work, 'result');
        mkdirSync(source);
        await (options.download ?? download)(pin, source);
        await build(pin, source);
        for (const entry of readdirSync(source)) {
            if (!leftOut.test(entry)) {
                cpSync(path.join(source, entry), path.join(result, entry), {
                    recursive: true
                });
            }
        }
        const hash = hashFolder(result);
        if (hash !== pin.sha256) {
            throw new Error(
                `expected the hash ${pin.sha256}, but got ${hash}. Something else was downloaded or built.`
            );
        }
        try {
            renameSync(result, target);
        } catch (error) {
            // Another worktree was faster
            if (!existsSync(target)) {
                throw error;
            }
        }
        return { folder: target, isNew: true };
    } catch (error) {
        throw new Error(`${name}: ${(error as Error).message}`, {
            cause: error
        });
    } finally {
        rmSync(work, { recursive: true, force: true });
    }
}

/** Provides everything that is pinned, a few at the same time. */
export async function provideAll(
    onNew: (name: string) => void = () => {}
): Promise<void> {
    const queue = Object.values(references).flatMap((group) =>
        Object.entries(group)
    );
    const errors: string[] = [];
    const worker = async () => {
        for (let next = queue.shift(); next; next = queue.shift()) {
            try {
                const { isNew } = await provide(...next);
                if (isNew) {
                    onNew(next[0]);
                }
            } catch (error) {
                errors.push((error as Error).message);
            }
        }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
    if (errors.length > 0) {
        throw new Error(errors.join('\n'));
    }
}
