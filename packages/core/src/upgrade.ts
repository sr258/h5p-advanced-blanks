/**
 * Converts content of every earlier version to our format. What the old versions did with it is
 * recorded in tests/references.
 */
import { gapsIn } from './cloze.ts';
import {
    blankModes,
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
    const optionsIncorrect = {
        ...(feedback !== '' && { incorrectAnswerFeedback: feedback }),
        showHighlight: Boolean(options['showHighlight']),
        ...(Number.isInteger(highlight) && { highlight })
    };
    return texts
        .filter((text) => text !== '' || feedback !== '')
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
    slashSeparates: boolean
): OldBlank {
    const correct = alternatives.filter(({ isCorrect }) => isCorrect === true);
    const hint = correct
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
    const counts = mode === 'selectionMultiple' ? correct : correct.slice(0, 1);
    return {
        blank,
        isSkipped: !counts.some((answer) => string(answer['text']) !== '')
    };
}

function readBlank(entry: unknown): OldBlank {
    if (Array.isArray(entry)) {
        return fromAlternatives(entry.map(object), 'global', true);
    }
    const group = object(entry);
    return Array.isArray(group['alternativesList'])
        ? fromAlternatives(
              list(group['alternativesList']).map(object),
              group['mode'],
              false
          )
        : fromGroup(group);
}

/** Puts each text into its own mark, so that marks never overlap with other tags. */
const mark = (html: string): string =>
    tokenize(html)
        .map(({ type, html: part }) =>
            type === 'tag' ? part : `<mark>${part}</mark>`
        )
        .join('');

/**
 * Turns `!!passages!!` into marks, exactly those that old versions found: 1 to 40 characters of HTML in
 * one line, and gaps count as three. They also took a gap between exclamation marks as part of a
 * passage. `keepSwallowed` leaves it like that. Otherwise it is a gap, and the exclamation marks are text.
 */
function convertText(html: string, keepSwallowed: boolean): string {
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
            if (gapsIn(part) > 0) {
                if (!keepSwallowed) {
                    return `${done}!!${part}!!`;
                }
                part = part.replaceAll('___', '__');
            }
            // Without text between them, two passages would become one
            const isNeighbour = index > 1 && !/\S/.test(textOf(last));
            return done + (isNeighbour ? '<mark></mark>' : '') + mark(part);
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
 * nothing changes. Otherwise each answer belongs to the gap it was written for.
 */
function convertBlanks(
    text: string,
    entries: OldBlank[]
): { text: string; blanks: StoredBlank[] } {
    const used = entries.filter(({ isSkipped }) => !isSkipped);
    const skipped = entries.filter(({ isSkipped }) => isSkipped);
    const asBefore = convertText(text, true);
    const fits = gapsIn(asBefore) === used.length;
    const converted = fits ? asBefore : convertText(text, false);
    const keepsPlaces = gapsIn(converted) > used.length;
    return {
        text: converted,
        blanks: (keepsPlaces
            ? entries
            : // At the end they take no gap, but what the author wrote isn't lost
              [
                  ...used,
                  ...skipped.filter(
                      ({ blank }) =>
                          blank.hint !== undefined ||
                          blank.alternativesList.length > 0
                  )
              ]
        ).map(({ blank }) => blank)
    };
}

/** Switches that are missing are off, because that is how the old versions read them. */
function convertBehaviour(old: Json, isNdla: boolean): StoredBehaviour {
    const selection = { ...old, ...object(old['selectionSettings']) };
    const typing = { ...old, ...object(old['typingSettings']) };
    const limit = Number(selection['selectAlternativeRestriction']);
    const isOn = (name: string) => Boolean(old[name]);
    return {
        mode:
            blankModes
                .filter((mode) => mode !== 'global')
                .find((mode) => mode === old['mode']) ?? 'typing',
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

function convertMedia(media: Json, behaviour: Json): StoredContent['media'] {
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
export function upgradeContent(params: unknown): StoredContent {
    if (isOurs(params)) {
        return params;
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
    const { text, blanks } = convertBlanks(
        string(content['blanksText']),
        entries.map(readBlank)
    );
    return {
        ...old,
        media: convertMedia(object(old['media']), behaviour),
        content: {
            task: string(content['task']),
            blanksText: text,
            blanksList: blanks
        },
        snippets: list(old['snippets'])
            .map(object)
            .map((snippet) => ({
                snippetName: string(snippet['snippetName']),
                snippetText: string(snippet['snippetText'])
            })),
        behaviour: convertBehaviour(behaviour, isNdla)
    };
}
