/**
 * Reads .h5p files with Advanced Blanks exercises and decides how to play them.
 */
import {
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    writeFileSync
} from 'node:fs';
import path from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import type { Step } from './fixtures.ts';
import type { Params } from './upgrade.ts';

interface Manifest {
    mainLibrary: string;
    preloadedDependencies: {
        machineName: string;
        majorVersion: number | string;
        minorVersion: number | string;
    }[];
}

/** Only reads what is needed, because packages can be large */
const open = (file: string, wanted: (name: string) => boolean) =>
    unzipSync(readFileSync(file), { filter: ({ name }) => wanted(name) });

const json = (bytes: Uint8Array | undefined) =>
    JSON.parse(strFromU8(bytes ?? new Uint8Array()));

const manifest = (file: string): Manifest =>
    json(open(file, (name) => name === 'h5p.json')['h5p.json']);

/** The packages with Advanced Blanks in a folder, or what is wrong with it. */
export function findPackages(folder: string | undefined): string[] | string {
    if (!folder) {
        return 'Name the folder with the packages: npm run test:real -- <folder>';
    }
    if (!existsSync(folder)) {
        return `There is no folder ${folder}`;
    }
    const files = readdirSync(folder)
        .filter((name) => name.endsWith('.h5p'))
        .map((name) => path.join(folder, name))
        .filter((file) => manifest(file).mainLibrary === 'H5P.AdvancedBlanks');
    return files.length > 0
        ? files
        : `${folder} has no packages with Advanced Blanks`;
}

/** Returns the content with its version, such as "1.0", and puts images and the like into a folder. */
export function readPackage(
    file: string,
    target: string
): { format: string; params: Params } {
    const library = manifest(file).preloadedDependencies.find(
        ({ machineName }) => machineName === 'H5P.AdvancedBlanks'
    );
    if (!library) {
        throw new Error(`${file} doesn't say which version it needs`);
    }
    const { 'content/content.json': content, ...media } = open(
        file,
        (name) => name.startsWith('content/') && !name.endsWith('/')
    );
    for (const [name, bytes] of Object.entries(media)) {
        const destination = path.join(target, path.relative('content', name));
        if (!destination.startsWith(target + path.sep)) {
            throw new Error(
                `${file} has a file outside of its folder: ${name}`
            );
        }
        mkdirSync(path.dirname(destination), { recursive: true });
        writeFileSync(destination, bytes);
    }
    return {
        format: `${library.majorVersion}.${library.minorVersion}`,
        params: json(content)
    };
}

interface OldContent {
    content: {
        blanksList: {
            correctAnswerText?: string;
            incorrectAnswersList?: { incorrectAnswerText?: string }[];
        }[];
    };
    behaviour: {
        mode: string;
        confirmCheckDialog?: boolean;
        confirmRetryDialog?: boolean;
    };
}

const entities: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#039;': "'",
    '&#39;': "'"
};
const firstOf = (text = '') =>
    (text.split('/')[0] ?? '')
        .replace(
            /&(amp|lt|gt|quot|#0?39);/g,
            (entity) => entities[entity] ?? ''
        )
        .trim();

/** Half of the blanks right first, later all of them. */
export function stepsFor(params: Params): Step[] {
    const { content, behaviour } = params as unknown as OldContent;
    const right = content.blanksList.map(({ correctAnswerText }) =>
        firstOf(correctAnswerText)
    );
    const half = content.blanksList.map(({ incorrectAnswersList }, index) => {
        if (index % 2 === 0) {
            return right[index] ?? null;
        }
        const wrong = firstOf(incorrectAnswersList?.[0]?.incorrectAnswerText);
        // Other dropdowns have other options each time
        return wrong || (behaviour.mode === 'selection' ? null : 'qqqqqq');
    });
    const check: Step[] = behaviour.confirmCheckDialog
        ? ['check', 'confirm']
        : ['check'];
    const retry: Step[] = behaviour.confirmRetryDialog
        ? ['retry', 'confirm']
        : ['retry'];
    return [
        { answer: half },
        ...check,
        'solution',
        ...retry,
        { answer: right },
        ...check,
        'reload'
    ];
}
