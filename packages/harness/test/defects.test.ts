/**
 * Shows the defects listed in docs/REVAMP_PLAN.md in what the old versions did. Defects 1 and 6 need
 * a browser and are in packages/harness/e2e/harness.spec.ts.
 */
import { describe, expect, it } from 'vitest';
import type { Step } from '../src/fixtures.ts';
import type { Exercise, Moment } from '../src/play.ts';
import { readRecording } from '../src/recordings.ts';

const all = ['1.1.0', '1.2.7', '1.4.0', '1.5.1'];
const ours = ['1.1.0', '1.2.7'];
const ndla = ['1.4.0', '1.5.1'];

interface Played {
    exercise: Exercise;
    moments: Moment[];
    /** The moment after a step, by default the first time it was done */
    after(step: Step | 'start', nth?: number): Moment;
}

function played(fixture: string, version: string): Played {
    const recording = readRecording(fixture, version);
    if (!recording || 'doesNotStart' in recording) {
        throw new Error(`${fixture} was not played in ${version}`);
    }
    const { exercise } = recording;
    // Without the steps that weren't possible
    const moments = recording.moments.filter(
        (moment): moment is Moment => 'blanks' in moment
    );
    return {
        exercise,
        moments,
        after: (step, nth = 0) => {
            const found = moments.filter(
                ({ after }) => JSON.stringify(after) === JSON.stringify(step)
            )[nth];
            if (!found) {
                throw new Error(`${JSON.stringify(step)} was not possible`);
            }
            return found;
        }
    };
}

const marks = ({ blanks }: Moment) => blanks.map(({ mark }) => mark);
const values = ({ blanks }: Moment) => blanks.map(({ value }) => value);

/** Learners open feedback by entering the blank, with NDLA by the button */
const opener = (version: string, blank: number): Step =>
    ndla.includes(version) ? { open: blank } : { focus: blank };

describe('defects of the old versions', () => {
    it.each(all)(
        '2: a blank without an answer shifts the later ones (%s)',
        (version) => {
            const { exercise, after } = played('missing-answer', version);
            // The second answer is missing, so the third answer moves to the second blank
            expect(exercise.text).toContain('C <span></span>');
            const [, second] = after('solution').blanks;
            expect(second?.solution ?? second?.value).toBe('three');
        }
    );

    it.each(ours)(
        '3: the (i) button exists only in dropdowns (%s)',
        (version) => {
            const button = (fixture: string) =>
                played(fixture, version).after('check').blanks[0]
                    ?.feedbackButton;
            expect(button('feedback-select')).toBe(true);
            expect(button('feedback-typing')).toBe(false);
        }
    );

    it.each(all)(
        '4: passages over 40 characters are ignored (%s)',
        (version) => {
            const { exercise, after } = played('highlights-long', version);
            expect(after(opener(version, 0)).highlighted).toEqual([
                'these forty characters are still a match'
            ]);
            expect(exercise.text).toContain(
                '!!these forty-one characters are no match..!!'
            );
        }
    );

    it.each(all)(
        '5: HTML of the learner gets into the page (%s)',
        (version) => {
            const { after } = played('html-input', version);
            expect(after(opener(version, 0)).message).toContain(
                '<span class="mistaken-character"><hr></span>'
            );
        }
    );

    it.each(all)('7: snippets are replaced once (%s)', (version) => {
        const { after } = played('snippets', version);
        expect(after(opener(version, 0)).message).toBe(
            '<em>The rule</em> and again @rule'
        );
        // @rule_long
        expect(after(opener(version, 1)).message).toBe(
            '<em>The rule</em>_long or @rule'
        );
    });

    it.each(all)('8: the score is too low before the check (%s)', (version) => {
        const { moments } = played('_base', version);
        expect(moments[1]?.blanks[0]?.value).toBe('correct 1');
        expect(moments.slice(1, 3).map(({ score }) => score)).toEqual([0, 1]);
    });

    it.each(all)(
        '9: coming back sends "answered" again with auto-check (%s)',
        (version) => {
            expect(
                played('autocheck', version).after('reload').answered
            ).toHaveLength(1);
        }
    );

    it.each(all)(
        '10: a line of underscores in the task counts as a blank in reports (%s)',
        (version) => {
            const [statement] = played('long-gaps', version).after('check')
                .answered as { definition: { description: object } }[];
            const text = Object.values(
                statement?.definition.description ?? {}
            )[0];
            // The report view takes each ten underscores as a blank. There are three.
            expect(text.match(/_{10}/g)).toHaveLength(6);
        }
    );

    it.each(ours)('11: the label of the hint is ignored (%s)', (version) => {
        expect(
            played('labels', version).after('start').blanks[0]?.hintButton
        ).toBe('Tip');
    });

    it.each(all)(
        '11: "Fill in everything first" never appears (%s)',
        (version) => {
            expect(
                JSON.stringify(played('labels', version).moments)
            ).not.toContain('Fill in everything first');
        }
    );

    it.each(all)(
        '12: special spaces in the right answer cost the point, and a dropdown goes empty (%s)',
        (version) => {
            const dropdown = played('spaces-select', version).after('check');
            expect(marks(dropdown)).toEqual(Array(4).fill('correct'));
            expect(values(dropdown)).toContain('');
            expect(dropdown.score).toBe(2);
            const typed = played('spaces', version).after('check');
            expect(marks(typed)).toEqual([
                'correct',
                'wrong',
                'correct',
                'correct'
            ]);
            expect(typed.score).toBe(1);
        }
    );

    it.each(['1.1.0', '1.2.7', '1.4.0'])(
        '13: a slash at the start or end gives a point without an answer (%s)',
        (version) => {
            const start = played('slash-at-the-end', version).after('start');
            expect(values(start)).toEqual(['', '']);
            expect(start.score).toBe(2);
        }
    );

    it.each(ours)(
        '14: the solution gives points after coming back (%s)',
        (version) => {
            const { after } = played('solution-reload', version);
            expect(after('solution').score).toBe(1);
            expect(after('reload').score).toBe(2);
        }
    );

    it.each(all)(
        '15: a gap between exclamation marks is no gap (%s)',
        (version) => {
            const { exercise, after } = played('exclamation-marks', version);
            expect(exercise.text).toContain('> ___ Go<');
            expect(after('start').blanks).toHaveLength(2);
        }
    );

    it.each(all)(
        '16: an option that differs only in case counts as right (%s)',
        (version) => {
            const { moments } = played('typos-select', version);
            expect(moments[1]?.blanks[2]?.value).toBe('cat');
            expect(moments[2]?.blanks[2]).toMatchObject({
                value: 'Cat',
                mark: 'correct'
            });
        }
    );

    it.each(all)(
        '22: a passage stays highlighted when other feedback opens (%s)',
        (version) => {
            const { after } = played('highlights', version);
            expect(after(opener(version, 0)).highlighted).toEqual([
                'Yesterday'
            ]);
            // This feedback has no passage
            const other = after(opener(version, 2));
            expect(other.message).toBe('Nothing follows.');
            expect(other.highlighted).toEqual(['Yesterday']);
        }
    );

    it.each(all)(
        '23: extra spaces of the learner cost the point if case matters (%s)',
        (version) => {
            const { blanks, score } = played('case-sensitive', version).after(
                'check'
            );
            expect(blanks[1]).toMatchObject({
                value: 'Correct 2',
                mark: 'correct'
            });
            expect(blanks[3]).toMatchObject({
                value: ' Correct  4 ',
                mark: 'correct'
            });
            expect(score).toBe(1);
        }
    );

    it.each(all)(
        '25: feedback opens once, and entering a dropdown removes its mark (%s)',
        (version) => {
            const { after } = played('feedback-select', version);
            const first = (step: Step) => after(step).blanks[0];
            expect(first('check')).toMatchObject({
                mark: 'wrong',
                feedbackButton: true
            });
            expect(first({ open: 0 })?.feedbackButton).toBe(false);
            expect(first({ focus: 0 })?.mark).toBeNull();
            expect(after({ focus: 0 }).message).not.toContain('Irregular');
            expect(after({ focus: 0 }).buttons).not.toContain('Check');
        }
    );

    it.each(all)(
        '26: with auto-check, Enter on a right answer sends "answered" twice (%s)',
        (version) => {
            const { answered } = played('enter-key-autocheck', version).after({
                enter: 2,
                text: 'three'
            });
            expect(answered.length).toBeGreaterThan(1);
            // In 1.1.0 there is one more for the blank that was left before
            expect(answered.at(-1)).toEqual(answered.at(-2));
        }
    );

    it.each(all)(
        '27: with accepted typos, an answer marked as wrong gives the point (%s)',
        (version) => {
            const check = played('typos-accept', version).after('check', 1);
            expect(values(check)).toEqual(['car', 'encyclopedia', 'mouse']);
            expect(marks(check)).toEqual(['wrong', 'correct', 'wrong']);
            expect(check.score).toBe(3);
        }
    );

    it.each(all)(
        '28: a snippet without a paragraph stops the exercise (%s)',
        (version) => {
            expect(readRecording('snippets-plain', version)).toEqual({
                doesNotStart: [
                    'Syntax error, unrecognized expression: Use the past tense.\n'.trim()
                ]
            });
        }
    );

    it.each(all)('29: $ in a snippet gets lost (%s)', (version) => {
        const { after } = played('snippets-special', version);
        expect(after(opener(version, 0)).message).toContain('It costs $5');
    });

    it.each(all)(
        '30: overall feedback replaces @score and @total once (%s)',
        (version) => {
            expect(
                played('score-twice', version).after('check').overallFeedback
            ).toBe('1 of 2, that is @score/@total');
        }
    );

    it.each(all)(
        '31: an answer of only spaces counts as an answer (%s)',
        (version) => {
            const check = played('only-spaces', version).after('check');
            expect(check.blanks[1]).toMatchObject({
                value: '   ',
                mark: 'wrong'
            });
            // Only shown if all blanks are filled
            expect(check.buttons).toContain('Show solution');
        }
    );

    it.each(all)(
        '32: the score bar has no text for screen readers while blanks are empty (%s)',
        (version) => {
            const bar = (fixture: string) =>
                played(fixture, version).after('check').scoreBar;
            expect(bar('solution-unanswered')).toBe('0/2');
            expect(bar('only-spaces')).toBe('You got 1 out of 2 points 1/2');
        }
    );

    it.each(all)('33: a snippet with a list loses the list (%s)', (version) => {
        const { after } = played('snippets-nested', version);
        expect(after(opener(version, 1)).message?.trim()).toBe(
            '<li>first</li>'
        );
    });
});

describe('defects of NDLA only', () => {
    it.each(ndla)('17: Escape and Enter fail (%s)', (version) => {
        const errors = ['this.jquery.find is not a function'];
        expect(played('hints', version).after({ escape: 1 }).errors).toEqual(
            errors
        );
        const enter = (of: string) =>
            played('enter-key', of).after({ enter: 0 });
        expect(enter(version).errors).toEqual(errors);
        expect(enter(version).focus).toBe(0);
        // Moves on
        expect(enter('1.1.0').focus).toBe(2);
    });

    it.each(ndla)(
        '24: with auto-check, empty blanks are wrong and locked after coming back (%s)',
        (version) => {
            const blanks = (of: string) =>
                played('autocheck', of)
                    .after('reload')
                    .blanks.map(({ value, mark, locked }) => ({
                        value,
                        mark,
                        locked
                    }));
            expect(blanks(version)).toEqual(
                Array(4).fill({ value: '', mark: 'wrong', locked: true })
            );
            expect(blanks('1.1.0')).toEqual(
                Array(4).fill({ value: '', mark: null, locked: false })
            );
        }
    );

    it.each(ndla)(
        '18: dropdowns can still be changed after the check (%s)',
        (version) => {
            const locked = (fixture: string) =>
                played(fixture, version)
                    .after('check')
                    .blanks.map((blank) => blank.locked);
            expect(locked('feedback-typing')).toEqual([true, true, true]);
            expect(locked('feedback-select')).toEqual([false, false, false]);
        }
    );

    it('19: 1.4.0 forgets the answers in dropdowns', () => {
        const fixture = 'select-alternatives-autocheck';
        expect(values(played(fixture, '1.4.0').after('reload'))).toEqual([
            '',
            '',
            '',
            ''
        ]);
        expect(values(played(fixture, '1.5.1').after('reload'))).not.toContain(
            ''
        );
    });

    it.each(ndla)(
        '20: only the first answer marked as correct counts (%s)',
        (version) => {
            const { after } = played('ndla-1.4-select', version);
            // "zoomed" and "went" are both marked as correct
            expect(after('check').blanks[0]).toMatchObject({
                value: 'went',
                mark: 'wrong'
            });
        }
    );

    it('20: 1.5.1 also loses answers separated by a slash', () => {
        const check = (version: string) =>
            marks(played('several-answers', version).after('check'));
        expect(check('1.4.0')[0]).toBe('correct');
        expect(check('1.5.1')[0]).toBe('wrong');
    });

    it.each(ndla)(
        '21: with auto-check, a space checks the answer and can mix up the words (%s)',
        (version) => {
            const { moments } = played('autocheck-words', version);
            // Two blanks, but a space in the answer counts as leaving the blank
            expect(moments[1]?.answered).toHaveLength(3);
            // What is left of "we could" depends on the typing speed
            expect(moments[3]?.blanks[0]?.mark).toBe('wrong');
        }
    );

    it.each(ndla)(
        '34: formatting in a passage is shown as tags (%s)',
        (version) => {
            const { after } = played('highlights-formatted', version);
            expect(after({ open: 0 }).highlighted).toEqual([
                'very <strong>big</strong> word'
            ]);
        }
    );
});
