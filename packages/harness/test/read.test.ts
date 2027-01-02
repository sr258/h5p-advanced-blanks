import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readContent } from '@advanced-blanks/core';
import { readFixture } from '../src/fixtures.ts';
import { describeExercise } from '../src/read-text.ts';

const show = (name: string) =>
    describeExercise(readContent(readFixture(name).content));
const command = path.resolve(import.meta.dirname, '../src/read.ts');

describe('npm run read', () => {
    it('shows text, answers, feedback with its passage, and problems', () => {
        expect(show('highlights'))
            .toBe(`{Yesterday} she {often} [1] home {early}.
He [2] {now} or [3].

[1] went (typing)
    wrong: goes -> Look at the time. {highlights: Yesterday}
    wrong: go -> Look at the word before. {highlights: often}
    wrong: gone -> Look after the blank. {highlights: early}
[2] goes (typing)
    wrong: went -> Third after.
    wrong: go -> Second before. {highlights: often}
[3] stays (typing)
    wrong: stay -> Nothing follows.

3 points. After "Check": can be corrected
PROBLEM: entry 2: the passage for "went" is missing
PROBLEM: entry 3: the passage for "stay" is missing`);
    });

    it('shows hints, several answers, tolerance and what is not supported', () => {
        const text = show('all-fields');
        for (const line of [
            '{Every} day, {last year}, {next week}, {often}: Stop!! Yesterday!! she [1] home.',
            '{one} {two} [4]',
            'Red is a [not supported].',
            '[1] went | ran (typing)',
            '    any other -> It is an irregular verb.',
            '    hint: Past tense: go, went, gone {highlights: last year}',
            '[2] 2.5 (typingNumber, ± 0.25)',
            '4 points. After "Check": locked',
            "PROBLEM: entry 5: choosing several options isn't supported yet, so it doesn't count"
        ]) {
            expect(text.split('\n')).toContain(line);
        }
    });

    it('shows characters as the learner sees them', () => {
        expect(show('encoded-answers')).toContain('No "apostrophe"');
        expect(show('hints')).toContain('hint: It is <even> & small');
    });

    it('shows characters in passages like in the text', () => {
        const text = describeExercise(
            readContent({
                content: {
                    blanksText: '!!a &lt;b&gt; c!! ___',
                    blanksList: [
                        {
                            correctAnswerText: 'x',
                            incorrectAnswersList: [
                                {
                                    incorrectAnswerText: 'y',
                                    showHighlight: true,
                                    highlight: -1
                                }
                            ]
                        }
                    ]
                }
            })
        );
        expect(text).toContain('{a <b> c} [1]');
        expect(text).toContain('{highlights: a <b> c}');
    });

    it('names the entry of the file, also if reading moves it', () => {
        expect(show('missing-answer-unused')).toContain(
            'PROBLEM: entry 2 has no gap in the text'
        );
    });

    it('keeps the words of two paragraphs apart', () => {
        expect(show('exclamation-marks-unused')).toContain(
            'Stop {Fill the __ now}'
        );
        expect(show('highlights-formatted')).toContain(
            '{highlights: end start}'
        );
    });

    it('runs, and names what it does not know', () => {
        expect(
            execFileSync('node', [command, 'hints'], { encoding: 'utf-8' })
        ).toContain('=== hints (format 1.1)');
        const { status, stderr } = spawnSync('node', [command, 'nothing'], {
            encoding: 'utf-8'
        });
        expect(status).toBe(1);
        expect(stderr).toContain('There is no fixture "nothing"');
    });
});
