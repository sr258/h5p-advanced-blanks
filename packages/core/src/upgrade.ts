/**
 * Converts content of every earlier version to our format. What the old versions did with it is
 * recorded in tests/references.
 */
import { gapsIn } from './cloze.ts';
import {
    blankModes,
    exerciseModes,
    type StoredAnswer,
    type StoredBehaviour,
    type StoredBlank,
    type StoredContent
} from './format.ts';
import { cleanText, decodeEntities, tokenize } from './text.ts';

type Json = Record<string, unknown>;

export const isObject = (value: unknown): value is Json =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
const object = (value: unknown): Json => (isObject(value) ? value : {});
export const list = (value: unknown): unknown[] =>
    Array.isArray(value) ? value : [];
const string = (value: unknown): string =>
    typeof value === 'string' || typeof value === 'number' ? String(value) : '';
const isEmpty = (text: string) => cleanText(decodeEntities(text)) === '';

/** Older versions don't know the field `afterCheck`, and ours always writes it. */
export const isOurs = (params: unknown): params is StoredContent =>
    typeof object(object(params)['behaviour'])['afterCheck'] === 'string';

interface OldBlank {
    blank: StoredBlank;
    /** Old versions skip entries without a correct answer, so the next one takes the gap */
    isSkipped: boolean;
}

/** Old versions take `/` as a separator. An answer without text stands for any other answer. */
const split = (text: string): string[] =>
    isEmpty(text)
        ? ['']
        : text
              .split('/')
              .filter((part) => !isEmpty(part))
              .map((part) => part.trim());

function wrongAnswers(texts: string[], options: Json): StoredAnswer[] {
    const feedback = string(options['incorrectAnswerFeedback']);
    // H5P stored it as a number or as a text
    const highlight = Number(options['highlight']);
    const showHighlight = Boolean(options['showHighlight']);
    const optionsIncorrect = {
        ...(feedback !== '' && { incorrectAnswerFeedback: feedback }),
        showHighlight,
        ...(Number.isInteger(highlight) && { highlight })
    };
    return texts
        .filter((text) => text !== '' || feedback !== '' || showHighlight)
        .map((text) => ({
            text,
            isCorrect: false,
            optionsIncorrect: { ...optionsIncorrect }
        }));
}

/** 1.0, 1.1 and 1.2 */
function fromGroup(entry: Json): OldBlank {
    const correct = string(entry['correctAnswerText']);
    const hint = string(entry['hint']);
    return {
        isSkipped: correct === '',
        blank: {
            mode: 'global',
            ...(hint !== '' && { hint }),
            alternativesList: [
                ...split(correct)
                    .filter((text) => text !== '')
                    .map((text) => ({ text, isCorrect: true })),
                ...list(entry['incorrectAnswersList'])
                    .map(object)
                    .flatMap((wrong) =>
                        wrongAnswers(
                            split(string(wrong['incorrectAnswerText'])),
                            wrong
                        )
                    )
            ]
        }
    };
}

/** NDLA 1.4, where `/` still separates, and 1.5, where it doesn't */
function fromAlternatives(
    alternatives: Json[],
    mode: unknown,
    exerciseMode: unknown,
    slashSeparates: boolean
): OldBlank {
    const correct = alternatives.filter(({ isCorrect }) => isCorrect === true);
    const hasCorrect = correct.some((answer) => string(answer['text']) !== '');
    // NDLA's upgrade leaves the hint at a wrong answer if there is no correct one
    const hint = (hasCorrect ? correct : alternatives)
        .map((answer) => string(answer['hint']))
        .find((text) => text !== '');
    const blank = {
        mode: blankModes.find((known) => known === mode) ?? 'global',
        ...(hint !== undefined && { hint }),
        alternativesList: alternatives.flatMap((answer) => {
            const text = string(answer['text']);
            const texts = slashSeparates
                ? split(text)
                : [isEmpty(text) ? '' : text];
            return answer['isCorrect'] === true
                ? texts
                      .filter((part) => part !== '')
                      .map((part) => ({ text: part, isCorrect: true }))
                : wrongAnswers(texts, object(answer['optionsIncorrect']));
        })
    };
    const usedMode = blank.mode === 'global' ? exerciseMode : blank.mode;
    const counts =
        usedMode === 'selectionMultiple' ? correct : correct.slice(0, 1);
    return {
        blank,
        isSkipped: !counts.some((answer) => string(answer['text']) !== '')
    };
}

function readBlank(entry: unknown, exerciseMode: unknown): OldBlank {
    if (Array.isArray(entry)) {
        return fromAlternatives(
            entry.map(object),
            'global',
            exerciseMode,
            true
        );
    }
    const group = object(entry);
    return Array.isArray(group['alternativesList'])
        ? fromAlternatives(
              list(group['alternativesList']).map(object),
              group['mode'],
              exerciseMode,
              false
          )
        : fromGroup(group);
}

/** Puts each text into its own mark, so that marks never overlap with other tags. */
function mark(html: string): string {
    const marked = tokenize(html)
        .map(({ type, html: part }) =>
            type === 'tag' ? part : `<mark>${part}</mark>`
        )
        .join('');
    // Passages are counted, so one without text needs something that counts
    return marked.includes('<mark>') ? marked : `<mark> </mark>${marked}`;
}

/**
 * Turns `!!passages!!` into marks, exactly those that old versions found: 1 to 40 characters of HTML in
 * one line, where a gap counts as three. Old versions show such a gap as text. It only becomes a real
 * one with `gapsCount`.
 */
function convertText(html: string, gapsCount: boolean): string {
    let last = '';
    return html
        .replace(/<\/?mark\b[^>]*>/gi, '')
        .replace(/_{3,}/g, '___')
        .split(/!!(.{1,40}?)!!/)
        .reduce((done, part, index) => {
            if (index % 2 === 0) {
                last = part;
                return done + part;
            }
            // Without text between them, two passages would become one
            const isNeighbour = index > 1 && isEmpty(textOf(last));
            return (
                done +
                (isNeighbour ? '<mark></mark>' : '') +
                mark(gapsCount ? part : part.replaceAll('___', '__'))
            );
        }, '');
}

const textOf = (html: string): string =>
    tokenize(html)
        .filter(({ type }) => type === 'text')
        .map((token) => token.html)
        .join('');

/**
 * Old versions give the gaps to the entries one after the other, without skipped entries and gaps
 * inside of passages. If that leaves no gap or answer over, the author saw a working exercise, and
 * nothing changes. Otherwise each answer belongs to the gap it was written for, unless an answer would
 * have no gap then. Gaps inside of passages only count if there are entries for all gaps. If not, the
 * author didn't mean them.
 */
function convertBlanks(
    text: string,
    entries: OldBlank[]
): { text: string; blanks: (OldBlank | undefined)[] } {
    const used = entries.filter(({ isSkipped }) => !isSkipped);
    const skipped = entries.filter(({ isSkipped }) => isSkipped);
    const canKeepPlaces = (gaps: number) =>
        gaps > used.length &&
        entries.slice(gaps).every(({ isSkipped }) => isSkipped);

    const asBefore = convertText(text, false);
    const withAllGaps = convertText(text, true);
    const allGaps = gapsIn(withAllGaps);
    const converted =
        gapsIn(asBefore) !== used.length &&
        allGaps <= entries.length &&
        (allGaps <= used.length || canKeepPlaces(allGaps))
            ? withAllGaps
            : asBefore;
    const gaps = gapsIn(converted);
    if (canKeepPlaces(gaps)) {
        return { text: converted, blanks: entries };
    }
    const leftOver = Math.max(0, gaps - used.length);
    return {
        text: converted,
        blanks: [
            ...used,
            ...Array.from({ length: leftOver }, () => undefined),
            // After the last gap they have no effect, but what the author wrote isn't lost
            ...skipped.filter(
                ({ blank }) =>
                    blank.hint !== undefined ||
                    blank.alternativesList.length > 0
            )
        ]
    };
}

/** Switches that are missing are off, because that is how the old versions read them. */
function convertBehaviour(old: Json, isNdla: boolean): StoredBehaviour {
    const selection = { ...old, ...object(old['selectionSettings']) };
    const typing = { ...old, ...object(old['typingSettings']) };
    const limit = Number(selection['selectAlternativeRestriction']);
    const isOn = (name: string) => Boolean(old[name]);
    return {
        mode: exerciseModes.find((mode) => mode === old['mode']) ?? 'typing',
        selectionSettings: {
            selectAlternatives: ['alternatives', undefined].includes(
                selection['selectAlternatives'] as string | undefined
            )
                ? 'alternatives'
                : 'all',
            // 1.0 to 1.2 don't have this field, and the order is always random
            randomAnswers: selection['randomAnswers'] !== false,
            selectAlternativeRestriction: limit > 0 ? limit : 0
        },
        typingSettings: {
            spellingErrorBehaviour:
                (['accept', 'warn'] as const).find(
                    (name) => name === typing['spellingErrorBehaviour']
                ) ?? 'mistake',
            caseSensitive: Boolean(typing['caseSensitive'])
        },
        autoCheck: isOn('autoCheck'),
        // NDLA's versions lock the blanks after "Check", the others don't
        afterCheck: isNdla ? 'lock' : 'correct',
        onlyFirstAnswerCounts: false,
        enableSolutionsButton: isOn('enableSolutionsButton'),
        showSolutionsRequiresInput: isOn('showSolutionsRequiresInput'),
        enableRetry: isOn('enableRetry'),
        hideRetryAfterFullScore: false,
        enableCheckButton: isOn('enableCheckButton'),
        confirmCheckDialog: isOn('confirmCheckDialog'),
        confirmRetryDialog: isOn('confirmRetryDialog')
    };
}

/** Leaves out an empty medium, which H5P's editor stores while none is chosen. */
export function readMedia(
    media: Json,
    behaviour: Json
): StoredContent['media'] {
    // In 1.0 the medium isn't in a group, and the switch is in the behaviour
    const isGroup = 'type' in media || 'disableImageZooming' in media;
    const type = object(isGroup ? media['type'] : media);
    const disableImageZooming = Boolean(
        (isGroup ? media : behaviour)['disableImageZooming']
    );
    return typeof type['library'] === 'string'
        ? { type: { ...type, library: type['library'] }, disableImageZooming }
        : { disableImageZooming };
}

/** Gives content in our format. Content that is already in it stays the same. Never changes `params`. */
export const upgradeContent = (params: unknown): StoredContent =>
    upgradeWithOrder(params).content;

/**
 * `order` has the position in the original list for each entry, because some entries move. It is
 * `undefined` for an entry that only fills a gap.
 */
export function upgradeWithOrder(params: unknown): {
    content: StoredContent;
    order: (number | undefined)[];
} {
    if (isOurs(params)) {
        const entries = list(object(params.content)['blanksList']);
        return { content: params, order: entries.map((_, entry) => entry) };
    }
    const old = object(params);
    const behaviour = object(old['behaviour']);
    const content = object(old['content']);
    const entries = list(content['blanksList']);
    const isNdla =
        'selectionSettings' in behaviour ||
        'typingSettings' in behaviour ||
        entries.some(
            (entry) =>
                Array.isArray(entry) || 'alternativesList' in object(entry)
        );
    const oldBlanks = entries.map((entry) =>
        readBlank(entry, behaviour['mode'])
    );
    const { text, blanks } = convertBlanks(
        string(content['blanksText']),
        oldBlanks
    );
    const upgraded: StoredContent = {
        ...old,
        media: readMedia(object(old['media']), behaviour),
        content: {
            task: string(content['task']),
            blanksText: text,
            blanksList: blanks.map(
                (old) => old?.blank ?? { mode: 'global', alternativesList: [] }
            )
        },
        snippets: list(old['snippets'])
            .map(object)
            .map((snippet) => ({
                snippetName: string(snippet['snippetName']),
                snippetText: string(snippet['snippetText'])
            })),
        behaviour: convertBehaviour(behaviour, isNdla)
    };
    return {
        content: upgraded,
        order: blanks.map((blank) => blank && oldBlanks.indexOf(blank))
    };
}
