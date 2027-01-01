import { describe, expect, it } from 'vitest';
import { MACHINE_NAME } from '../src/index.ts';

describe('core', () => {
    it('knows the machine name of the content type', () => {
        expect(MACHINE_NAME).toBe('H5P.AdvancedBlanks');
    });
});
