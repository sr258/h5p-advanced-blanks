/**
 * The text of an exercise: where the gaps and the highlighted passages are.
 *
 * A passage can consist of several <mark> elements, because tags must not overlap. Marks with nothing
 * but tags between them, or with the end of a block, are one passage. An empty <mark></mark> between
 * them makes them two.
 */
import { decodeEntities, tokenize } from './text.ts';

export interface Cloze {
    /** HTML, and the gaps between it. Each text of a passage is in <mark data-passage="0">. */
    parts: (string | { gap: number })[];
    /** For each gap, how many passages start before it */
    gaps: number[];
    /** The words of each passage */
    passages: string[];
}

const gap = /_{3,}/;
const block =
    /^<\/?(p|div|h[1-6]|ul|ol|li|table|thead|tbody|tfoot|tr|td|th|caption|figure|figcaption|hr|br)\b/i;

/** How many gaps there are */
export const gapsIn = (html: string): number =>
    tokenize(html)
        .filter(({ type }) => type === 'text')
        .reduce((count, token) => count + token.html.split(gap).length - 1, 0);

export function parseCloze(html: string): Cloze {
    const parts: Cloze['parts'] = [];
    const gaps: number[] = [];
    const passages: string[] = [];
    let isInMark = false;
    /** The mark has text or a gap */
    let hasContent = false;
    /** What follows the last passage. `undefined` if the next mark can't belong to it. */
    let between: { text: string; hasBlock: boolean } | undefined;

    /** A block has ended or started since the last words of the passage */
    let isNewBlock = false;

    const add = (part: string) => {
        const last = parts.at(-1);
        if (typeof last === 'string') {
            parts[parts.length - 1] = last + part;
        } else {
            parts.push(part);
        }
    };
    const endMark = () => {
        if (isInMark) {
            between = hasContent ? { text: '', hasBlock: false } : undefined;
        }
        isInMark = false;
    };
    /** The first content of a mark decides whether it starts a passage or goes on with the last one */
    const startContent = () => {
        if (hasContent) {
            return;
        }
        hasContent = true;
        const goesOn =
            between &&
            decodeEntities(between.text).trim() === '' &&
            (between.text === '' || between.hasBlock);
        if (!goesOn) {
            passages.push('');
            isNewBlock = false;
        }
    };
    const addText = (text: string) => {
        if (!isInMark) {
            add(text);
            if (between) {
                between.text += text;
            }
            return;
        }
        startContent();
        passages[passages.length - 1] +=
            (isNewBlock ? ' ' : '') + decodeEntities(text);
        isNewBlock = false;
        // Each text has its own mark, so that marks never overlap with other tags
        add(
            /^\s*\n\s*$/.test(text)
                ? text
                : `<mark data-passage="${passages.length - 1}">${text}</mark>`
        );
    };
    const addGap = () => {
        if (isInMark) {
            startContent();
        } else {
            between = undefined;
        }
        parts.push({ gap: gaps.length });
        gaps.push(passages.length);
    };

    for (const { type, html: part } of tokenize(html)) {
        if (type === 'text') {
            part.split(gap).forEach((text, index) => {
                if (index > 0) {
                    addGap();
                }
                if (text !== '') {
                    addText(text);
                }
            });
        } else if (/^<\/?mark\b/i.test(part)) {
            endMark();
            isInMark = !part.startsWith('</');
            hasContent = false;
        } else {
            add(part);
            if (block.test(part)) {
                isNewBlock = true;
                if (between) {
                    between.hasBlock = true;
                }
            }
        }
    }
    return {
        parts,
        gaps,
        passages: passages.map((words) => words.replace(/\s+/g, ' '))
    };
}
