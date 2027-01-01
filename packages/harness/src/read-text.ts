import {
    decodeEntities,
    type Exercise,
    type Message,
    type Problem
} from '@advanced-blanks/core';

/** As the learner sees it */
const plain = (html: string) =>
    decodeEntities(
        html
            .replace(/<(?:\/(?:p|div|li)|br)\b[^>]*>/g, ' ')
            .replace(/<[^>]*>/g, '')
    )
        .replace(/\s+/g, ' ')
        .trim();

function nameOf(problem: Problem): string {
    switch (problem.type) {
        case 'gap without answer':
            return `gap ${problem.gap + 1} has no answer and isn't shown`;
        case 'answer without gap':
            return `entry ${problem.entry + 1} has no gap in the text`;
        case 'no correct answer':
            return `entry ${problem.entry + 1} has no correct answer and isn't shown`;
        case 'missing passage':
            return `entry ${problem.entry + 1}: the passage for ${problem.of === 'hint' ? 'the hint' : problem.answer === '' ? 'any other answer' : `"${problem.answer}"`} is missing`;
        case 'several options':
            return `entry ${problem.entry + 1}: choosing several options isn't supported yet, so it doesn't count`;
    }
}

/** How we read an exercise, for people. Blanks are counted from 1. */
export function describeExercise(exercise: Exercise): string {
    const { text, passages, blanks, behaviour, problems } = exercise;
    const message = ({ html, passage }: Message) =>
        [
            plain(html),
            passage !== undefined &&
                `{highlights: ${passages[passage]?.trim()}}`
        ]
            .filter(Boolean)
            .join(' ');
    const html = text
        .map((part) =>
            typeof part === 'string'
                ? part
                : 'blank' in part
                  ? `[${part.blank + 1}]`
                  : '[not supported]'
        )
        .join('')
        .replace(/<\/t[dh]>/g, ' ')
        // Tags that only format
        .replace(/<\/?(?!mark\b|p\b|li\b|tr\b|h\d)[a-z][^>]*>/g, '')
        // Marks of the same passage
        .replace(
            /<mark data-passage="(\d+)">([^<]*(?:<\/mark><mark data-passage="\1">[^<]*)*)<\/mark>/g,
            (_, _passage, words: string) =>
                words
                    .replace(/<[^>]*>/g, '')
                    // Spaces at the edges stay outside
                    .replace(/^(\s*)(.*?)(\s*)$/s, '$1{$2}$3')
        );
    return [
        // One line for each paragraph, row or item
        ...html
            .split(/<\/(?:p|li|tr|h\d)>/)
            .map(plain)
            .filter((line) => line !== ''),
        '',
        ...blanks.flatMap((blank, index) => [
            `[${index + 1}] ${blank.correctAnswers.join(' | ')} (${blank.mode}${blank.tolerance > 0 ? `, ± ${blank.tolerance}` : ''})`,
            ...blank.wrongAnswers.map(
                ({ text: answer, feedback }) =>
                    `    wrong: ${answer}${feedback ? ` -> ${message(feedback)}` : ''}`
            ),
            ...(blank.anyOtherAnswer
                ? [`    any other -> ${message(blank.anyOtherAnswer)}`]
                : []),
            ...(blank.hint ? [`    hint: ${message(blank.hint)}`] : [])
        ]),
        ...(behaviour.selectionSettings.selectAlternatives === 'all' &&
        blanks.some(({ mode }) => mode === 'selection')
            ? ['', `Options: ${exercise.correctAnswers.join(', ')}`]
            : []),
        '',
        `${blanks.length} points. After "Check": ${behaviour.afterCheck === 'lock' ? 'locked' : 'can be corrected'}`,
        ...problems.map((problem) => `PROBLEM: ${nameOf(problem)}`)
    ].join('\n');
}
