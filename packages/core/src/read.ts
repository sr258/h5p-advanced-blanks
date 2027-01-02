/**
 * Reads stored content of any version into the model that player and editor work with. It never fails:
 * what is missing or broken is left out and reported.
 */
import { parseCloze, type Cloze } from './cloze.ts';
import {
    blankModes,
    exerciseModes,
    type StoredBehaviour,
    type StoredBlank,
    type StoredContent,
    type StoredSnippet
} from './format.ts';
import { insertSnippets } from './snippets.ts';
import { cleanText, decodeEntities, escapeHtml, parseNumber } from './text.ts';
import { isObject, list, readMedia, upgradeWithOrder } from './upgrade.ts';

/** A feedback or a hint */
export interface Message {
    /** With its snippets. Empty if only a passage is highlighted. */
    html: string;
    /** Number of the highlighted passage */
    passage?: number;
}

export interface WrongAnswer {
    text: string;
    feedback?: Message;
}

export interface Blank {
    /** Position in the list of the content that was read, also if the upgrade moves it */
    entry: number;
    mode: 'typing' | 'typingNumber' | 'selection';
    /** At least one. The first one is shown as the solution. */
    correctAnswers: string[];
    /** In the order of the author, because the first one that fits counts */
    wrongAnswers: WrongAnswer[];
    /** All answers of this blank in the order of the author, each once. For dropdowns with a fixed order. */
    options: string[];
    /** Feedback if nothing else fits */
    anyOtherAnswer?: Message;
    hint?: Message;
    /** 0 if it isn't a blank for numbers */
    tolerance: number;
}

/** What a message belongs to. Any other answer is the one without text. */
type MessageOwner = { of: 'hint' } | { of: 'feedback'; answer: string };

/**
 * `entry` is a position in the list of the content that was read, also if the upgrade moves it, and `gap`
 * one in the text. Both start with 0.
 */
export type Problem =
    /** The learner doesn't see this gap */
    | { type: 'gap without answer'; gap: number }
    /** It has no use, unless dropdowns offer the answers of all entries */
    | { type: 'answer without gap'; entry: number }
    | { type: 'no correct answer'; entry: number }
    /** The learner sees the message without a highlight */
    | ({ type: 'missing passage'; entry: number } & MessageOwner)
    /** Blanks with several options aren't supported yet, so this one doesn't count */
    | { type: 'several options'; entry: number };

export interface Exercise {
    /** HTML */
    task: string;
    /**
     * HTML, and the numbers of the blanks between it. Passages are <mark data-passage="0">.
     * `unsupported` is an entry that we can't show yet. Learners should see that something is there.
     */
    text: (string | { blank: number } | { unsupported: number })[];
    /** The words of each passage */
    passages: string[];
    blanks: Blank[];
    /**
     * The correct answers of all entries, each once. A dropdown can offer them. Some authors add entries
     * without a gap only for that.
     */
    correctAnswers: string[];
    media: StoredContent['media'];
    behaviour: StoredBehaviour;
    problems: Problem[];
}

const text = (value: unknown): string =>
    typeof value === 'string' ? value : '';
const plain = (value: unknown): string =>
    cleanText(decodeEntities(text(value)));

/** The defaults of semantics.json */
const defaults: StoredBehaviour = {
    mode: 'typing',
    selectionSettings: {
        selectAlternatives: 'alternatives',
        randomAnswers: true,
        selectAlternativeRestriction: 5
    },
    typingSettings: {
        spellingErrorBehaviour: 'mistake',
        caseSensitive: false
    },
    autoCheck: false,
    afterCheck: 'correct',
    onlyFirstAnswerCounts: false,
    enableSolutionsButton: true,
    showSolutionsRequiresInput: true,
    enableRetry: true,
    hideRetryAfterFullScore: false,
    enableCheckButton: true,
    confirmCheckDialog: false,
    confirmRetryDialog: false
};

const options: Record<string, readonly unknown[]> = {
    mode: exerciseModes,
    afterCheck: ['correct', 'lock'],
    selectAlternatives: ['alternatives', 'all'],
    spellingErrorBehaviour: ['accept', 'warn', 'mistake']
};

/** Fills in what is missing or unknown. H5P leaves out fields that didn't exist when the content was saved. */
function withDefaults<T extends object>(known: T, stored: unknown): T {
    const given: Record<string, unknown> = isObject(stored) ? stored : {};
    return Object.fromEntries(
        Object.entries(known).map(([name, value]) => [
            name,
            isObject(value)
                ? withDefaults(value, given[name])
                : typeof given[name] === typeof value &&
                    (options[name]?.includes(given[name]) ?? true)
                  ? given[name]
                  : value
        ])
    ) as T;
}

/** The passage at a position relative to a gap */
function passageAt(
    position: unknown,
    gap: number,
    { gaps, passages }: Cloze
): number | undefined {
    const before = gaps[gap] ?? 0;
    const offset = Number(position);
    const passage = offset < 0 ? before + offset : before + offset - 1;
    return Number.isInteger(offset) && offset !== 0 && passage in passages
        ? passage
        : undefined;
}

const answersOf = (stored: unknown) =>
    list(isObject(stored) ? stored['alternativesList'] : undefined).filter(
        isObject
    );

/** The texts of some answers, each once */
const textsOf = (answers: Record<string, unknown>[]): string[] => [
    ...new Set(
        answers
            .map((answer) => plain(answer['text']))
            .filter((answer) => answer !== '')
    )
];

const correctAnswersOf = (stored: unknown): string[] =>
    textsOf(answersOf(stored).filter(({ isCorrect }) => isCorrect === true));

function readBlank(
    stored: StoredBlank,
    entry: number,
    {
        cloze,
        mode: exerciseMode,
        snippets,
        problems
    }: {
        cloze: Cloze;
        mode: StoredBehaviour['mode'];
        snippets: StoredSnippet[];
        problems: Problem[];
    }
): Blank | undefined {
    const ownMode = blankModes.find((mode) => mode === stored.mode);
    const mode = ownMode === 'global' || !ownMode ? exerciseMode : ownMode;
    const answers = answersOf(stored);
    const correctAnswers = correctAnswersOf(stored);
    if (correctAnswers.length === 0) {
        problems.push({ type: 'no correct answer', entry });
        return undefined;
    }
    if (mode === 'selectionMultiple') {
        problems.push({ type: 'several options', entry });
        return undefined;
    }

    /** `undefined` if there is nothing to show */
    const message = (
        html: string,
        position: unknown,
        owner: MessageOwner
    ): Message | undefined => {
        const passage = passageAt(position, entry, cloze);
        if (position !== undefined && passage === undefined) {
            problems.push({ type: 'missing passage', entry, ...owner });
        }
        const withSnippets = insertSnippets(html, snippets);
        return withSnippets === '' && passage === undefined
            ? undefined
            : {
                  html: withSnippets,
                  ...(passage !== undefined && { passage })
              };
    };

    const wrongAnswers = answers
        .filter(({ isCorrect }) => isCorrect !== true)
        .map((answer): WrongAnswer => {
            const options = isObject(answer['optionsIncorrect'])
                ? answer['optionsIncorrect']
                : {};
            const name = plain(answer['text']);
            const feedback = message(
                text(options['incorrectAnswerFeedback']),
                options['showHighlight'] === true
                    ? (options['highlight'] ?? null)
                    : undefined,
                { of: 'feedback', answer: name }
            );
            return { text: name, ...(feedback && { feedback }) };
        });
    const anyOtherAnswer = wrongAnswers.find(
        (answer) => answer.text === '' && answer.feedback
    )?.feedback;
    const hint = message(
        // The hint is plain text, only its snippets are HTML
        escapeHtml(decodeEntities(text(stored.hint))).trim(),
        stored.hintHighlight,
        { of: 'hint' }
    );
    const named = wrongAnswers.filter((answer) => answer.text !== '');
    // NDLA's version also lets learners type words if one of the answers isn't a number
    const allNumbers = [
        ...correctAnswers,
        ...named.map((answer) => answer.text)
    ].every((answer) => parseNumber(answer) !== undefined);
    const usedMode = mode === 'typingNumber' && !allNumbers ? 'typing' : mode;
    const tolerance =
        usedMode === 'typingNumber' ? Number(stored.tolerance) : 0;
    return {
        entry,
        mode: usedMode,
        correctAnswers,
        wrongAnswers: named,
        options: textsOf(answers),
        ...(anyOtherAnswer && { anyOtherAnswer }),
        ...(hint && { hint }),
        tolerance: tolerance > 0 ? tolerance : 0
    };
}

export function readContent(params: unknown): Exercise {
    const { content: stored, order } = upgradeWithOrder(params);
    const original = (entry: number) => order[entry] ?? entry;
    const content: Record<string, unknown> = isObject(stored.content)
        ? stored.content
        : {};
    const behaviour = withDefaults(defaults, stored.behaviour);
    const cloze = parseCloze(text(content['blanksText']));
    const entries = list(content['blanksList']);
    const snippets = list(stored.snippets)
        .filter(isObject)
        .map((snippet) => ({
            snippetName: text(snippet['snippetName']),
            snippetText: text(snippet['snippetText'])
        }));
    const problems: Problem[] = [];

    const blanks: Blank[] = [];
    /** The blank in each gap */
    const inGap = cloze.gaps.map((_, gap) => {
        if (order[gap] === undefined) {
            problems.push({ type: 'gap without answer', gap });
            return undefined;
        }
        const entry = entries[gap];
        const blank = readBlank(
            (isObject(entry)
                ? entry
                : {}) as Partial<StoredBlank> as StoredBlank,
            gap,
            { cloze, mode: behaviour.mode, snippets, problems }
        );
        return blank && blanks.push(blank) - 1;
    });
    const offersAll =
        behaviour.selectionSettings.selectAlternatives === 'all' &&
        blanks.some(({ mode }) => mode === 'selection');
    entries.forEach((stored, entry) => {
        const isUsed =
            entry < cloze.gaps.length ||
            (offersAll && correctAnswersOf(stored).length > 0);
        if (!isUsed) {
            problems.push({ type: 'answer without gap', entry });
        }
    });
    const unsupported = new Set(
        problems
            .filter((problem) => problem.type === 'several options')
            .map(({ entry }) => entry)
    );

    return {
        task: text(content['task']),
        text: cloze.parts.flatMap((part): Exercise['text'] => {
            if (typeof part === 'string') {
                return [part];
            }
            const blank = inGap[part.gap];
            if (blank !== undefined) {
                return [{ blank }];
            }
            return unsupported.has(part.gap)
                ? [{ unsupported: original(part.gap) }]
                : [];
        }),
        passages: cloze.passages,
        blanks: blanks.map((blank) => ({
            ...blank,
            entry: original(blank.entry)
        })),
        correctAnswers: [...new Set(entries.flatMap(correctAnswersOf))],
        media: readMedia(isObject(stored.media) ? stored.media : {}, {}),
        behaviour,
        problems: problems.map((problem) =>
            'entry' in problem
                ? { ...problem, entry: original(problem.entry) }
                : problem
        )
    };
}
