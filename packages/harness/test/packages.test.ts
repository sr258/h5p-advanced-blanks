import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    rmSync,
    writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findPackages, readPackage, stepsFor } from '../src/packages.ts';

let folder: string;
const params = {
    content: {
        blanksList: [
            { correctAnswerText: 'it&#039;s / its' },
            {
                correctAnswerText: 'two',
                incorrectAnswersList: [{ incorrectAnswerText: 'too/to' }]
            },
            { correctAnswerText: 'three' },
            { correctAnswerText: 'four' }
        ]
    },
    behaviour: { mode: 'typing' }
};

function pack(
    name: string,
    mainLibrary: string,
    files: Record<string, string> = {},
    minorVersion = '0'
): string {
    const file = path.join(folder, name);
    const contents = {
        'h5p.json': JSON.stringify({
            mainLibrary,
            preloadedDependencies: [
                {
                    machineName: mainLibrary,
                    majorVersion: '1',
                    minorVersion
                }
            ]
        }),
        'content/content.json': JSON.stringify(params),
        ...files
    };
    writeFileSync(
        file,
        zipSync(
            Object.fromEntries(
                Object.entries(contents).map(([key, text]) => [
                    key,
                    strToU8(text)
                ])
            )
        )
    );
    return file;
}

beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'packages-'));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

describe('findPackages', () => {
    it('finds only Advanced Blanks', () => {
        const file = pack('a.h5p', 'H5P.AdvancedBlanks');
        pack('b.h5p', 'H5P.Blanks');
        writeFileSync(path.join(folder, 'c.txt'), '');
        expect(findPackages(folder)).toEqual({ files: [file], problems: [] });
    });

    it('goes on if one package is broken or too new, and names it', () => {
        const file = pack('a.h5p', 'H5P.AdvancedBlanks');
        writeFileSync(path.join(folder, 'broken.h5p'), 'x');
        pack('new.h5p', 'H5P.AdvancedBlanks', {}, '4');
        const { files, problems } = findPackages(folder);
        expect(files).toEqual([file]);
        expect(problems).toEqual([
            expect.stringMatching(/^broken\.h5p: can't be read/),
            expect.stringMatching(/^new\.h5p: version 1\.4 isn't supported/)
        ]);
    });

    it('says what is wrong with the folder', () => {
        const problem = (name: string | undefined) =>
            findPackages(name).problems.join();
        expect(problem(undefined)).toMatch(/npm run test:real -- <folder>/);
        expect(problem(path.join(folder, 'none'))).toMatch(/no folder/);
        mkdirSync(path.join(folder, 'empty'));
        expect(problem(path.join(folder, 'empty'))).toMatch(/no packages/);
    });
});

describe('readPackage', () => {
    it('returns the content and its version and writes the media', () => {
        const file = pack('a.h5p', 'H5P.AdvancedBlanks', {
            'content/images/a.png': 'x'
        });
        const target = path.join(folder, 'media');
        expect(readPackage(file, target)).toEqual({ format: '1.0', params });
        expect(existsSync(path.join(target, 'images/a.png'))).toBe(true);
    });

    it('refuses files that would leave the folder', () => {
        const file = pack('a.h5p', 'H5P.AdvancedBlanks', {
            'content/../../evil.txt': 'x'
        });
        const target = path.join(folder, 'media');
        expect(() => readPackage(file, target)).toThrow(/outside/);
        expect(existsSync(path.join(folder, 'evil.txt'))).toBe(false);
    });
});

describe('stepsFor', () => {
    const answers = (mode: string) =>
        stepsFor({ ...params, behaviour: { mode } }).flatMap((step) =>
            typeof step === 'object' && 'answer' in step ? [step.answer] : []
        );

    it('answers half of the blanks right, then all', () => {
        expect(answers('typing')).toEqual([
            ["it's", 'too', 'three', 'qqqqqq'],
            ["it's", 'two', 'three', 'four']
        ]);
    });

    it('only chooses what a dropdown surely has', () => {
        expect(answers('selection')[0]).toEqual(["it's", 'too', 'three', null]);
    });

    it('confirms dialogs', () => {
        const steps = stepsFor({
            ...params,
            behaviour: {
                mode: 'typing',
                confirmCheckDialog: true,
                confirmRetryDialog: true
            }
        });
        expect(steps.filter((step) => step === 'confirm')).toHaveLength(3);
    });
});
