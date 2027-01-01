/**
 * What the old versions did, one file per fixture and version. A recording is the reference for the
 * new code, so this can only add one. To replace one, delete the file and write down the reason.
 */
import {
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    writeFileSync
} from 'node:fs';
import path from 'node:path';
import type { Exercise, Moment, Skipped } from './play.ts';

export type Recording =
    | { exercise: Exercise; moments: (Moment | Skipped)[] }
    /** The errors of an exercise that shows nothing */
    | { doesNotStart: string[] };

export const recordingsFolder = path.resolve(
    import.meta.dirname,
    '../../../tests/references'
);

const fileOf = (fixture: string, version: string, folder: string) =>
    path.join(folder, fixture, `${version}.json`);

export function readRecording(
    fixture: string,
    version: string,
    folder = recordingsFolder
): Recording | undefined {
    const file = fileOf(fixture, version, folder);
    return existsSync(file)
        ? JSON.parse(readFileSync(file, 'utf-8'))
        : undefined;
}

export function addRecording(
    fixture: string,
    version: string,
    recording: Recording,
    folder = recordingsFolder
): void {
    const file = fileOf(fixture, version, folder);
    mkdirSync(path.dirname(file), { recursive: true });
    // "wx" fails if the file exists
    writeFileSync(file, `${JSON.stringify(recording, null, 1)}\n`, {
        flag: 'wx'
    });
}

/** Names such as "hints/1.1.0" */
export const recordingNames = (folder = recordingsFolder): string[] =>
    existsSync(folder)
        ? readdirSync(folder, { recursive: true, encoding: 'utf-8' })
              .filter((file) => file.endsWith('.json'))
              .map((file) => file.replaceAll(path.sep, '/').slice(0, -5))
              .sort()
        : [];
