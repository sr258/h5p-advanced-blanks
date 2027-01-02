/**
 * Plain texts and HTML as strings. There is no DOM here.
 */

// The names of the characters 160 to 255 in their order, and the usual ones above
const latin =
    'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute ' +
    'micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig ' +
    'Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash ' +
    'Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ' +
    'ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc ' +
    'uuml yacute thorn yuml';
const entities = new Map<string, string>([
    ['amp', '&'],
    ['lt', '<'],
    ['gt', '>'],
    ['quot', '"'],
    ['apos', "'"],
    ['OElig', 'Œ'],
    ['oelig', 'œ'],
    ['Scaron', 'Š'],
    ['scaron', 'š'],
    ['ensp', '\u2002'],
    ['emsp', '\u2003'],
    ['thinsp', '\u2009'],
    ['ndash', '–'],
    ['mdash', '—'],
    ['lsquo', '‘'],
    ['rsquo', '’'],
    ['sbquo', '‚'],
    ['ldquo', '“'],
    ['rdquo', '”'],
    ['bdquo', '„'],
    ['lsaquo', '‹'],
    ['rsaquo', '›'],
    ['hellip', '…'],
    ['euro', '€'],
    ['minus', '−'],
    ...latin
        .split(' ')
        .map((name, index): [string, string] => [
            name,
            String.fromCharCode(160 + index)
        ])
]);

function character(code: number): string {
    const isValid =
        code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
    return isValid ? String.fromCodePoint(code) : '\uFFFD';
}

/** H5P stores special characters in plain texts as HTML. This gives the characters. */
export const decodeEntities = (text: string): string =>
    text.replace(
        /&(?:#(\d+)|#x([\da-f]+)|([a-z][a-z\d]*));/gi,
        (entity, decimal?: string, hex?: string, name?: string) =>
            name === undefined
                ? character(hex ? parseInt(hex, 16) : Number(decimal))
                : (entities.get(name) ?? entity)
    );

export const escapeHtml = (text: string): string =>
    text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');

/**
 * Removes what nobody sees: every kind of space counts as one normal space, and zero-width spaces, soft
 * hyphens and marks for the direction are left out. Joiners stay, because words change without them.
 */
export const cleanText = (text: string): string =>
    text
        .replace(/[\u00AD\u200B\u200E\u200F\u2060\uFEFF]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

/** Reads 2.5 and 2,5. Anything else than a number gives `undefined`. */
export function parseNumber(text: string): number | undefined {
    const number = text.trim().replace(',', '.');
    return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(number)
        ? Number(number)
        : undefined;
}

export type Token = { type: 'tag' | 'text'; html: string };

/** Splits HTML into tags (and comments) and the text between them. Together they are the same HTML again. */
export const tokenize = (html: string): Token[] =>
    html
        .split(/(<!--[\s\S]*?-->|<\/?[a-z][^<>]*>)/i)
        .map((part, index): Token => ({
            type: index % 2 === 1 ? 'tag' : 'text',
            html: part
        }))
        .filter((token) => token.html !== '');
