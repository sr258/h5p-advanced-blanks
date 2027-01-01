import { describe, expect, it } from 'vitest';
import '../src/index.ts';

describe('player', () => {
    it('registers the content type for H5P', () => {
        const h5p = (globalThis as { H5P?: Record<string, unknown> }).H5P;
        expect(h5p?.['AdvancedBlanks']).toBeTypeOf('function');
    });
});
