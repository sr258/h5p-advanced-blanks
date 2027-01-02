import { describe, expect, it } from 'vitest';
import { insertSnippets } from '../src/snippets.ts';

const snippets = [
    { snippetName: 'rule', snippetText: '<p><em>The rule</em></p>\n' },
    { snippetName: 'rule_long', snippetText: '<p>The long rule</p>\n' },
    { snippetName: 'empty', snippetText: '' }
];
const insert = (html: string, text?: string) =>
    insertSnippets(
        html,
        text === undefined
            ? snippets
            : [{ snippetName: 's', snippetText: text }]
    );

describe('insertSnippets', () => {
    it.each([
        ['@rule and @rule', '<em>The rule</em> and <em>The rule</em>'],
        ['@rule_long, @rule', 'The long rule, <em>The rule</em>'],
        ['@rules @rule_lon', '<em>The rule</em>s <em>The rule</em>_lon'],
        ['mail@rule', 'mail<em>The rule</em>'],
        ['@unknown @Rule @empty @ a@', '@unknown @Rule @empty @ a@']
    ])('REQ-CNT-02: %s', (html, expected) => {
        expect(insert(html)).toBe(expected);
    });

    it.each([
        ['Use the past tense.\n', 'Use the past tense.\n'],
        ['<p>$$5, $&amp; $1</p>', '$$5, $&amp; $1'],
        ['<p style="text-align: center">a</p>', 'a'],
        // Only one paragraph around everything is left out
        ['<p>1</p>\n\n<p>2</p>\n', '<p>1</p>\n\n<p>2</p>\n'],
        ['<ul>\n<li>1</li>\n</ul>\n', '<ul>\n<li>1</li>\n</ul>\n'],
        ['<strong>x</strong>', '<strong>x</strong>'],
        ['<pre>x</pre>', '<pre>x</pre>']
    ])('REQ-CNT-02: the text %j is inserted as %j', (text, expected) => {
        expect(insert('@s', text)).toBe(expected);
    });

    it('REQ-CNT-02: leaves addresses in links alone', () => {
        const link = '<a href="mailto:me@rule.org">me</a>';
        expect(insert(`${link} @rule`)).toBe(`${link} <em>The rule</em>`);
    });

    it('REQ-CNT-02: a snippet can contain others, in any order, but not itself', () => {
        expect(
            insertSnippets('@a @b @c', [
                { snippetName: 'a', snippetText: 'a(@b)' },
                { snippetName: 'b', snippetText: 'b(@a @b @c)' },
                { snippetName: 'c', snippetText: 'c' }
            ])
        ).toBe('a(b(@a @b c)) b(a(@b) @b c) c');
    });

    it('REQ-CNT-02: of two snippets with the same name the first one counts', () => {
        expect(
            insertSnippets('@a', [
                { snippetName: 'a', snippetText: '1' },
                { snippetName: 'a', snippetText: '2' }
            ])
        ).toBe('1');
    });
});
