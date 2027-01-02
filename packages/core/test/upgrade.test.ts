import { describe, expect, it } from 'vitest';
import { readContent, upgradeContent } from '../src/index.ts';

const text = '<p>!!Yesterday!! she _____ home. He __________ !!now!!.</p>\n';
const switches = {
    autoCheck: false,
    enableSolutionsButton: true,
    showSolutionsRequiresInput: true,
    enableRetry: true,
    enableCheckButton: true,
    confirmCheckDialog: false,
    confirmRetryDialog: false
};
const image = {
    library: 'H5P.Image 1.1',
    params: { file: { path: 'images/a.jpg' } },
    subContentId: '1'
};
const snippets = [{ snippetName: 'rule', snippetText: '<p>The rule</p>' }];
const flat = {
    ...switches,
    mode: 'selection',
    selectAlternatives: 'all',
    selectAlternativeRestriction: 3,
    spellingErrorBehaviour: 'warn',
    caseSensitive: true
};
const groups = [
    {
        correctAnswerText: 'went/ran',
        hint: 'Past &amp; gone: @rule',
        incorrectAnswersList: [
            {
                incorrectAnswerText: 'goed/go-ed',
                incorrectAnswerFeedback: '<p>@rule</p>',
                showHighlight: true,
                highlight: -1
            },
            {
                incorrectAnswerText: '',
                incorrectAnswerFeedback: '<p>No.</p>',
                showHighlight: false,
                highlight: -1
            }
        ]
    },
    { correctAnswerText: 'is' }
];
const wrong = (
    answer: string,
    feedback: string,
    showHighlight: boolean,
    highlight: number | string = '-1'
) => ({
    text: answer,
    isCorrect: false,
    optionsIncorrect: {
        incorrectAnswerFeedback: feedback,
        showHighlight,
        highlight
    }
});

/** The same exercise in the format of each version */
const versions = {
    '1.0': {
        media: image,
        content: { task: '<p>Task</p>', blanksText: text, blanksList: groups },
        snippets,
        behaviour: { ...flat, disableImageZooming: true },
        checkAnswer: 'Check'
    },
    '1.1': {
        media: { type: image, disableImageZooming: true },
        content: { task: '<p>Task</p>', blanksText: text, blanksList: groups },
        snippets,
        behaviour: flat,
        checkAnswer: 'Check'
    },
    '1.4': {
        media: { type: image, disableImageZooming: true },
        content: {
            task: '<p>Task</p>',
            blanksText: text,
            blanksList: [
                [
                    {
                        text: 'went/ran',
                        isCorrect: true,
                        hint: 'Past &amp; gone: @rule',
                        optionsIncorrect: {}
                    },
                    wrong('goed/go-ed', '<p>@rule</p>', true, -1),
                    wrong('', '<p>No.</p>', false)
                ],
                [{ text: 'is', isCorrect: true, optionsIncorrect: {} }]
            ]
        },
        snippets,
        behaviour: { ...flat, randomAnswers: true },
        checkAnswer: 'Check'
    },
    '1.5': {
        media: { type: image, disableImageZooming: true },
        content: {
            task: '<p>Task</p>',
            blanksText: text,
            blanksList: [
                {
                    mode: 'global',
                    alternativesList: [
                        {
                            text: 'went',
                            isCorrect: true,
                            hint: 'Past &amp; gone: @rule',
                            optionsIncorrect: {}
                        },
                        { text: 'ran', isCorrect: true, optionsIncorrect: {} },
                        wrong('goed', '<p>@rule</p>', true),
                        wrong('go-ed', '<p>@rule</p>', true),
                        wrong('', '<p>No.</p>', false)
                    ]
                },
                {
                    mode: 'global',
                    alternativesList: [
                        { text: 'is', isCorrect: true, optionsIncorrect: {} }
                    ]
                }
            ]
        },
        snippets,
        behaviour: {
            ...switches,
            mode: 'selection',
            selectionSettings: {
                selectAlternatives: 'all',
                randomAnswers: true,
                selectAlternativeRestriction: 3
            },
            typingSettings: {
                spellingErrorBehaviour: 'warn',
                caseSensitive: true
            }
        },
        checkAnswer: 'Check'
    }
};
const names = Object.keys(versions) as (keyof typeof versions)[];

/** Old content with one answer for each name. An empty name is an entry without a correct answer. */
const old = (
    blanksText: string,
    answers: string[],
    more: Record<string, unknown> = {}
) => ({
    content: {
        blanksText,
        blanksList: answers.map((correctAnswerText) => ({
            correctAnswerText,
            ...more
        }))
    }
});
/** The text, with the right answer in each gap */
function look(params: unknown): string {
    const { text: parts, blanks } = readContent(params);
    return parts
        .map((part) =>
            typeof part === 'string'
                ? part
                : 'unsupported' in part
                  ? '[unsupported]'
                  : `[${blanks[part.blank]?.correctAnswers.join('|')}]`
        )
        .join('');
}

describe('upgradeContent', () => {
    it('REQ-EDT-04: gives our format', () => {
        expect(upgradeContent(versions['1.1'])).toEqual({
            media: { type: image, disableImageZooming: true },
            content: {
                task: '<p>Task</p>',
                blanksText:
                    '<p><mark>Yesterday</mark> she ___ home. He ___ <mark>now</mark>.</p>\n',
                blanksList: [
                    {
                        mode: 'global',
                        hint: 'Past &amp; gone: @rule',
                        alternativesList: [
                            { text: 'went', isCorrect: true },
                            { text: 'ran', isCorrect: true },
                            wrong('goed', '<p>@rule</p>', true, -1),
                            wrong('go-ed', '<p>@rule</p>', true, -1),
                            wrong('', '<p>No.</p>', false, -1)
                        ]
                    },
                    {
                        mode: 'global',
                        alternativesList: [{ text: 'is', isCorrect: true }]
                    }
                ]
            },
            snippets,
            behaviour: {
                ...switches,
                mode: 'selection',
                selectionSettings: {
                    selectAlternatives: 'all',
                    randomAnswers: true,
                    selectAlternativeRestriction: 3
                },
                typingSettings: {
                    spellingErrorBehaviour: 'warn',
                    caseSensitive: true
                },
                afterCheck: 'correct',
                onlyFirstAnswerCounts: false,
                hideRetryAfterFullScore: false
            },
            checkAnswer: 'Check'
        });
    });

    it.each(names)(
        'REQ-EDT-04: content of %s becomes the same as that of 1.1',
        (version) => {
            const withoutLock = ({
                behaviour,
                ...rest
            }: object & {
                behaviour: object;
            }) => ({ ...rest, behaviour: { ...behaviour, afterCheck: null } });
            expect(withoutLock(upgradeContent(versions[version]))).toEqual(
                withoutLock(upgradeContent(versions['1.1']))
            );
        }
    );

    it('REQ-CHK-03: only content from 1.4 and 1.5 is locked after "Check"', () => {
        expect(
            names.map(
                (version) =>
                    upgradeContent(versions[version]).behaviour.afterCheck
            )
        ).toEqual(['correct', 'correct', 'lock', 'lock']);
    });

    it('REQ-SCO-03: corrected mistakes give points in old content', () => {
        for (const version of names) {
            expect(
                upgradeContent(versions[version]).behaviour
                    .onlyFirstAnswerCounts
            ).toBe(false);
        }
    });

    it.each(names)(
        'REQ-EDT-04: a second run changes nothing, and neither changes the original (%s)',
        (version) => {
            const before = structuredClone(versions[version]);
            const once = upgradeContent(versions[version]);
            expect(versions[version]).toEqual(before);
            const copy = structuredClone(once);
            expect(upgradeContent(once)).toEqual(copy);
        }
    );

    it('REQ-HLT-02: exclamation marks in our format stay text', () => {
        const ours = upgradeContent(versions['1.1']);
        ours.content.blanksText = '<p>Stop!! now!! ___</p>';
        expect(look(ours)).toBe('<p>Stop!! now!! [went|ran]</p>');
    });

    it('REQ-EDT-04: the fixed order of 1.4 and 1.5 stays', () => {
        for (const behaviour of [
            { randomAnswers: false },
            { selectionSettings: { randomAnswers: false } }
        ]) {
            expect(
                upgradeContent({ behaviour }).behaviour.selectionSettings
                    .randomAnswers
            ).toBe(false);
        }
    });

    it('REQ-EDT-04: a hint is kept if its entry has no correct answer', () => {
        const hintOf = (...answers: object[]) =>
            upgradeContent({
                content: { blanksText: '___', blanksList: [answers] }
            }).content.blanksList[0]?.hint;
        // The upgrade to 1.4 stores it like this
        expect(hintOf({ text: '', isCorrect: false, hint: 'x' })).toBe('x');
        // Not shown in 1.4, because it belongs to a wrong answer
        expect(
            hintOf(
                { text: 'a', isCorrect: true },
                { text: 'b', isCorrect: false, hint: 'x' }
            )
        ).toBeUndefined();
    });

    it('REQ-EDT-04: switches that are missing are off, as in the old versions', () => {
        const { behaviour } = upgradeContent({ behaviour: {} });
        expect(behaviour).toMatchObject({
            mode: 'typing',
            enableRetry: false,
            enableSolutionsButton: false,
            showSolutionsRequiresInput: false,
            selectionSettings: {
                selectAlternatives: 'alternatives',
                randomAnswers: true,
                selectAlternativeRestriction: 0
            },
            typingSettings: { spellingErrorBehaviour: 'mistake' }
        });
    });
});

describe('answers', () => {
    it('REQ-ANS-03: a slash separates answers up to 1.4', () => {
        expect(look(old('___', ['went / ran']))).toBe('[went|ran]');
        expect(
            look({
                content: {
                    blanksText: '___',
                    blanksList: [[{ text: 'km/h', isCorrect: true }]]
                }
            })
        ).toBe('[km|h]');
    });

    it('REQ-ANS-03: since 1.5 a slash is part of the answer', () => {
        expect(
            look({
                content: {
                    blanksText: '___',
                    blanksList: [
                        {
                            alternativesList: [
                                { text: 'km/h', isCorrect: true }
                            ]
                        }
                    ]
                }
            })
        ).toBe('[km/h]');
    });

    it.each(['one/', '/one', ' / one//', '&nbsp;/one'])(
        'REQ-ANS-03: the empty answer in %j is left out',
        (answer) => {
            expect(look(old('___', [answer]))).toBe('[one]');
        }
    );

    it('REQ-FBK-04: a wrong answer without text needs feedback to mean something', () => {
        const read = (incorrectAnswerFeedback: string, showHighlight = false) =>
            readContent(
                upgradeContent(
                    old('!!a!! ___', ['a'], {
                        incorrectAnswersList: [
                            {
                                incorrectAnswerText: ' ',
                                incorrectAnswerFeedback,
                                showHighlight,
                                highlight: -1
                            }
                        ]
                    })
                )
            ).blanks[0]?.anyOtherAnswer;
        expect(read('Try again')).toEqual({ html: 'Try again' });
        expect(read('')).toBeUndefined();
        // Only a highlight, without a message
        expect(read('', true)).toEqual({ html: '', passage: 0 });
    });
});

describe('passages of old content', () => {
    const passages = (html: string) => readContent(old(html, [])).passages;

    it('REQ-HLT-02: finds what 1.1 finds', () => {
        const forty = 'x'.repeat(40);
        expect(passages(`!!a!! !!${forty}!! b !!${forty}y!!`)).toEqual([
            'a',
            forty
        ]);
        expect(passages('Wait!! A single !!! and')).toEqual([' A single ']);
        expect(passages('Stop!!\nGo!!')).toEqual([]);
        expect(passages('!!!! ')).toEqual([]);
        // Tags and encoded characters count, too
        expect(passages(`!!<strong>${'x'.repeat(24)}</strong>!!`)).toEqual([]);
    });

    it('REQ-HLT-02: a passage that is only tags still counts', () => {
        // 1.1 finds three: "Yesterday", the tags, and "now"
        expect(
            passages('<p>!!Yesterday!! was loud!!</p><p>!! She !!now!!</p>')
        ).toEqual(['Yesterday', ' ', 'now']);
    });

    it('REQ-HLT-02: marks that are already in old content are no passages', () => {
        expect(passages('<mark>a</mark> !!b!!')).toEqual(['b']);
    });

    it('REQ-HLT-02: exclamation marks that are no passage stay', () => {
        const text = `Stop!!\nGo!! ${'x'.repeat(41)} !!!! Hey`;
        expect(look(old(text, []))).toBe(text);
    });

    it('REQ-HLT-02: keeps formatting in passages, and the HTML valid', () => {
        expect(
            upgradeContent(
                old(
                    '<p>!!very <strong>big</strong> word!!</p>\n<p><em>!!half</em> in!!</p>',
                    []
                )
            ).content.blanksText
        ).toBe(
            '<p><mark>very </mark><strong><mark>big</mark></strong><mark> word</mark></p>\n' +
                // The empty mark separates it from the passage before
                '<p><em><mark></mark><mark>half</mark></em><mark> in</mark></p>'
        );
        expect(
            passages(
                '<p>!!very <strong>big</strong> word!!</p>\n<p><em>!!half</em> in!!</p>'
            )
        ).toEqual(['very big word', 'half in']);
    });

    it.each([
        '<ul><li>!!a!!</li>\n<li>!!b!!</li></ul>',
        '!!a!!!!b!!',
        '<strong>!!a!!</strong><em>!!b!!</em>',
        '<p>!!a!!</p><p>!!b!!</p>',
        '<p>!!a!!</p>\n<p>&nbsp;</p>\n<p>!!b!!</p>'
    ])('REQ-HLT-02: two passages in %j stay two', (html) => {
        expect(passages(html)).toEqual(['a', 'b']);
    });
});

describe('gaps and answers that do not line up', () => {
    it.each([
        // The entry without an answer isn't in the text
        ['A ___ B ___', ['one', '', 'two'], 'A [one] B [two]'],
        ['A ___', ['', 'one', 'two'], 'A [one]'],
        // It is in the text, so 1.1 gives its gap to the next answer
        ['A ___ B ___ C ___', ['one', '', 'three'], 'A [one] B  C [three]'],
        // More gaps or answers than the other
        ['A ___ B ___', ['one'], 'A [one] B '],
        ['A ___', ['one', 'two'], 'A [one]'],
        // If the entries kept their place, the last answer would have no gap
        ['A ___ B ___ C ___', ['one', '', '', 'four'], 'A [one] B [four] C ']
    ])('REQ-EDT-04: %s with %j is %s', (html, answers, expected) => {
        expect(look(old(html, answers))).toBe(expected);
    });

    it('REQ-EDT-04: a gap between exclamation marks is one if there is an answer for it', () => {
        const html = 'A ___ Stop!! ___ Go!! B ___';
        expect(look(old(html, ['one', 'two', 'three']))).toBe(
            'A [one] Stop<mark data-passage="0"> </mark>[two]<mark data-passage="0"> Go</mark> B [three]'
        );
        // 1.1 shows underscores there, and the author wrote no answer for them
        expect(look(old(html, ['one', 'three']))).toBe(
            'A [one] Stop<mark data-passage="0"> __ Go</mark> B [three]'
        );
    });

    it.each([
        // As many gaps as entries, if the one in the passage stays text
        [
            'Stop!! Fill the ___ now!! She ___. He ___.',
            ['went', ''],
            'Stop Fill the __ now She [went]. He .'
        ],
        [
            'Stop!! Fill the ___ now!! She ___. He ___. I ___.',
            ['went', '', 'did'],
            'Stop Fill the __ now She [went]. He . I [did].'
        ],
        // The same, and there are entries for all gaps
        [
            'Stop!! ___ Go!! She ___. He ___.',
            ['went', '', 'did'],
            'Stop __ Go She [went]. He [did].'
        ],
        // Not enough entries for all gaps
        [
            'Stop!! ___ Go!! Then ___ and ___.',
            ['x'],
            'Stop __ Go Then [x] and .'
        ],
        // Enough, also if some are left
        [
            'Stop!! ___ Go!! Then ___.',
            ['one', 'two', 'three'],
            'Stop [one] Go Then [two].'
        ]
    ])(
        'REQ-EDT-04: a gap between exclamation marks only counts if there are entries for all gaps (%s, %j)',
        (html, answers, expected) => {
            expect(look(old(html, answers)).replace(/<[^>]*>/g, '')).toBe(
                expected
            );
        }
    );

    it('REQ-HLT-02: a gap that counts does not change which passage is meant', () => {
        const at = (highlight: number) =>
            readContent({
                content: {
                    blanksText:
                        '!!Yesterday!! she said: !!he ___ home!! and ___.',
                    blanksList: [
                        { correctAnswerText: 'left' },
                        {
                            correctAnswerText: 'slept',
                            incorrectAnswersList: [
                                {
                                    incorrectAnswerText: 'x',
                                    showHighlight: true,
                                    highlight
                                }
                            ]
                        }
                    ]
                }
            });
        expect(at(-1).passages).toEqual(['Yesterday', 'he home']);
        expect(
            [-1, -2].map(
                (highlight) =>
                    at(highlight).blanks[1]?.wrongAnswers[0]?.feedback?.passage
            )
        ).toEqual([1, 0]);
    });

    it('REQ-EDT-04: entries of 1.4 and 1.5 are skipped as those versions do it', () => {
        const answer = (text: string, isCorrect = true) => ({
            text,
            isCorrect
        });
        const blanks = (blanksList: unknown[]) =>
            look({ content: { blanksText: 'A ___ B ___', blanksList } });
        // Only the first answer that is marked as correct decides
        expect(
            blanks([
                [answer('one')],
                [answer(''), answer('no')],
                [answer('x', false), answer('two')]
            ])
        ).toBe('A [one] B [two]');
        expect(
            blanks([
                { alternativesList: [answer('one')] },
                { alternativesList: [answer('no', false)] },
                { alternativesList: [answer('two')] }
            ])
        ).toBe('A [one] B [two]');
        // With several options, any of them does, also if that is the mode of the exercise
        const several = (own: string, whole: string) =>
            readContent({
                content: {
                    blanksText: 'A ___',
                    blanksList: [
                        {
                            mode: own,
                            alternativesList: [answer(''), answer('one')]
                        },
                        { mode: 'typing', alternativesList: [answer('two')] }
                    ]
                },
                behaviour: { mode: whole }
            }).text;
        expect(several('selectionMultiple', 'typing')).toEqual([
            'A ',
            { unsupported: 0 }
        ]);
        expect(several('global', 'selectionMultiple')).toEqual([
            'A ',
            { unsupported: 0 }
        ]);
        expect(several('global', 'typing')).toEqual(['A ', { blank: 0 }]);
    });

    it('REQ-EDT-04: unused entries never get a gap that is left over', () => {
        const answers = (...texts: string[]) => ({
            alternativesList: texts.map((text) => ({ text, isCorrect: true }))
        });
        const params = {
            content: {
                blanksText: 'A ___ B ___ C ___',
                blanksList: [
                    answers('one'),
                    answers('', 'not used'),
                    answers(''),
                    answers('four')
                ]
            }
        };
        expect(look(params)).toBe('A [one] B [four] C ');
        expect(look(upgradeContent(params))).toBe('A [one] B [four] C ');
        expect(readContent(params).problems).toEqual([
            { type: 'gap without answer', gap: 2 },
            { type: 'answer without gap', entry: 1 }
        ]);
    });

    it('REQ-EDT-04: every mix of gaps and entries has one of the known readings, and never fewer points', () => {
        const mixes = <T>(kinds: T[], length: number): T[][] =>
            length === 0
                ? [[]]
                : mixes(kinds, length - 1).flatMap((mix) =>
                      kinds.map((kind) => [...mix, kind])
                  );
        const upTo = (length: number) =>
            Array.from({ length }, (_, index) =>
                mixes([true, false], index + 1)
            ).flat();
        for (const gaps of upTo(4)) {
            // Each gap has its number before it, and may be in a passage
            const html = gaps
                .map((isPassage, gap) =>
                    isPassage ? `!!${gap} ___!! and` : `${gap} ___ and`
                )
                .join(' ');
            const all = gaps.map((_, gap) => gap);
            const outside = all.filter((gap) => !gaps[gap]);
            for (const entries of upTo(5)) {
                const used = entries.flatMap((isUsed, entry) =>
                    isUsed ? [entry] : []
                );
                const show = (order: number[], places: number[]) =>
                    places
                        .map((gap, index) => [gap, order[index]])
                        .filter(
                            ([, entry]) => entry !== undefined && entries[entry]
                        )
                        .map(([gap, entry]) => `${gap} [${entry}]`);
                const inPlace = entries.map((_, entry) => entry);
                const before = show(used, outside);
                const found =
                    look({
                        content: {
                            blanksText: html,
                            blanksList: entries.map((isUsed, entry) =>
                                isUsed
                                    ? { correctAnswerText: String(entry) }
                                    : { hint: 'x' }
                            )
                        }
                    })
                        .replace(/<[^>]*>/g, '')
                        .match(/\d \[\d\]/g) ?? [];
                const readings =
                    outside.length === used.length
                        ? [before]
                        : [
                              before,
                              show(inPlace, all),
                              show(inPlace, outside),
                              // One after the other in all gaps, if none is left over
                              ...(all.length <= used.length
                                  ? [show(used, all)]
                                  : [])
                          ];
                const what = `${html} with ${entries.join()}`;
                expect(readings, what).toContainEqual(found);
                expect(found.length, what).toBeGreaterThanOrEqual(
                    before.length
                );
            }
        }
    });

    it('REQ-EDT-04: blanks and problems name the entry of the original', () => {
        const read = (blanksList: unknown[]) =>
            readContent({
                content: { blanksText: 'A ___ B ___', blanksList }
            });
        const { blanks, problems } = read([
            { hint: 'Not used' },
            { correctAnswerText: 'one' },
            {},
            {
                correctAnswerText: 'two',
                incorrectAnswersList: [
                    {
                        incorrectAnswerText: 'x',
                        showHighlight: true,
                        highlight: 1
                    }
                ]
            }
        ]);
        expect(blanks.map(({ entry }) => entry)).toEqual([1, 3]);
        expect(problems).toEqual([
            { type: 'missing passage', entry: 3, of: 'feedback', answer: 'x' },
            { type: 'answer without gap', entry: 0 }
        ]);
        const several = read([
            { alternativesList: [] },
            {
                mode: 'selectionMultiple',
                alternativesList: [{ text: 'one', isCorrect: true }]
            },
            { alternativesList: [{ text: 'two', isCorrect: true }] }
        ]);
        expect(several.text).toEqual([
            'A ',
            { unsupported: 1 },
            ' B ',
            { blank: 0 }
        ]);
        expect(several.problems).toEqual([
            { type: 'several options', entry: 1 }
        ]);
    });

    it('REQ-EDT-04: an empty entry without a gap is left out', () => {
        expect(
            upgradeContent(old('___', ['one', ''])).content.blanksList
        ).toHaveLength(1);
    });

    it('REQ-EDT-04: what the author wrote for an unused entry is kept', () => {
        const { blanksList } = upgradeContent({
            content: {
                blanksText: '___',
                blanksList: [{ hint: 'x' }, {}, { correctAnswerText: 'one' }]
            }
        }).content;
        expect(blanksList).toMatchObject([
            { alternativesList: [{ text: 'one' }] },
            { hint: 'x' }
        ]);
        expect(
            upgradeContent({
                content: {
                    blanksText: '___',
                    blanksList: [
                        {
                            incorrectAnswersList: [
                                { incorrectAnswerText: 'wrong' }
                            ]
                        },
                        { correctAnswerText: 'one' }
                    ]
                }
            }).content.blanksList[1]?.alternativesList
        ).toMatchObject([{ text: 'wrong' }]);
    });
});
