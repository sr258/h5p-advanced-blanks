/**
 * Compares how our version reads an exercise with what an old version showed.
 */
import {
    cleanText,
    readContent,
    type Exercise,
    type Message
} from '@advanced-blanks/core';
import type { Moment } from './play.ts';
import type { Recording } from './recordings.ts';
import type { Params } from './upgrade.ts';

/** REQ-EDT-04: a gap that stays text has two underscores in our version, because three are a gap */
const asText = (gap: string) => gap.replaceAll('___', '__');

/** Words without spaces, because browsers join the words of two paragraphs */
const wordsOf = (passages: string[]) =>
    passages.map((words) => asText(words).replace(/\s+/g, ''));

/** Without the elements that the versions put around the text, the blanks and the passages */
const bare = (html: string) =>
    html
        // Browsers write these as they are
        .replaceAll('&quot;', '"')
        .replaceAll('&#039;', "'")
        .replace(/<\/?(div|span|mark)( (class|data-passage)="[^"]*")?>/g, '')
        .trim();

const textOf = ({ text }: Exercise) =>
    text
        .map((part) =>
            typeof part === 'string'
                ? part
                : 'blank' in part
                  ? `[${part.blank}]`
                  : '[unsupported]'
        )
        .join('');

/**
 * The differences that we want. All others are mistakes. The reasons are in docs/architecture/testing.md.
 * "feedback" stands for the feedback of any blank, and so on.
 */
const all = ['1.1.0', '1.2.7', '1.4.0', '1.5.1'];
const ndla = ['1.4.0', '1.5.1'];
const intended: [fixture: string, versions: string[], what: string[]][] = [
    // REQ-EDT-04: answers go to the gap they were written for
    ['missing-answer', all, ['text']],
    ['exclamation-marks', all, ['text', 'points', 'feedback, passage']],
    ['exclamation-marks-unused', all, ['text']],
    // REQ-HLT-02: valid HTML, and formatting instead of visible tags
    ['highlights-formatted', all, ['text']],
    ['highlights-formatted', ndla, ['feedback, passage']],
    // REQ-ANS-02: spaces
    ['spaces', all, ['solution']],
    ['spaces-select', all, ['options']],
    // REQ-ANS-05: each option once. 1.5 also loses all correct answers but the first
    ['several-answers-select', all, ['options']],
    // REQ-ANS-06: not supported yet
    ['ndla-1.5-modes', ['1.5.1'], ['text', 'points', 'options', 'solution']],
    // REQ-CNT-01: the player will show its own message
    ['no-blanks', ndla, ['task', 'text']],
    // REQ-CNT-02
    ['snippets', all, ['feedback']],
    ['snippets-nested', all, ['feedback']],
    ['snippets-plain', all, ["the old version doesn't start"]],
    ['snippets-special', all, ['feedback']]
];

export const intendedFor = (fixture: string, version: string): string[] =>
    intended
        .filter(
            ([name, versions]) => name === fixture && versions.includes(version)
        )
        .flatMap(([, , what]) => what)
        .sort();

/** "feedback, passage" for "feedback 0, passage: ..." */
export const kindsOf = (found: string[]): string[] =>
    [
        ...new Set(
            found.map((text) => text.replace(/:.*$/s, '').replace(/ \d+/, ''))
        )
    ].sort();

/** What belongs to an answer. `undefined` if it fits none exactly, which only the evaluation can judge. */
function feedbackFor(
    { blanks, behaviour }: Exercise,
    index: number,
    value: string
): Message | null | undefined {
    const blank = blanks[index];
    const same = (answer: string) =>
        cleanText(answer).toLowerCase() === cleanText(value).toLowerCase();
    if (!blank || blank.correctAnswers.some(same)) {
        return undefined;
    }
    const wrong = blank.wrongAnswers.find(({ text }) => same(text));
    if (wrong) {
        return wrong.feedback ?? null;
    }
    return behaviour.typingSettings.spellingErrorBehaviour === 'mistake'
        ? (blank.anyOtherAnswer ?? null)
        : undefined;
}

/** Names what is different. The same thing is named only once. */
export function differences(params: Params, recording: Recording): string[] {
    const exercise = readContent(params);
    if ('doesNotStart' in recording) {
        return ["the old version doesn't start"];
    }
    const found = new Set<string>();
    const compare = (what: string, ours: unknown, old: unknown) => {
        if (JSON.stringify(ours) !== JSON.stringify(old)) {
            found.add(
                `${what}: ${JSON.stringify(ours)} instead of ${JSON.stringify(old)}`
            );
        }
    };
    const compareSets = (what: string, ours: string[], old: string[]) =>
        compare(what, [...new Set(ours)].sort(), [...new Set(old)].sort());
    const compareMessage = (
        what: string,
        message: Message | null,
        moment: Moment,
        before: string[]
    ) => {
        compare(
            what,
            message && bare(message.html),
            moment.message && bare(moment.message)
        );
        const words =
            message?.passage === undefined
                ? undefined
                : exercise.passages[message.passage];
        // Old versions leave earlier passages highlighted, so a new one is what counts
        const added = moment.highlighted.filter((old) => !before.includes(old));
        const isSame =
            words === undefined
                ? added.length === 0
                : wordsOf(
                      added.length > 0 ? added : moment.highlighted
                  ).includes(wordsOf([words])[0] ?? '');
        if (!isSame) {
            compare(`${what}, passage`, words ?? null, moment.highlighted);
        }
    };

    compare('task', exercise.task, recording.exercise.task);
    compare(
        'text',
        bare(textOf(exercise)),
        asText(bare(recording.exercise.text))
    );
    let highlighted: string[] = [];
    for (const moment of recording.moments) {
        if (!('blanks' in moment)) {
            continue;
        }
        const before = highlighted;
        highlighted = moment.highlighted;
        if (moment.notPossible) {
            continue;
        }
        compare('points', exercise.blanks.length, moment.maxScore);
        moment.blanks.forEach((blank, index) => {
            const ours = exercise.blanks[index];
            const solution =
                blank.solution ??
                (blank.mark === 'solution' && blank.value !== ''
                    ? blank.value
                    : undefined);
            if (solution !== undefined) {
                compare(`solution ${index}`, ours?.correctAnswers[0], solution);
            }
            if (Array.isArray(blank.options)) {
                const { selectAlternatives, randomAnswers } =
                    exercise.behaviour.selectionSettings;
                const offered = blank.options.filter((option) => option !== '');
                if (selectAlternatives === 'all') {
                    // Old versions offer some twice, and only some if there is a limit
                    const possible = [
                        ...(ours?.correctAnswers ?? []),
                        ...exercise.correctAnswers
                    ];
                    const { selectAlternativeRestriction: limit } =
                        exercise.behaviour.selectionSettings;
                    compareSets(
                        `options ${index}`,
                        limit === 0
                            ? possible
                            : possible.filter((text) => offered.includes(text)),
                        offered
                    );
                } else {
                    const order = (texts: string[]) =>
                        randomAnswers ? texts.sort() : texts;
                    compare(
                        `options ${index}`,
                        order([...(ours?.options ?? [])]),
                        order(offered)
                    );
                }
            }
        });
        const { after } = moment;
        if (typeof after !== 'object') {
            continue;
        }
        if ('hint' in after) {
            compareMessage(
                `hint ${after.hint}`,
                exercise.blanks[after.hint]?.hint ?? null,
                moment,
                before
            );
        }
        const opened =
            'open' in after
                ? after.open
                : 'focus' in after
                  ? after.focus
                  : undefined;
        const blank = opened === undefined ? undefined : moment.blanks[opened];
        // Without the mark, nothing opens
        if (opened !== undefined && blank?.mark === 'wrong') {
            const feedback = feedbackFor(exercise, opened, blank.value);
            if (feedback !== undefined) {
                compareMessage(`feedback ${opened}`, feedback, moment, before);
            }
        }
    }
    return [...found];
}
