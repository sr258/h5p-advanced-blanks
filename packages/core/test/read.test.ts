import { describe, expect, it } from 'vitest';
import {
    readContent,
    upgradeContent,
    type BlankMode,
    type StoredBlank,
    type StoredContent
} from '../src/index.ts';

/** Content in our format */
function ours(
    blanksText: string,
    blanksList: Partial<StoredBlank>[],
    mode: Exclude<BlankMode, 'global'> = 'typing'
): StoredContent {
    const content = upgradeContent({});
    return {
        ...content,
        content: {
            task: '',
            blanksText,
            blanksList: blanksList as StoredBlank[]
        },
        snippets: [
            { snippetName: 'rule', snippetText: '<p><em>The rule</em></p>' }
        ],
        behaviour: { ...content.behaviour, mode }
    };
}
const right = (text: string) => ({ text, isCorrect: true });
const wrong = (text: string, optionsIncorrect = {}) => ({
    text,
    isCorrect: false,
    optionsIncorrect
});

describe('blanks', () => {
    it('REQ-ANS-02: spaces in the answers of the author do not matter', () => {
        const { blanks } = readContent(
            ours('___', [
                {
                    alternativesList: [
                        right(' New\u00A0 York'),
                        right('New&nbsp;York'),
                        right('NYC'),
                        wrong('\u200BBoston ')
                    ]
                }
            ])
        );
        expect(blanks[0]).toMatchObject({
            correctAnswers: ['New York', 'NYC'],
            wrongAnswers: [{ text: 'Boston' }]
        });
    });

    it('REQ-ANS-06: each blank has the mode of the exercise or its own', () => {
        const entry = (mode?: BlankMode) => ({
            ...(mode && { mode }),
            alternativesList: [right('1')]
        });
        const { blanks } = readContent(
            ours(
                '___ ___ ___ ___',
                [
                    entry(),
                    entry('global'),
                    entry('typing'),
                    entry('typingNumber')
                ],
                'selection'
            )
        );
        expect(blanks.map(({ mode }) => mode)).toEqual([
            'selection',
            'selection',
            'typing',
            'typingNumber'
        ]);
    });

    it('REQ-EDT-04: options keep the order of the author', () => {
        const { blanks } = readContent(
            ours('___', [
                {
                    alternativesList: [
                        wrong('am'),
                        right('is'),
                        wrong('', { incorrectAnswerFeedback: 'No' }),
                        wrong('are'),
                        wrong(' am')
                    ]
                }
            ])
        );
        expect(blanks[0]?.options).toEqual(['am', 'is', 'are']);
    });

    it('REQ-EDT-04: answers without a gap are options for other blanks', () => {
        const read = (selectAlternatives: 'all' | 'alternatives') => {
            const content = ours(
                '___',
                ['is', 'are', 'is'].map((text) => ({
                    alternativesList: [right(text)]
                })),
                'selection'
            );
            content.behaviour.selectionSettings.selectAlternatives =
                selectAlternatives;
            return readContent(content);
        };
        expect(read('all')).toMatchObject({
            correctAnswers: ['is', 'are'],
            problems: []
        });
        // An entry without a correct answer offers nothing
        const withEmpty = ours(
            '___',
            [
                { alternativesList: [right('is')] },
                { alternativesList: [wrong('x')] }
            ],
            'selection'
        );
        withEmpty.behaviour.selectionSettings.selectAlternatives = 'all';
        expect(readContent(withEmpty).problems).toEqual([
            { type: 'answer without gap', entry: 1 }
        ]);
        // Here they have no use
        expect(read('alternatives').problems).toEqual([
            { type: 'answer without gap', entry: 1 },
            { type: 'answer without gap', entry: 2 }
        ]);
    });

    it('REQ-ANS-07: a blank for numbers needs numbers', () => {
        const mode = (...texts: string[]) =>
            readContent(
                ours('___', [
                    {
                        mode: 'typingNumber',
                        tolerance: 0.5,
                        alternativesList: [
                            right('2,5'),
                            ...texts.map((text) => wrong(text))
                        ]
                    }
                ])
            ).blanks[0];
        expect(mode('3', '')).toMatchObject({
            mode: 'typingNumber',
            tolerance: 0.5
        });
        expect(mode('three')).toMatchObject({ mode: 'typing', tolerance: 0 });
        for (const other of ['typing', 'selection'] as const) {
            expect(
                readContent(
                    ours('___', [
                        {
                            mode: other,
                            tolerance: 0.5,
                            alternativesList: [right('1')]
                        }
                    ])
                ).blanks[0]?.tolerance
            ).toBe(0);
        }
        expect(
            readContent(
                ours('___', [{ tolerance: -1, alternativesList: [right('1')] }])
            ).blanks[0]?.tolerance
        ).toBe(0);
    });

    it('REQ-ANS-06: a blank with several options to choose does not count and is reported', () => {
        const several = {
            mode: 'selectionMultiple' as const,
            alternativesList: [right('red'), right('blue')]
        };
        const params = ours('A ___ B ___', [
            several,
            { alternativesList: [right('two')] }
        ]);
        expect(readContent(params)).toMatchObject({
            text: ['A ', { unsupported: 0 }, ' B ', { blank: 0 }],
            blanks: [{ entry: 1, correctAnswers: ['two'] }],
            problems: [{ type: 'several options', entry: 0 }]
        });
        // The content is still there
        expect(upgradeContent(params).content.blanksList[0]).toEqual(several);
    });
});

describe('messages', () => {
    it('REQ-FBK-04: feedback for any other answer', () => {
        const [blank] = readContent(
            ours('___', [
                {
                    alternativesList: [
                        right('went'),
                        // Without feedback it means nothing
                        wrong(''),
                        wrong('', { incorrectAnswerFeedback: '<p>No</p>' }),
                        wrong('goed', { incorrectAnswerFeedback: '@rule' }),
                        wrong('going')
                    ]
                }
            ])
        ).blanks;
        expect(blank?.anyOtherAnswer).toEqual({ html: '<p>No</p>' });
        // "going" has no feedback, and doesn't get that of any other answer
        expect(blank?.wrongAnswers).toEqual([
            { text: 'goed', feedback: { html: '<em>The rule</em>' } },
            { text: 'going' }
        ]);
    });

    it('REQ-CNT-02: a hint is text, but its snippets are HTML', () => {
        const [blank] = readContent(
            ours('___', [
                {
                    hint: 'a &lt; b & <img src=x onerror=alert(1)> @rule',
                    alternativesList: [right('x')]
                }
            ])
        ).blanks;
        expect(blank?.hint?.html).toBe(
            'a &lt; b &amp; &lt;img src=x onerror=alert(1)&gt; <em>The rule</em>'
        );
    });

    it('REQ-HLT-01: feedback and hint can point to a passage, at any distance', () => {
        const text =
            '<mark>1</mark> <mark>2</mark> <mark>3</mark> <mark>4</mark> ___ <mark>5</mark>';
        const at = (highlight: number | undefined, showHighlight = true) =>
            readContent(
                ours(text, [
                    {
                        alternativesList: [
                            right('x'),
                            wrong('y', { showHighlight, highlight })
                        ]
                    }
                ])
            ).blanks[0]?.wrongAnswers[0]?.feedback?.passage;
        expect([-1, -4, 1].map((position) => at(position))).toEqual([3, 0, 4]);
        expect(at(-1, false)).toBeUndefined();
        const hint = { hint: 'Look', hintHighlight: -2 };
        expect(
            readContent(
                ours(text, [{ ...hint, alternativesList: [right('x')] }])
            ).blanks[0]?.hint
        ).toEqual({ html: 'Look', passage: 2 });
    });

    it('REQ-HLT-02: a missing passage is reported, and the message stays', () => {
        for (const highlight of [-2, 1, 0, 0.5, undefined]) {
            const { blanks, problems } = readContent(
                ours('<mark>1</mark> ___', [
                    {
                        hint: 'Hint',
                        hintHighlight: -9,
                        alternativesList: [
                            right('x'),
                            wrong('y', {
                                incorrectAnswerFeedback: 'No',
                                showHighlight: true,
                                highlight
                            })
                        ]
                    }
                ])
            );
            expect(blanks[0]?.wrongAnswers[0]?.feedback).toEqual({
                html: 'No'
            });
            expect(blanks[0]?.hint).toEqual({ html: 'Hint' });
            expect(problems).toEqual([
                {
                    type: 'missing passage',
                    entry: 0,
                    of: 'feedback',
                    answer: 'y'
                },
                { type: 'missing passage', entry: 0, of: 'hint' }
            ]);
        }
    });
});

describe('content with problems', () => {
    it('REQ-CNT-01: a gap without a correct answer is not shown and reported', () => {
        expect(
            readContent(
                ours('A ___ B ___ C ___', [
                    { alternativesList: [right('&nbsp;'), wrong('x')] },
                    { alternativesList: [right('two')] }
                ])
            )
        ).toMatchObject({
            text: ['A ', ' B ', { blank: 0 }, ' C '],
            blanks: [{ entry: 1 }],
            problems: [
                { type: 'no correct answer', entry: 0 },
                { type: 'gap without answer', gap: 2 }
            ]
        });
    });

    it('REQ-CNT-01: a gap without an answer is one in every mode', () => {
        expect(
            readContent(
                ours('A ___', [{ alternativesList: [] }], 'selectionMultiple')
            )
        ).toMatchObject({
            text: ['A '],
            problems: [{ type: 'no correct answer', entry: 0 }]
        });
    });

    it('REQ-CNT-01: a medium without a library is left out', () => {
        for (const media of [{}, { type: {} }, { type: { params: {} } }]) {
            expect(readContent({ ...ours('', []), media }).media).toEqual({
                disableImageZooming: false
            });
        }
    });

    it('REQ-CNT-01: an answer without a gap is reported', () => {
        expect(
            readContent(
                ours('___', [
                    { alternativesList: [right('one')] },
                    { alternativesList: [right('two')] }
                ])
            ).problems
        ).toEqual([{ type: 'answer without gap', entry: 1 }]);
    });

    it.each([
        undefined,
        null,
        'text',
        [],
        {},
        { content: null, media: 5, snippets: {}, behaviour: [] },
        { content: { blanksText: 5, blanksList: 'x' } },
        {
            content: {
                blanksText: '___ ___ ___ ___',
                blanksList: [null, [null], 'x', { alternativesList: [5] }]
            },
            snippets: [null, {}]
        },
        {
            behaviour: { afterCheck: 'correct' },
            content: {
                blanksText: '___ ___',
                blanksList: [null, { alternativesList: [null, {}] }]
            },
            snippets: [null]
        },
        { behaviour: { afterCheck: 'correct' } }
    ])(
        'REQ-EDT-04: broken content %j gives an exercise without blanks',
        (params) => {
            expect(readContent(params).blanks).toEqual([]);
        }
    );

    it('REQ-EDT-04: fields that are missing in our format have their default', () => {
        const { behaviour } = readContent({
            behaviour: {
                afterCheck: 'lock',
                enableRetry: 'yes',
                typingSettings: { caseSensitive: true }
            }
        });
        expect(behaviour).toMatchObject({
            afterCheck: 'lock',
            enableRetry: true,
            typingSettings: {
                caseSensitive: true,
                spellingErrorBehaviour: 'mistake'
            }
        });
    });

    it('REQ-EDT-04: options that do not exist have their default', () => {
        const { behaviour, blanks } = readContent({
            content: {
                blanksText: '___',
                blanksList: [
                    { mode: 'other', alternativesList: [right('one')] }
                ]
            },
            behaviour: {
                afterCheck: 'other',
                mode: 'other',
                selectionSettings: { selectAlternatives: 'other' },
                typingSettings: { spellingErrorBehaviour: 'other' }
            }
        });
        expect(behaviour).toMatchObject({
            afterCheck: 'correct',
            mode: 'typing',
            selectionSettings: { selectAlternatives: 'alternatives' },
            typingSettings: { spellingErrorBehaviour: 'mistake' }
        });
        expect(blanks[0]?.mode).toBe('typing');
    });
});
