import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkSize } from '../src/size.ts';

let library: string;
// Random bytes don't compress, so the sizes stay predictable
const script = randomBytes(600);
const style = randomBytes(400);
const size =
    gzipSync(script, { level: 9 }).length +
    gzipSync(style, { level: 9 }).length;

beforeEach(() => {
    library = mkdtempSync(path.join(tmpdir(), 'size-'));
    mkdirSync(path.join(library, 'dist'));
    writeFileSync(path.join(library, 'dist/a.js'), script);
    writeFileSync(path.join(library, 'dist/a.css'), style);
    writeFileSync(path.join(library, 'dist/unused.js'), randomBytes(5000));
    writeFileSync(
        path.join(library, 'library.json'),
        JSON.stringify({
            preloadedJs: [{ path: 'dist/a.js' }],
            preloadedCss: [{ path: 'dist/a.css' }]
        })
    );
});

afterEach(() => rmSync(library, { recursive: true, force: true }));

describe('checkSize', () => {
    it('adds up the compressed scripts and styles that H5P loads', () => {
        expect(checkSize(library, size)).toEqual({ size, fits: true });
    });

    it('fails one byte above the limit', () => {
        expect(checkSize(library, size - 1)).toEqual({ size, fits: false });
    });

    it('fails if a file is missing', () => {
        rmSync(path.join(library, 'dist/a.css'));
        expect(() => checkSize(library, size)).toThrow('a.css');
    });
});
