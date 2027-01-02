import { describe, expect, it } from 'vitest';
import { gapsIn, parseCloze } from '../src/cloze.ts';

describe('parseCloze', () => {
    it('finds the gaps', () => {
        const { parts, gaps } = parseCloze('<p>A ___ B __________ C __ D</p>');
        expect(parts).toEqual([
            '<p>A ',
            { gap: 0 },
            ' B ',
            { gap: 1 },
            ' C __ D</p>'
        ]);
        expect(gaps).toHaveLength(2);
    });

    it('REQ-CNT-01: finds gaps in table cells, lists and formatted text', () => {
        const { parts } = parseCloze(
            '<table><tbody><tr><td>___</td></tr></tbody></table><ul><li><strong>____</strong></li></ul>'
        );
        expect(parts).toEqual([
            '<table><tbody><tr><td>',
            { gap: 0 },
            '</td></tr></tbody></table><ul><li><strong>',
            { gap: 1 },
            '</strong></li></ul>'
        ]);
    });

    it('leaves underscores in tags alone', () => {
        const html = '<span style="font-family: a___b">x</span>';
        expect(parseCloze(html)).toMatchObject({ parts: [html], gaps: [] });
        expect(gapsIn(html)).toBe(0);
    });

    it('REQ-HLT-01: numbers the passages', () => {
        const { parts, passages, gaps } = parseCloze(
            '<p><mark>One</mark> and <mark>two</mark> ___ <mark>three</mark></p>'
        );
        expect(parts.join('')).toContain(
            '<mark data-passage="0">One</mark> and <mark data-passage="1">two</mark> '
        );
        expect(passages).toEqual(['One', 'two', 'three']);
        // Number of passages before the gap
        expect(gaps).toEqual([2]);
    });

    it('REQ-HLT-02: a passage with formatting counts once', () => {
        for (const html of [
            '<mark>very <strong>big</strong> word</mark> ___ <mark>b</mark>',
            '<mark>very </mark><strong><mark>big</mark></strong><mark> word</mark> ___ <mark>b</mark>'
        ]) {
            expect(parseCloze(html)).toMatchObject({
                passages: ['very big word', 'b'],
                gaps: [1]
            });
        }
    });

    it('REQ-HLT-02: a passage over several paragraphs counts once', () => {
        const { passages, parts } = parseCloze(
            '<p>a <mark>end</mark></p>\n<p><mark>start</mark> b</p>'
        );
        // A new paragraph also separates words
        expect(passages).toEqual(['end start']);
        expect(parts.join('')).toBe(
            '<p>a <mark data-passage="0">end</mark></p>\n<p><mark data-passage="0">start</mark> b</p>'
        );
    });

    it('REQ-HLT-02: words of two blocks in one mark do not become one', () => {
        expect(
            parseCloze('<mark><p>a</p>\n<p>b<br>c<em>d</em></p></mark>')
                .passages
        ).toEqual(['a b cd']);
    });

    it('REQ-HLT-02: an empty paragraph of the editor is only white space', () => {
        expect(
            parseCloze(
                '<p><mark>a</mark></p>\n<p>&nbsp;</p>\n<p><mark>b</mark></p>'
            ).passages
        ).toEqual(['a b']);
    });

    it('REQ-HLT-02: an empty mark keeps neighbours apart', () => {
        const { passages, parts } = parseCloze(
            '<ul><li><mark>a</mark><mark></mark></li>\n<li><mark>b</mark></li></ul>'
        );
        expect(passages).toEqual(['a', 'b']);
        expect(parts.join('')).not.toContain('></mark>');
    });

    it('REQ-HLT-02: a space, other text or a gap between them makes two', () => {
        for (const between of [' ', ' x ', '___', '</strong> <em>']) {
            expect(
                parseCloze(`<mark>a</mark>${between}<mark>b</mark>`).passages
            ).toEqual(['a', 'b']);
        }
    });

    it('REQ-HLT-02: a passage can have any length and contain a gap', () => {
        const long = 'word '.repeat(100);
        expect(parseCloze(`<mark>${long}</mark>___`).passages).toEqual([long]);
        expect(parseCloze('<mark>has ___ been</mark> ___')).toMatchObject({
            passages: ['has been'],
            gaps: [1, 1]
        });
    });

    it('REQ-HLT-02: exclamation marks are normal text', () => {
        const html = '<p>Stop!! Go!! Now!!</p>';
        expect(parseCloze(html)).toMatchObject({ parts: [html], passages: [] });
    });

    it('REQ-HLT-02: marks never overlap with other tags', () => {
        expect(
            parseCloze(
                '<mark><strong>x</strong> y</mark> <mark>a<em>b</mark></em>'
            ).parts
        ).toEqual([
            '<strong><mark data-passage="0">x</mark></strong><mark data-passage="0"> y</mark> ' +
                '<mark data-passage="1">a</mark><em><mark data-passage="1">b</mark></em>'
        ]);
    });

    it('survives HTML that is broken', () => {
        expect(parseCloze('</mark>a<mark>b ___').passages).toEqual(['b ']);
        expect(parseCloze('5 < 3 ___ > <').gaps).toEqual([0]);
        expect(parseCloze('').parts).toEqual([]);
        // Took half a minute
        expect(parseCloze(`${'<a '.repeat(50_000)}___`).gaps).toEqual([0]);
    });
});
