/**
 * Temporary folders that are gone when the process ends, also if it is stopped with Ctrl+C.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const folders = new Set<string>();

export function temporaryFolder(prefix: string): string {
    if (folders.size === 0) {
        process.once('exit', () => {
            for (const folder of [...folders]) {
                removeFolder(folder);
            }
        });
    }
    const folder = mkdtempSync(path.join(tmpdir(), prefix));
    folders.add(folder);
    return folder;
}

export function removeFolder(folder: string): void {
    rmSync(folder, { recursive: true, force: true });
    folders.delete(folder);
}

/** For commands: signals end the process normally, so that the folders are removed. */
export function exitOnSignals(): void {
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
        process.once(signal, () => process.exit(1));
    }
}
