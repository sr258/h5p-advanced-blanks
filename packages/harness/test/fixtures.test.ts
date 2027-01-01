import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fixtureNames, playableIn, readFixture } from '../src/fixtures.ts';
import type { Exercise } from '../src/play.ts';
import {
    addRecording,
    readRecording,
    recordingNames
} from '../src/recordings.ts';

const buttons = ['check', 'solution', 'retry', 'confirm', 'cancel', 'reload'];
const onBlank = ['open', 'hint', 'focus', 'enter', 'escape'];

describe('playableIn', () => {
    it.each([
        ['1.0', ['1.1.0', '1.2.7', '1.4.0', '1.5.1']],
        ['1.1', ['1.1.0', '1.2.7', '1.4.0', '1.5.1']],
        ['1.4', ['1.4.0', '1.5.1']],
        ['1.5', ['1.5.1']],
        ['2.20', []]
    ])('content of %s', (format, expected) => {
        expect(playableIn(format)).toEqual(expected);
    });
});

describe('fixtures', () => {
    it.each(fixtureNames())('%s is complete', (name) => {
        const { shows, format, steps, content } = readFixture(name);
        expect(shows).not.toBe('');
        expect(['1.0', '1.1', '1.4', '1.5', '2.20']).toContain(format);
        const { blanksList } = content['content'] as { blanksList: unknown[] };
        for (const step of steps) {
            if (typeof step === 'string') {
                expect(buttons).toContain(step);
            } else if ('answer' in step) {
                expect(step.answer.length).toBeLessThanOrEqual(
                    blanksList.length
                );
            } else {
                const [[action, blank]] = Object.entries(step) as [
                    [string, number]
                ];
                expect(onBlank).toContain(action);
                expect(blank).toBeLessThan(blanksList.length);
            }
        }
    });

    it('have a recording for every version that can play them, and no others', () => {
        expect(recordingNames()).toEqual(
            fixtureNames()
                .flatMap((name) =>
                    playableIn(readFixture(name).format).map(
                        (version) => `${name}/${version}`
                    )
                )
                .sort()
        );
    });
});

describe('recordings', () => {
    const exercise: Exercise = { task: null, text: '' };
    let folder: string;

    beforeEach(() => {
        folder = mkdtempSync(path.join(tmpdir(), 'recordings-'));
    });
    afterEach(() => rmSync(folder, { recursive: true, force: true }));

    it('can be added and read', () => {
        expect(readRecording('a', '1.1.0', folder)).toBeUndefined();
        addRecording('a', '1.1.0', { exercise, moments: [] }, folder);
        expect(readRecording('a', '1.1.0', folder)).toEqual({
            exercise,
            moments: []
        });
        expect(recordingNames(folder)).toEqual(['a/1.1.0']);
    });

    it('are never overwritten', () => {
        addRecording('a', '1.1.0', { exercise, moments: [] }, folder);
        const other = { exercise: { ...exercise, text: 'x' }, moments: [] };
        expect(() => addRecording('a', '1.1.0', other, folder)).toThrow(
            'EEXIST'
        );
        expect(readRecording('a', '1.1.0', folder)).toEqual({
            exercise,
            moments: []
        });
    });
});
