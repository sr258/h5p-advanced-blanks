/**
 * Reads every fixture with our code and compares it with what the old versions showed.
 */
import { describe, expect, it } from 'vitest';
import { differences, intendedFor, kindsOf } from '../src/compare.ts';
import { fixtureNames, playableIn, readFixture } from '../src/fixtures.ts';
import type { Moment } from '../src/play.ts';
import { readRecording, type Recording } from '../src/recordings.ts';

const recordingOf = (name: string, version: string): Recording => {
    const recording = readRecording(name, version);
    if (!recording) {
        throw new Error(`${name} was not played in ${version}`);
    }
    return recording;
};

describe('REQ-EDT-04: old content is read as the old versions showed it', () => {
    const played = fixtureNames().flatMap((name) =>
        playableIn(readFixture(name).format).map((version) => ({
            name,
            version
        }))
    );
    it.each(played)('$name in $version', ({ name, version }) => {
        const found = differences(
            readFixture(name).content,
            recordingOf(name, version)
        );
        expect(kindsOf(found), found.join('\n')).toEqual(
            intendedFor(name, version)
        );
    });
});

describe('the comparison notices', () => {
    /** Compares the fixture "hints" or another one with a changed recording */
    const withChange = (
        change: (recording: {
            exercise: { text: string; task: string | null };
            moments: Moment[];
        }) => void,
        name = 'highlights'
    ) => {
        const recording = structuredClone(recordingOf(name, '1.1.0'));
        change(recording as never);
        return kindsOf(differences(readFixture(name).content, recording));
    };
    const each = (moments: Moment[], change: (moment: Moment) => void) =>
        moments.filter((moment) => 'blanks' in moment).forEach(change);

    it('another text or task', () => {
        expect(
            withChange(({ exercise }) => {
                exercise.text = exercise.text.replace('[1]', '[2]');
                exercise.task = null;
            })
        ).toEqual(['task', 'text']);
    });

    it('another number of points', () => {
        expect(
            withChange(({ moments }) =>
                each(moments, (moment) => (moment.maxScore = 5))
            )
        ).toEqual(['points']);
    });

    it('another feedback, hint or passage', () => {
        const other = ({ moments }: { moments: Moment[] }) =>
            each(moments, (moment) => {
                moment.message &&= 'other';
                moment.highlighted = ['other'];
            });
        expect(withChange(other)).toEqual(['feedback', 'feedback, passage']);
        expect(withChange(other, 'hints')).toContain('hint');
    });

    it('a passage that we lost', () => {
        const { content } = readFixture('highlights');
        const without = JSON.parse(
            JSON.stringify(content).replaceAll(
                '"showHighlight":true',
                '"showHighlight":false'
            )
        );
        expect(
            kindsOf(differences(without, recordingOf('highlights', '1.1.0')))
        ).toEqual(['feedback, passage']);
    });

    it('another passage, also if it was highlighted before', () => {
        const { content } = readFixture('highlights-long');
        const other = JSON.parse(
            JSON.stringify(content).replaceAll(
                '"highlight":-2',
                '"highlight":-1'
            )
        );
        expect(
            kindsOf(differences(other, recordingOf('highlights-long', '1.1.0')))
        ).toEqual(['feedback, passage']);
    });

    it('another order of options, if it is fixed', () => {
        const recording = structuredClone(
            recordingOf('select-fixed-order', '1.4.0')
        );
        if ('moments' in recording) {
            for (const moment of recording.moments) {
                if ('blanks' in moment) {
                    const [, first = '', ...others] = (moment.blanks[0]
                        ?.options ?? []) as string[];
                    moment.blanks[0]!.options = ['', ...others, first];
                }
            }
        }
        const { content } = readFixture('select-fixed-order');
        expect(kindsOf(differences(content, recording))).toEqual(['options']);
    });

    it('options that come from all blanks', () => {
        expect(
            withChange(
                ({ moments }) =>
                    each(moments, ({ blanks }) =>
                        blanks.forEach((blank) => (blank.options = ['', 'is']))
                    ),
                'select-all-extra'
            )
        ).toEqual(['options']);
    });

    it('other options or another solution', () => {
        expect(
            withChange(
                ({ moments }) =>
                    each(moments, ({ blanks }) =>
                        blanks.forEach((blank) => (blank.options = ['other']))
                    ),
                'feedback-select'
            )
        ).toEqual(['options']);
        expect(
            withChange(
                ({ moments }) =>
                    each(moments, ({ blanks }) =>
                        blanks.forEach((blank) => {
                            blank.mark = 'solution';
                            blank.value = 'other';
                        })
                    ),
                'solution-reload'
            )
        ).toEqual(['solution']);
    });
});
