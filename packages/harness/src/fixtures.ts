/**
 * The exercises in tests/content: the content itself and the steps to play.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { versions, type Version } from './references.ts';
import { minorOf, type Params } from './upgrade.ts';

/**
 * Blanks are counted from 0.
 * - `answer`: what to type or choose in each blank, `null` to skip it and "" to clear it. A list chooses several options.
 * - `open`: click the (i) button of a blank; `hint`: click its hint button; `enter`, `escape`: press the key in it.
 *   With `text`, type that first and press Enter without leaving the blank
 * - `confirm` and `cancel`: answer the dialog; `reload`: leave the page and come back
 */
export type Step =
    | { answer: (string | string[] | null)[] }
    | { open: number }
    | { hint: number }
    | { focus: number }
    | { enter: number; text?: string }
    | { escape: number }
    | 'check'
    | 'solution'
    | 'retry'
    | 'confirm'
    | 'cancel'
    | 'reload';

export interface Play {
    /** What the fixture is for */
    shows: string;
    /** The version whose format the content has, such as "1.1" */
    format: string;
    /** 1.1 picks some of the options at random, so only their number can be compared */
    randomOptions?: boolean;
    steps: Step[];
}

export interface Fixture extends Play {
    name: string;
    folder: string;
    content: Params;
}

const contentFolder = path.resolve(
    import.meta.dirname,
    '../../../tests/content'
);

export function readFixture(name: string, parent = contentFolder): Fixture {
    const folder = path.join(parent, name);
    const json = (file: string) =>
        JSON.parse(readFileSync(path.join(folder, file), 'utf-8'));
    return {
        ...(json('steps.json') as Play),
        name,
        folder,
        content: json('content.json')
    };
}

export const fixtureNames = (parent = contentFolder): string[] =>
    readdirSync(parent)
        .filter((name) => existsSync(path.join(parent, name, 'content.json')))
        .sort();

const minor = (version: string) => Number(version.split('.')[1]);

/** Content can only be upgraded, so older versions can't play newer formats. */
export const playableIn = (format: string): Version[] =>
    versions.filter((version) => minor(minorOf(version)) >= minor(format));
