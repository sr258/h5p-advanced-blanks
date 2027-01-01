import type { StoredSnippet } from './format.ts';
import { tokenize } from './text.ts';

/** The editor puts a paragraph around most texts, which would break the line in the middle of a feedback. */
function withoutParagraph(html: string): string {
    const inner = /^\s*<(p|div)(?:\s[^>]*)?>([\s\S]*)<\/\1>\s*$/i.exec(
        html
    )?.[2];
    return inner === undefined || /<\/?(p|div)\b/i.test(inner) ? html : inner;
}

/** Replaces each `@name` by the snippet with the longest name that fits. Unknown names stay. */
export function insertSnippets(
    html: string,
    snippets: readonly StoredSnippet[]
): string {
    const usable = snippets
        .filter(
            ({ snippetName, snippetText }) =>
                snippetName !== '' && snippetText !== ''
        )
        .sort((a, b) => b.snippetName.length - a.snippetName.length);

    /** `open` are the snippets around this text. They aren't inserted again, or it would never end. */
    const insert = (text: string, open: StoredSnippet[]): string =>
        tokenize(text)
            .map(({ type, html: part }) => {
                if (type === 'tag') {
                    return part;
                }
                const [start = '', ...rest] = part.split('@');
                return rest.reduce((done, after) => {
                    const snippet = usable.find(({ snippetName }) =>
                        after.startsWith(snippetName)
                    );
                    return !snippet || open.includes(snippet)
                        ? `${done}@${after}`
                        : done +
                              insert(withoutParagraph(snippet.snippetText), [
                                  ...open,
                                  snippet
                              ]) +
                              after.slice(snippet.snippetName.length);
                }, start);
            })
            .join('');
    return insert(html, []);
}
