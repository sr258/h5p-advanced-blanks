import { describe, expect, it } from 'vitest';
import {
    cleanText,
    decodeEntities,
    escapeHtml,
    parseNumber
} from '../src/text.ts';

describe('cleanText', () => {
    it.each([
        ['  went   home ', 'went home'],
        ['New\u00A0York', 'New York'],
        ['5\u202Fkm', '5 km'],
        ['a\u3000b\tc\nd', 'a b c d'],
        ['a \u00A0 b', 'a b'],
        ['\u200Bwe\u00ADnt\uFEFF', 'went'],
        ['\u200B \u00A0', ''],
        ['', '']
    ])('REQ-ANS-02: %j becomes %j', (text, expected) => {
        expect(cleanText(text)).toBe(expected);
    });

    it('REQ-ANS-02: keeps invisible characters that change the word', () => {
        // Zero-width non-joiner in Persian, joiner in an emoji
        expect(cleanText('می\u200Cخواهم')).toBe('می\u200Cخواهم');
        expect(cleanText('👩\u200D🚀')).toBe('👩\u200D🚀');
    });
});

describe('decodeEntities', () => {
    it.each([
        ['it&#039;s', "it's"],
        ['Rock &amp; Roll', 'Rock & Roll'],
        ['5 &gt; 3 &lt; 4 &quot;x&quot;', '5 > 3 < 4 "x"'],
        ['&#x2F;&#47;&apos;', "//'"],
        ['caf&eacute; &Uuml;ber &szlig; &yuml;', 'café Über ß ÿ'],
        ['a&nbsp;b', 'a\u00A0b'],
        ['&ndash;&hellip;&rsquo;&euro;', '–…’€'],
        // Only once
        ['&amp;lt;', '&lt;'],
        ['R&D; &unknown; & &#x110000; &#0;', 'R&D; &unknown; & \uFFFD \uFFFD'],
        ['&constructor;', '&constructor;']
    ])('%j becomes %j', (text, expected) => {
        expect(decodeEntities(text)).toBe(expected);
    });
});

describe('escapeHtml', () => {
    it('makes HTML visible', () => {
        expect(escapeHtml(`<b title="x">'&</b>`)).toBe(
            '&lt;b title=&quot;x&quot;&gt;&#039;&amp;&lt;/b&gt;'
        );
    });
});

describe('parseNumber', () => {
    it.each([
        ['2.5', 2.5],
        ['2,50', 2.5],
        [' -3 ', -3],
        ['1e3', 1000],
        ['.5', 0.5],
        ['1.000,5', undefined],
        ['two', undefined],
        ['', undefined],
        ['1 000', undefined]
    ])('%j is %s', (text, expected) => {
        expect(parseNumber(text)).toBe(expected);
    });
});
